// dsh-featured 宿主半冒烟:桩 ctx + 桩 webServer + 真实 http 服务器 + 桩 skillpie 公开接口。
// 覆盖分页/搜索/分类、SWR 与磁盘缓存、跨页拉全(不静默截断)、详情代理与推广归因。
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const { apply, ROUTE, TRACK_ROUTE, APPLICATION_ROUTE } = await import('../lib/index.js')
const realFetch = globalThis.fetch
const oldDshHome = process.env.DSH_HOME
const homes = []
const testHome = await mkdtemp(join(tmpdir(), 'dsh-featured-test-'))
homes.push(testHome)
process.env.DSH_HOME = testHome
const cacheFile = (home) => join(home, 'dsh-featured', 'catalog-cache.json')
const DAY_MS = 24 * 60 * 60_000
const NOW = Date.now()
const daysAgo = (days) => new Date(NOW - days * DAY_MS).toISOString()
// 生成合法 cuid 形状的 id，验证宿主能从 id 中兜底解析收录时间。
const cuidAt = (ms) => 'c' + Math.floor(ms).toString(36).padStart(8, '0') + '0000000000000000'
const C_ID = cuidAt(NOW - 100 * DAY_MS)

/* ── 桩:ctx / effect 作用域 ── */
function makeCtx(services) {
  const effects = []
  const provided = new Map(Object.entries(services || {}))
  const ctx = {
    effect(fn, label) {
      const dispose = fn() || (() => {})
      effects.push({ label, dispose })
      return () => {}
    },
    inject(deps, cb) {
      const child = {
        effect: (fn, label) => ctx.effect(fn, label),
        get: (k) => provided.get(k),
      }
      for (const d of deps) child[d] = provided.get(d)
      cb(child)
      return () => {}
    },
    get: (k) => provided.get(k),
    provide(k, v) {
      provided.set(k, v)
      return () => {}
    },
  }
  return {
    ctx,
    dispose() {
      while (effects.length) {
        try { effects.pop().dispose() } catch {}
      }
    },
  }
}

function makeApp(services) {
  const routes = []
  const webServer = {
    register(options) {
      routes.push(options)
      return () => {
        const i = routes.indexOf(options)
        if (i >= 0) routes.splice(i, 1)
      }
    },
  }
  const app = makeCtx(Object.assign({ webServer }, services || {}))
  apply(app.ctx)
  return { ...app, routes }
}

function serve(routes) {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x')
      const route = routes.find((r) => r.path === url.pathname)
      if (!route) { res.writeHead(404); res.end(); return }
      await route.handler(req, res)
    } catch (err) {
      res.writeHead(500)
      res.end(String(err))
    }
  })
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => {
    resolve({ server, base: `http://127.0.0.1:${server.address().port}` })
  }))
}

const closeServer = (server) => new Promise((resolve) => server.close(resolve))
async function waitFor(fn, timeout = 3000) {
  const deadline = Date.now() + timeout
  let last = null
  while (Date.now() < deadline) {
    try {
      const value = await fn()
      if (value) return value
    } catch (err) { last = err }
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  throw last || new Error('waitFor timeout')
}
async function readCache(file) {
  try { return JSON.parse(await readFile(file, 'utf8')) } catch { return null }
}

/* ── 桩 fetch:skillpie 公开接口 ── */
const PLUGIN_PAGE_1 = {
  plugins: [
    { id: 'p1', name: 'dsh-a', title: '插件 A', version: '1.0.0', detail: 'A 的说明', tags: ['效率'], category: { id: 'c1', name: 'efficiency', displayName: '效率' }, downloads: 10, stars: 100, createdAt: daysAgo(10), author: 'alice-dev', ownerDisplayName: '鹿Sir', ownerAvatarUrl: 'https://id.example/avatar/1.png' },
    { id: 'p2', name: 'dsh-b', title: '插件 B', version: '2.0.0', tags: ['数据'], readme: '## B 详情', downloads: 50, stars: 5, createdAt: daysAgo(2) },
  ],
  nextCursor: 'p2',
  hasNextPage: true,
}
const PLUGIN_PAGE_2 = {
  plugins: [
    { id: 'p2', name: 'dsh-b', title: '插件 B 重复' }, // 重复包名应去重
    { id: C_ID, name: 'dsh-c', title: '插件 C', category: { id: 'c2', name: 'data', displayName: '数据' }, downloads: 20, stars: 20 },
  ],
  nextCursor: null,
  hasNextPage: false,
}
const FRESH_PAGE = {
  plugins: [{ id: 'p4', name: 'dsh-fresh', title: '新鲜插件', version: '4.0.0' }],
  nextCursor: null,
  hasNextPage: false,
}
const CATEGORIES = {
  categories: [
    { id: 'c1', name: 'efficiency', displayName: '效率', pluginCount: 8 },
    { id: 'c2', name: 'data', displayName: '数据', pluginCount: 12 },
  ],
}
const MANY_PAGES = 55
let mode = 'normal'
let promotedFixture = null
let gate = null
let releaseGate = null
let promotionFail = false
let pluginListCalls = 0
let categoryCalls = 0
let detailCalls = 0
const promotionCalls = []
const applicationCalls = []
let applicationMode = 'ok'
const __resp = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } })
globalThis.fetch = async (url, opts) => {
  const u = String(url)
  if (u.includes('/api/plugin-applications/preview')) {
    const name = new URL(u).searchParams.get('name')
    applicationCalls.push({ kind: 'preview', name })
    if (applicationMode === 'preview-fail') return __resp({ message: '包不存在', code: 'PACKAGE_NOT_FOUND' }, 404)
    return __resp({ preview: { packageName: name, title: '申请插件', detail: '申请插件的说明', version: '1.2.3', author: '张三', icon: 'https://x.example/icon.png', readme: '## 申请 README', stars: 12, downloads: 34, alreadyFeatured: name === 'dsh-featured', pendingApplication: name === 'dsh-pending' } })
  }
  if (u.endsWith('/api/plugin-applications')) {
    const input = JSON.parse(opts.body)
    applicationCalls.push({ kind: 'apply', name: input.name, categoryId: input.categoryId })
    if (applicationMode === 'conflict') return __resp({ message: '该插件已收录到社区精选', code: 'ALREADY_FEATURED' }, 409)
    if (applicationMode === 'submit-fail') return __resp({ message: 'npm 暂时不可用', code: 'REGISTRY_UNAVAILABLE' }, 502)
    return __resp({ application: { id: 'a1', packageName: input.name, categoryId: input.categoryId, status: 'PENDING', title: '申请插件', createdAt: '2026-12-28T08:00:00.000Z' } }, 201)
  }
  if (u.endsWith('/api/plugins/promotion/install')) {
    if (promotionFail) return __resp({ message: '推广 AppKey 无效' }, 400)
    promotionCalls.push(JSON.parse(opts.body))
    return __resp({ ok: true, counted: true, rewardEligible: true, pluginTitle: '插件 A' })
  }
  if (u.includes('/api/plugin-categories')) {
    categoryCalls += 1
    if (mode === 'fail') return __resp({ message: 'down' }, 503)
    if (mode === 'gated') await gate
    return __resp(CATEGORIES)
  }
  if (u.match(/\/api\/plugins\/dsh-a$/)) {
    detailCalls += 1
    return __resp({ plugin: { id: 'p1', name: 'dsh-a', title: '插件 A', version: '1.0.0', readme: '# A 的完整 README', description: 'A 的说明', ownerDisplayName: '鹿Sir', ownerAvatarUrl: 'https://id.example/avatar/1.png', updatedAt: '2026-12-28T05:00:45.322Z' } })
  }
  if (u.match(/\/api\/plugins\/dsh-404$/)) return __resp({ message: '插件不存在' }, 404)
  if (u.includes('/api/plugins')) {
    pluginListCalls += 1
    if (mode === 'fail') return __resp({ message: 'down' }, 503)
    if (mode === 'gated') await gate
    if (mode === 'promoted') return __resp(promotedFixture)
    if (mode === 'fresh') return __resp(FRESH_PAGE)
    if (mode === 'many') {
      const cursor = new URL(u).searchParams.get('cursor')
      const page = cursor ? Number(cursor) : 1
      return __resp({
        plugins: [{ id: 'm' + page, name: 'dsh-many-' + page, title: '分页插件 ' + page, category: { id: 'c1', name: 'efficiency', displayName: '效率' } }],
        nextCursor: page < MANY_PAGES ? String(page + 1) : null,
        hasNextPage: page < MANY_PAGES,
      })
    }
    return u.includes('cursor=') ? __resp(PLUGIN_PAGE_2) : __resp(PLUGIN_PAGE_1)
  }
  return realFetch(url, opts)
}

/* ── 1. 首次拉取:跨页拉全 + 去重 + 分页元数据 + 持久化 ── */
const appA = makeApp()
assert.equal(appA.routes.length, 5, '应注册聚合+详情+推广归因+技能市场+申请收录五条路由')
assert.ok(appA.routes.some((r) => r.path === '/dsh-featured/skills-api' && r.kind === 'exact'), '应注册技能市场(精选技能)宿主路由')
const featuredRoute = appA.routes.find((r) => r.path === ROUTE)
assert.ok(featuredRoute, '应注册聚合路由')
assert.equal(featuredRoute.kind, 'exact')
const { server: serverA, base } = await serve(appA.routes)

let res = await fetch(base + ROUTE)
assert.equal(res.status, 200)
let body = await res.json()
assert.equal(body.ok, true)
assert.equal(body.data.entries.length, 3, '跨页拉全 + 按包名去重后应有 3 条')
assert.deepEqual(body.data.entries.map((e) => e.package), ['dsh-a', 'dsh-b', 'dsh-c'])
assert.equal(body.data.entries[0].title, '插件 A', '去重保留第一条')
assert.equal(body.data.entries[0].categoryDisplayName, '效率', '分类展示名透传')
assert.equal(body.data.entries[1].readme, '## B 详情', 'readme 透传')
assert.equal(body.data.entries[0].ownerDisplayName, '鹿Sir', '作者名透传')
assert.equal(body.data.entries[0].ownerAvatarUrl, 'https://id.example/avatar/1.png', '作者头像透传')
assert.equal(body.data.entries[0].createdAt, PLUGIN_PAGE_1.plugins[0].createdAt, '显式 createdAt 透传')
assert.equal(body.data.entries[2].createdAt, new Date(NOW - 100 * DAY_MS).toISOString(), '缺失 createdAt 时从 cuid 时间戳兜底')
assert.equal(body.data.categories.length, 2, '分类返回')
assert.deepEqual(body.data.categories.map((c) => c.pluginCount), [8, 12], '分类计数透传站点 pluginCount')
assert.equal(body.data.baseUrl, 'https://skillpie.cn', '默认 baseUrl')
assert.equal(body.data.page, 1)
assert.equal(body.data.pageSize, 24)
assert.equal(body.data.total, 3)
assert.equal(body.data.hasMore, false)
assert.equal(pluginListCalls, 2, '应拉取两页上游列表')
assert.equal(categoryCalls, 1, '应拉取一次分类')

// 5 分钟新鲜期内第二次请求直接命中宿主内存缓存,不再打上游。
await fetch(base + ROUTE).then((r) => r.json())
assert.equal(pluginListCalls, 2, '新鲜缓存不应重复请求上游列表')
assert.equal(categoryCalls, 1, '新鲜缓存不应重复请求分类')

const cache = await waitFor(async () => {
  const c = await readCache(cacheFile(testHome))
  return c && c.entries && c.entries.length === 3 ? c : null
})
assert.equal(cache.version, 3)
assert.equal(cache.baseUrl, 'https://skillpie.cn')
assert.equal(cache.entries.length, 3)

/* ── 2. 宿主侧分页/搜索/分类 ── */
async function routeJson(query) {
  const r = await fetch(base + ROUTE + (query ? '?' + query : ''))
  assert.equal(r.status, 200)
  return r.json()
}
let p1 = await routeJson('limit=1&page=1')
assert.deepEqual(p1.data.entries.map((e) => e.package), ['dsh-a'])
assert.equal(p1.data.page, 1)
assert.equal(p1.data.pageSize, 1)
assert.equal(p1.data.total, 3)
assert.equal(p1.data.hasMore, true)
let p2 = await routeJson('limit=1&page=2')
assert.deepEqual(p2.data.entries.map((e) => e.package), ['dsh-b'])
assert.equal(p2.data.hasMore, true)
let p3 = await routeJson('limit=1&page=3')
assert.deepEqual(p3.data.entries.map((e) => e.package), ['dsh-c'])
assert.equal(p3.data.hasMore, false)
let p4 = await routeJson('limit=1&page=4')
assert.equal(p4.data.entries.length, 0)
assert.equal(p4.data.hasMore, false)
assert.equal((await routeJson('limit=0&page=-5')).data.pageSize, 1, 'limit 下限夹到 1,page 非法回退 1')
assert.equal((await routeJson('limit=0&page=-5')).data.page, 1)
assert.equal((await routeJson('limit=999')).data.pageSize, 60, 'limit 上限夹到 60')

let found = await routeJson('q=' + encodeURIComponent('数据'))
assert.deepEqual(found.data.entries.map((e) => e.package), ['dsh-b'], '按标签/简介搜索')
assert.equal(found.data.total, 1)
found = await routeJson('q=' + encodeURIComponent('插件 C'))
assert.deepEqual(found.data.entries.map((e) => e.package), ['dsh-c'], '按标题搜索')
found = await routeJson('q=dsh-a')
assert.deepEqual(found.data.entries.map((e) => e.package), ['dsh-a'], '按包名搜索')
found = await routeJson('q=' + encodeURIComponent('alice-dev'))
assert.deepEqual(found.data.entries.map((e) => e.package), ['dsh-a'], '按作者搜索')
found = await routeJson('q=' + encodeURIComponent('鹿Sir'))
assert.deepEqual(found.data.entries.map((e) => e.package), ['dsh-a'], '按作者显示名搜索')
found = await routeJson('q=' + encodeURIComponent('不存在的关键词'))
assert.equal(found.data.entries.length, 0)
assert.equal(found.data.total, 0)
found = await routeJson('category=c1')
assert.deepEqual(found.data.entries.map((e) => e.package), ['dsh-a'], '按分类 id 过滤')
found = await routeJson('category=c2')
assert.deepEqual(found.data.entries.map((e) => e.package), ['dsh-c'])
// 排序字段、方向与收录时间范围筛选。
found = await routeJson('sort=downloads&order=desc')
assert.deepEqual(found.data.entries.map((e) => e.package), ['dsh-b', 'dsh-c', 'dsh-a'], '下载量降序')
assert.equal(found.data.sort, 'downloads')
assert.equal(found.data.order, 'desc')
found = await routeJson('sort=downloads&order=asc')
assert.deepEqual(found.data.entries.map((e) => e.package), ['dsh-a', 'dsh-c', 'dsh-b'], '下载量升序')
found = await routeJson('sort=stars&order=desc')
assert.deepEqual(found.data.entries.map((e) => e.package), ['dsh-a', 'dsh-c', 'dsh-b'], 'Star 数降序')
found = await routeJson('sort=stars&order=asc')
assert.deepEqual(found.data.entries.map((e) => e.package), ['dsh-b', 'dsh-c', 'dsh-a'], 'Star 数升序')
found = await routeJson('sort=created&order=desc')
assert.deepEqual(found.data.entries.map((e) => e.package), ['dsh-b', 'dsh-a', 'dsh-c'], '收录时间降序')
found = await routeJson('sort=created&order=asc')
assert.deepEqual(found.data.entries.map((e) => e.package), ['dsh-c', 'dsh-a', 'dsh-b'], '收录时间升序')
found = await routeJson('sort=downloads&order=desc&range=7d')
assert.deepEqual(found.data.entries.map((e) => e.package), ['dsh-b'], '最近 7 天只保留 2 天前的插件')
assert.equal(found.data.range, '7d')
found = await routeJson('sort=created&order=desc&range=30d')
assert.deepEqual(found.data.entries.map((e) => e.package), ['dsh-b', 'dsh-a'], '最近 30 天 + 收录时间降序')
found = await routeJson('range=1d')
assert.equal(found.data.entries.length, 0, '最近 1 天没有收录')
found = await routeJson('range=1y')
assert.equal(found.data.total, 3, '最近 1 年包含全部样例')
found = await routeJson('sort=hack&order=sideways&range=forever')
assert.deepEqual(found.data.entries.map((e) => e.package), ['dsh-a', 'dsh-b', 'dsh-c'], '非法筛选参数回退默认')
assert.deepEqual([found.data.sort, found.data.order, found.data.range], ['recommended', 'desc', 'all'])
found = await routeJson('sort=recommended&order=asc')
assert.deepEqual(found.data.entries.map((e) => e.package), ['dsh-c', 'dsh-b', 'dsh-a'], '推荐排序升序为默认顺序反转')

/* ── 3. 同源校验与方法限制 ── */
const cross = await new Promise((resolve, reject) => {
  const req = http.request(base + ROUTE, { headers: { origin: 'http://evil.example' } }, (r) => {
    r.resume()
    resolve({ status: r.statusCode })
  })
  req.on('error', reject)
  req.end()
})
assert.equal(cross.status, 403, '跨源应 403')
const bad = await new Promise((resolve, reject) => {
  const req = http.request(base + ROUTE, { method: 'POST', headers: { origin: base } }, (r) => {
    r.resume()
    resolve({ status: r.statusCode })
  })
  req.on('error', reject)
  req.end('{}')
})
assert.equal(bad.status, 405, '非 GET/HEAD 应 405')

/* ── 4. 详情路由:按需代理 + 缓存 ── */
const detailRoute = appA.routes.find((r) => r.path === '/dsh-featured/detail')
assert.ok(detailRoute, '详情路由已注册')
const d1 = await fetch(base + '/dsh-featured/detail?package=dsh-a')
assert.equal(d1.status, 200)
const d1Body = await d1.json()
assert.equal(d1Body.ok, true)
assert.equal(d1Body.data.entry.readme, '# A 的完整 README', '详情含 readme')
assert.equal(d1Body.data.entry.ownerDisplayName, '鹿Sir', '详情含作者名')
assert.equal(d1Body.data.entry.ownerAvatarUrl, 'https://id.example/avatar/1.png', '详情含作者头像')
assert.equal(d1Body.data.entry.updatedAt, '2026-12-28T05:00:45.322Z', '详情含更新时间')
const d1Again = await fetch(base + '/dsh-featured/detail?package=dsh-a')
assert.equal(d1Again.status, 200)
assert.equal(detailCalls, 1, '详情 10 分钟缓存应命中')
assert.equal((await fetch(base + '/dsh-featured/detail?package=dsh-404')).status, 404, '上游 404 透传')
assert.equal((await fetch(base + '/dsh-featured/detail')).status, 400, '缺 package 应 400')

/* ── 5. 推广归因路由:校验后转发 appKey / plugin / version ── */
const APP_KEY = 'sk_' + 'a'.repeat(64)
const track = (payload, options = {}) => fetch(base + TRACK_ROUTE, {
  method: options.method || 'POST',
  headers: { 'content-type': 'application/json', ...(options.headers || {}) },
  body: options.method === 'GET' ? undefined : (typeof payload === 'string' ? payload : JSON.stringify(payload)),
})
assert.equal((await track({ appKey: APP_KEY, plugin: 'dsh-a' }, { headers: { origin: 'http://evil.example' } })).status, 403, '跨源 403')
assert.equal((await track(null, { method: 'GET' })).status, 405, '非 POST 405')
assert.equal((await track({ appKey: 'sk_bad', plugin: 'dsh-a' })).status, 400, '非法 AppKey 400')
assert.equal((await track({ appKey: APP_KEY, plugin: 'bad name!' })).status, 400, '非法插件名 400')
assert.equal((await track('{bad')).status, 400, '非法 JSON 400')
assert.equal(promotionCalls.length, 0, '非法请求不转发到 skillpie')
const tracked = await track({ appKey: APP_KEY, plugin: 'dsh-a', version: '1.0.0' })
assert.equal(tracked.status, 200)
assert.deepEqual(promotionCalls[0], { appKey: APP_KEY, plugin: 'dsh-a', version: '1.0.0' })
const trackedNoVersion = await track({ appKey: APP_KEY, plugin: 'dsh-b' })
assert.equal(trackedNoVersion.status, 200)
assert.deepEqual(promotionCalls[1], { appKey: APP_KEY, plugin: 'dsh-b' })
promotionFail = true
const invalidKey = await track({ appKey: APP_KEY, plugin: 'dsh-a' })
assert.equal(invalidKey.status, 400)
assert.deepEqual(await invalidKey.json(), { ok: false, error: '推广 AppKey 无效' })
promotionFail = false

await closeServer(serverA)
appA.dispose()

/* ── 6. 磁盘恢复 + stale-while-revalidate + 后台刷新失败保留旧缓存 ── */
let disk = await readCache(cacheFile(testHome))
disk.at = Date.now() - 10 * 60_000
disk.categories = disk.categories.map((c) => {
  const copy = Object.assign({}, c)
  delete copy.pluginCount
  return copy
})
disk.version = 3
delete disk.entries[2].createdAt
await writeFile(cacheFile(testHome), JSON.stringify(disk), 'utf8')
mode = 'fail'
const appB = makeApp()
const { server: serverB, base: baseB } = await serve(appB.routes)
const bBody = await fetch(baseB + ROUTE).then((r) => r.json())
assert.equal(bBody.ok, true)
assert.deepEqual(bBody.data.entries.map((e) => e.package), ['dsh-a', 'dsh-b', 'dsh-c'], '上游失败时仍从持久化缓存返回')
assert.equal(bBody.data.total, 3)
assert.ok(bBody.data.entries[2].createdAt, '旧版磁盘缓存缺少 createdAt 时从 cuid 兜底补齐')
assert.deepEqual(bBody.data.categories.map((c) => c.pluginCount), [1, 1], '旧磁盘缓存缺少计数时按目录条目补算')
await closeServer(serverB)
appB.dispose()

disk = await readCache(cacheFile(testHome))
disk.at = Date.now() - 10 * 60_000
await writeFile(cacheFile(testHome), JSON.stringify(disk), 'utf8')
const callsBeforeSwr = pluginListCalls
gate = new Promise((resolve) => { releaseGate = resolve })
mode = 'gated'
const appC = makeApp()
const { server: serverC, base: baseC } = await serve(appC.routes)
let staleBody = null
let staleErr = null
try {
  staleBody = await Promise.race([
    fetch(baseC + ROUTE).then((r) => r.json()),
    new Promise((_, reject) => setTimeout(() => reject(new Error('SWR 请求被后台刷新阻塞')), 1000)),
  ])
} catch (err) { staleErr = err } finally {
  mode = 'fresh'
  releaseGate()
}
assert.equal(staleErr, null, String(staleErr || ''))
assert.deepEqual(staleBody.data.entries.map((e) => e.package), ['dsh-a', 'dsh-b', 'dsh-c'], 'stale 缓存立即返回,不等待后台刷新')
assert.ok(pluginListCalls > callsBeforeSwr, '后台已发起刷新')
const refreshed = await waitFor(async () => {
  const r = await fetch(baseC + ROUTE)
  const b = await r.json()
  return b.ok && b.data.entries[0] && b.data.entries[0].package === 'dsh-fresh' ? b : null
})
assert.equal(refreshed.data.total, 1)
assert.deepEqual(refreshed.data.entries.map((e) => e.package), ['dsh-fresh'])
await waitFor(async () => {
  const c = await readCache(cacheFile(testHome))
  return c && c.entries[0] && c.entries[0].package === 'dsh-fresh' ? c : null
})
await closeServer(serverC)
appC.dispose()

/* ── 7. 不再有 50 页静默上限:55 页上游也能完整拉取 ── */
const testHome2 = await mkdtemp(join(tmpdir(), 'dsh-featured-test-'))
homes.push(testHome2)
process.env.DSH_HOME = testHome2
mode = 'many'
pluginListCalls = 0
const appD = makeApp()
const { server: serverD, base: baseD } = await serve(appD.routes)
const manyBody = await waitFor(async () => {
  const b = await fetch(baseD + ROUTE + '?limit=60').then((r) => r.json())
  return b.ok && b.data.entries.length === MANY_PAGES ? b : null
})
assert.equal(manyBody.data.total, MANY_PAGES, '应完整拉取 55 页')
assert.equal(manyBody.data.hasMore, false)
assert.equal(pluginListCalls, MANY_PAGES, '55 页逐页拉完,不被旧 50 页上限截断')
await closeServer(serverD)
appD.dispose()

/* ── 8. 手动刷新跳过宿主 5 分钟新鲜期，强制回源并更新磁盘缓存 ── */
const testHome3 = await mkdtemp(join(tmpdir(), 'dsh-featured-test-'))
homes.push(testHome3)
process.env.DSH_HOME = testHome3
mode = 'normal'
pluginListCalls = 0
categoryCalls = 0
const appE = makeApp()
const { server: serverE, base: baseE } = await serve(appE.routes)
const initial = await waitFor(async () => {
  const b = await fetch(baseE + ROUTE).then((r) => r.json())
  return b.ok && b.data.entries && b.data.entries.length === 3 ? b : null
})
assert.deepEqual(initial.data.entries.map((e) => e.package), ['dsh-a', 'dsh-b', 'dsh-c'])
assert.equal(pluginListCalls, 2)
assert.equal(categoryCalls, 1)

mode = 'fresh'
const forced = await fetch(baseE + ROUTE + '?refresh=1').then((r) => r.json())
assert.equal(forced.ok, true)
assert.deepEqual(forced.data.entries.map((e) => e.package), ['dsh-fresh'], 'refresh=1 应绕过新鲜期并返回上游新目录')
assert.equal(pluginListCalls, 3, 'refresh=1 应实际回源拉取插件列表')
assert.equal(categoryCalls, 2, 'refresh=1 应实际回源拉取分类')

const freshCached = await fetch(baseE + ROUTE).then((r) => r.json())
assert.deepEqual(freshCached.data.entries.map((e) => e.package), ['dsh-fresh'])
assert.equal(pluginListCalls, 3, '刷新后的新目录同样进入新鲜期缓存')
assert.equal(categoryCalls, 2)

mode = 'normal'
const forcedBack = await fetch(baseE + ROUTE + '?refresh=1').then((r) => r.json())
assert.deepEqual(forcedBack.data.entries.map((e) => e.package), ['dsh-a', 'dsh-b', 'dsh-c'])
assert.equal(pluginListCalls, 5, '再次手动刷新应重新拉取完整两页目录')
assert.equal(categoryCalls, 3)
await waitFor(async () => {
  const c = await readCache(cacheFile(testHome3))
  return c && c.entries && c.entries.length === 3 && c.entries[0].package === 'dsh-a' ? c : null
})
await closeServer(serverE)
appE.dispose()

/* ── 9. 已安装表与 updatable 标记：客户端据此区分「已安装」与「可更新」 ── */
const testHome4 = await mkdtemp(join(tmpdir(), 'dsh-featured-test-'))
homes.push(testHome4)
process.env.DSH_HOME = testHome4
mode = 'normal'
const fakeBundles = [
  { name: 'dsh-a', installed: true, enabled: true, version: '0.9.0', updatable: true },
  { name: 'dsh-b', installed: true, enabled: true, version: '2.0.0', updatable: false },
  { name: 'dsh-c', installed: false, enabled: false, version: '', updatable: true },
  { name: 'dsh-d', installed: true, enabled: true, version: '1.0.0' },
]
const appF = makeApp({ pluginManager: { async listBundles() { return fakeBundles } } })
const { server: serverF, base: baseF } = await serve(appF.routes)
const bundled = await waitFor(async () => {
  const b = await fetch(baseF + ROUTE).then((r) => r.json())
  return b.ok && b.data.installed && b.data.installed['dsh-a'] === '0.9.0' ? b : null
})
assert.deepEqual(bundled.data.installed, { 'dsh-a': '0.9.0', 'dsh-b': '2.0.0', 'dsh-d': '1.0.0' }, '已安装表只收录 installed 的 bundle 及其版本，未声明版本记为空串')
assert.deepEqual(bundled.data.updatable, { 'dsh-a': true, 'dsh-b': false, 'dsh-d': false }, 'updatable 只在宿主明确标记 true 时为真')
assert.equal(bundled.data.installed['dsh-c'], undefined, '未安装插件不进入已安装表')
await closeServer(serverF)
appF.dispose()

/* ── 10. 公开申请收录代理:预览 npm 元数据 + 提交待审申请 ── */
applicationMode = 'ok'
const appG = makeApp()
const applicationRoute = appG.routes.find((r) => r.path === APPLICATION_ROUTE)
assert.ok(applicationRoute && applicationRoute.kind === 'exact', '申请收录路由已注册且为 exact')
const { server: serverG, base: baseG } = await serve(appG.routes)
const applyUrl = baseG + APPLICATION_ROUTE
const previewRes = await fetch(applyUrl + '?name=' + encodeURIComponent('dsh-apply-demo'))
assert.equal(previewRes.status, 200)
const previewBody = await previewRes.json()
assert.equal(previewBody.ok, true)
assert.equal(previewBody.preview.packageName, 'dsh-apply-demo')
assert.equal(previewBody.preview.title, '申请插件')
assert.equal(previewBody.preview.version, '1.2.3')
assert.equal(previewBody.preview.readme, '## 申请 README')
assert.equal(applicationCalls[0].kind, 'preview')
assert.equal(applicationCalls[0].name, 'dsh-apply-demo')
assert.equal((await fetch(applyUrl + '?name=' + encodeURIComponent('bad name!'))).status, 400, '非法 npm 包名 400')
assert.equal((await fetch(applyUrl, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://evil.example' }, body: JSON.stringify({ name: 'dsh-apply-demo', categoryId: 'c1' }) })).status, 403, '申请提交跨源 403')
assert.equal((await fetch(applyUrl, { method: 'PUT' })).status, 405, '非 GET/HEAD/POST 405')
const submitted = await fetch(applyUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'dsh-apply-demo', categoryId: 'c1' }) })
assert.equal(submitted.status, 200)
const submittedBody = await submitted.json()
assert.equal(submittedBody.ok, true)
assert.equal(submittedBody.application.status, 'PENDING')
assert.equal(submittedBody.application.categoryId, 'c1')
assert.equal(applicationCalls.at(-1).kind, 'apply')
assert.equal(applicationCalls.at(-1).name, 'dsh-apply-demo')
assert.equal(applicationCalls.at(-1).categoryId, 'c1')
assert.equal((await fetch(applyUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'dsh-apply-demo' }) })).status, 400, '缺分类 400')
assert.equal((await fetch(applyUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{bad' })).status, 400, '非法 JSON 400')
applicationMode = 'preview-fail'
const missing = await fetch(applyUrl + '?name=dsh-missing')
assert.equal(missing.status, 404, '上游预览 404 透传')
const missingBody = await missing.json()
assert.equal(missingBody.error, '包不存在')
assert.equal(missingBody.code, 'PACKAGE_NOT_FOUND')
applicationMode = 'conflict'
const conflict = await fetch(applyUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'dsh-featured', categoryId: 'c1' }) })
assert.equal(conflict.status, 409, '已收录冲突 409 透传')
assert.equal((await conflict.json()).code, 'ALREADY_FEATURED')
applicationMode = 'submit-fail'
const upstream = await fetch(applyUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'dsh-apply-demo', categoryId: 'c1' }) })
assert.equal(upstream.status, 502, '上游 npm 不可用 502 透传')
assert.equal((await upstream.json()).code, 'REGISTRY_UNAVAILABLE')
applicationMode = 'ok'
await closeServer(serverG)
appG.dispose()


/* ── 11. 精选插件「最近收录」板块:推广位不进横向栏,留在精选插件主列表 ── */
const testHome5 = await mkdtemp(join(tmpdir(), 'dsh-featured-test-'))
homes.push(testHome5)
process.env.DSH_HOME = testHome5
mode = 'promoted'
const promoted = { id: cuidAt(NOW - 60 * DAY_MS), name: 'dsh-promoted', title: '推广位插件', isPromoted: true, isFeatured: true, createdAt: daysAgo(60) }
const recent = [
  { id: cuidAt(NOW - 1 * DAY_MS), name: 'dsh-newest', title: '最新收录', createdAt: daysAgo(1) },
  { id: cuidAt(NOW - 3 * DAY_MS), name: 'dsh-second', title: '次新收录', createdAt: daysAgo(3) },
  { id: cuidAt(NOW - 30 * DAY_MS), name: 'dsh-old', title: '较早收录', createdAt: daysAgo(30) },
]
promotedFixture = { plugins: [promoted, ...recent.slice().reverse()], nextCursor: null, hasNextPage: false }
const appH = makeApp()
const { server: serverH, base: baseH } = await serve(appH.routes)
const railDefault = await waitFor(async () => {
  const b = await fetch(baseH + ROUTE).then((r) => r.json())
  return b.ok && b.data.rail && b.data.rail.length === 3 ? b : null
})
assert.deepEqual(railDefault.data.rail.map((e) => e.package), ['dsh-newest', 'dsh-second', 'dsh-old'], '最近收录:仅按收录时间降序,推广位不进横向栏')
assert.equal(railDefault.data.entries[0].isPromoted, true, '推广位字段透传到客户端')
assert.equal(railDefault.data.entries[0].isFeatured, true, 'isFeatured 字段透传到客户端')
assert.deepEqual(railDefault.data.entries.map((e) => e.package), ['dsh-promoted', 'dsh-old', 'dsh-second', 'dsh-newest'], '主列表保留推广位及上游推荐顺序')
assert.equal(railDefault.data.total, 4)
const railSearch = await fetch(baseH + ROUTE + '?q=' + encodeURIComponent('推广位插件')).then((r) => r.json())
assert.deepEqual(railSearch.data.rail, [], '搜索时不展示最近收录栏')
assert.deepEqual(railSearch.data.entries.map((e) => e.package), ['dsh-promoted'], '推广位插件仍可被搜索命中')
const railSort = await fetch(baseH + ROUTE + '?sort=downloads').then((r) => r.json())
assert.deepEqual(railSort.data.rail, [], '筛选排序时不展示最近收录栏')
assert.equal(railSort.data.entries.length, 4, '非默认视图保留推广位在主列表')
await closeServer(serverH)
appH.dispose()

// 旧版缓存(无 isPromoted 字段)升级后必须丢弃,避免 stale 缓存把推广位当普通插件。
let legacy = await readCache(cacheFile(testHome5))
legacy.version = 2
await writeFile(cacheFile(testHome5), JSON.stringify(legacy), 'utf8')
mode = 'fail'
const appI = makeApp()
const { server: serverI, base: baseI } = await serve(appI.routes)
const legacyBody = await fetch(baseI + ROUTE).then((r) => r.json())
assert.deepEqual(legacyBody.data.entries, [], '旧版缓存被忽略,上游失败时不回退到无推广位字段的旧数据')
await closeServer(serverI)
appI.dispose()

for (const dir of homes) await rm(dir, { recursive: true, force: true })
if (oldDshHome === undefined) delete process.env.DSH_HOME
else process.env.DSH_HOME = oldDshHome
globalThis.fetch = realFetch
console.log('test/plugin.mjs PASSED')
