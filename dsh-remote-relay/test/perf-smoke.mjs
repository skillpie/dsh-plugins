/**
 * 流畅度相关改动的冒烟：真实 ws 宿主链路 + 真实 ws 访客 mux（不依赖 DSH 进程）。
 *  1. 宿主控制链路与访客 mux 都协商 permessage-deflate，压缩链路上二进制/文本拼接照常
 *  2. 哈希命名的静态产物改写为 immutable 强缓存（304 同样改写；无哈希 / 无 ETag / HTML 不动）
 *  3. HTML 流式注入：缓冲到 </head> 即落点（<base>/<head> 被分片切断也能命中），首字节
 *     不等整份文档；没有 </head> 的文档沿用整文档落点；注入时去掉 content-length；
 *     分片边界落在多字节字符中间不出错
 *  4. 隧道请求「无进展」超时：持续有分片的长响应不超时，停顿的响应被切断
 *  5. 宿主桥背压：链路拥塞时暂停读响应体，排空后字节完整送达
 *  6. 控制链路空闲判定：任何中转帧都续期、上行繁忙时顺延；超时直接掐断（不等关闭握手）；
 *     稳定链路掉线才复位退避；系统休眠导致的定时器迟到 → 立即重连并复位退避
 *  7. 大帧与超限帧：会话历史快照是单条 mux 文本帧，十余 MiB（解压后）原样穿过中转；
 *     超过上限的帧只掐断这一条宿主链路（1009），中转进程不崩，宿主凭 token 重连即恢复
 *
 * Run: node test/perf-smoke.mjs   (PERF_DEBUG=1 打印全部日志)
 */
import http from 'node:http'
import { setTimeout as delay } from 'node:timers/promises'
import WebSocket, { WebSocketServer } from 'ws'
import { RelayCore, isHashedAssetPath } from '../lib/relay-core.js'
import { GuiBridge } from '../lib/bridge.js'
import { RelayLink } from '../lib/remote.js'
import { adaptSocket } from '../lib/ws-adapter.js'
import { HOST_UPGRADE_PATH, generateCode, decodeBin } from '../lib/protocol.js'

const DEBUG = process.env.PERF_DEBUG === '1'
const logs = []
const log = (kind, text) => {
  logs.push(`[${kind}] ${text}`)
  if (DEBUG) console.error(`[${kind}] ${text}`)
}
const fail = (message) => {
  console.error('FAIL:', message)
  console.error(logs.join('\n'))
  process.exit(1)
}
const step = (name) => console.log(`  ✓ ${name}`)
const listen = (server) => new Promise((resolve) => { server.listen(0, '127.0.0.1', () => resolve(server.address().port)) })
const until = async (predicate, timeoutMs, what) => {
  const start = Date.now()
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) fail(`timeout waiting: ${what}`)
    await delay(10)
  }
  return Date.now() - start
}

/* ── fake origin（代替宿主真实 web 服务）────────────────────────────── */
const JS_BODY = 'console.log("gui")'
const SLOW_CHUNKS = 12
const stallState = { abortedAfterMs: undefined }
const SLOW_INTERVAL_MS = 60
const STALL_LATE_MS = 1500
const BIG_BYTES = 4 * 1024 * 1024
const bigBuffer = Buffer.alloc(BIG_BYTES)
for (let i = 0; i < bigBuffer.length; i += 4096) bigBuffer.writeUInt32BE(i >>> 0, i)

// 分片 HTML：开标签、多字节字符都故意被切断。
const tail = Buffer.from('<p>中文 tail ✓</p></body></html>')
const cutInside = tail.indexOf(Buffer.from('中')) + 1
const splitChunks = [
  Buffer.from('<!DOCTYPE html><html><he'),
  Buffer.from('ad><meta charset="utf-8"></head><body>'),
  tail.subarray(0, cutInside),
  tail.subarray(cutInside),
]
const splitDelays = [0, 60, 120, 450]

const originMuxs = new Set()
const origin = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://origin')
  const path = url.pathname
  const sendStatic = (body, headers) => {
    const etag = headers.etag
    if (etag && req.headers['if-none-match'] === etag) { res.writeHead(304, headers).end() ; return }
    res.writeHead(200, { 'content-length': String(Buffer.byteLength(body)), ...headers })
    res.end(body)
  }
  if (path === '/') {
    if (url.searchParams.get('token') === 't0k') res.setHeader('set-cookie', 'dshsession_v1=sig.abc.def; Path=/; HttpOnly')
    const indexBody = '<html><head><base href="./"></head><body>I</body></html>'
    res.writeHead(200, { 'content-type': 'text/html', 'content-length': String(Buffer.byteLength(indexBody)) })
    res.end(indexBody)
    return
  }
  if (path === '/assets/app-Ab12Cd34.js') { sendStatic(JS_BODY, { 'content-type': 'text/javascript', 'cache-control': 'no-cache', etag: 'W/"hash1"' }) ; return }
  if (path === '/assets/plain.js') { sendStatic(JS_BODY, { 'content-type': 'text/javascript', 'cache-control': 'no-cache', etag: 'W/"hash2"' }) ; return }
  if (path === '/assets/noetag-Zx98Yw76.js') { sendStatic(JS_BODY, { 'content-type': 'text/javascript', 'cache-control': 'no-cache' }) ; return }
  if (path === '/assets/page-Ab12Cd34.html') { sendStatic('<html><head></head><body>PAGE</body></html>', { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', etag: 'W/"hash3"' }) ; return }
  if (path === '/split.html' || path === '/split-base.html') {
    // 宿主给的是真实 content-length；注入后长度必变，relay 必须把它去掉。
    const baseHead = Buffer.from('<!DOCTYPE html><html><head><ba')
    const baseTail = Buffer.from('se href="./"></head><body>BASE</body></html>')
    const body = path === '/split-base.html' ? Buffer.concat([baseHead, baseTail]) : Buffer.concat(splitChunks)
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-length': String(body.length) })
    if (path === '/split-base.html') {
      res.write(baseHead)
      setTimeout(() => { res.write(baseTail); res.end() }, 60)
      return
    }
    splitChunks.forEach((chunk, i) => {
      setTimeout(() => { if (!res.writableEnded) res.write(chunk); if (i === splitChunks.length - 1) res.end() }, splitDelays[i])
    })
    return
  }
  if (path === '/nohead.html') {
    const body = '<p>no head</p>'
    res.writeHead(200, { 'content-type': 'text/html', 'content-length': String(Buffer.byteLength(body)) }).end(body)
    return
  }
  if (path === '/slow' || path === '/stall') {
    res.writeHead(200, { 'content-type': 'text/plain' })
    if (path === '/stall') {
      res.write('first;')
      // relay 切断访客响应后应通知宿主放弃请求（habort → fetch abort → 这里的连接被关）
      const requestedAt = Date.now()
      res.on('close', () => { if (!res.writableEnded) stallState.abortedAfterMs = Date.now() - requestedAt })
      setTimeout(() => { if (!res.writableEnded) { res.write('late;'); res.end() } }, STALL_LATE_MS)
      return
    }
    let i = 0
    const tick = () => {
      if (res.writableEnded) return
      res.write(`chunk-${i};`)
      i += 1
      if (i < SLOW_CHUNKS) setTimeout(tick, SLOW_INTERVAL_MS)
      else res.end()
    }
    tick()
    return
  }
  if (path === '/big.bin') { res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': String(BIG_BYTES) }).end(bigBuffer) ; return }
  res.writeHead(404).end('nope')
})
const originWss = new WebSocketServer({ noServer: true })
origin.on('upgrade', (req, socket, head) => {
  originWss.handleUpgrade(req, socket, head, (raw) => {
    originMuxs.add(raw)
    raw.on('message', (data, isBinary) => { if (isBinary) raw.send(data) ; else raw.send(String(data)) })
    raw.on('close', () => originMuxs.delete(raw))
    raw.on('error', () => {})
  })
})
const originPort = await listen(origin)
const originBase = `http://127.0.0.1:${originPort}`

/* ── relay 面：真实 http + ws，宿主链路也走真实 ws ─────────────────── */
const code = generateCode()
const routes = new Map()
const upgrades = new Map()
const relayServer = http.createServer((req, res) => {
  const path = req.url.split('?')[0]
  const handler = routes.get(path) ?? routes.get(`prefix:${path.split('/')[1] ? '/' + path.split('/')[1] : ''}`)
  if (!handler) { res.writeHead(404).end('no route'); return }
  try { void handler(req, res) } catch { try { res.destroy() } catch { /* gone */ } }
})
relayServer.on('upgrade', (req, socket, head) => {
  const path = req.url.split('?')[0]
  const handler = path === HOST_UPGRADE_PATH
    ? (rq, sk, hd) => core.acceptHostUpgrade(rq, sk, hd)
    : upgrades.get(path)
  if (!handler) { socket.destroy(); return }
  void handler(req, socket, head)
})
const relayWebServer = {
  register(route) {
    const key = route.kind === 'prefix' ? `prefix:${route.path}` : route.path
    routes.set(key, route.handler)
    if (route.kind === 'prefix') routes.set(route.path, route.handler)
    return () => { routes.delete(key); if (route.kind === 'prefix') routes.delete(route.path) }
  },
  registerUpgrade(route) {
    upgrades.set(route.path, route.handler)
    return () => upgrades.delete(route.path)
  },
}
// 隧道请求无进展超时缩短到 500ms，便于验证「持续有分片不超时、停顿被切断」。
const OP_TIMEOUT_MS = 500
const core = new RelayCore({ webServer: relayWebServer, log, maxVisitorsPerHost: 4, httpOpTimeoutMs: OP_TIMEOUT_MS })
const relayPort = await listen(relayServer)
const base = `http://127.0.0.1:${relayPort}/${code}`

const bridge = new GuiBridge({
  services: {
    webServer: () => ({ getOrigin: () => originBase }),
    connection: () => ({ authenticatedUrl: (url) => url + '?token=t0k' }),
  },
  log,
})
const hostWs = new WebSocket(`ws://127.0.0.1:${relayPort}${HOST_UPGRADE_PATH}`)
hostWs.on('error', (error) => log('test', `host ws error: ${error.message}`))
await new Promise((resolve, reject) => { hostWs.on('open', resolve); setTimeout(() => reject(new Error('host ws timeout')), 5000) })
const helloOk = new Promise((resolve, reject) => {
  // 只看文本帧（ws 默认把两种帧都交付成 Buffer，用 isBinary 区分）：mux 二进制帧是 JSON头\0payload。
  hostWs.on('message', (data, isBinary) => { if (isBinary) return; const frame = JSON.parse(String(data)); if (frame.t === 'hello') resolve(frame) })
  setTimeout(() => reject(new Error('hello timeout')), 5000)
})
hostWs.send(JSON.stringify({ t: 'hello', v: 1, hostId: 'perf-host', code, token: '', name: 'perf-host', dsh: 'test' }))
const hello = await helloOk
if (hello.ok !== true) fail(`host hello rejected: ${hello.error}`)
bridge.attach(adaptSocket(hostWs))
await until(() => routes.get(`prefix:/${code}`) && upgrades.get(`/${code}/api/remote.mux`), 2000, 'gui routes')
step('host registered over real websocket')

/* ── 1. permessage-deflate ───────────────────────────────────────── */
if (!/permessage-deflate/.test(hostWs.extensions)) fail(`host link must negotiate permessage-deflate, got "${hostWs.extensions}"`)
const visitor = new WebSocket(`ws://127.0.0.1:${relayPort}/${code}/api/remote.mux`)
await new Promise((resolve, reject) => { visitor.on('open', resolve); visitor.on('error', reject); setTimeout(() => reject(new Error('mux timeout')), 5000) })
if (!/permessage-deflate/.test(visitor.extensions)) fail(`visitor mux must negotiate permessage-deflate, got "${visitor.extensions}"`)
const wsRoundtrip = async (payload) => {
  const got = new Promise((resolve, reject) => {
    visitor.once('message', (data, isBinary) => resolve(isBinary ? Buffer.from(data) : String(data)))
    setTimeout(() => reject(new Error('mux echo timeout')), 5000)
  })
  visitor.send(payload, { binary: typeof payload !== 'string' })
  return got
}
// mux 内层握手期间首帧可能被桥接层积压，先等拼接完成再逐帧比对。
await until(() => logs.some((line) => line.includes('实时通道已拼接')), 3000, 'mux splice')
const randomBytes = Buffer.alloc(100 * 1024)
for (let i = 0; i < randomBytes.length; i += 4) randomBytes.writeUInt32BE(Math.random() * 0xffffffff >>> 0, i)
const compressibleText = JSON.stringify({ kind: 'patch', lines: Array.from({ length: 800 }, (_, i) => ({ id: i, text: '流式增量内容 streaming delta' })) })
if (!(await wsRoundtrip(randomBytes)).equals(randomBytes)) fail('binary mux frame corrupted on compressed link')
if (await wsRoundtrip(compressibleText) !== compressibleText) fail('text mux frame corrupted on compressed link')
if (!(await wsRoundtrip(Buffer.from('tiny'))).equals(Buffer.from('tiny'))) fail('small binary frame lost on compressed link')
step('permessage-deflate negotiated on host link and visitor mux; frames intact')

/* ── 2. 哈希静态产物 immutable ─────────────────────────────────── */
for (const [path, expected] of [
  ['/assets/index-Ciz7DZxv.js', true], ['/assets/langs/cpp-DddhVWhK.js', true], ['/assets/vendor-DV2921Zo.css', true],
  ['/dsh-remote-relay/assets/client-12345678.js', true],
  ['/assets/app.js', false], ['/assets/fonts/Montserrat-OFL.txt', false], ['/index.html', false], ['/manifest.webmanifest', false],
]) {
  if (isHashedAssetPath(path) !== expected) fail(`isHashedAssetPath(${path}) should be ${expected}`)
}
const IMMUTABLE = 'public, max-age=31536000, immutable'
const hashed = await fetch(`${base}/assets/app-Ab12Cd34.js`)
if (hashed.status !== 200 || (await hashed.text()) !== JS_BODY) fail('hashed asset not proxied')
if (hashed.headers.get('cache-control') !== IMMUTABLE) fail(`hashed asset must be immutable, got "${hashed.headers.get('cache-control')}"`)
const revalidate = await fetch(`${base}/assets/app-Ab12Cd34.js`, { headers: { 'if-none-match': 'W/"hash1"' } })
if (revalidate.status !== 304) fail(`hashed asset revalidation should 304, got ${revalidate.status}`)
if (revalidate.headers.get('cache-control') !== IMMUTABLE) fail('304 must carry immutable too (browser refreshes its cached policy)')
const plain = await fetch(`${base}/assets/plain.js`)
if (plain.headers.get('cache-control') !== 'no-cache') fail(`non-hashed asset must keep host policy, got "${plain.headers.get('cache-control')}"`)
const noEtag = await fetch(`${base}/assets/noetag-Zx98Yw76.js`)
if (noEtag.headers.get('cache-control') !== 'no-cache') fail(`asset without ETag must keep host policy, got "${noEtag.headers.get('cache-control')}"`)
const hashedHtml = await fetch(`${base}/assets/page-Ab12Cd34.html`)
const hashedHtmlText = await hashedHtml.text()
if (hashedHtml.headers.get('cache-control') !== 'no-cache') fail('html response must never become immutable')
if (!hashedHtmlText.includes('__DSH_REMOTE_CONCEAL__') || !hashedHtmlText.includes('PAGE')) fail('hashed html path must still get visitor scripts')
step('hashed assets cached immutable (200 + 304); others untouched')

/* ── 3. HTML 流式注入 ───────────────────────────────────────────── */
const readTimed = async (url) => {
  const started = Date.now()
  const res = await fetch(url)
  const reader = res.body.getReader()
  const parts = []
  let firstChunkMs
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (firstChunkMs === undefined) firstChunkMs = Date.now() - started
    parts.push(Buffer.from(value))
  }
  return { res, bytes: Buffer.concat(parts), firstChunkMs, totalMs: Date.now() - started }
}
const split = await readTimed(`${base}/split.html`)
const splitHtml = split.bytes.toString('utf8')
if (split.res.headers.get('content-length') !== null) fail('injected HTML must drop the host content-length')
if (split.firstChunkMs === undefined || split.firstChunkMs >= 300) fail(`HTML must stream: first chunk at ${split.firstChunkMs}ms (tail held back 450ms)`)
if (split.totalMs < 400) fail('test setup: tail should arrive late')
if (!splitHtml.includes('<head><script>(function(){')) fail('visitor scripts must follow the split <head> tag')
if (!splitHtml.includes('<meta charset="utf-8"></head><body>')) fail('document content after the insertion point must be intact')
if (!splitHtml.includes('<p>中文 tail ✓</p></body></html>')) fail(`multibyte char split across chunks corrupted: ${JSON.stringify(splitHtml.slice(-60))}`)
if (!splitHtml.includes('__DSH_REMOTE_VISITOR__') || !splitHtml.includes('__DSH_REMOTE_DOWNLOAD__')) fail('streamed injection must carry all visitor scripts')
const splitBase = await readTimed(`${base}/split-base.html`)
const splitBaseHtml = splitBase.bytes.toString('utf8')
if (!splitBaseHtml.includes('<base href="./"><script>(function(){')) fail('visitor scripts must follow the split <base> tag')
if (!splitBaseHtml.endsWith('<body>BASE</body></html>')) fail('split-base document tail corrupted')
const nohead = await readTimed(`${base}/nohead.html`)
const noheadHtml = nohead.bytes.toString('utf8')
if (!noheadHtml.startsWith('<script>(function(){')) fail('document without head tag must get scripts prepended (legacy fallback)')
if (!noheadHtml.endsWith('<p>no head</p>')) fail('nohead document body corrupted')
const head = await fetch(`${base}/split.html`, { method: 'HEAD' })
if (head.status !== 200 || (await head.text()) !== '') fail('HEAD of html must stay body-less')
step(`HTML streamed (first chunk ${split.firstChunkMs}ms, done ${split.totalMs}ms); split tags and multibyte boundaries intact`)

/* ── 4. 无进展超时 ──────────────────────────────────────────────── */
const slowStarted = Date.now()
const slow = await fetch(`${base}/slow`)
const slowText = await slow.text()
const slowMs = Date.now() - slowStarted
if (slow.status !== 200 || slowText !== Array.from({ length: SLOW_CHUNKS }, (_, i) => `chunk-${i};`).join('')) fail(`slow streaming response was cut: "${slowText}"`)
if (slowMs <= OP_TIMEOUT_MS) fail('test setup: slow response should outlast the op timeout')
const stallStarted = Date.now()
const stall = await fetch(`${base}/stall`)
let stallText = ''
let stallCut = false
try { stallText = await stall.text() } catch { stallCut = true }
const stallMs = Date.now() - stallStarted
if (stall.status !== 200 || !stallText.startsWith('first;') && !stallCut) fail('stalled response must deliver its first chunk')
if (stallText.includes('late;')) fail('stalled response must be cut before the late chunk')
if (stallMs >= STALL_LATE_MS) fail(`stalled response should be cut at ~${OP_TIMEOUT_MS}ms, took ${stallMs}ms`)
// 访客侧先被切断，habort 帧随后才到宿主：等它真正传到再断言。
await until(() => stallState.abortedAfterMs !== undefined, 3000, 'host abort of the stalled request')
if (stallState.abortedAfterMs >= STALL_LATE_MS) fail(`host must abort the stalled request before its late chunk, origin saw abort at ${stallState.abortedAfterMs}ms`)
step(`long streaming response survives (${slowMs}ms > ${OP_TIMEOUT_MS}ms timeout); stalled response cut at ${stallMs}ms, host aborted at ${stallState.abortedAfterMs}ms`)

/* ── 5. 宿主桥背压 ─────────────────────────────────────────────── */
const fake = {
  queued: 0,
  frames: [],
  bufferedAmount() { return this.queued },
  send(frame) { this.frames.push(frame) },
  sendRaw(buffer) { this.frames.push(buffer) },
  onMessage() { return () => {} },
  onClose() { return () => {} },
}
const congestedBridge = new GuiBridge({
  services: {
    webServer: () => ({ getOrigin: () => originBase }),
    connection: () => ({ authenticatedUrl: (url) => url + '?token=t0k' }),
  },
  log,
})
congestedBridge.attach(fake)
fake.queued = 8 * 1024 * 1024 // 模拟上行被占满
// 文本帧按线上形态（JSON 字符串）投递，二进制帧（hchunk）由桥自己发到 fake.frames。
congestedBridge.onFrame(JSON.stringify({ t: 'hreq', id: 'bp1', m: 'GET', p: '/big.bin' }), fake)
congestedBridge.onFrame(JSON.stringify({ t: 'hend', id: 'bp1' }), fake)
await until(() => fake.frames.some((f) => typeof f === 'object' && f.t === 'hres'), 3000, 'response headers while congested')
const binaryFrames = () => fake.frames.filter((f) => Buffer.isBuffer(f)).length
const heldWhileCongested = binaryFrames()
if (heldWhileCongested !== 0) fail(`bridge must not read the body while the link is congested (sent ${heldWhileCongested} chunks)`)
await delay(150)
if (binaryFrames() !== heldWhileCongested) fail('bridge must keep waiting while congested')
fake.queued = 0
await until(() => fake.frames.some((f) => typeof f === 'object' && f.t === 'hend'), 8000, 'hend after drain')
const received = Buffer.concat(fake.frames.filter((f) => Buffer.isBuffer(f)).map((f) => decodeBin(f).payload))
if (!received.equals(bigBuffer)) fail(`body corrupted after backpressure: ${received.length} bytes vs ${BIG_BYTES}`)
if (fake.frames.at(-1)?.t !== 'hend') fail('hend must be the last frame')
step(`backpressure: ${heldWhileCongested} chunks sent while congested, then ${binaryFrames()} chunks / ${(received.length / 1048576).toFixed(1)}MiB delivered intact`)

/* ── 6. 控制链路空闲判定 + 退避 ─────────────────────────────────── */
const fakeRelay = http.createServer()
const fakeWss = new WebSocketServer({ noServer: true })
const relayState = { echoHb: false, sockets: new Set(), pokeTimer: undefined, lastCloseCode: undefined }
fakeRelay.on('upgrade', (req, socket, head) => {
  fakeWss.handleUpgrade(req, socket, head, (raw) => {
    relayState.sockets.add(raw)
    // 1006 = 没收到关闭帧就被掐断（客户端 terminate()）；1000/1005 = 正常关闭握手
    raw.on('close', (code) => { relayState.lastCloseCode = code; relayState.sockets.delete(raw) })
    raw.on('message', (data) => {
      const frame = JSON.parse(String(data))
      if (frame.t === 'hello') raw.send(JSON.stringify({ t: 'hello', v: 1, ok: true, token: 'tok' }))
      else if (frame.t === 'hb' && relayState.echoHb) raw.send(JSON.stringify({ t: 'hb' }))
    })
  })
})
const fakePort = await listen(fakeRelay)
const TIMINGS = { heartbeatMs: 20, idleTimeoutMs: 200, stableLinkMs: 150 }
const makeLink = (label) => {
  let attached
  const link = new RelayLink({
    relayUrl: `http://127.0.0.1:${fakePort}`,
    identity: { hostId: `link-${label}`, code, token: '', name: label, dsh: 'test' },
    peer: { attach: (channel) => { attached = channel }, detach: () => { attached = undefined } },
    log,
    timings: TIMINGS,
  })
  link.attachedChannel = () => attached
  return link
}
const IDLE_WINDOW = TIMINGS.idleTimeoutMs

// 6a. 中转完全沉默 → 一个空闲周期后断开
relayState.echoHb = false
const silent = makeLink('silent')
silent.start()
await until(() => silent.connected, 2000, 'silent link connect')
const silentCut = await until(() => !silent.connected, IDLE_WINDOW * 4, 'silent link idle cut')
if (silentCut < IDLE_WINDOW - 50) fail(`silent link closed too early (${silentCut}ms)`)
// 掐断而不是 close()：对端根本不会回关闭帧，close() 要白等 30s 才触发 close 事件重连。
await until(() => relayState.lastCloseCode !== undefined, 2000, 'relay observing the cut')
if (relayState.lastCloseCode !== 1006) fail(`idle cut must terminate the socket abruptly, relay saw close code ${relayState.lastCloseCode}`)
silent.stop()
step(`silent relay → link terminated after ${silentCut}ms (~${IDLE_WINDOW}ms window), no closing handshake`)

// 6b. 上行繁忙（发送缓冲非空）→ 空闲顺延，最多 IDLE_MAX_EXTENDS 次
const busy = makeLink('busy')
busy.start()
await until(() => busy.connected, 2000, 'busy link connect')
busy.attachedChannel().bufferedAmount = () => 4096 // 模拟上行一直有数据在排队
await delay(IDLE_WINDOW * 2)
if (!busy.connected) fail('busy uplink must extend the idle window (link was closed while uploading)')
if (!logs.some((line) => line.includes('链路上行繁忙，空闲计时顺延'))) fail('extension must be logged')
const busyCut = await until(() => !busy.connected, IDLE_WINDOW * 6, 'busy link eventual cut')
if (busyCut > IDLE_WINDOW * 4 + 200) fail(`busy link must still give up after the extension cap, took ${busyCut}ms`)
busy.stop()
step(`busy uplink extended the idle window, then gave up after ${busyCut}ms`)

// 6c. 中转只发非心跳帧（无 hb 回声）→ 任何帧都续期
const poked = makeLink('poked')
poked.start()
await until(() => poked.connected, 2000, 'poked link connect')
// 帧间隔取恰好半个窗口：这是回归点——曾按「每半个窗口才重设一次定时器」实现，两段间隔
// 一相加就越过到点，会被误判成空闲（冒烟偶发红）。现在靠最近一帧的时间戳判定，帧流不停就不断开。
relayState.pokeTimer = setInterval(() => {
  for (const socket of relayState.sockets) socket.send(JSON.stringify({ t: 'poke' }))
}, Math.floor(IDLE_WINDOW / 2))
await delay(IDLE_WINDOW * 3)
if (!poked.connected) fail('any relay frame must re-arm the idle timer (not only hb echoes)')
clearInterval(relayState.pokeTimer)
// 停帧后仍要在一个窗口左右断开：续等按剩余时间算，不是每帧重置整窗。
const pokeCut = await until(() => !poked.connected, IDLE_WINDOW * 4, 'poked link idle cut after frames stop')
if (pokeCut > IDLE_WINDOW + 250) fail(`link must go idle within ~one window after frames stop, took ${pokeCut}ms`)
poked.stop()
step(`non-heartbeat relay frames keep the link alive beyond ${IDLE_WINDOW * 3}ms; idle again ${pokeCut}ms after they stop`)

// 6d. 退避：稳定链路掉线才复位；连上就掉则继续翻倍（中转回声心跳，排除空闲断开的干扰）
relayState.echoHb = true
const flappy = makeLink('flappy')
flappy.start()
await until(() => flappy.connected, 2000, 'flappy link connect')
await delay(TIMINGS.stableLinkMs + 100) // 稳定运行
for (const socket of relayState.sockets) socket.close()
await until(() => !flappy.connected, 1000, 'stable link close')
// scheduleRetry 用 backoffMs 排本次重连，再把它翻倍留给下一次：稳定链路掉线先复位到
// 1000（本次等 ~1s），留下 2000。
if (flappy.backoffMs !== 2000) fail(`stable link drop must reset backoff, got ${flappy.backoffMs}`)
await until(() => flappy.connected, 3000, 'flappy reconnect')
for (const socket of relayState.sockets) socket.close() // 连上立刻掉线（不足稳定窗口）
await until(() => !flappy.connected, 1000, 'flappy link close')
if (flappy.backoffMs !== 4000) fail(`unstable drop must keep doubling backoff (no reset), got ${flappy.backoffMs}`)
flappy.stop()
step('backoff resets only after a stable link; flapping keeps doubling')

// 6e. 系统休眠：重连定时器被冻住后才触发（实测唤醒后退避卡在 30–45s，又等了 100s 才连上）
const sleeper = makeLink('sleeper')
sleeper.start()
await until(() => sleeper.connected, 2000, 'sleeper connect')
await delay(TIMINGS.stableLinkMs + 100)
for (const socket of relayState.sockets) socket.close()
await until(() => !sleeper.connected, 1000, 'sleeper link close') // 此刻已排好一次 ~1s 的重连
const realNow = Date.now.bind(Date)
Date.now = () => realNow() + 10 * 60_000 // 时钟整体前移 10 分钟：定时器到点时已经「迟到」
let wokeUp = false
try {
  await until(() => sleeper.connected, 4000, 'sleeper reconnect after wake')
  wokeUp = true
} finally { Date.now = realNow }
if (!wokeUp) fail('link must reconnect once the suspended retry timer fires')
if (!logs.some((line) => line.includes('检测到系统挂起'))) fail('a late retry timer must be reported as suspend')
// scheduleRetry 排本次 ~1s 后已把退避翻到 2000；唤醒分支要把它压回 1000，
// 这样唤醒后网络未就绪的失败重试是 1s/2s/4s，而不是从 30–45s 起步。
if (sleeper.backoffMs !== 1000) fail(`backoff must reset after suspend, got ${sleeper.backoffMs}`)
sleeper.stop()
step('wake from suspend: pending retry reconnects at once and backoff resets to 1s')

/* ── 7. 大帧与超限帧 ───────────────────────────────────────────── */
// 会话历史快照是一帧一条 stream item、宿主网关不分片：重对话打开时单帧可达十余 MiB
// （中转侧 maxPayload 看的是解压后大小）。这里从宿主链路直接发 wdata-text。
const hostTap = adaptSocket(hostWs)
const openVisitor = async () => {
  const opened = new Promise((resolve, reject) => {
    const listener = (data, isBinary) => {
      if (isBinary) return
      const frame = JSON.parse(String(data))
      if (frame.t !== 'wopen') return
      hostWs.off('message', listener)
      resolve(frame.id)
    }
    hostWs.on('message', listener)
    setTimeout(() => reject(new Error('wopen timeout')), 5000)
  })
  const socket = new WebSocket(`ws://127.0.0.1:${relayPort}/${code}/api/remote.mux`)
  socket.on('error', () => { /* 中转掐断拼接时的预期错误 */ })
  await new Promise((resolve, reject) => { socket.on('open', resolve); setTimeout(() => reject(new Error('mux timeout')), 5000) })
  return { socket, id: await opened }
}
const bigVisitor = await openVisitor()
const BIG_FRAME_BYTES = 12 * 1024 * 1024
const snapshot = JSON.stringify({ type: 'snapshot', records: Array.from({ length: 1300 }, (_, i) => ({ seq: i, text: 'x'.repeat(10 * 1024) })) })
if (snapshot.length < BIG_FRAME_BYTES) fail(`snapshot fixture too small: ${snapshot.length}`)
const bigReceived = new Promise((resolve, reject) => {
  bigVisitor.socket.once('message', (data, isBinary) => resolve(isBinary ? Buffer.from(data) : String(data)))
  setTimeout(() => reject(new Error('big frame timeout')), 15000)
})
hostTap.send({ t: 'wdata-text', id: bigVisitor.id, text: snapshot })
const bigText = await bigReceived
if (bigText !== snapshot) fail(`big mux frame corrupted: got ${bigText.length} chars, want ${snapshot.length}`)
step(`a ${(snapshot.length / 1048576).toFixed(1)} MiB history snapshot crosses the relay intact`)

// 超限：ws 抛 RangeError(Max payload size exceeded) 并以 1009 关闭；中转必须有 error 监听。
const logsBefore = logs.length
let hostCloseCode
hostWs.on('close', (code) => { hostCloseCode = code })
// 整帧预先铺在一块 Buffer 里直接发（`binary: false` 才是文本帧；数组会被 ws 拼成二进制帧），
// 测试进程不必再多备一份 64MiB 的字符串。
const oversizeHead = `{"t":"wdata-text","id":"${bigVisitor.id}","text":"`
const oversize = Buffer.alloc(64 * 1024 * 1024 + 4096 + oversizeHead.length + 2, 0x79) // 'y'
oversize.write(oversizeHead, 0, 'latin1')
oversize.write('"}', oversize.length - 2, 'latin1')
hostTap.raw.send(oversize, { compress: true, binary: false })
await until(() => logs.slice(logsBefore).some((line) => line.includes('宿主机链路异常（已隔离）')), 20000, 'oversized host frame isolated')
await until(() => hostCloseCode !== undefined, 5000, 'host link closed by relay')
if (hostCloseCode !== 1009) fail(`oversized frame must close the host link with 1009, got ${hostCloseCode}`)
await until(() => bigVisitor.socket.readyState === WebSocket.CLOSED, 5000, 'visitor splice closed with its host')
// 链路断开后：路由在宽限期内保留，文档导航请求回离线占位页而不是 404。
const offline = await fetch(`${base}/`, { redirect: 'manual', headers: { Accept: 'text/html,application/xhtml+xml' } })
const offlineHtml = await offline.text()
if (offline.status !== 200 || !offlineHtml.includes('宿主机暂时离线')) fail(`offline page expected while host link is down, got ${offline.status}`)
step('oversized frame closes only that host link (1009); relay process survives and serves the offline page')

// 宿主凭 token 重连：同一身份顶替旧路由，GUI 立刻恢复。
const hostWs2 = new WebSocket(`ws://127.0.0.1:${relayPort}${HOST_UPGRADE_PATH}`)
hostWs2.on('error', (error) => log('test', `reconnect ws error: ${error.message}`))
await new Promise((resolve, reject) => { hostWs2.on('open', resolve); setTimeout(() => reject(new Error('reconnect timeout')), 5000) })
hostWs2.send(JSON.stringify({ t: 'hello', v: 1, hostId: 'perf-host', code, token: hello.token, name: 'perf-host', dsh: 'test' }))
const rehello = await new Promise((resolve, reject) => {
  hostWs2.on('message', (data, isBinary) => { if (isBinary) return; const frame = JSON.parse(String(data)); if (frame.t === 'hello') resolve(frame) })
  setTimeout(() => reject(new Error('re-hello timeout')), 5000)
})
if (rehello.ok !== true) fail(`reconnect hello rejected: ${rehello.error}`)
if (core.hosts.get('perf-host')?.socket === undefined) fail('reconnected host must own a live socket again')
bridge.attach(adaptSocket(hostWs2))
const back = await fetch(`${base}/`, { redirect: 'manual' })
const backHtml = await back.text()
if (!backHtml.includes('__DSH_REMOTE_VISITOR__')) fail('GUI index must be served again after the host reconnects')
step('host reconnects with its token and the GUI is back')

/* ── 收尾 ─────────────────────────────────────────────────────── */
visitor.close()
hostWs.close()
hostWs2.close()
bridge.detach()
congestedBridge.detach()
core.detachAll()
relayServer.close()
origin.close()
originWss.close()
fakeRelay.close()
fakeWss.close()
console.log('PERF SMOKE OK — all checks passed')
process.exit(0)
