/**
 * 公网分享：分享记录、分享路由（真实 http 服务器）、公网网关（`publicMount` 服务替身）、助手工具。
 *
 * 这段路由是直接对外的，所以用例重点看三件事：
 * - 凭 token 只能拿到这一张图：响应里不出现文件路径、别的图、原始报错；
 * - SVG 永远按「图片」给出：带了脚本也不执行，直接打开 SVG 地址时被响应头关进沙箱；
 * - 撤销 / 移除图后链接立刻失效；网关重启后总览会把挂载补回来。
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, rm, unlink, writeFile } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineTool } from '@deepseek-ai/dsh-tools'
import plugin, { API_ROUTE } from '../lib/index.js'
import { GATEWAY_SERVICE, SHARE_ROUTE_PREFIX, ShareStore, contentDisposition, createShareHandler, parseSharePath, renderSharePage } from '../lib/share.js'
import { createDrawService, dispatch } from '../lib/service.js'
import { buildToolDefinitions } from '../lib/tools.js'

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200" viewBox="0 0 400 200"><title>订单履约</title><rect width="400" height="200"/></svg>'
const OTHER_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><title>另一张图</title><circle r="4" cx="5" cy="5"/></svg>'
const RISKY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><title>带脚本</title><script>alert(1)</script><rect width="10" height="10"/></svg>'

async function workspace() {
  const dir = await mkdtemp(join(tmpdir(), 'vibedraw-share-'))
  return { dir, cleanup: () => rm(dir, { recursive: true, force: true }) }
}

/** 公网网关（`publicMount` 服务替身）：记录调用，mount 幂等，状态可改（模拟链路稍后才上线）。 */
function fakeGateway({ state = 'online' } = {}) {
  const mounts = new Map()
  const calls = []
  const link = { state, mounts, calls }
  // 网关每次都按当下的链路状态给出视图（真实实现也是这样：挂载后状态会从 offline 变成 online）
  const view = (input) => {
    const online = link.state === 'online'
    return {
      key: input.key,
      prefix: input.prefix,
      label: input.label,
      slug: input.label,
      token: 'M'.repeat(24),
      url: online ? `https://relay.example/12345678/${encodeURIComponent(input.label || '')}/` : '',
      localUrl: `http://127.0.0.1:63000/s/${'M'.repeat(24)}/`,
      state: online ? 'online' : 'offline',
      reason: online ? '' : 'awaiting ack',
    }
  }
  link.mount = (input) => {
    calls.push(['mount', input])
    mounts.set(input.key, input)
    return view(input)
  }
  link.unmount = (key) => {
    calls.push(['unmount', key])
    return mounts.delete(key)
  }
  link.status = (key) => {
    const input = mounts.get(key)
    return input ? view(input) : undefined
  }
  return link
}

/** Cordis 上下文替身：依赖到齐才触发 inject 回调，并记录注册结果。 */
function createContext({ provided = {}, services = {} } = {}) {
  const cleanups = []
  const routes = new Map()
  const child = {
    effect(fn) {
      const dispose = fn()
      const run = typeof dispose === 'function' ? dispose : () => {}
      cleanups.push(run)
      return run
    },
    webServer: {
      register(route) {
        const key = `${route.kind} ${route.path}`
        routes.set(key, route)
        return () => routes.delete(key)
      },
      getOrigin: () => services.webServer.origin ?? '',
    },
    tools: { register: () => () => {} },
    skills: { register: () => () => {} },
  }
  const ctx = {
    get: (name) => (Object.hasOwn(provided, name) ? provided[name] : services[name]),
    effect: (fn) => child.effect(fn),
    inject(names, callback) {
      if (names.every((name) => Object.hasOwn(services, name))) callback(child)
      return child
    },
    dispose() {
      for (const run of cleanups.reverse()) run()
    },
  }
  services.webServer ??= {}
  Object.assign(services.webServer, child.webServer)
  return { ctx, routes }
}

/** 真实 http 服务器：exact → 最长前缀（与宿主 webServer 的匹配顺序一致）。 */
async function serveAll(routes) {
  const exact = new Map()
  const prefixes = []
  for (const route of routes.values()) {
    if (route.kind === 'exact') exact.set(route.path, route)
    else prefixes.push(route)
  }
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://stub').pathname
    const route =
      exact.get(path) ??
      prefixes.filter((item) => path === item.path || path.startsWith(`${item.path}/`)).sort((a, b) => b.path.length - a.path.length)[0]
    if (!route) {
      res.writeHead(404, { 'Content-Type': 'text/plain' })
      res.end('not found')
      return
    }
    Promise.resolve()
      .then(() => route.handler(req, res))
      .catch((error) => {
        if (!res.headersSent) res.writeHead(500)
        res.end(`handler crashed: ${error?.stack ?? error}`)
      })
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections?.()
        server.close(resolve)
      }),
  }
}

/**
 * 起一套完整的插件：plugin.apply + 真实 http 服务器，并收录一张图。
 * 所有操作都走插件自己的 HTTP API，共用同一个服务实例与存储。
 */
async function setup({ gateway = null } = {}) {
  // 这组用例关心的是分享，不是预置：关掉预置示例图
  const previous = process.env.DSH_VIBEDRAW_NO_SAMPLES
  process.env.DSH_VIBEDRAW_NO_SAMPLES = '1'
  const ws = await workspace()
  const svgPath = join(ws.dir, 'diagrams', '订单履约流程图.svg')
  await mkdir(join(ws.dir, 'diagrams'), { recursive: true })
  await writeFile(svgPath, SVG, 'utf8')
  const services = { webServer: {}, skills: {}, tools: {}, sessions: { get: () => ({ header: { cwd: ws.dir } }) } }
  if (gateway) services[GATEWAY_SERVICE] = gateway
  const harness = createContext({ provided: { dshHomePath: ws.dir }, services })
  plugin.apply(harness.ctx)
  const http = await serveAll(harness.routes)
  services.webServer.origin = http.url
  const api = async (body) => {
    const response = await fetch(http.url + API_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    return response.json()
  }
  return {
    ws,
    http,
    api,
    svgPath,
    services,
    cleanup: async () => {
      await http.close()
      harness.ctx.dispose()
      await ws.cleanup()
      if (previous === undefined) delete process.env.DSH_VIBEDRAW_NO_SAMPLES
      else process.env.DSH_VIBEDRAW_NO_SAMPLES = previous
    },
  }
}

test('ShareStore：创建 / 更新 / 访问计数 / 持久化；token 不可猜且格式固定', async (t) => {
  const ws = await workspace()
  t.after(ws.cleanup)
  const store = new ShareStore({ dir: ws.dir })
  assert.deepEqual(store.snapshot().shares, [])

  const share = await store.create({ drawingId: 'd1', name: '  订单 履约  ', kind: ' 流程图 ' })
  assert.match(share.token, /^[A-Za-z0-9_-]{24}$/, '24 字符、144 位随机')
  assert.equal(share.name, '订单 履约')
  assert.equal(share.kind, '流程图')
  assert.equal(share.hits, 0)
  assert.equal(share.lastAccessAt, null)
  const other = await store.create({ drawingId: 'd2' })
  assert.notEqual(other.token, share.token)
  assert.equal(other.name, '绘图', '没给名称时的回落')
  assert.equal(other.kind, null)

  assert.deepEqual(store.listByDrawing('d1').map((item) => item.id), [share.id])
  assert.equal(store.getByToken('nope'), null)
  assert.equal(store.getByToken('x'.repeat(24)), null)

  const updated = await store.update(share.id, { name: '履约流程', kind: null })
  assert.equal(updated.name, '履约流程')
  assert.equal(updated.kind, null)
  assert.equal(await store.update('nope', { name: 'x' }), null)

  store.touch(share.id)
  store.touch(share.id)
  assert.equal(store.get(share.id).hits, 2, '访问计数先记在内存')
  await store.flush()
  const persisted = JSON.parse(await readFile(join(ws.dir, 'shares.json'), 'utf8'))
  assert.equal(persisted.version, 1)
  assert.equal(persisted.shares.length, 2)
  assert.equal(persisted.shares.find((item) => item.id === share.id).hits, 2)

  const reopened = new ShareStore({ dir: ws.dir })
  await reopened.ready()
  assert.equal(reopened.get(share.id).name, '履约流程')
  assert.equal(reopened.getByToken(share.token).hits, 2)

  assert.equal(await reopened.remove('nope'), null)
  await reopened.remove(share.id)
  assert.equal(reopened.get(share.id), null)
  assert.equal(reopened.snapshot().shares.length, 1)

  // 坏记录读盘时丢弃；文件损坏从空开始
  await writeFile(join(ws.dir, 'shares.json'), '{broken', 'utf8')
  assert.deepEqual((await new ShareStore({ dir: ws.dir }).ready()).snapshot().shares, [])
  await writeFile(
    join(ws.dir, 'shares.json'),
    JSON.stringify({
      shares: [
        { id: 'ok', token: 'a'.repeat(24), drawingId: 'd1', name: '<script>', hits: 'x' },
        { id: 'bad' },
        { id: 'dup-token', token: 'a'.repeat(24), drawingId: 'd2' },
        null,
      ],
    }),
    'utf8',
  )
  const cleaned = new ShareStore({ dir: ws.dir })
  await cleaned.ready()
  assert.deepEqual(cleaned.snapshot().shares, [{ id: 'ok', token: 'a'.repeat(24), drawingId: 'd1', name: '<script>', kind: null, createdAt: cleaned.get('ok').createdAt, lastAccessAt: null, hits: 0 }])
})

test('parseSharePath：只认 <token>、<token>/、<token>/drawing.svg、<token>/download', () => {
  const token = 'a'.repeat(24)
  assert.deepEqual(parseSharePath(`${SHARE_ROUTE_PREFIX}/${token}`), { token, view: '' })
  assert.deepEqual(parseSharePath(`${SHARE_ROUTE_PREFIX}/${token}/`), { token, view: '' })
  assert.deepEqual(parseSharePath(`${SHARE_ROUTE_PREFIX}/${token}/drawing.svg`), { token, view: 'drawing.svg' })
  assert.deepEqual(parseSharePath(`${SHARE_ROUTE_PREFIX}/${token}/download`), { token, view: 'download' })
  assert.equal(parseSharePath(`${SHARE_ROUTE_PREFIX}/${token}/doc`), null)
  assert.equal(parseSharePath(`${SHARE_ROUTE_PREFIX}/${token}/drawing.svg/x`), null)
  assert.equal(parseSharePath(`${SHARE_ROUTE_PREFIX}/${token}/../api`), null)
  assert.equal(parseSharePath(`${SHARE_ROUTE_PREFIX}/not-a-token`), null)
  assert.equal(parseSharePath(`${SHARE_ROUTE_PREFIX}`), null)
  assert.equal(parseSharePath(`/dsh-vibedraw/api`), null)
  assert.equal(parseSharePath(undefined), null)
})

test('分享页与下载头：名称里的 HTML 会被转义；中文名在下载头里有 ASCII 回退', () => {
  const page = renderSharePage({ name: '<script>alert(1)</script>', kind: '流程<img>', width: 1200, height: 520 })
  assert.doesNotMatch(page, /<script>alert\(1\)/, '名称里的脚本不会原样进页面')
  assert.match(page, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/)
  assert.doesNotMatch(page, /<img>/)
  assert.match(page, /width: min\(100%, 1200px\)/, '画板按图的固有尺寸铺')
  assert.match(page, /流程&lt;img&gt; · 1200 × 520/)
  assert.match(page, /<a id="download" class="button" href="download" download="[^"]*">下载 SVG<\/a>/)
  assert.doesNotMatch(page, /download="[^"<>]*[<>]/, 'download 属性里的名称也是转义过的')
  assert.match(page, /<meta name="robots" content="noindex, nofollow">/)
  assert.match(page, /\(\(\) => \{|function \(/, '序列化后的脚本是合法 JS')

  const notice = renderSharePage({ name: '', notice: '链接已失效' })
  assert.match(notice, /<div id="notice">链接已失效<\/div>/)
  assert.doesNotMatch(notice, /<img/, '失效页不再去取图')

  assert.equal(contentDisposition('订单 履约.svg'), `attachment; filename="diagram.svg"; filename*=UTF-8''%E8%AE%A2%E5%8D%95%20%E5%B1%A5%E7%BA%A6.svg`)
  assert.equal(contentDisposition('SCM 系统架构'), `attachment; filename="SCM ____.svg"; filename*=UTF-8''SCM%20%E7%B3%BB%E7%BB%9F%E6%9E%B6%E6%9E%84.svg`)
  // 名字里的引号、反斜杠、斜杠不能原样进下载头：斜杠 / 反斜杠换成空格，引号换成下划线
  assert.equal(contentDisposition('a"b\\c/d.svg'), `attachment; filename="a_b c d.svg"; filename*=UTF-8''a%22b%20c%20d.svg`)
  assert.equal(contentDisposition(''), `attachment; filename="diagram.svg"; filename*=UTF-8''diagram.svg`)
})

test('公网分享：凭 token 只能拿到这一张图；撤销 / 移除图后立刻失效；网关重启后总览补挂', async (t) => {
  const gateway = fakeGateway()
  const app = await setup({ gateway })
  t.after(app.cleanup)
  const published = await app.api({ action: 'drawing-save', path: app.svgPath, kind: '流程图', sessionId: 's1' })
  const otherPath = join(app.ws.dir, 'diagrams', '另一张图.svg')
  await writeFile(otherPath, OTHER_SVG, 'utf8')
  const other = await app.api({ action: 'drawing-save', path: otherPath })
  assert.equal(other.drawing.id !== published.drawing.id, true, '另有一张图，用来确认分享只暴露一张')

  // 幂等：第二次开链接是同一条分享，只同步名称与类型
  const first = await app.api({ action: 'share-create', id: published.drawing.id })
  const second = await app.api({ action: 'share-create', id: published.drawing.id })
  const share = second.share
  assert.equal(share.id, first.share.id)
  assert.match(share.token, /^[A-Za-z0-9_-]{24}$/)
  assert.equal(share.drawingId, published.drawing.id)
  assert.equal(share.path, `${SHARE_ROUTE_PREFIX}/${share.token}/`)
  assert.equal(share.state, 'online')
  assert.equal(share.url, `https://relay.example/12345678/${encodeURIComponent('订单履约')}/`, '有网关：给出带图名的公网地址')
  assert.equal('tokenUrl' in share, false, '只给好记链接')
  assert.equal(share.localUrl, 'http://127.0.0.1:63000/s/MMMMMMMMMMMMMMMMMMMMMMMM/', '网关有直连地址时优先用它')
  const mountKey = `dsh-vibedraw:share:${share.id}`
  assert.deepEqual(gateway.calls.at(-1), ['mount', { key: mountKey, prefix: `${SHARE_ROUTE_PREFIX}/${share.token}`, label: '订单履约' }])

  const local = `${app.http.url}${share.path}` // 插件自己的地址：反向代理 / 公网挂载最终打到的就是它

  // 分享页
  const shell = await fetch(local)
  assert.equal(shell.status, 200)
  assert.match(shell.headers.get('content-type'), /text\/html; charset=utf-8/)
  for (const [header, expected] of [
    ['cache-control', 'no-store'],
    ['x-content-type-options', 'nosniff'],
    ['referrer-policy', 'no-referrer'],
    ['x-robots-tag', 'noindex, nofollow'],
    ['x-frame-options', 'DENY'],
  ]) {
    assert.equal(shell.headers.get(header), expected, header)
  }
  const shellHtml = await shell.text()
  assert.match(shellHtml, /<title>订单履约<\/title>/)
  assert.match(shellHtml, /<img id="drawing" src="drawing\.svg"/, '图按图片显示')
  assert.doesNotMatch(shellHtml, /<iframe|<script>alert/, '分享页不嵌页面、不带用户脚本')
  assert.doesNotMatch(shellHtml, /订单履约流程图|vibedraw-demo|drawings\.json|shares\.json|svgPath|tmp/, '文件名、路径与别的图不出公网')
  // 没有结尾斜杠的地址同样打得开
  assert.equal((await fetch(local.slice(0, -1))).status, 200)
  const head = await fetch(local, { method: 'HEAD' })
  assert.equal(head.status, 200)
  assert.equal(await head.text(), '', 'HEAD 没有响应体')

  // 这张图的 SVG：原样给出，并带沙箱策略
  const image = await fetch(`${local}drawing.svg`)
  assert.equal(image.status, 200)
  assert.match(image.headers.get('content-type'), /image\/svg\+xml; charset=utf-8/)
  assert.equal(image.headers.get('content-security-policy'), "sandbox; default-src 'none'; style-src 'unsafe-inline'")
  assert.equal(image.headers.get('x-frame-options'), 'DENY')
  assert.equal(await image.text(), SVG)
  assert.equal(image.headers.get('content-disposition'), null, '当图片用的那个地址不强制下载')

  // 下载
  const download = await fetch(`${local}download`)
  assert.equal(download.status, 200)
  assert.equal(download.headers.get('content-disposition'), `attachment; filename="diagram.svg"; filename*=UTF-8''%E8%AE%A2%E5%8D%95%E5%B1%A5%E7%BA%A6.svg`)
  assert.equal(await download.text(), SVG)

  // 拒绝的请求形状
  assert.equal((await fetch(local, { method: 'POST' })).status, 405, '只收 GET/HEAD')
  assert.equal((await fetch(`${local}drawing.svg`, { method: 'POST' })).status, 405)
  const methodNotAllowed = await fetch(`${local}drawing.svg`, { method: 'DELETE' })
  assert.equal(methodNotAllowed.status, 405)
  assert.equal(methodNotAllowed.headers.get('allow'), 'GET, HEAD')
  assert.equal((await fetch(`${local}api`)).status, 404)
  assert.equal((await fetch(`${app.http.url}${SHARE_ROUTE_PREFIX}`)).status, 404)
  assert.equal((await fetch(`${app.http.url}${SHARE_ROUTE_PREFIX}/not-a-token`)).status, 404)
  assert.equal((await fetch(`${app.http.url}${SHARE_ROUTE_PREFIX}/${'x'.repeat(24)}/`)).status, 404)

  // 列表与访问计数（分享页、无斜杠分享页、HEAD、SVG、下载各算一次；被拒绝的不算）
  const listed = await app.api({ action: 'share-list' })
  assert.equal(listed.shares.length, 1)
  assert.equal(listed.shares[0].hits, 5)
  const overview = await app.api({ action: 'overview' })
  assert.equal(overview.shares.length, 1, '总览带上公网链接')

  // 改了图文件：不用重新开链接，公网拿到的就是新内容
  await writeFile(app.svgPath, SVG.replace('</svg>', '<circle cx="10" cy="10" r="5"/></svg>'), 'utf8')
  assert.match(await (await fetch(`${local}drawing.svg`)).text(), /<circle/)

  // 文件不在了：链接打不开，但不泄露任何路径
  await unlink(app.svgPath)
  const goneFile = await fetch(local)
  assert.equal(goneFile.status, 404)
  assert.match(await goneFile.text(), /这张图暂时打不开/)
  assert.equal((await fetch(`${local}drawing.svg`)).status, 404)
  await writeFile(app.svgPath, SVG, 'utf8')

  // 网关重启后挂载表是空的：总览每次补挂，链接自动恢复
  gateway.mounts.clear()
  await app.api({ action: 'overview' })
  assert.equal(gateway.mounts.get(mountKey).prefix, `${SHARE_ROUTE_PREFIX}/${share.token}`)

  // 撤销：链接立刻失效，网关侧也摘掉
  assert.equal((await app.api({ action: 'share-revoke', id: share.id })).ok, true)
  assert.deepEqual(gateway.calls.at(-1), ['unmount', mountKey])
  assert.equal((await fetch(local)).status, 404)
  const expired = await fetch(local)
  assert.match(await expired.text(), /链接已失效/)
  assert.equal((await fetch(`${local}drawing.svg`)).status, 404)
  assert.equal((await fetch(`${local}download`)).status, 404)
  assert.equal((await app.api({ action: 'share-list' })).shares.length, 0)
  assert.equal(gateway.mounts.size, 0)
  assert.equal((await app.api({ action: 'share-revoke', id: share.id })).ok, false, '重复撤销报错')

  // 移除图：连带撤销它的链接
  const again = await app.api({ action: 'share-create', id: published.drawing.id })
  assert.notEqual(again.share.token, share.token, '重新开的是一条新链接（旧 token 不复用）')
  assert.equal((await app.api({ action: 'drawing-remove', id: published.drawing.id })).ok, true)
  assert.deepEqual(gateway.calls.at(-1), ['unmount', `dsh-vibedraw:share:${again.share.id}`], '移除图先摘链接')
  assert.equal((await app.api({ action: 'share-list' })).shares.length, 0)
  assert.equal((await fetch(`${app.http.url}${again.share.path}`)).status, 404)
})

test('公网分享：SVG 里带了脚本也不执行——直接打开 SVG 地址时被响应头关进沙箱', async (t) => {
  const app = await setup()
  t.after(app.cleanup)
  await writeFile(app.svgPath, RISKY_SVG, 'utf8')
  const { drawing } = await app.api({ action: 'drawing-save', path: app.svgPath })
  const { share } = await app.api({ action: 'share-create', id: drawing.id })
  const local = `${app.http.url}${share.path}`
  const page = await (await fetch(local)).text()
  assert.match(page, /<img id="drawing" src="drawing\.svg"/, '页面上只按图片引用，不内联 SVG')
  assert.doesNotMatch(page, /<script>alert/, 'SVG 里的脚本不进分享页')
  const image = await fetch(`${local}drawing.svg`)
  assert.match(image.headers.get('content-security-policy'), /^sandbox;/, '被当文档直接打开时：不透明源、不执行脚本')
  assert.match(await image.text(), /<script>alert\(1\)<\/script>/, '文件内容原样给出（图片模式下脚本本来就不会跑）')
})

/** 直接调处理器：原始路径原样交给它（fetch 会先把 `..` 规范化掉，测不出穿越）。 */
function invoke(handler, url, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = Readable.from([])
    req.url = url
    req.method = method
    req.headers = {}
    const res = {
      status: 0,
      headers: {},
      text: '',
      setHeader(name, value) {
        this.headers[name.toLowerCase()] = String(value)
      },
      writeHead(status, headers = {}) {
        this.status = status
        for (const [name, value] of Object.entries(headers)) this.headers[name.toLowerCase()] = Array.isArray(value) ? value.join(', ') : String(value)
        return this
      },
      end(body) {
        this.text = body ?? ''
        resolve({ status: this.status, headers: this.headers, text: this.text })
      },
    }
    Promise.resolve().then(() => handler(req, res)).catch(reject)
  })
}

test('分享处理器自己守门：前缀下的其它路径、带 .. 的原始路径一律 404，碰不到属主接口', async (t) => {
  const ws = await workspace()
  t.after(ws.cleanup)
  const service = createDrawService({ dshHome: ws.dir, seed: false })
  const handler = createShareHandler({ service })
  const token = 'a'.repeat(24)
  for (const url of [
    `${SHARE_ROUTE_PREFIX}`,
    `${SHARE_ROUTE_PREFIX}/`,
    `${SHARE_ROUTE_PREFIX}/api`,
    `${SHARE_ROUTE_PREFIX}/${token}/../../api`,
    `${SHARE_ROUTE_PREFIX}/${token}/%2e%2e/%2e%2e/api`,
    `${SHARE_ROUTE_PREFIX}/${token}/drawing.svg/../../api`,
    `/dsh-vibedraw/api`,
    `/${API_ROUTE}`,
  ]) {
    const response = await invoke(handler, url)
    assert.equal(response.status, 404, url)
    assert.match(response.headers['content-type'], /application\/json/, url)
    assert.doesNotMatch(response.text, /drawings|svgPath|tmp/, url)
  }
  // 前缀路由把 `/dsh-vibedraw/share/…` 整棵子树都送进来：别的方法在守门之前也不会读请求体
  const refused = await invoke(handler, `${SHARE_ROUTE_PREFIX}/${token}/`, 'POST')
  assert.equal(refused.status, 405)
  assert.equal(refused.headers.allow, 'GET, HEAD')
})

test('没有公网网关：分享照样可用，只有插件自己的地址', async (t) => {
  const app = await setup()
  t.after(app.cleanup)
  const { drawing } = await app.api({ action: 'drawing-save', path: app.svgPath })
  const { share } = await app.api({ action: 'share-create', id: drawing.id })
  assert.equal(share.state, 'none')
  assert.equal(share.url, '')
  assert.equal(share.localUrl, `${app.http.url}${share.path}`, '宿主地址 + 分享路径')
  assert.equal((await fetch(share.localUrl)).status, 200)
  // 宿主地址也读不到：只剩相对路径
  app.services.webServer.origin = ''
  const bare = await app.api({ action: 'share-list' })
  assert.equal(bare.shares[0].localUrl, share.path)
})

test('链路刚挂上去还没上线：开链接时稍等它上线，再返回地址', async (t) => {
  const gateway = fakeGateway({ state: 'offline' })
  const app = await setup({ gateway })
  t.after(app.cleanup)
  const { drawing } = await app.api({ action: 'drawing-save', path: app.svgPath })
  setTimeout(() => {
    gateway.state = 'online'
  }, 250)
  const { share } = await app.api({ action: 'share-create', id: drawing.id })
  assert.equal(share.state, 'online')
  assert.equal(share.url, `https://relay.example/12345678/${encodeURIComponent('订单履约')}/`)
})

test('插件刚重启、绘图库还没加载：share-list / overview 不能把存在的分享当成「图已移除」清掉', async (t) => {
  const gateway = fakeGateway()
  const app = await setup({ gateway })
  t.after(app.cleanup)
  const { drawing } = await app.api({ action: 'drawing-save', path: app.svgPath })
  const { share } = await app.api({ action: 'share-create', id: drawing.id })
  const unmounts = () => gateway.calls.filter(([op]) => op === 'unmount').length
  assert.equal(unmounts(), 0)

  // 同一份存储、全新的服务实例（绘图库与分享库都还没加载）
  const fresh = createDrawService({ dshHome: app.ws.dir, getGateway: () => gateway, getOrigin: () => app.http.url, seed: false })
  const listed = await dispatch(fresh, { action: 'share-list' })
  assert.equal(listed.shares.length, 1, '分享还在')
  assert.equal(listed.shares[0].id, share.id)
  const overview = await dispatch(fresh, { action: 'overview' })
  assert.equal(overview.shares.length, 1)
  assert.equal(unmounts(), 0, '没有被当成「图已移除」摘掉')

  // 图真的被移除了（存储里直接删）：总览兜底清掉孤儿分享
  await rm(join(app.ws.dir, 'dsh-vibedraw', 'drawings.json'))
  await writeFile(join(app.ws.dir, 'dsh-vibedraw', 'drawings.json'), JSON.stringify({ version: 1, drawings: [] }), 'utf8')
  const orphan = createDrawService({ dshHome: app.ws.dir, getGateway: () => gateway, seed: false })
  const swept = await dispatch(orphan, { action: 'share-list' })
  assert.deepEqual(swept.shares, [])
  assert.equal(unmounts(), 1, '孤儿分享顺手摘掉')
})

test('助手工具 vibedraw_share：开链接 / 列表 / 撤销；没有网关时说明只有本机地址', async (t) => {
  const ws = await workspace()
  t.after(ws.cleanup)
  const svgPath = join(ws.dir, 'a.svg')
  await writeFile(svgPath, SVG, 'utf8')
  const gateway = fakeGateway()
  const service = createDrawService({ dshHome: join(ws.dir, 'home'), getGateway: () => gateway, seed: false })
  const tools = Object.fromEntries(buildToolDefinitions(service).map((definition) => [definition.name, defineTool(definition)]))
  const exec = { agent: { session: { id: 's1', header: { cwd: ws.dir } } } }
  const { drawing } = await tools.vibedraw_publish.execute({ path: 'a.svg' }, exec)

  const empty = await tools.vibedraw_share.execute({ action: 'list' }, exec)
  assert.equal(empty.summary, '还没有公网链接。')
  assert.deepEqual(empty.shares, [])
  const listed = await tools.vibedraw_list.execute({}, exec)
  assert.equal(listed.drawings[0].publicUrl, null, '没开过链接')

  const opened = await tools.vibedraw_share.execute({ id: drawing.id }, exec)
  assert.equal(opened.summary, `已为「订单履约」开启公网链接：https://relay.example/12345678/${encodeURIComponent('订单履约')}/`)
  assert.deepEqual(opened.warnings, [])
  assert.deepEqual(JSON.parse(JSON.stringify(opened)), opened, '输出可无损序列化')
  assert.equal((await tools.vibedraw_list.execute({}, exec)).drawings[0].publicUrl, `https://relay.example/12345678/${encodeURIComponent('订单履约')}/`)

  const shown = await tools.vibedraw_share.execute({ action: 'list' }, exec)
  assert.equal(shown.summary, `已有 1 条公网链接：「订单履约」https://relay.example/12345678/${encodeURIComponent('订单履约')}/`)

  const closed = await tools.vibedraw_share.execute({ id: drawing.id, action: 'close' }, exec)
  assert.equal(closed.summary, '已撤销「订单履约」的公网链接。')
  assert.equal(gateway.mounts.size, 0)
  const missing = await tools.vibedraw_share.execute({ id: drawing.id, action: 'close' }, exec)
  assert.match(missing.error, /还没有公网链接/)
  const badId = await tools.vibedraw_share.execute({ id: 'nope' }, exec)
  assert.match(badId.error, /绘图不存在/)
  await assert.rejects(tools.vibedraw_share.execute({ id: drawing.id, action: 'nuke' }, exec), '不认识的动作进不了插件逻辑')

  // 没有网关
  const bare = createDrawService({ dshHome: join(ws.dir, 'home2'), seed: false })
  const bareTools = Object.fromEntries(buildToolDefinitions(bare, { cwdOf: () => ws.dir }).map((definition) => [definition.name, defineTool(definition)]))
  const published = await bareTools.vibedraw_publish.execute({ path: 'a.svg' }, exec)
  const local = await bareTools.vibedraw_share.execute({ id: published.drawing.id }, exec)
  assert.match(local.summary, /^已为「订单履约」开启公网链接：\/dsh-vibedraw\/share\/[A-Za-z0-9_-]{24}\/$/)
  assert.equal(local.warnings.length, 1)
  assert.match(local.warnings[0], /只有本机地址/)
})
