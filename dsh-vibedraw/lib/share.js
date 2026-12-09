/**
 * dsh-vibedraw — 单张绘图的公网分享。
 *
 * 一条分享 = 一个不可猜的 token + 绘图 id。凭 token 只能做三件事：
 *   GET  /dsh-vibedraw/share/<token>/               分享页（标题 + 这张图）
 *   GET  /dsh-vibedraw/share/<token>/drawing.svg    这张图的 SVG（页面上当图片显示）
 *   GET  /dsh-vibedraw/share/<token>/download       下载 SVG
 * 响应里不出现绘图记录、文件路径与原始报错，所以这段路由可以直接对外。
 *
 * 图一律按「图片」给出：SVG 里即使带了脚本也不会执行；直接打开 SVG 地址时，
 * 响应头里的 CSP sandbox 把它关进不透明源、禁掉脚本——公网访客所在的源上跑不了任何页面脚本。
 *
 * 公网可达性不在本模块：由公网网关插件提供服务 `publicMount`（契约见 dsh-remote-relay 的 README），
 * 这里只在拿得到网关时把 `/dsh-vibedraw/share/<token>` 挂出去；拿不到就只有本机地址。
 * 两边互不依赖，本模块可在纯 Node 进程里测试。
 *
 * @module dsh-vibedraw/share
 */

import { randomBytes, randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { MAX_KIND_LENGTH, MAX_NAME_LENGTH, readSvg } from './store.js'

/** 分享路由的前缀。webServer 的前缀匹配是「p 或 p/」，`/dsh-vibedraw/share/<token>/…` 都会进来。 */
export const SHARE_ROUTE_PREFIX = '/dsh-vibedraw/share'
/** 公网网关的服务名：可选服务，每次用到才取，拿不到不等待、不报错。 */
export const GATEWAY_SERVICE = 'publicMount'

const SHARE_STORE_VERSION = 1
const MAX_SHARES = 64
const SHARE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{20,40}$/
/** 开链接后等链路上线的最长时间（只是为了让面板立刻拿到公网地址，不影响后续状态）。 */
export const SHARE_SETTLE_TIMEOUT_MS = 1500
/** 分享页上图的兜底画幅：SVG 自己没写尺寸时用。 */
const FALLBACK_SIZE = Object.freeze({ width: 960, height: 600 })

const SHARE_TEXT = Object.freeze({
  expired: '链接已失效：这条公网链接已被撤销，或图已被移除。',
  unavailable: '这张图暂时打不开，请稍后再试。',
})

const BASE_HEADERS = Object.freeze({
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
  // 分享页自己不许被别的站点套嵌；SVG 只当图片显示，不受这个头影响。
  'X-Frame-Options': 'DENY',
})
const PAGE_HEADERS = { ...BASE_HEADERS, 'Content-Type': 'text/html; charset=utf-8' }
const JSON_HEADERS = { ...BASE_HEADERS, 'Content-Type': 'application/json; charset=utf-8' }
/** SVG 的响应头：被当成文档直接打开时关进沙箱（不透明源、不执行脚本）；当图片加载时这个头不起作用，动画照常。 */
const SVG_HEADERS = Object.freeze({
  ...BASE_HEADERS,
  'Content-Type': 'image/svg+xml; charset=utf-8',
  'Content-Security-Policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'",
})

function messageOf(error) {
  return error instanceof Error ? error.message : String(error)
}
const nowIso = () => new Date().toISOString()
const clone = (value) => JSON.parse(JSON.stringify(value))

/** 带 HTTP 状态的业务错误：路由边界按 status 回应，其余一律按 500 处理且不外泄文案。 */
function httpError(status, message) {
  return Object.assign(new Error(message), { status })
}

function cleanText(value, fallback, max) {
  const text = typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim() : ''
  return (text || fallback).slice(0, max)
}

function normalizeKind(value) {
  const text = typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim() : ''
  return text ? text.slice(0, MAX_KIND_LENGTH) : null
}

function normalizeShares(parsed) {
  const list = Array.isArray(parsed?.shares) ? parsed.shares : []
  const seen = new Set()
  const shares = []
  for (const item of list) {
    if (!item || typeof item.id !== 'string' || typeof item.token !== 'string') continue
    if (!SHARE_TOKEN_PATTERN.test(item.token) || typeof item.drawingId !== 'string') continue
    if (seen.has(item.token) || seen.has(item.id)) continue
    seen.add(item.token)
    seen.add(item.id)
    shares.push({
      id: item.id,
      token: item.token,
      drawingId: item.drawingId,
      name: cleanText(item.name, '绘图', MAX_NAME_LENGTH),
      kind: normalizeKind(item.kind),
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : nowIso(),
      lastAccessAt: typeof item.lastAccessAt === 'string' ? item.lastAccessAt : null,
      hits: Number.isFinite(item.hits) ? item.hits : 0,
    })
  }
  return { version: SHARE_STORE_VERSION, shares: shares.slice(0, MAX_SHARES) }
}

/**
 * 分享记录：`<home>/dsh-vibedraw/shares.json`。写法与绘图存储一致（串行、临时文件 + rename、0o600）。
 * 访问计数只改内存，攒 3 秒再落盘——公网每次请求都会计一次，不能每次都写文件。
 */
export class ShareStore {
  constructor({ dir }) {
    this.dir = dir
    this.file = join(dir, 'shares.json')
    this.data = { version: SHARE_STORE_VERSION, shares: [] }
    this.loading = null
    this.writes = Promise.resolve()
    this.dirty = false
    this.flushTimer = null
  }

  async ready() {
    if (!this.loading) {
      this.loading = this.#load().catch((error) => {
        this.loading = null
        throw error
      })
    }
    return this.loading
  }

  async #load() {
    await mkdir(this.dir, { recursive: true, mode: 0o700 })
    try {
      this.data = normalizeShares(JSON.parse(await readFile(this.file, 'utf8')))
    } catch (error) {
      // 文件不存在是正常的首次启动；别的错误（损坏、没权限）按空数据起步，不让面板打不开。
      if (error?.code !== 'ENOENT') console.warn('dsh-vibedraw: share store load failed, starting empty —', messageOf(error))
      this.data = { version: SHARE_STORE_VERSION, shares: [] }
    }
    return this
  }

  snapshot() {
    return clone(this.data)
  }

  get(id) {
    return this.data.shares.find((share) => share.id === id) ?? null
  }

  getByToken(token) {
    if (typeof token !== 'string' || !SHARE_TOKEN_PATTERN.test(token)) return null
    return this.data.shares.find((share) => share.token === token) ?? null
  }

  listByDrawing(drawingId) {
    return this.data.shares.filter((share) => share.drawingId === drawingId).map(clone)
  }

  async create({ drawingId, name, kind }) {
    if (this.data.shares.length >= MAX_SHARES) throw new Error(`公网链接数量已达上限（${MAX_SHARES}）/ too many shares`)
    const record = {
      id: randomUUID(),
      // 24 字符、144 位随机：链接本身就是凭据，不能像远程码那样可被枚举。
      token: randomBytes(18).toString('base64url'),
      drawingId,
      name: cleanText(name, '绘图', MAX_NAME_LENGTH),
      kind: normalizeKind(kind),
      createdAt: nowIso(),
      lastAccessAt: null,
      hits: 0,
    }
    this.data.shares.push(record)
    await this.#persist()
    return clone(record)
  }

  /** 只改传进来的字段（name / kind 为 undefined 表示保持原值；kind 传 null 表示清除）。 */
  async update(id, patch = {}) {
    const record = this.get(id)
    if (!record) return null
    if (patch.name !== undefined) record.name = cleanText(patch.name, record.name, MAX_NAME_LENGTH)
    if (patch.kind !== undefined) record.kind = normalizeKind(patch.kind)
    await this.#persist()
    return clone(record)
  }

  async remove(id) {
    const index = this.data.shares.findIndex((share) => share.id === id)
    if (index === -1) return null
    const [record] = this.data.shares.splice(index, 1)
    await this.#persist()
    return record
  }

  /** 记一次访问：先改内存，稍后合并落盘。 */
  touch(id) {
    const record = this.get(id)
    if (!record) return
    record.hits += 1
    record.lastAccessAt = nowIso()
    this.dirty = true
    if (this.flushTimer) return
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null
      if (!this.dirty) return
      this.dirty = false
      this.#persist().catch((error) => console.warn('dsh-vibedraw: share store flush failed —', messageOf(error)))
    }, 3000)
    this.flushTimer.unref?.()
  }

  /** 把还没落盘的访问计数立刻写掉（测试与卸载时用）。 */
  async flush() {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer)
      this.flushTimer = null
    }
    if (!this.dirty) return
    this.dirty = false
    await this.#persist()
  }

  async #persist() {
    const json = JSON.stringify(this.data, null, 2)
    const run = async () => {
      const temporary = `${this.file}.${process.pid}.tmp`
      await writeFile(temporary, json, { mode: 0o600 })
      await rename(temporary, this.file)
    }
    const next = this.writes.then(run, run)
    this.writes = next.catch(() => {})
    await next
  }
}

/**
 * 把分享路由下的路径拆成 `{ token, view }`：view 只会是 ''（分享页）、'drawing.svg' 或 'download'。
 * 不是这个形状的路径一律返回 null——前缀路由会把 `/dsh-vibedraw/share/…` 整棵子树都送进来，处理器自己要守门。
 */
export function parseSharePath(pathname) {
  if (typeof pathname !== 'string' || !pathname.startsWith(`${SHARE_ROUTE_PREFIX}/`)) return null
  const rest = pathname.slice(SHARE_ROUTE_PREFIX.length + 1)
  const slash = rest.indexOf('/')
  const token = slash === -1 ? rest : rest.slice(0, slash)
  if (!SHARE_TOKEN_PATTERN.test(token)) return null
  const view = slash === -1 ? '' : rest.slice(slash + 1)
  // `<token>/` 等同 `<token>`：地址有没有结尾斜杠都打得开，页面里的相对地址按当前地址推算。
  if (view !== '' && view !== 'drawing.svg' && view !== 'download') return null
  return { token, view }
}

/** 挂到公网的本机路径（不带结尾斜杠）：网关只放行它下面的子路径。 */
export function sharePrefixOf(share) {
  return `${SHARE_ROUTE_PREFIX}/${share.token}`
}

export function sharePathOf(share) {
  return `${sharePrefixOf(share)}/`
}

/** 网关侧的挂载标识：一条分享一个，撤销时按它摘掉。 */
export function shareMountKeyOf(share) {
  return `dsh-vibedraw:share:${share.id}`
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch])
}

/** 内联进 `<script>` 的 JSON：`<` 一律转义，页面数据里出现 `</script>` 也不会把脚本截断。 */
function jsonForScript(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')
}

/** 下载文件名的主干：去掉结尾的 .svg、控制字符，限长；空了就叫 diagram。 */
function fileStemOf(name) {
  const text = typeof name === 'string' ? name.replace(/[\u0000-\u001f\u007f/\\]/g, ' ').replace(/\s+/g, ' ').trim().replace(/\.svg$/i, '') : ''
  return [...text].slice(0, 60).join('') || 'diagram'
}

/** RFC 6266：ASCII 回退名 + UTF-8 扩展名，中文名在各家浏览器里都能存对。 */
export function contentDisposition(name) {
  const stem = fileStemOf(name)
  const ascii = `${(/[A-Za-z0-9]/.test(stem) ? stem : '').replace(/[^\x20-\x7e]|["\\]/g, '_') || 'diagram'}.svg`
  const encoded = encodeURIComponent(`${stem}.svg`).replace(/['()*]/g, (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`)
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`
}

/**
 * 分享页脚本：经 `.toString()` 序列化后内联进页面，只能用入参与浏览器全局。
 * 职责：切换「适应宽度 / 原始大小」；图加载失败时给出提示。
 */
function sharePageRuntime(init) {
  var sheet = document.getElementById('sheet')
  var button = document.getElementById('zoom')
  var image = document.getElementById('drawing')
  var notice = document.getElementById('notice')
  var actual = false
  function show(text) {
    if (!notice) return
    notice.textContent = text
    notice.hidden = text === ''
  }
  if (button) {
    button.addEventListener('click', function () {
      actual = !actual
      if (sheet) sheet.classList.toggle('actual', actual)
      button.textContent = actual ? init.actualText : init.fitText
      button.setAttribute('aria-pressed', actual ? 'true' : 'false')
    })
  }
  if (image) image.addEventListener('error', function () { show(init.unavailableText) })
}

/** 分享页：标题 + 这张图（按图片显示）。`notice` 有值时只显示这句提示（链接失效 / 暂时打不开）。 */
export function renderSharePage(view) {
  const name = cleanText(view.name, '绘图', MAX_NAME_LENGTH)
  const kind = normalizeKind(view.kind)
  const notice = typeof view.notice === 'string' ? view.notice : ''
  const width = Number.isFinite(view.width) && view.width > 0 ? Math.round(view.width) : FALLBACK_SIZE.width
  const height = Number.isFinite(view.height) && view.height > 0 ? Math.round(view.height) : FALLBACK_SIZE.height
  const init = { fitText: '适应宽度', actualText: '原始大小', downloadText: '下载 SVG', unavailableText: SHARE_TEXT.unavailable }
  const title = escapeHtml(name)
  const downloadName = escapeHtml(`${fileStemOf(name)}.svg`)
  const body = notice
    ? `<div id="notice">${escapeHtml(notice)}</div>`
    : `<header class="bar">
  <div class="heading">
    <h1>${title}</h1>
    <div class="meta">${kind ? `${escapeHtml(kind)} · ` : ''}${width} × ${height}</div>
  </div>
  <div class="actions">
    <button id="zoom" class="button" type="button" aria-pressed="false">${init.fitText}</button>
    <a id="download" class="button" href="download" download="${downloadName}">${init.downloadText}</a>
  </div>
</header>
<main class="stage"><div id="sheet" class="sheet"><img id="drawing" src="drawing.svg" alt="${title}" draggable="false"></div></main>
<div id="notice" hidden></div>
<script data-dsh-vibedraw-share="init">window.__DSH_VIBEDRAW_SHARE__=${jsonForScript(init)};</script>
<script data-dsh-vibedraw-share="runtime">(${sharePageRuntime.toString()})(window.__DSH_VIBEDRAW_SHARE__ || {});</script>`
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${title}</title>
<style data-dsh-vibedraw-share="shell">
:root { color-scheme: light dark; --bg: #f5f6fa; --text: #171a21; --muted: #6b7280; --line: rgba(20, 24, 33, .1); --control: #ffffff; --control-text: #171a21; }
@media (prefers-color-scheme: dark) { :root { --bg: #0d111c; --text: #e6eaf2; --muted: #8b94a7; --line: rgba(255, 255, 255, .12); --control: #1a2133; --control-text: #e6eaf2; } }
* { box-sizing: border-box; }
html, body { margin: 0; min-height: 100%; }
body { display: flex; flex-direction: column; background: var(--bg); color: var(--text); font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; }
.bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 12px 20px; border-bottom: 1px solid var(--line); }
.heading { flex: 1 1 auto; min-width: 0; }
h1 { margin: 0; font-size: 16px; font-weight: 600; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.meta { font-size: 12px; color: var(--muted); margin-top: 2px; }
.actions { display: flex; align-items: center; gap: 8px; flex: 0 0 auto; }
.button { appearance: none; font: inherit; font-size: 13px; font-weight: 500; height: 30px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--line); background: var(--control); color: var(--control-text); cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
.button:hover { filter: brightness(1.06); }
.button:focus-visible { outline: 2px solid #3b6cf6; outline-offset: 2px; }
.stage { flex: 1 1 auto; display: flex; justify-content: center; align-items: flex-start; padding: 24px; overflow: auto; }
/* 图铺在白纸上：图是按浅色底画的，深色模式下纸仍然是白的 */
.sheet { flex: 0 0 auto; width: min(100%, ${width}px); background: #ffffff; border-radius: 8px; box-shadow: 0 1px 2px rgba(15, 23, 42, .14), 0 10px 30px rgba(15, 23, 42, .10); overflow: hidden; }
.sheet.actual { width: ${width}px; }
.sheet img { display: block; width: 100%; height: auto; }
.sheet.actual img { width: ${width}px; }
@media (max-width: 640px) { .bar { padding: 10px 14px; } .stage { padding: 12px; } }
#notice { position: fixed; left: 50%; top: 40%; transform: translate(-50%, -50%); max-width: min(32em, 88vw); padding: 16px 20px; border-radius: 10px; background: var(--control); color: var(--control-text); box-shadow: 0 6px 24px rgba(0, 0, 0, .18); text-align: center; }
#notice[hidden] { display: none; }
</style>
</head>
<body>
${body}
</body>
</html>
`
}

function pathnameOf(url) {
  try {
    return new URL(url, 'http://share.local').pathname
  } catch {
    return ''
  }
}

/**
 * 分享路由的请求处理器。只收 GET / HEAD；读文件、渲染都在这里，不需要外部回调。
 * 状态码语义：404 = token 不对 / 已撤销 / 图已移除 / 文件不在了；405 = 别的方法。
 */
export function createShareHandler({ service }) {
  return async function handleShare(req, res) {
    let page = true
    const send = (status, body, headers) => {
      res.writeHead(status, headers)
      res.end(req.method === 'HEAD' ? undefined : body)
    }
    const refuse = (status, message) => {
      if (!page) return send(status, JSON.stringify({ ok: false, error: message }), JSON_HEADERS)
      send(status, renderSharePage({ name: '', notice: message }), PAGE_HEADERS)
    }
    try {
      const parsed = parseSharePath(pathnameOf(req.url))
      if (!parsed) return send(404, JSON.stringify({ ok: false, error: '分享不存在 / share not found' }), JSON_HEADERS)
      page = parsed.view === ''
      const method = req.method === 'HEAD' ? 'GET' : req.method
      if (method !== 'GET') {
        res.setHeader('Allow', 'GET, HEAD')
        return refuse(405, '不支持的请求方法 / method not allowed')
      }
      const store = await service.ready()
      const shares = await service.shares()
      const share = shares.getByToken(parsed.token)
      const drawing = share ? store.get(share.drawingId) : null
      // 图已经被移除：分享记录还在也不对外，等同链接失效。
      if (!share || !drawing) return refuse(404, SHARE_TEXT.expired)

      const loaded = await readSvg(drawing.svgPath)
      // 文件不在了 / 被换成了别的内容：原始路径与报错不出公网
      if (loaded.missing || !loaded.info.isSvg) return refuse(404, SHARE_TEXT.unavailable)
      shares.touch(share.id)

      if (parsed.view === '') {
        return send(200, renderSharePage({ name: share.name, kind: share.kind, width: loaded.info.width, height: loaded.info.height }), PAGE_HEADERS)
      }
      const headers = { ...SVG_HEADERS }
      if (parsed.view === 'download') headers['Content-Disposition'] = contentDisposition(share.name)
      return send(200, loaded.svg, headers)
    } catch (error) {
      const status = Number.isInteger(error?.status) ? error.status : 500
      if (status >= 500) console.warn('dsh-vibedraw: share request failed —', messageOf(error))
      return refuse(status, SHARE_TEXT.unavailable)
    }
  }
}

/** 网关返回的挂载信息里，属主视图用得到的字段。 */
function mountView(info) {
  if (!info || typeof info !== 'object') return { state: 'unknown', url: '', localUrl: '', reason: '' }
  return {
    state: typeof info.state === 'string' ? info.state : 'unknown',
    url: typeof info.url === 'string' ? info.url : '',
    localUrl: typeof info.localUrl === 'string' ? info.localUrl : '',
    reason: typeof info.reason === 'string' ? info.reason : '',
  }
}

/**
 * 把一条分享挂到公网（幂等）：有网关就挂，并把公网地址带回来；没有网关回 `{ state: 'none' }`。
 * 每次属主视图都会调一遍——网关重启、重连后挂载表是空的，靠这里补回来。
 */
export async function ensureShareMount(share, gateway) {
  if (!gateway || typeof gateway.mount !== 'function') return { state: 'none', url: '', localUrl: '', reason: '' }
  try {
    return mountView(await gateway.mount({ key: shareMountKeyOf(share), prefix: sharePrefixOf(share), label: share.name }))
  } catch (error) {
    return { state: 'error', url: '', localUrl: '', reason: messageOf(error) }
  }
}

/**
 * 刚挂上去时链路多半还没握上手（视图是 offline），这里稍等它变成上线再回给调用方——
 * 只在用户主动开链接时用；总览轮询不要等，免得拖慢面板。
 */
export async function settleShareMount(share, gateway, view, { timeoutMs = SHARE_SETTLE_TIMEOUT_MS, intervalMs = 100 } = {}) {
  if (!view || view.state !== 'offline' || typeof gateway?.status !== 'function') return view
  const key = shareMountKeyOf(share)
  const deadline = Date.now() + timeoutMs
  let current = view
  while (Date.now() < deadline && current.state === 'offline') {
    await new Promise((resolve) => setTimeout(resolve, intervalMs))
    try {
      current = mountView(await gateway.status(key))
    } catch {
      break
    }
  }
  return current
}

/** 撤销分享前先把它从公网摘掉；网关不在或摘不掉不挡着删记录（记录没了，路由自然 404）。 */
export async function releaseShareMount(share, gateway) {
  if (!gateway || typeof gateway.unmount !== 'function') return false
  try {
    return gateway.unmount(shareMountKeyOf(share)) !== false
  } catch {
    return false
  }
}
