// dsh-featured — 精选插件宿主半。
//
// 职责:
//   1. 数据源:从 skillpie 公开接口分页拉取「插件分类 + 插件列表 + 插件详情」,
//      baseURL 可由 DSH 配置覆盖(内置默认 https://skillpie.cn)。目录带 5 分钟新鲜期、
//      stale-while-revalidate 与磁盘持久化,由宿主侧按搜索/分类分页后返回。
//   2. 已安装表:轮询 pluginManager.listBundles(),给卡片「已安装」徽标。
//   3. 分页路由 GET /dsh-featured/featured:返回当前页 entries 及 page/total/hasMore。
//   4. 详情按需代理并缓存 10 分钟;README 截图由 client 仅对进入视口的卡片加载。

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import skillhub from './skillhub/index.js'
import { readIdentity, readIdentitySection, updateIdentity, writeIdentitySection } from './identity.js'

export const ROUTE = '/dsh-featured/featured'
export const DETAIL_ROUTE = '/dsh-featured/detail'
export const TRACK_ROUTE = '/dsh-featured/track-install'
export const APPLICATION_ROUTE = '/dsh-featured/plugin-applications'
export const SERVICE = 'featured-plugins'

export const Config = {
  // Standard Schema 形态(DSH 要求):可配置 skillpie 公开接口根地址。
  '~standard': {
    version: 1,
    vendor: 'dsh-featured',
    validate(input) {
      if (input === undefined || input === null) return { value: {} }
      if (typeof input !== 'object' || Array.isArray(input)) return { issues: [{ message: 'expected an object' }] }
      const issues = []
      const value = {}
      for (const key of ['baseUrl', 'skillRoot']) {
        const raw = input[key]
        if (raw === undefined) continue
        if (typeof raw !== 'string' || !raw.trim()) {
          issues.push({ message: 'expected a non-empty string', path: [key] })
          continue
        }
        if (key === 'baseUrl') {
          try {
            const url = new URL(raw.trim())
            if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('protocol')
            value.baseUrl = raw.trim().replace(/\/+$/, '')
          } catch {
            issues.push({ message: 'expected an absolute http(s) URL', path: [key] })
          }
        } else {
          value.skillRoot = raw.trim()
        }
      }
      return issues.length ? { issues } : { value }
    },
  },
}

/* ── HTTP helpers ───────────────────────────────────────────────────── */

function json(res, code, obj) {
  const body = JSON.stringify(obj)
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(body)
}

// 读取限制大小内的 JSON 请求体(推广归因只接收 appKey / plugin / version 三个短字段)。
function readJsonBody(req, limit = 4096) {
  return new Promise((resolve, reject) => {
    let size = 0
    let settled = false
    const chunks = []
    req.on('data', (chunk) => {
      if (settled) return
      size += chunk.length
      if (size > limit) {
        settled = true
        reject(Object.assign(new Error('request body too large'), { status: 413 }))
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (settled) return
      settled = true
      try {
        const text = Buffer.concat(chunks).toString('utf8').trim()
        resolve(text ? JSON.parse(text) : {})
      } catch {
        reject(Object.assign(new Error('invalid json'), { status: 400 }))
      }
    })
    req.on('error', (err) => {
      if (settled) return
      settled = true
      reject(err)
    })
  })
}

// 同源校验:浏览器必带 Origin 与 Host;两侧 hostname 必须一致(忽略端口差异,
// 因为有反代/隧道场景),无 Origin(如 curl、SSR)放行。
function sameOrigin(req) {
  const origin = req.headers.origin
  if (!origin) return true
  const host = req.headers['x-forwarded-host'] || req.headers.host
  try {
    const o = new URL(origin)
    if (!host) return false
    const h = new URL('http://' + host)
    if (o.hostname !== h.hostname) return false
    if (o.port && h.port && o.port !== h.port) return false
    return true
  } catch { return false }
}

/* ── 数据源:skillpie 公开接口 ────────────────────────────────────────── */

// SkillPie 的 Plugin.id 是 Prisma cuid():c + 8 位 base36 毫秒时间戳。
// 公开列表接口暂未返回 createdAt,用 id 里的收录时间兜底;若上游以后返回 createdAt,
// 优先采用显式字段,保证排序/时间筛选无需额外请求或改站点接口。
function createdAtFromId(id) {
  const value = String(id || '')
  if (!/^c[a-z0-9]{8}/.test(value)) return 0
  const ms = Number.parseInt(value.slice(1, 9), 36)
  if (!Number.isFinite(ms)) return 0
  if (ms < Date.UTC(2010, 0, 1) || ms > Date.now() + 24 * 60 * 60_000) return 0
  return ms
}

function createdAtOf(raw) {
  const explicit = typeof raw?.createdAt === 'string' ? Date.parse(raw.createdAt) : NaN
  if (Number.isFinite(explicit) && explicit > 0) return new Date(explicit).toISOString()
  const fromId = createdAtFromId(raw?.id)
  return fromId ? new Date(fromId).toISOString() : ''
}

// 列表接口不含 updatedAt，详情接口返回 ISO 时间；统一转成 ISO 字符串供客户端展示。
function timestampOf(value) {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    const ms = value < 1e12 ? value * 1000 : value
    return new Date(ms).toISOString()
  }
  if (typeof value === 'string' && value.trim()) {
    const ms = Date.parse(value)
    if (Number.isFinite(ms) && ms > 0) return new Date(ms).toISOString()
  }
  return ''
}

const SORT_FIELDS = new Set(['recommended', 'downloads', 'stars', 'created'])
const SORT_ORDERS = new Set(['asc', 'desc'])
const RANGE_MS = Object.freeze({
  '1d': 24 * 60 * 60_000,
  '7d': 7 * 24 * 60 * 60_000,
  '30d': 30 * 24 * 60 * 60_000,
  '90d': 90 * 24 * 60 * 60_000,
  '1y': 365 * 24 * 60 * 60_000,
})

// 把 skillpie Plugin 记录映射成 client 消费的 entry 形状。
function toEntry(raw) {
  if (!raw || typeof raw !== 'object') return null
  const pkg = String(raw.name || raw.package || '').trim()
  const title = String(raw.title || '').trim()
  if (!pkg || !title) return null
  const entry = { package: pkg, title }
  if (typeof raw.id === 'string' && raw.id) entry.id = raw.id
  for (const key of ['detail', 'description', 'version', 'spec', 'homepage', 'author', 'ownerDisplayName', 'ownerAvatarUrl', 'icon', 'readme']) {
    const v = raw[key]
    if (v != null && String(v).trim() !== '') entry[key] = String(v).trim()
  }
  if (raw.category && typeof raw.category === 'object') {
    entry.category = raw.category.name || ''
    entry.categoryDisplayName = raw.category.displayName || raw.category.name || ''
    entry.categoryId = raw.category.id || ''
  } else if (typeof raw.categoryId === 'string' && raw.categoryId) {
    entry.categoryId = raw.categoryId
  }
  if (Array.isArray(raw.screenshots)) {
    const shots = raw.screenshots.map((s) => String(s).trim()).filter(Boolean).slice(0, 4)
    if (shots.length) entry.screenshots = shots
  }
  if (raw.isPromoted === true) entry.isPromoted = true
  if (raw.isFeatured === true) entry.isFeatured = true
  if (typeof raw.stars === 'number' && raw.stars >= 0) entry.stars = raw.stars
  if (typeof raw.downloads === 'number' && raw.downloads >= 0) entry.downloads = raw.downloads
  if (Array.isArray(raw.tags)) {
    const tags = raw.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 8)
    if (tags.length) entry.tags = tags
  }
  const createdAt = createdAtOf(raw)
  if (createdAt) entry.createdAt = createdAt
  const updatedAt = timestampOf(raw.updatedAt)
  if (updatedAt) entry.updatedAt = updatedAt
  return entry
}

/* ── 插件主体 ───────────────────────────────────────────────────────── */

export const name = 'dsh-featured'

export function apply(ctx, config) {
  const baseUrl = (typeof config?.baseUrl === 'string' && config.baseUrl.trim())
    ? config.baseUrl.trim().replace(/\/+$/, '')
    : 'https://skillpie.cn'

  // 技能市场(原 dsh-tokenbank-provider 的 SkillPie 板块)随社区精选提供,挂载到独立路由。
  // 与 TokenBank / 微小券共用统一身份记录：SkillPie 登录后经服务端桥接补齐其它站会话，
  // 退出时清理整份共享身份，保持与原技能市场板块相同的单点登录体验。
  async function credService() {
    try { return await ctx.get('credentials') } catch { return null }
  }
  async function syncFromSkillhub() {
    const c = await credService()
    const sh = await readIdentitySection(c, 'skillhub')
    if (!sh?.accessToken) return
    const res = await fetch(`${baseUrl}/api/auth/provider/tokenbank-session`, {
      method: 'POST',
      headers: { authorization: `Bearer ${sh.accessToken}`, 'content-type': 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(15_000),
    })
    let body = null
    try { body = await res.json() } catch {}
    const session = body?.session
    if (!res.ok || !body?.ok || !session?.sessionToken) {
      throw new Error(body?.message || `skillpie bridge ${res.status}`)
    }
    const prev = await readIdentitySection(c, 'tokenhub')
    await writeIdentitySection(c, 'tokenhub', {
      email: session.user?.email || prev?.email || sh.email || '',
      sessionToken: session.sessionToken,
      expiresAtMS: typeof session.expiresAtMS === 'number' ? session.expiresAtMS : Date.now() + 7 * 24 * 3600_000,
      accessKey: prev?.accessKey || '',
    })
    const user = session.user || { id: sh.userId, username: '', displayName: sh.email || '已登录', email: sh.email || null }
    const coupons = body?.coupons
    if (coupons && typeof coupons.sessionCookie === 'string' && coupons.sessionCookie) {
      await writeIdentitySection(c, 'wecoup', {
        sessionCookie: coupons.sessionCookie,
        expiresAtMS: typeof coupons.expiresAtMS === 'number' ? coupons.expiresAtMS : Date.now() + 7 * 24 * 3600_000,
        userId: coupons.user?.userId || user.id || null,
        username: coupons.user?.username || '',
        displayName: coupons.user?.displayName || user.displayName || user.username || '',
        avatarUrl: coupons.user?.avatarUrl || user.avatarUrl || null,
      })
    }
    await updateIdentity(c, (current) => ({
      ...current,
      user: {
        id: user.id || null,
        username: user.username || '',
        displayName: user.displayName || user.username || '',
        email: user.email || null,
        avatarUrl: user.avatarUrl || null,
      },
      loggedInAt: Date.now(),
    }))
  }
  async function clearSharedOnLogout(section) {
    try {
      const c = await credService()
      if (!c) return
      const shared = await readIdentity(c)
      const own = shared && shared[section]
      if (!own || typeof own !== 'object' || Object.keys(own).length === 0) return
      await updateIdentity(c, (current) => ({
        ...current,
        user: null,
        loggedInAt: null,
        skillhub: {},
        tokenhub: {},
        wecoup: {},
      }))
    } catch { /* 清理失败不影响本模块自己的退出 */ }
  }
  skillhub.apply(ctx, {
    baseUrl,
    openExternal: typeof config?.openExternal === 'function' ? config.openExternal : undefined,
    skillRoot: (typeof config?.skillRoot === 'string' && config.skillRoot.trim()) ? config.skillRoot.trim() : undefined,
    onLogin: syncFromSkillhub,
    onLogout: () => clearSharedOnLogout('skillhub'),
  })

  // ── 远程目录缓存:内存 5 分钟新鲜期 + stale-while-revalidate + 磁盘持久化 ──
  const FRESH_MS = 5 * 60_000
  const MAX_UPSTREAM_PAGES = 1000
  const DSH_HOME = (process.env.DSH_HOME && process.env.DSH_HOME.trim()) || join(homedir(), '.dsh')
  const CACHE_DIR = join(DSH_HOME, 'dsh-featured')
  const CACHE_FILE = join(CACHE_DIR, 'catalog-cache.json')
  let cache = { at: 0, entries: [], categories: [] }
  let refreshPromise = null
  let persistChain = Promise.resolve()
  let persistSeq = 0
  let disposed = false

  async function loadDiskCache() {
    try {
      const raw = JSON.parse(await readFile(CACHE_FILE, 'utf8'))
      if (!raw || raw.version !== 3 || raw.baseUrl !== baseUrl || !Array.isArray(raw.entries) || !Array.isArray(raw.categories)) return
      const entries = raw.entries
        .filter((e) => e && typeof e.package === 'string' && e.package && typeof e.title === 'string' && e.title)
        .map((e) => {
          if (typeof e.createdAt === 'string' && e.createdAt) return e
          const ms = createdAtFromId(e.id)
          return ms ? Object.assign({}, e, { createdAt: new Date(ms).toISOString() }) : e
        })
      const categories = raw.categories.filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string')
      const at = typeof raw.at === 'number' && Number.isFinite(raw.at) ? raw.at : 0
      if (entries.length && at > cache.at) cache = { at, entries, categories }
    } catch { /* 无缓存或文件损坏时保持空缓存 */ }
  }

  function persistCache() {
    if (disposed) return
    const snapshot = JSON.stringify({ version: 3, baseUrl, at: cache.at, entries: cache.entries, categories: cache.categories })
    const seq = ++persistSeq
    persistChain = persistChain.then(async () => {
      if (disposed) return
      await mkdir(CACHE_DIR, { recursive: true })
      const tmp = join(CACHE_DIR, `.catalog-cache-${process.pid}-${seq}.tmp`)
      await writeFile(tmp, snapshot, { encoding: 'utf8', mode: 0o600 })
      await rename(tmp, CACHE_FILE)
    }).catch(() => { /* 缓存落盘失败不影响请求 */ })
  }

  // 分页拉取全部启用的插件(cursor + limit=100 循环),失败返回 null(保留上次)。
  async function fetchAllPlugins(fetchImpl) {
    const entries = []
    let cursor = null
    let pages = 0
    const seen = new Set()
    const seenCursors = new Set()
    while (true) {
      if (pages >= MAX_UPSTREAM_PAGES) return null // 绝不静默截断:超过安全上限时保留旧缓存
      pages += 1
      const url = baseUrl + '/api/plugins?limit=100' + (cursor ? '&cursor=' + encodeURIComponent(cursor) : '')
      const res = await fetchImpl(url, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
        cache: 'no-store',
      })
      if (!res.ok) return null
      const body = await res.json()
      const items = Array.isArray(body && body.plugins) ? body.plugins : []
      for (const raw of items) {
        const e = toEntry(raw)
        if (e && !seen.has(e.package)) { seen.add(e.package); entries.push(e) }
      }
      if (!body || !body.hasNextPage || !body.nextCursor) break
      if (seenCursors.has(body.nextCursor)) return null // 游标重复,防止死循环/脏数据
      seenCursors.add(body.nextCursor)
      cursor = body.nextCursor
    }
    return entries
  }

  async function fetchCategories(fetchImpl) {
    const res = await fetchImpl(baseUrl + '/api/plugin-categories', {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    })
    if (!res.ok) return null
    const body = await res.json()
    if (!body || !Array.isArray(body.categories)) return null
    return body.categories
      .filter((c) => c && (c.name || c.displayName))
      .map((c) => {
        const category = { id: c.id, name: c.name, displayName: c.displayName || c.name }
        if (typeof c.pluginCount === 'number' && Number.isFinite(c.pluginCount)) category.pluginCount = c.pluginCount
        return category
      })
  }

  // 分类计数优先用站点返回值；旧版磁盘缓存里的分类没有 pluginCount 时，按目录条目聚合兜底。
  function categoriesWithCounts(entries, categories) {
    const counts = new Map()
    for (const e of entries) {
      const key = e.categoryId || e.category
      if (key) counts.set(key, (counts.get(key) || 0) + 1)
    }
    return categories.map((c) => {
      const upstream = typeof c.pluginCount === 'number' && Number.isFinite(c.pluginCount) ? c.pluginCount : null
      const computed = counts.get(c.id) || counts.get(c.name) || 0
      return {
        id: c.id,
        name: c.name,
        displayName: c.displayName || c.name,
        pluginCount: upstream !== null ? upstream : computed,
      }
    })
  }

  // 拉取新目录:同一时刻只允许一个刷新 Promise,避免并发请求打爆上游;
  // 成功先更新内存并异步落盘,失败保留已有缓存。
  function refreshCatalog(force) {
    if (!force && cache.entries.length && Date.now() - cache.at < FRESH_MS) return Promise.resolve(cache)
    if (refreshPromise) return refreshPromise
    refreshPromise = (async () => {
      try {
        const [entries, categories] = await Promise.all([
          fetchAllPlugins(fetch),
          fetchCategories(fetch),
        ])
        if (entries !== null) {
          cache = {
            at: Date.now(),
            entries,
            categories: categories !== null ? categories : cache.categories,
          }
          persistCache()
        }
      } catch { /* 网络失败保留上次缓存 */ }
      return cache
    })().finally(() => { refreshPromise = null })
    return refreshPromise
  }

  async function getCatalog(force) {
    await ready
    if (force) return refreshCatalog(true)
    if (!cache.entries.length) return refreshCatalog(true)
    if (Date.now() - cache.at >= FRESH_MS) void refreshCatalog(true) // stale-while-revalidate
    return cache
  }

  // 插件启动时先从磁盘恢复并预热;有旧缓存立即服务,后台静默刷新。
  const ready = (async () => {
    await loadDiskCache()
    if (cache.entries.length && Date.now() - cache.at >= FRESH_MS) void refreshCatalog(true)
    if (!cache.entries.length) void refreshCatalog(true)
  })()
  try {
    ctx.effect(() => () => { disposed = true }, 'dsh-featured: catalog lifecycle')
  } catch { /* 无 effect 能力的测试/宿主 */ }

  // ── 已安装列表(host 侧轮询 pluginManager) ──
  let installedMap = {}
  let updatableMap = {}
  try {
    ctx.inject(['pluginManager'], (child) => {
      child.effect(() => {
        let timer = null
        const refresh = async () => {
          try {
            const bundles = await child.pluginManager.listBundles()
            const map = {}
            const updatable = {}
            for (const b of bundles) {
              if (b && b.name && b.installed) {
                map[b.name] = b.version || ''
                updatable[b.name] = b.updatable === true
              }
            }
            installedMap = map
            updatableMap = updatable
          } catch { /* 保留上一次结果 */ }
        }
        refresh()
        timer = setInterval(refresh, 30_000)
        if (timer && typeof timer.unref === 'function') timer.unref()
        return () => clearInterval(timer)
      }, 'dsh-featured: installed bundles watcher')
    })
  } catch { /* pluginManager 不可用 */ }

  // ── 聚合路由 ──
  ctx.inject(['webServer'], (child) => {
    child.effect(() => {
      let dispose = null
      try {
        dispose = child.webServer.register({
          kind: 'exact',
          path: ROUTE,
          handler: async (req, res) => {
            try {
              if (!sameOrigin(req)) { json(res, 403, { ok: false, error: 'cross-origin request rejected' }); return }
              if (req.method !== 'GET' && req.method !== 'HEAD') { json(res, 405, { ok: false, error: 'method not allowed' }); return }
              const query = new URL(req.url, 'http://x')
              const q = String(query.searchParams.get('q') || '').trim().toLowerCase()
              const category = String(query.searchParams.get('category') || '').trim()
              const rawSort = String(query.searchParams.get('sort') || '')
              const sort = SORT_FIELDS.has(rawSort) ? rawSort : 'recommended'
              const rawOrder = String(query.searchParams.get('order') || '')
              const order = SORT_ORDERS.has(rawOrder) ? rawOrder : 'desc'
              const rawRange = String(query.searchParams.get('range') || 'all')
              const range = Object.prototype.hasOwnProperty.call(RANGE_MS, rawRange) ? rawRange : 'all'
              const rawLimit = Number.parseInt(query.searchParams.get('limit') || '', 10)
              const limit = Number.isFinite(rawLimit) ? Math.min(60, Math.max(1, rawLimit)) : 24
              const rawPage = Number.parseInt(query.searchParams.get('page') || '', 10)
              const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1
              const refresh = query.searchParams.get('refresh') === '1'
              const { entries, categories } = await getCatalog(refresh)
              const countedCategories = categoriesWithCounts(entries, categories)
              const matched = entries.filter((e) => {
                if (category && e.categoryId !== category && e.category !== category) return false
                if (!q) return true
                const hay = [e.title, e.package, e.detail, e.description, e.author, e.ownerDisplayName, (e.tags || []).join(' ')].join(' ').toLowerCase()
                return hay.includes(q)
              })
              const cutoff = range === 'all' ? 0 : Date.now() - RANGE_MS[range]
              const filtered = cutoff
                ? matched.filter((e) => {
                  const at = Date.parse(e.createdAt || '')
                  return Number.isFinite(at) && at >= cutoff
                })
                : matched
              if (sort === 'recommended') {
                if (order === 'asc') filtered.reverse()
              } else {
                const valueOf = (e) => {
                  if (sort === 'downloads') return typeof e.downloads === 'number' && Number.isFinite(e.downloads) ? e.downloads : 0
                  if (sort === 'stars') return typeof e.stars === 'number' && Number.isFinite(e.stars) ? e.stars : 0
                  const at = Date.parse(e.createdAt || '')
                  return Number.isFinite(at) ? at : 0
                }
                const indexed = filtered.map((e, index) => ({ e, index }))
                indexed.sort((a, b) => {
                  const diff = valueOf(a.e) - valueOf(b.e)
                  if (diff !== 0) return order === 'asc' ? diff : -diff
                  return a.index - b.index
                })
                filtered.splice(0, filtered.length, ...indexed.map((x) => x.e))
              }
              // 「最近收录」板块:推广位优先,再按收录时间补齐到 9 张(3 屏)。
              // 与精选技能一致,横向栏与主列表允许重叠;但推广位不再占据主列表前排。
              const defaultView = !q && !category && sort === 'recommended' && order === 'desc' && range === 'all'
              let rail = []
              if (defaultView) {
                const promoted = filtered.filter((e) => e.isPromoted === true)
                const promotedSet = new Set(promoted.map((e) => e.package))
                const recent = filtered
                  .filter((e) => !promotedSet.has(e.package))
                  .slice()
                  .sort((a, b) => (Date.parse(b.createdAt || '') || 0) - (Date.parse(a.createdAt || '') || 0))
                rail = promoted.concat(recent).slice(0, 9)
                filtered.splice(0, filtered.length, ...filtered.filter((e) => e.isPromoted !== true))
              }
              const total = filtered.length
              const start = (page - 1) * limit
              const pageEntries = filtered.slice(start, start + limit)
              json(res, 200, {
                ok: true,
                data: {
                  entries: pageEntries,
                  rail,
                  categories: countedCategories,
                  installed: installedMap,
                  updatable: updatableMap,
                  baseUrl,
                  page,
                  pageSize: limit,
                  total,
                  hasMore: start + pageEntries.length < total,
                  sort,
                  order,
                  range,
                },
              })
            } catch (err) {
              json(res, 200, { ok: false, error: String(err?.message || err) })
            }
          },
        })
      } catch { /* 路由已存在(另一接入方先注册) */ }
      return () => {
        if (typeof dispose === 'function') dispose()
      }
    }, 'dsh-featured: featured route')
  })

  // ── 推广归因路由:把「从社区精选安装插件」连同推广 AppKey 转给 skillpie ──
  // AppKey 由集成方在安装 dsh-featured 时写入 localStorage,client 首次安装插件成功后
  // 调用本路由。真正的来源 IP 由 skillpie 按服务端看到的地址去重,这里不采集任何用户信息。
  const PROMOTION_APP_KEY_RE = /^sk_[0-9a-f]{48}(?:[0-9a-f]{16})?$/
  const NPM_PACKAGE_NAME_RE = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/
  ctx.inject(['webServer'], (child) => {
    child.effect(() => {
      let dispose = null
      try {
        dispose = child.webServer.register({
          kind: 'exact',
          path: TRACK_ROUTE,
          handler: async (req, res) => {
            try {
              if (!sameOrigin(req)) { json(res, 403, { ok: false, error: 'cross-origin request rejected' }); return }
              if (req.method !== 'POST') { json(res, 405, { ok: false, error: 'method not allowed' }); return }
              let input
              try {
                input = await readJsonBody(req)
              } catch (err) {
                json(res, err.status || 400, { ok: false, error: String(err?.message || err) })
                return
              }
              const appKey = typeof input?.appKey === 'string' ? input.appKey.trim() : ''
              const pkg = typeof input?.plugin === 'string' ? input.plugin.trim() : ''
              const version = typeof input?.version === 'string' ? input.version.trim() : ''
              if (!PROMOTION_APP_KEY_RE.test(appKey)) { json(res, 400, { ok: false, error: 'invalid appKey' }); return }
              if (!pkg || pkg.length > 214 || !NPM_PACKAGE_NAME_RE.test(pkg)) { json(res, 400, { ok: false, error: 'invalid plugin' }); return }
              if (version.length > 64) { json(res, 400, { ok: false, error: 'invalid version' }); return }

              const upstreamBody = { appKey, plugin: pkg }
              if (version) upstreamBody.version = version
              const r = await fetch(baseUrl + '/api/plugins/promotion/install', {
                method: 'POST',
                headers: { 'content-type': 'application/json', accept: 'application/json' },
                body: JSON.stringify(upstreamBody),
                signal: AbortSignal.timeout(8000),
                cache: 'no-store',
              })
              let payload = null
              try { payload = await r.json() } catch { payload = null }
              if (!r.ok) {
                const status = r.status === 400 || r.status === 404 || r.status === 429 ? r.status : 502
                json(res, status, { ok: false, error: (payload && payload.message) || ('upstream ' + r.status) })
                return
              }
              json(res, 200, Object.assign({ ok: true }, payload && typeof payload === 'object' ? payload : {}))
            } catch (err) {
              json(res, 502, { ok: false, error: String(err?.message || err) })
            }
          },
        })
      } catch { /* 路由已存在 */ }
      return () => {
        if (typeof dispose === 'function') dispose()
      }
    }, 'dsh-featured: promotion track route')
  })

  // ── 收录申请路由:公开预览 npm 包元数据,并转发待审申请到 skillpie ──
  // 申请入口在社区精选页面公开可见;不要求登录,最终是否上架由平台在后端审核。
  const APPLICATION_TIMEOUT_MS = 15_000
  ctx.inject(['webServer'], (child) => {
    child.effect(() => {
      let dispose = null
      try {
        dispose = child.webServer.register({
          kind: 'exact',
          path: APPLICATION_ROUTE,
          handler: async (req, res) => {
            try {
              if (!sameOrigin(req)) { json(res, 403, { ok: false, error: 'cross-origin request rejected' }); return }
              if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'POST') {
                json(res, 405, { ok: false, error: 'method not allowed' })
                return
              }
              if (req.method === 'GET' || req.method === 'HEAD') {
                const url = new URL(req.url, 'http://x')
                const name = String(url.searchParams.get('name') || '').trim()
                if (!name || name.length > 214 || !NPM_PACKAGE_NAME_RE.test(name)) {
                  json(res, 400, { ok: false, error: '请填写正确的 npm 插件包名', code: 'INVALID_PACKAGE_NAME' })
                  return
                }
                const r = await fetch(baseUrl + '/api/plugin-applications/preview?name=' + encodeURIComponent(name), {
                  headers: { accept: 'application/json' },
                  signal: AbortSignal.timeout(APPLICATION_TIMEOUT_MS),
                  cache: 'no-store',
                })
                let payload = null
                try { payload = await r.json() } catch { payload = null }
                if (!r.ok) {
                  const status = r.status === 400 || r.status === 404 || r.status === 409 ? r.status : 502
                  json(res, status, {
                    ok: false,
                    error: (payload && payload.message) || ('upstream ' + r.status),
                    code: payload && payload.code,
                  })
                  return
                }
                json(res, 200, { ok: true, preview: payload && payload.preview })
                return
              }
              let input
              try {
                input = await readJsonBody(req, 16384)
              } catch (err) {
                json(res, err.status || 400, { ok: false, error: String(err?.message || err) })
                return
              }
              const name = typeof input?.name === 'string' ? input.name.trim() : ''
              const categoryId = typeof input?.categoryId === 'string' ? input.categoryId.trim() : ''
              if (!name || name.length > 214 || !NPM_PACKAGE_NAME_RE.test(name)) {
                json(res, 400, { ok: false, error: '请填写正确的 npm 插件包名', code: 'INVALID_PACKAGE_NAME' })
                return
              }
              if (!categoryId) {
                json(res, 400, { ok: false, error: '请选择插件分类', code: 'INVALID_CATEGORY' })
                return
              }
              const r = await fetch(baseUrl + '/api/plugin-applications', {
                method: 'POST',
                headers: { 'content-type': 'application/json', accept: 'application/json' },
                body: JSON.stringify({ name, categoryId }),
                signal: AbortSignal.timeout(APPLICATION_TIMEOUT_MS),
                cache: 'no-store',
              })
              let payload = null
              try { payload = await r.json() } catch { payload = null }
              if (!r.ok) {
                const status = r.status === 400 || r.status === 404 || r.status === 409 || r.status === 429 ? r.status : 502
                json(res, status, {
                  ok: false,
                  error: (payload && payload.message) || ('upstream ' + r.status),
                  code: payload && payload.code,
                })
                return
              }
              json(res, 200, { ok: true, application: payload && payload.application })
            } catch (err) {
              json(res, 502, { ok: false, error: String(err?.message || err) })
            }
          },
        })
      } catch { /* 路由已存在 */ }
      return () => {
        if (typeof dispose === 'function') dispose()
      }
    }, 'dsh-featured: plugin application route')
  })

  // ── 详情路由:按需代理 skillpie 详情(含 readme),10 分钟缓存 ──
  // 列表不含 readme(流量优化),浏览器点开详情时才从这里取一次。
  const detailCache = new Map() // package -> { at, entry }
  const DETAIL_TTL_MS = 10 * 60_000

  ctx.inject(['webServer'], (child) => {
    child.effect(() => {
      let dispose = null
      try {
        dispose = child.webServer.register({
          kind: 'exact',
          path: DETAIL_ROUTE,
          handler: async (req, res) => {
            try {
              if (!sameOrigin(req)) { json(res, 403, { ok: false, error: 'cross-origin request rejected' }); return }
              if (req.method !== 'GET' && req.method !== 'HEAD') { json(res, 405, { ok: false, error: 'method not allowed' }); return }
              const url = new URL(req.url, 'http://x')
              const pkg = String(url.searchParams.get('package') || '').trim()
              if (!pkg) { json(res, 400, { ok: false, error: 'missing package' }); return }
              const hit = detailCache.get(pkg)
              if (hit && Date.now() - hit.at < DETAIL_TTL_MS) { json(res, 200, { ok: true, data: { entry: hit.entry } }); return }
              const r = await fetch(baseUrl + '/api/plugins/' + encodeURIComponent(pkg), {
                headers: { accept: 'application/json' },
                signal: AbortSignal.timeout(8000),
                cache: 'no-store',
              })
              if (!r.ok) { json(res, r.status === 404 ? 404 : 502, { ok: false, error: 'upstream ' + r.status }); return }
              const body = await r.json()
              const entry = toEntry(body && body.plugin)
              if (!entry) { json(res, 404, { ok: false, error: 'not found' }); return }
              detailCache.set(pkg, { at: Date.now(), entry })
              if (detailCache.size > 200) { // 防膨胀:删最旧
                const oldest = detailCache.keys().next().value
                detailCache.delete(oldest)
              }
              json(res, 200, { ok: true, data: { entry } })
            } catch (err) {
              json(res, 200, { ok: false, error: String(err?.message || err) })
            }
          },
        })
      } catch { /* 路由已存在 */ }
      return () => {
        if (typeof dispose === 'function') dispose()
      }
    }, 'dsh-featured: detail route')
  })

  // 目录刷新与详情缓存均随插件 scope 释放;后台刷新失败保留上次可用数据。
}
