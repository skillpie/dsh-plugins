/**
 * 「远程设备」（客户端远程控制另一台 DSH）冒烟：不依赖 DSH 进程，真实 http + 进程内管道。
 *
 * A. 中转面（RelayCore + GuiBridge ⇄ 桩 origin）
 *   A1 内嵌模式文档（?embed=1&theme=…&title=…）：不摘地址栏、不注册 SW、带主题跟随脚本、
 *   A1b 内嵌主文档版本（信息端点回报；带对版本才长缓存，宿主升级后旧版本不再缓存）、
 *      去商标行样式（只藏商标、留住侧栏开关）、macOS 窗口红绿灯让位样式（按 <html> 上的 darwin 标记生效）、
 *      侧栏状态回报脚本（postMessage 回控制端，含 darwin 标记状态）、
 *      <title> 换成转义后的设备别名，其余字节原样
 *   A2 普通文档不变（摘码脚本 + SW 注册都在）
 *   A3 非文档请求带 embed 参数：查询串原样透传给宿主，不受影响
 *   A4 属主 API 经隧道一律 404（持码访客摸不到 regenerate / 设备表），宿主收不到请求
 *   A5 信息端点：在线 / HEAD 无 body / 离线 / 宿主注销后 404 / 猜码限速 429
 *   A6 桥接给回环请求打访客标记头（宿主侧据此拒绝属主 API）
 *   A7 probeRemote 对旧中转面（没有信息端点）按文档内容回落判断
 * B. 真实 index.js 端到端（宿主面）+ 另一个 RelayCore 充当「对方所在的中转站」
 *   B1 device-add：预检通过才入库，设备名取中转站报的宿主名，设为当前设备
 *   B2 非法码 / 不存在的码 / 本机的码 → 对应错误码
 *   B3 device-rename 起过别名后探测不覆盖；对方离线 → devices-probe 报 offline
 *   B4 device-remove / device-use；属主 API 带访客标记头 → 403
 *   B5 设备表落凭据记录，重启（重新 apply）后并回
 *
 * Run: node test/devices-smoke.mjs
 */
import http from 'node:http'
import { setTimeout as delay } from 'node:timers/promises'
import { RelayCore } from '../lib/relay-core.js'
import { GuiBridge } from '../lib/bridge.js'
import { createPipePair } from '../lib/pipe.js'
import { generateCode } from '../lib/protocol.js'
import { probeRemote, parseCodeInput } from '../lib/devices.js'
import plugin from '../lib/index.js'

const logs = []
const log = (kind, text) => logs.push(`[${kind}] ${text}`)
const fail = (message) => {
  console.error('FAIL:', message)
  console.error(logs.join('\n'))
  process.exit(1)
}
const step = (name) => console.log(`  ✓ ${name}`)
const check = (condition, message) => { if (!condition) fail(message) }
const listen = (server) => new Promise((resolve) => { server.listen(0, '127.0.0.1', () => resolve(server.address().port)) })
const INDEX = '<!doctype html><html lang="en">\n  <head><base href="./"><meta charset="utf-8" /><title>DeepSeek Harness</title></head>\n  <body>\n    <div id="root"></div>\n  </body>\n</html>\n'

/* ── 桩 origin：代替宿主真实 web 服务 ─────────────────────────────────── */
const originHits = []
const origin = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://origin')
  originHits.push({ method: req.method, path: url.pathname, url: req.url })
  if (url.pathname === '/') {
    // 铸 cookie 的那次请求带 token（见 GuiBridge.ensureSession 的 authenticatedUrl）。
    const headers = { 'content-type': 'text/html; charset=utf-8' }
    if (url.searchParams.get('token') === 't0k') headers['set-cookie'] = 'dshsession=sig.abc.def; Path=/'
    res.writeHead(200, headers)
    res.end(globalThis.__originIndexOverride ?? INDEX)
    return
  }
  if (url.pathname === '/echo') {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ url: req.url, headers: req.headers }))
    return
  }
  res.writeHead(404).end('nope')
})
origin.on('error', () => {})
const originPort = await listen(origin)
const originBase = `http://127.0.0.1:${originPort}`

const relay = await (async () => {
  const routes = new Map()
  const server = http.createServer((req, res) => {
    const handler = routes.get(`prefix:/${req.url.split('?')[0].split('/')[1]}`)
    if (!handler) { res.writeHead(404).end('no route'); return }
    try { void handler(req, res) } catch { try { res.destroy() } catch { /* gone */ } }
  })
  const webServer = {
    register(route) { routes.set(`prefix:${route.path}`, route.handler); return () => routes.delete(`prefix:${route.path}`) },
    registerUpgrade() { return () => {} },
  }
  const core = new RelayCore({ webServer, log, maxVisitorsPerHost: 4 })
  const port = await listen(server)
  return { core, server, port, base: `http://127.0.0.1:${port}`, close: () => new Promise((resolve) => { core.detachAll(); server.close(resolve) }) }
})()

const code = generateCode()
const [hostEnd, relayEnd] = createPipePair()
relay.core.acceptHostSocket(relayEnd)
const bridge = new GuiBridge({
  services: {
    webServer: () => ({ getOrigin: () => originBase }),
    connection: () => ({ authenticatedUrl: (url) => url + '?token=t0k' }),
  },
  log,
})
hostEnd.send({ t: 'hello', v: 1, hostId: 'remote-pc', code, token: '', name: 'remote-pc', dsh: 'test' })
bridge.attach(hostEnd)
await delay(150)
const base = `${relay.base}/${code}`

/* ── A1 内嵌模式文档 ─────────────────────────────────────────────────── */
{
  const title = '<b>主机&</b>'
  const res = await fetch(`${base}/?embed=1&theme=dark&title=${encodeURIComponent(title)}`)
  const html = await res.text()
  check(res.status === 200 && /text\/html/.test(res.headers.get('content-type') ?? ''), `embed document: ${res.status}`)
  check(html.includes('__DSH_REMOTE_VISITOR__'), 'embed: visitor shim missing')
  check(!html.includes('__DSH_REMOTE_CONCEAL__'), 'embed: must not strip the code from the address bar')
  check(!html.includes('dsh-remote-relay-sw.js'), 'embed: must not register the restore worker')
  check(html.includes('/* dsh-remote-relay embed */') && html.includes('var W="dark"') && html.includes("data-ds-dark-theme"), 'embed: theme-follow script missing')
  // 商标行收紧到 36px：商标保留（用户要在内嵌视图里看得出是 DSH），侧栏开关留住；收起成图标栏的那条规则不被覆盖。
  check(html.includes('/* dsh-remote-relay embed:brandless */')
    && html.includes(':not([class*="collapsed"])>[class*="logoRow"]{height:36px!important'), 'embed: compact brand-row style missing')
  check(!html.includes('[class*="brand"]{display:none'), 'embed: the brand mark must stay visible')
  // 红绿灯让位样式：只在控制端打上 darwin 标记时生效（选择器以 html[data-dsh-remote-relay-darwin] 开头）。
  check(html.includes('/* dsh-remote-relay embed:darwin-strip */')
    && html.includes('html[data-dsh-remote-relay-darwin] div[class*="root"]>[class*="logoRow"]{margin-top:44px!important;height:36px!important'), 'embed: darwin traffic-light strip style missing')
  // 状态回报脚本：只发给自己所在的中转站 origin（控制端校验 source/origin 后才采信）。
  check(html.includes('/* dsh-remote-relay embed:state */') && html.includes('parent.postMessage({source:"dsh-remote-relay-embed",type:"state",brandless:true')
    && html.includes('},location.origin)') && !html.includes('postMessage({source:"dsh-remote-relay-embed",type:"state",brandless:true,sidebarCollapsed:c===1},"*")')
    && html.includes('getAttribute("data-dsh-remote-relay-darwin")==="1"') && html.includes('darwin:tl,newSessionY:ny,newSessionX:nx},location.origin)'), 'embed: state script missing, untargeted, or not reporting the darwin marker / new-session geometry')
  // 尖括号直接丢弃（别名里没有正当用途），& 转义：写进 <title> 的文本不可能带出标签。
  check(html.includes('<title>b主机&amp;/b</title>'), 'embed: <title> must be the sanitized device alias')
  check(!html.includes('<title>DeepSeek Harness</title>'), 'embed: original <title> must be replaced')
  // 注入点仍在 <base> 之后；文档其余字节原样。
  const at = html.indexOf('<base href="./">')
  check(at > 0 && html.slice(at + '<base href="./">'.length).startsWith('<script>'), 'embed: scripts must follow <base>')
  check(html.trimEnd().endsWith('<div id="root"></div>\n  </body>\n</html>'), 'embed: document body must be byte-identical')
  step('A1 embed document: no conceal, no service worker, theme follows, title replaced')
}
  /* ── A1b 内嵌主文档的版本与长缓存 ────────────────────────────────
   * 版本 = 宿主发来到 </head> 为止那段的 sha1（前 12 位）。带对版本的请求才长缓存；
   * 对不上/没带 → 不缓存。带版本的请求不写 <title>/初始主题（它们按请求变化，不能进缓存）。 */
  {
    const info1 = await (await fetch(`${base}/dsh-remote-relay-info`)).json()
    // A1 已经取过一次内嵌文档，版本此时已知（中转面在发出正文时记下）。它与宿主 <head> 的 sha1 一致。
    check(info1.ok === true && typeof info1.doc === 'string', 'A1b: info endpoint reports the document version')
    const headOf = (doc) => { const m = /<\/head[^>]*>/i.exec(doc); return Buffer.from(m ? doc.slice(0, m.index + m[0].length) : doc, 'latin1') }
    const { createHash } = await import('node:crypto')
    const expectV = createHash('sha1').update(headOf(INDEX)).digest('hex').slice(0, 12)
    // (a) 没带版本：不缓存；<title>/主题照旧按请求注入（兼容旧控制端）。
    const plain = await fetch(`${base}/?embed=1&theme=dark&title=Plain`)
    check((plain.headers.get('cache-control') ?? '') !== 'public, max-age=31536000, immutable', 'A1b: request without v must not be long-cached')
    const plainHtml = await plain.text()
    check(plainHtml.includes('<title>Plain</title>') && plainHtml.includes('var W="dark"'), 'A1b: request without v keeps per-request title/theme')
    // (b) 版本此时已记下，信息端点回报。
    const info2 = await (await fetch(`${base}/dsh-remote-relay-info`)).json()
    const v = info2.doc
    check(v === expectV, `A1b: version = sha1 of the host's raw <head> (expected ${expectV}, got ${v})`)
    // (c) 版本对得上：长缓存；<title>/初始主题不进文档；访客脚本照常注入。
    const hit = await fetch(`${base}/?embed=1&theme=dark&title=Office&v=${v}`)
    const hitHtml = await hit.text()
    check(hit.headers.get('cache-control') === 'public, max-age=31536000, immutable', 'A1b: matching v → one-year immutable cache')
    check(!hitHtml.includes('<title>Office</title>') && !hitHtml.includes('var W="dark"'), 'A1b: versioned request must not bake title/theme into the cached bytes')
    check(hitHtml.includes('__DSH_REMOTE_VISITOR__') && hitHtml.includes('/* dsh-remote-relay embed:brandless */') && hitHtml.includes('/* dsh-remote-relay embed:state */'), 'A1b: versioned request still gets the visitor shim, brandless style and state reporter (only the theme script is omitted)')
    // (d) 版本对不上（宿主已升级、控制端还拿旧版本）：绝不长缓存——否则浏览器会把旧页面钉死。
    const stale = await fetch(`${base}/?embed=1&v=000000000000`)
    check((stale.headers.get('cache-control') ?? '') !== 'public, max-age=31536000, immutable', 'A1b: stale v must not be long-cached')
    await stale.text()
    // (e) 非法版本串：当作没带，不缓存。
    const bad = await fetch(`${base}/?embed=1&v=zzz`)
    check((bad.headers.get('cache-control') ?? '') !== 'public, max-age=31536000, immutable', 'A1b: malformed v must not be long-cached')
    await bad.text()
    // (f) 版本只看 </head>：宿主升级（换掉带版本号的脚本引用）→ 版本变。
    const vBefore = v
    globalThis.__originIndexOverride = INDEX.replace('<title>DeepSeek Harness</title>', '<title>DeepSeek Harness</title><script src="./assets/index-NEWHASH99.js"></script>')
    const upgraded = await fetch(`${base}/?embed=1&v=${vBefore}`)     // 控制端仍用旧版本
    check((upgraded.headers.get('cache-control') ?? '') !== 'public, max-age=31536000, immutable', 'A1b: after a host upgrade the old v is no longer cached')
    await upgraded.text()
    const info3 = await (await fetch(`${base}/dsh-remote-relay-info`)).json()
    check(typeof info3.doc === 'string' && info3.doc !== vBefore, `A1b: a host upgrade changes the document version (${vBefore} → ${info3.doc})`)
    const fresh = await fetch(`${base}/?embed=1&v=${info3.doc}`)
    check(fresh.headers.get('cache-control') === 'public, max-age=31536000, immutable', 'A1b: the new v is long-cached')
    check((await fresh.text()).includes('index-NEWHASH99.js'), 'A1b: the new v serves the upgraded document')
    globalThis.__originIndexOverride = undefined
    // (g) <head> 之后的正文变化不影响版本（版本只覆盖带版本号引用所在的 <head>）。
    step('A1b embed document versioning: long cache only on a matching v, never after a host upgrade')
  }

/* ── A2 普通文档不变 ─────────────────────────────────────────────────── */
{
  const res = await fetch(`${base}/`)
  const html = await res.text()
  // SW 地址里的码是运行时拼接的（'?code='+C），文档里只有前半截。
  check(html.includes('__DSH_REMOTE_CONCEAL__') && html.includes('/dsh-remote-relay-sw.js?code='), 'plain document must keep conceal + service worker')
  check(!html.includes('/* dsh-remote-relay embed') && html.includes('<title>DeepSeek Harness</title>'), 'plain document must not be touched by embed mode')
  step('A2 plain document unchanged (conceal + service worker)')
}

/* ── A3 非文档请求带 embed 参数 ──────────────────────────────────────── */
{
  originHits.length = 0
  const res = await fetch(`${base}/echo?embed=1&theme=dark`)
  const echo = await res.json()
  check(echo.url === '/echo?embed=1&theme=dark', `embed param must pass through to the host, got ${echo.url}`)
  check(!res.headers.get('content-type')?.includes('text/html'), 'non-document response must stay untouched')
  step('A3 embed params on non-document requests pass through untouched')
}

/* ── A4 属主 API 经隧道 404 ──────────────────────────────────────────── */
{
  for (const [method, path] of [['POST', '/dsh-remote-relay/api'], ['GET', '/dsh-remote-relay/api'], ['POST', '/dsh-remote-relay/api/x'], ['POST', '/dsh-remote-relay/api?action=status']]) {
    originHits.length = 0
    const res = await fetch(`${base}${path}`, { method, headers: { 'content-type': 'application/json' }, body: method === 'POST' ? '{"action":"regenerate"}' : undefined })
    const body = await res.json()
    check(res.status === 404 && body.ok === false, `${method} ${path} through the tunnel must be 404, got ${res.status}`)
    check(originHits.length === 0, `${method} ${path} must never reach the host`)
  }
  // 宿主自己的其它路由不受影响。
  const echo = await (await fetch(`${base}/echo?x=1`)).json()
  check(echo.url === '/echo?x=1', 'other host routes must still be proxied')
  step('A4 owner API is 404 through the tunnel; other routes unaffected')
}

/* ── A5 信息端点 ─────────────────────────────────────────────────────── */
{
  const info = await (await fetch(`${base}/dsh-remote-relay-info`)).json()
  check(info.ok === true && info.online === true && info.gui === true && info.name === 'remote-pc', `info endpoint: ${JSON.stringify(info)}`)
  const head = await fetch(`${base}/dsh-remote-relay-info`, { method: 'HEAD' })
  check(head.status === 200 && (await head.text()) === '' && head.headers.get('cache-control') === 'no-store', 'HEAD on the info endpoint must be body-less and no-store')
  check((await fetch(`${base}/dsh-remote-relay-info`, { method: 'POST' })).status === 404, 'only GET/HEAD on the info endpoint')
  // 文档版本：A1/A1b 已经取过内嵌文档，信息端点此时一定回报一个 12 位十六进制的版本。
  // 必须在 hostEnd.close() 之前验：离线后的探测结果不带版本（见下面的 offline 检查）。
  check(typeof info.doc === 'string' && /^[a-f0-9]{12}$/.test(info.doc), `info endpoint reports the document version, got ${JSON.stringify(info.doc)}`)
  // probeRemote 把版本带到探测结果上（在线设备才有）。
  const probed = await probeRemote(relay.base, { code })
  check(probed.state === 'online' && probed.doc === info.doc, `probeRemote carries the document version, got ${JSON.stringify(probed)}`)
  hostEnd.close()
  await delay(120)
  const offline = await (await fetch(`${base}/dsh-remote-relay-info`)).json()
  check(offline.ok === true && offline.online === false && offline.name === 'remote-pc', `info while offline: ${JSON.stringify(offline)}`)
  // 猜码限速：同一来源 IP 一个窗口内超过上限 → 429
  let limited = 0
  for (let i = 0; i < 124; i++) { if ((await fetch(`${base}/dsh-remote-relay-info`)).status === 429) limited++ }
  check(limited >= 1, 'info endpoint must rate-limit a probing source IP')
  relay.core.removeHost('remote-pc', 'test')
  check((await fetch(`${base}/dsh-remote-relay-info`)).status === 404, 'unregistered code → info endpoint gone')
  check((await fetch(`${base}/`)).status === 404, 'unregistered code → route gone')
  step('A5 info endpoint: online / HEAD / offline / 429 / gone after unregister')
}

/* ── A6 访客标记头 ───────────────────────────────────────────────────── */
{
  // 重新登记一台宿主，经隧道打一次回环请求。
  const code2 = generateCode()
  const [host2, relay2] = createPipePair()
  relay.core.acceptHostSocket(relay2)
  bridge.attach(host2)
  host2.send({ t: 'hello', v: 1, hostId: 'marker-host', code: code2, token: '', name: 'marker-host', dsh: 'test' })
  await delay(150)
  const echo = await (await fetch(`${relay.base}/${code2}/echo`)).json()
  check(echo.headers['x-dsh-remote-relay-visitor'] === '1', 'bridge must mark tunneled loopback requests')
  check(echo.headers.cookie === 'dshsession=sig.abc.def', 'bridge still injects the owner cookie (fixture origin issues it on / only when token present)')
  host2.close()
  await delay(120)
  step('A6 bridge marks tunneled requests with the visitor header')
}
await relay.close()
bridge.detach()
origin.close()

/* ── A7 probeRemote 对旧中转面 ───────────────────────────────────────── */
{
  check(parseCodeInput('https://dsh.skillpie.cn/1234 5678/?x').code === undefined && parseCodeInput('12345678').code === '12345678', 'parseCodeInput basics')
  const legacy = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://legacy')
    if (url.pathname.endsWith('/dsh-remote-relay-info')) { res.writeHead(404).end('nope'); return }
    // 旧中转面：离线页 / 「只有看板」页由中转面自己产出；活码透传宿主文档（带访客 shim）。
    const page = url.pathname.startsWith('/11111111/') ? '<script>window.__DSH_REMOTE_VISITOR__=true</script>'
      : url.pathname.startsWith('/22222222/') ? '宿主机暂时离线'
        : url.pathname.startsWith('/33333333/') ? 'Only shared pages live under this address.' : null
    if (page === null) { res.writeHead(404).end('not found'); return }
    res.writeHead(200, { 'content-type': 'text/html' })
    res.end(page)
  })
  const legacyPort = await listen(legacy)
  const legacyUrl = `http://127.0.0.1:${legacyPort}`
  const states = {}
  for (const c of ['11111111', '22222222', '33333333', '44444444']) states[c] = (await probeRemote(legacyUrl, { code: c })).state
  check(states['11111111'] === 'online' && states['22222222'] === 'offline' && states['33333333'] === 'nogui' && states['44444444'] === 'unknown', `legacy fallback: ${JSON.stringify(states)}`)
  const dead = await probeRemote('http://127.0.0.1:1', { code: '11111111' })
  check(dead.state === 'unreachable' && dead.error, 'unreachable relay must be reported, not thrown')
  legacy.close()
  step('A7 probeRemote falls back to document markers on a legacy relay')
}

/* ── B. 真实 index.js 端到端 ─────────────────────────────────────────── */
// 「对方所在的中转站」：另一个 RelayCore，里面登记着一台叫 remote-pc 的宿主机。
const peerRelay = await (async () => {
  const routes = new Map()
  const server = http.createServer((req, res) => {
    const handler = routes.get(`prefix:/${req.url.split('?')[0].split('/')[1]}`)
    if (!handler) { res.writeHead(404).end('no route'); return }
    try { void handler(req, res) } catch { try { res.destroy() } catch { /* gone */ } }
  })
  const core = new RelayCore({ webServer: { register(route) { routes.set(`prefix:${route.path}`, route.handler); return () => routes.delete(`prefix:${route.path}`) }, registerUpgrade() { return () => {} } }, log })
  const port = await listen(server)
  return { core, server, port, url: `http://127.0.0.1:${port}`, close: () => new Promise((resolve) => { core.detachAll(); server.close(resolve) }) }
})()
const remoteCode = generateCode()
const [peerHost, peerRelayEnd] = createPipePair()
peerRelay.core.acceptHostSocket(peerRelayEnd)
peerHost.send({ t: 'hello', v: 1, hostId: 'remote-pc', code: remoteCode, token: '', name: 'remote-pc', dsh: 'test' })
await delay(120)

// 桩凭据（语义按 @deepseek-ai/dsh-credentials）+ 桩 webServer/ctx（同 persist-smoke）。
function makeCredentialsStore() {
  const records = new Map()
  return {
    records,
    async readRecord(key) { return records.get(key) },
    async modifyRecord(key, mutator) { const next = await mutator(records.get(key)); records.set(key, next); return next },
  }
}
function makeCtx(services) {
  const effects = []
  const ctx = {
    get(key) { return services[key] },
    provide(key, value) { services[key] = value },
    inject(deps, cb) { if ((deps ?? []).some((d) => services[d] === undefined)) return; cb(ctx) },
    effect(setup) { let dispose; try { dispose = setup() } catch { return } if (typeof dispose === 'function') effects.push(dispose) },
  }
  for (const key of Object.keys(services)) Object.defineProperty(ctx, key, { get: () => services[key], configurable: true })
  return { ctx, dispose: () => { for (const dispose of effects.splice(0).reverse()) { try { dispose() } catch { /* best-effort */ } } } }
}
async function boot(credentials) {
  const routes = new Map()
  const services = {
    credentials,
    webServer: {
      register(route) { routes.set(route.kind === 'prefix' ? `prefix:${route.path}` : route.path, route.handler); return () => {} },
      registerUpgrade() { return () => {} },
      getOrigin: () => 'http://127.0.0.1:1',
    },
  }
  const { ctx, dispose } = makeCtx(services)
  plugin.apply(ctx, { relayUrl: peerRelay.url })
  for (let i = 0; i < 100 && !routes.get('/dsh-remote-relay/api'); i++) await delay(25)
  const api = routes.get('/dsh-remote-relay/api')
  check(api, 'owner API not mounted')
  const server = http.createServer((req, res) => { void api(req, res) })
  const port = await listen(server)
  const origin = `http://127.0.0.1:${port}`
  const call = async (action, extra = {}, headers = {}) => {
    const res = await fetch(`${origin}/dsh-remote-relay/api`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ action, ...extra }) })
    return { status: res.status, body: await res.json() }
  }
  return {
    call,
    status: async () => (await call('status')).body.status,
    close: async () => { dispose(); await new Promise((resolve) => server.close(resolve)) },
  }
}

const store = makeCredentialsStore()
const devicesRecord = () => store.records.get('dsh-remote-relay/devices')?.payload
let app = await boot(store)
let status = await app.status()
check(Array.isArray(status.devices) && status.devices.length === 0 && status.activeCode === '' && status.relayOrigin === peerRelay.url, 'fresh install: no devices')
check(status.enabled === false, 'controlling another machine must not require this machine to be shared')

/* B1 */
const added = await app.call('device-add', { input: `${peerRelay.url}/${remoteCode}/` })
check(added.body.ok === true, `device-add failed: ${JSON.stringify(added.body)}`)
check(added.body.device?.code === remoteCode && added.body.device?.name === 'remote-pc' && added.body.device?.named === false, `device name must come from the relay: ${JSON.stringify(added.body.device)}`)
check(added.body.probe?.state === 'online', 'probe must report online')
status = await app.status()
check(status.activeCode === remoteCode && status.devices.length === 1 && status.devices[0].name === 'remote-pc', 'added device must become active')
// 裸码 / 分组码同样可加（已存在 → 更新，不重复）
check((await app.call('device-add', { input: remoteCode.slice(0, 4) + ' ' + remoteCode.slice(4) })).body.ok === true, 'grouped code must parse')
status = await app.status()
check(status.devices.length === 1, 're-adding a known code must not duplicate it')
step('B1 device-add: pre-checked, named by the relay, set active')

/* B2 */
check((await app.call('device-add', { input: 'abc' })).body.error === 'device-invalid-code', 'invalid code error')
check((await app.call('device-add', { input: '99999999' })).body.error === 'device-not-found', 'unknown code error')
check((await app.call('device-add', { input: String(status.code) })).body.error === 'device-self-code', 'own code must be refused')
step('B2 invalid / unknown / own code are refused with distinct reasons')

/* B3 */
const renamed = await app.call('device-rename', { code: remoteCode, name: '  办公室  台式机 ' })
check(renamed.body.ok === true && renamed.body.device.name === '办公室 台式机' && renamed.body.device.named === true, `rename: ${JSON.stringify(renamed.body)}`)
const probed = await app.call('devices-probe')
check(probed.body.ok === true && probed.body.probes[0]?.code === remoteCode && probed.body.probes[0]?.state === 'online', `probe: ${JSON.stringify(probed.body)}`)
check(probed.body.devices[0].name === '办公室 台式机', 'a user-set alias must survive probing')
peerHost.close()
await delay(120)
const offlineProbe = await app.call('devices-probe')
check(offlineProbe.body.probes[0]?.state === 'offline', `peer offline must be reported: ${JSON.stringify(offlineProbe.body.probes)}`)
step('B3 alias survives probing; peer going offline is detected')

/* B4 */
check((await app.call('device-use', { code: '12345678' })).body.error === 'device-not-found', 'device-use on a missing device')
const marked = await app.call('status', {}, { 'x-dsh-remote-relay-visitor': '1' })
check(marked.status === 403 && marked.body.ok === false, `owner API must refuse tunneled requests: ${marked.status}`)
check((await app.call('status')).status === 200, 'owner API still answers the local GUI')
step('B4 owner API refuses requests that arrived through the tunnel')

/* B5 */
await delay(700)
check(devicesRecord()?.devices?.[0]?.name === '办公室 台式机' && devicesRecord()?.active === remoteCode, `devices must persist to the credentials record: ${JSON.stringify(devicesRecord())}`)
await app.close()
app = await boot(store)
status = await app.status()
check(status.devices.length === 1 && status.devices[0].name === '办公室 台式机' && status.activeCode === remoteCode, 'devices must come back after a restart')
check((await app.call('device-remove', { code: remoteCode })).body.removed === true, 'device-remove')
status = await app.status()
check(status.devices.length === 0 && status.activeCode === '', 'removed device is gone and no device is active')
await delay(700)
check(devicesRecord()?.devices?.length === 0, 'removal must persist')
step('B5 device list persists across restarts; removal persists')
await app.close()
await peerRelay.close()

console.log('DEVICES SMOKE OK — all checks passed')
process.exit(0)
