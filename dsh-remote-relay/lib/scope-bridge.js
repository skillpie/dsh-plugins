/**
 * 受限桥接（ScopeBridge）与链路对端（LinkPeer）。
 *
 * 中转面把 `/s/<token>/…` 的访客请求变成带 `s`（挂载 token）的 hreq 帧发过来，
 * ScopeBridge 把它回放到本机 webServer 的挂载前缀里。与 GUI 桥接（bridge.js）
 * 的本质区别只有一句：**这里不铸、不带属主会话 cookie**，并且自己再校验一遍
 * 挂载 token / 前缀 / 方法——即便中转面被攻破或发来越界帧，能到达的也只是
 * 插件明确声明为公开、本就不需要登录的那几个路径。
 *
 * LinkPeer 把同一条控制通道上的帧分给 ScopeBridge 与（GUI 开启时的）GuiBridge：
 * `s` 开头的请求归受限桥接，其余归 GUI 桥接；GUI 关闭时后者直接回失败帧，
 * 任何帧都换不到属主身份。
 */
import { decodeBin, encodeBin } from './protocol.js'

const SCOPED_METHODS = new Set(['GET', 'HEAD', 'POST'])
const MAX_SCOPED_BODY_BYTES = 256 * 1024
const REQUEST_TIMEOUT_MS = 120_000
/** wss 路径上 hchunk/hend 是后续独立帧，必须等 body 就绪再回放（与 GuiBridge 同）。 */
const BODY_READY_TIMEOUT_MS = 30_000
/** 只放行这几个请求头进本机；cookie/authorization 等一律不带。 */
const PASS_REQUEST_HEADERS = new Set(['accept', 'content-type', 'x-forwarded-for'])
const DROP_RESPONSE_HEADERS = new Set(['set-cookie', 'transfer-encoding', 'connection', 'content-encoding', 'content-length'])

function messageOf(error) {
  return String(error?.message ?? error)
}

function sleep(ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms)
    timer.unref?.()
  })
}

/** 二进制或文本载荷是不是受限请求（`s` 开头的 id / 带 `s` 的 hreq）。 */
export function isScopedFrame(data) {
  if (typeof data !== 'string') {
    const decoded = decodeBin(Buffer.isBuffer(data) ? data : Buffer.from(data))
    return decoded?.meta?.t === 'hchunk' && String(decoded.meta?.id ?? '').startsWith('s')
  }
  let frame
  try { frame = JSON.parse(data) } catch { return false }
  if (!frame || typeof frame !== 'object') return false
  if (frame.t === 'hreq') return typeof frame.s === 'string' && frame.s !== ''
  return (frame.t === 'hend' || frame.t === 'habort') && String(frame.id ?? '').startsWith('s')
}

/**
 * 校验回放目标：路径必须等于挂载前缀或以「前缀/」开头，不接受反斜杠、双斜杠、
 * `..` 段与任何百分号编码（中转侧同样拒绝，两层都守）。返回 { pathname, search } 或 null。
 */
export function scopedTarget(target, prefix) {
  if (typeof target !== 'string' || target === '' || target.length > 2048) return null
  if (target[0] !== '/' || target.includes('\\') || target.includes('//') || target.includes('#')) return null
  const at = target.indexOf('?')
  const pathname = at === -1 ? target : target.slice(0, at)
  const search = at === -1 ? '' : target.slice(at)
  if (pathname.includes('%')) return null
  if (pathname.split('/').some((segment) => segment === '..' || segment === '.')) return null
  const base = `${prefix}/`
  if (pathname !== prefix && !pathname.startsWith(base)) return null
  return { pathname, search }
}

export class ScopeBridge {
  constructor({ services, log = () => {} }) {
    this.services = services ?? {}
    this.log = log
    /** channel → { offMessage, offClose } */
    this.channels = new Map()
    /** id → 收包状态 */
    this.handlers = new Map()
    /** 挂载 token → 本机前缀（publicMount 服务同步进来；为空的 token 一律拒绝） */
    this.mounts = new Map()
    this.closed = false
  }

  /** 登记本机挂载表：[{ token, prefix }]。 */
  setMounts(list) {
    this.mounts = new Map(Array.isArray(list) ? list.map((item) => [item.token, item.prefix]) : [])
  }

  origin() {
    try { return this.services.webServer?.()?.getOrigin() } catch { return undefined }
  }

  attach(channel) {
    this.detach(channel)
    const record = { channel, offMessage: undefined, offClose: undefined }
    this.channels.set(channel, record)
    record.offMessage = channel.onMessage((data) => {
      try { this.onFrame(data, channel) } catch (error) {
        this.log('scope', `受限帧处理异常（已隔离）: ${messageOf(error)}`)
      }
    })
    record.offClose = channel.onClose(() => this.detach(channel))
  }

  detach(channel) {
    // 给了通道：只摘这一条（并中止它承载的请求）；没给：全摘。
    const records = channel ? [this.channels.get(channel)].filter(Boolean) : [...this.channels.values()]
    for (const record of records) {
      try { record.offMessage?.() } catch { /* gone */ }
      try { record.offClose?.() } catch { /* gone */ }
      this.channels.delete(record.channel)
    }
    for (const [id, entry] of [...this.handlers]) {
      if (channel && entry.channel !== channel) continue
      this.handlers.delete(id)
      entry.aborted = true
      entry.abort?.abort()
    }
  }

  close() {
    this.closed = true
    this.detach()
  }

  onFrame(data, channel) {
    if (typeof data !== 'string') {
      const decoded = decodeBin(Buffer.isBuffer(data) ? data : Buffer.from(data))
      if (decoded?.meta?.t === 'hchunk') this.onChunk(decoded.meta.id, decoded.payload)
      return
    }
    let frame
    try { frame = JSON.parse(data) } catch { return }
    if (!frame || typeof frame !== 'object') return
    switch (frame.t) {
      case 'hreq': void this.onHttpRequest(frame, channel)
        return
      case 'hend': this.onEnd(frame.id)
        return
      case 'habort': this.onAbort(frame.id)
        return
      default:
        // wopen/wclose/wdata 等 WebSocket 帧不会带 `s`，到不了这里；其余控制帧忽略。
    }
  }

  async onHttpRequest(frame, channel) {
    const id = frame.id
    if (typeof id !== 'string' || !id.startsWith('s') || typeof frame.s !== 'string') return
    if (!SCOPED_METHODS.has(frame.m)) { channel.send({ t: 'hfail', id, error: 'method not allowed' }); return }
    const prefix = this.mounts.get(frame.s)
    if (!prefix) { channel.send({ t: 'hfail', id, error: 'unknown mount' }); return }
    const target = scopedTarget(frame.p, prefix)
    if (!target) { channel.send({ t: 'hfail', id, error: 'out of mount' }); return }
    if (this.handlers.has(id)) return
    const origin = this.origin()
    if (!origin) { channel.send({ t: 'hfail', id, error: 'web server unavailable' }); return }
    const entry = { id, channel, chunks: [], size: 0, ended: false, aborted: false, abort: undefined }
    entry.ready = new Promise((resolve) => { entry.readyResolve = resolve })
    this.handlers.set(id, entry)
    try {
      // 等 body 就绪：hchunk / hend 是后续独立帧，本地管道同步送达会掩盖这个时序。
      await Promise.race([entry.ready, sleep(BODY_READY_TIMEOUT_MS)])
      if (entry.aborted || this.closed || !this.channels.has(channel)) return
      const body = frame.m === 'GET' || frame.m === 'HEAD' ? undefined : Buffer.concat(entry.chunks)
      const headers = passRequestHeaders(frame.h)
      if (body && body.length > 0) headers['content-length'] = String(body.length)
      const controller = new AbortController()
      entry.abort = controller
      const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
      timer.unref?.()
      let res
      try {
        res = await fetch(origin + target.pathname + target.search, {
          method: frame.m,
          headers,
          body,
          signal: controller.signal,
          duplex: 'half',
        })
      } finally { clearTimeout(timer) }
      const out = {}
      for (const [name, value] of res.headers) {
        if (DROP_RESPONSE_HEADERS.has(name)) continue
        out[name] = value
      }
      channel.send({ t: 'hres', id, s: res.status, h: out })
      if (frame.m !== 'HEAD') {
        for await (const chunk of res.body) {
          if (!this.handlers.has(id)) return
          channel.sendRaw(encodeBin({ t: 'hchunk', id }, Buffer.from(chunk)))
        }
      }
      channel.send({ t: 'hend', id })
    } catch (error) {
      try { channel.send({ t: 'hfail', id, error: messageOf(error) }) } catch { /* gone */ }
      this.log('scope', `受限请求回放失败（${target.pathname}）: ${messageOf(error)}`)
    } finally {
      this.handlers.delete(id)
    }
  }

  onChunk(id, payload) {
    const entry = this.handlers.get(id)
    if (!entry || entry.ended || entry.aborted) return
    entry.size += payload.length
    if (entry.size > MAX_SCOPED_BODY_BYTES) {
      entry.ended = true
      entry.readyResolve?.()
      entry.channel.send({ t: 'hfail', id, error: 'request body too large' })
      return
    }
    entry.chunks.push(payload)
  }

  onEnd(id) {
    const entry = this.handlers.get(id)
    if (!entry || entry.ended) return
    entry.ended = true
    entry.readyResolve?.()
  }

  onAbort(id) {
    const entry = this.handlers.get(id)
    if (!entry) return
    this.handlers.delete(id)
    entry.aborted = true
    entry.readyResolve?.()
    entry.abort?.abort()
  }
}

function passRequestHeaders(headers) {
  const out = {}
  for (const [name, value] of Object.entries(headers ?? {})) {
    const lower = String(name).toLowerCase()
    if (!PASS_REQUEST_HEADERS.has(lower)) continue
    const text = Array.isArray(value) ? value.join(', ') : String(value)
    if (text !== '') out[lower] = text.slice(0, lower === 'x-forwarded-for' ? 64 : 512)
  }
  return out
}

/**
 * 链路对端：把控制通道的帧分给受限桥接与 GUI 桥接。
 * gui 为 undefined 表示 GUI 共享没开——非受限帧一律回失败，链路上只跑挂载。
 */
export class LinkPeer {
  constructor({ gui, scoped, log = () => {}, onDetach }) {
    this.gui = gui
    this.scoped = scoped
    this.log = log
    /** 通道摘除（链路断开/停止）时回调：注册表据此把挂载标成离线。 */
    this.onDetach = onDetach
  }

  setGui(gui) {
    this.gui = gui
  }

  attach(channel) {
    const view = (accept) => ({
      get open() { return channel.open },
      send: (frame) => channel.send(frame),
      sendRaw: (buffer) => channel.sendRaw(buffer),
      sendText: (text) => channel.sendText(text),
      onMessage: (handler) => channel.onMessage((data) => { if (accept(data)) handler(data) }),
      onClose: (handler) => channel.onClose(handler),
      close: () => channel.close(),
    })
    this.scoped?.attach(view(isScopedFrame))
    if (this.gui) this.gui.attach(view((data) => !isScopedFrame(data)))
    else {
      // GUI 没开：没有属主身份可用，直接告诉中转面这条路不通。
      channel.onMessage((data) => {
        let frame
        try { frame = JSON.parse(String(data)) } catch { return }
        if (!frame || typeof frame !== 'object' || isScopedFrame(data)) return
        if (frame.t === 'hreq' && typeof frame.id === 'string') channel.send({ t: 'hfail', id: frame.id, error: 'gui sharing is off' })
        if (frame.t === 'wopen' && typeof frame.id === 'string') channel.send({ t: 'wfail', id: frame.id, error: 'gui sharing is off' })
      })
    }
  }

  detach(channel) {
    this.scoped?.detach(channel)
    this.gui?.detach(channel)
    try { this.onDetach?.(channel) } catch { /* listener */ }
  }
}
