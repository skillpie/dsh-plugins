/**
 * dsh-remote-relay — 远程设备表（控制端：本机去连接别的宿主机）。
 *
 * 面向 ZCode 远程协助的「远程链接列表」：本机登记若干台其它宿主机（8 位远程码，可带
 * 自定义 origin——默认是中转站），点哪台就在客户端里打开哪台的 GUI。码即那些机器的
 * 控制凭证，所以整张表按凭据记录 `dsh-remote-relay/devices` 落库，只经属主 API 读写。
 *
 * 探测（probeRemote）由宿主侧发起：浏览器对中转站是跨源的，读不到响应；宿主没有这个
 * 限制。新中转面有信息端点，能带回宿主展示名；旧中转面没有，就退回看文档内容——
 * 离线页/「只有看板」页/输码页都是中转面自己产出的，靠标记区分。
 */
import { isValidCode } from './protocol.js'

export const DEVICES_CREDENTIAL_KEY = 'dsh-remote-relay/devices'
export const MAX_DEVICES = 50
export const DEVICE_NAME_MAX = 40
const PROBE_TIMEOUT_MS = 8_000
const HOST_INFO_PATH = '/dsh-remote-relay-info'

/** 中转站 origin：ws(s):// → http(s)://。 */
export function relayOrigin(relayUrl) {
  return String(relayUrl ?? '').replace(/^ws/i, 'http')
}

/**
 * 解析用户输入的远程码：接受完整链接（https://host/<码>/…）、裸码或 4-4-4-4 分组码。
 * @returns { code, origin }；origin 仅在输入带了别的 host 时存在；无法识别返回 ''。
 */
export function parseCodeInput(input) {
  const text = String(input ?? '').trim()
  if (text === '') return ''
  // 链接形态：[scheme://]host[:port]/<码>，后面可以跟路径或查询串。
  const link = /^(?:([a-z][a-z0-9+.-]*:)\/\/)?([^/\s?#]+)\/([1-9]\d{7})(?:[/?#]\S*)?$/i.exec(text)
  if (link) {
    const code = link[3]
    if (!isValidCode(code)) return ''
    return { code, origin: `${(link[1] ?? 'https:').toLowerCase()}//${link[2].toLowerCase()}` }
  }
  const bare = text.replace(/[\s-]/g, '')
  return isValidCode(bare) ? { code: bare } : ''
}

/** 端点形状归一化：去掉结尾斜杠；非法或带路径/凭据的一律忽略。 */
export function normalizeOrigin(origin) {
  if (typeof origin !== 'string' || origin === '') return ''
  try {
    const url = new URL(origin)
    if (!/^https?:$/.test(url.protocol) || url.username !== '' || url.password !== '') return ''
    if (url.pathname !== '/' || url.search !== '' || url.hash !== '') return ''
    return url.origin
  } catch {
    return ''
  }
}

export function defaultDeviceName(code) {
  return 'DSH ' + code
}

/** 清洗设备别名：去首尾空白、压缩控制字符、限长；空串表示用默认名。 */
export function cleanDeviceName(name) {
  return typeof name === 'string' ? name.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, DEVICE_NAME_MAX) : ''
}

/** 单条设备记录归一化；非法返回 undefined。 */
export function normalizeDevice(item) {
  if (!item || typeof item !== 'object' || !isValidCode(item.code)) return undefined
  const named = item.named === true
  const customName = cleanDeviceName(item.name)
  const name = named && customName !== '' ? customName : cleanDeviceName(item.reportedName) || defaultDeviceName(item.code)
  return {
    code: item.code,
    origin: normalizeOrigin(item.origin),
    name,
    // reportedName：中转站报上来的宿主展示名，未起别名时作为设备名。
    reportedName: cleanDeviceName(item.reportedName),
    named,
    addedAt: Number.isFinite(item.addedAt) ? item.addedAt : Date.now(),
    lastUsedAt: Number.isFinite(item.lastUsedAt) ? item.lastUsedAt : 0,
  }
}

/** 落库记录 → 设表快照；去重、封顶、丢弃非法项。 */
export function normalizeDevices(payload) {
  const out = []
  if (!payload || !Array.isArray(payload.devices)) return out
  const seen = new Set()
  for (const raw of payload.devices) {
    const device = normalizeDevice(raw)
    if (!device || seen.has(device.code)) continue
    seen.add(device.code)
    out.push(device)
    if (out.length >= MAX_DEVICES) break
  }
  return out
}

/** 信息端点/探测结果 → 状态：online | offline | nogui。 */
function probeOfInfo(data) {
  if (data?.ok !== true) return undefined
  const name = cleanDeviceName(data.name)
  // doc：中转面给出的内嵌主文档版本（见 relay-core 的 feedHtml）；客户端据此拼出可长缓存的内嵌地址。
  // 只有 12 位十六进制才算，其余一律当作没有。
  const doc = typeof data.doc === 'string' && /^[a-f0-9]{12}$/.test(data.doc) ? data.doc : undefined
  if (data.online !== true) return { state: 'offline', name }
  return data.gui === false ? { state: 'nogui', name } : { state: 'online', name, doc }
}

/**
 * 问中转站这台宿主机的状态。state ∈ online（可连）| offline（码有效、宿主机不在线）|
 * nogui（对方关了远程 GUI）| unknown（中转站不认识这个码）| unreachable（中转站连不上）。
 * @param relayUrl - 默认中转站（ws(s):// 或 http(s)://）
 * @param device - { code, origin? }
 */
export async function probeRemote(relayUrl, device) {
  const origin = device.origin || relayOrigin(relayUrl)
  try {
    const signal = AbortSignal.timeout(PROBE_TIMEOUT_MS)
    const info = await fetch(`${origin}/${device.code}${HOST_INFO_PATH}`, {
      headers: { accept: 'application/json' }, redirect: 'manual', signal,
    })
    if (info.ok && /json/i.test(info.headers.get('content-type') ?? '')) {
      const hit = probeOfInfo(await info.json().catch(() => undefined))
      if (hit) return hit
    }
    // 旧中转面：没有信息端点，请求会落到宿主机（404）或离线页；改按文档内容判断。
    const doc = await fetch(`${origin}/${device.code}/`, {
      headers: { accept: 'text/html' }, redirect: 'manual', signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    })
    const html = await doc.text()
    if (html.includes('__DSH_REMOTE_VISITOR__')) return { state: 'online' }
    if (html.includes('宿主机暂时离线')) return { state: 'offline' }
    if (html.includes('Only shared pages live under this address')) return { state: 'nogui' }
    return { state: 'unknown' }
  } catch (error) {
    return { state: 'unreachable', error: error?.message ?? String(error) }
  }
}

/** 远程设备的访问地址（网页版入口；客户端内嵌在后面加 ?embed=1）。 */
export function deviceUrl(relayUrl, device) {
  return `${device.origin || relayOrigin(relayUrl)}/${device.code}/`
}

/**
 * 设备表：内存为准、写穿到凭据记录（合并 500ms 内的连续改动）。
 * getCredentials 惰性取凭据服务——它是可选服务，不能进 inject 依赖。
 */
export class DeviceStore {
  constructor({ getCredentials = () => undefined, log = () => {}, debounceMs = 500 } = {}) {
    this.getCredentials = getCredentials
    this.log = log
    this.debounceMs = debounceMs
    this.items = []
    this.activeCode = ''
    this.timer = undefined
    this.persisted = ''
  }

  list() { return this.items.map((item) => ({ ...item })) }
  get(code) { return this.items.find((item) => item.code === code) }
  get active() { return this.get(this.activeCode) }

  /** 并回落库记录；active 指向的设备不存在时退回第一台。 */
  load(payload) {
    this.items = normalizeDevices(payload)
    this.activeCode = this.get(payload?.active) ? payload.active : (this.items[0]?.code ?? '')
    this.persisted = this.signature()
    return this.items.length
  }

  signature() {
    return JSON.stringify({ active: this.activeCode, devices: this.items })
  }

  /** 变更后调用：与已落库内容不同才安排写回。 */
  touch() {
    if (this.signature() === this.persisted) return
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => { this.timer = undefined; void this.flush() }, this.debounceMs)
    this.timer.unref?.()
  }

  /** 立即写回（测试与卸载时用）；凭据服务不可用或写失败只记日志，内存表照常可用。 */
  async flush() {
    if (this.timer) { clearTimeout(this.timer); this.timer = undefined }
    const signature = this.signature()
    if (signature === this.persisted) return true
    const credentials = this.getCredentials()
    if (!credentials) return false
    try {
      const payload = JSON.parse(signature)
      await credentials.modifyRecord(DEVICES_CREDENTIAL_KEY, () => ({ kind: 'grant', payload }))
      this.persisted = signature
      return true
    } catch (error) {
      this.log('device', `设备表持久化失败（重启后会丢）: ${error?.message ?? error}`)
      return false
    }
  }

  /** 新增或更新一台设备；返回归一化后的记录。 */
  upsert(input) {
    const device = normalizeDevice({ addedAt: Date.now(), ...input })
    if (!device) return undefined
    const at = this.items.findIndex((item) => item.code === device.code)
    if (at === -1) {
      if (this.items.length >= MAX_DEVICES) return undefined
      this.items.push(device)
    } else {
      this.items[at] = device
    }
    this.touch()
    return { ...device }
  }

  /** 记下中转站报上来的宿主展示名；用户起过别名的不覆盖。 */
  report(code, reportedName) {
    const item = this.get(code)
    if (!item) return
    item.reportedName = cleanDeviceName(reportedName)
    if (!item.named) item.name = item.reportedName || defaultDeviceName(item.code)
    this.touch()
  }

  rename(code, name) {
    const item = this.get(code)
    if (!item) return undefined
    const clean = cleanDeviceName(name)
    item.named = clean !== ''
    item.name = clean || item.reportedName || defaultDeviceName(code)
    this.touch()
    return { ...item }
  }

  remove(code) {
    const at = this.items.findIndex((item) => item.code === code)
    if (at === -1) return false
    this.items.splice(at, 1)
    if (this.activeCode === code) this.activeCode = this.items[0]?.code ?? ''
    this.touch()
    return true
  }

  /** 设为当前设备并记最近使用时间。 */
  use(code) {
    const item = this.get(code)
    if (!item) return undefined
    this.activeCode = code
    item.lastUsedAt = Date.now()
    this.touch()
    return { ...item }
  }
}
