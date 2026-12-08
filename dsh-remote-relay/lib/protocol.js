/**
 * dsh-remote-relay — shared wire constants and small helpers.
 *
 * Control channel (relay ↔ host, JSON text frames over one WebSocket):
 *   host → relay  { t:'hello', v, hostId, code, token, name, dsh, gui?, mounts? }
 *                 { t:'hb' }                                  heartbeat, every 15s
 *                 { t:'mounts', list }                        replace the host's public mounts
 *   relay → host  { t:'hello', v, ok, token?, error?, features?, mounts? }
 *                                                           ack; token minted on first registration
 *                 { t:'hb' }                                  heartbeat echo
 *                 { t:'mounts', ok, mounts }                  ack of a `mounts` frame
 *
 * GUI splice frames (binary-wrapped or JSON control) carry the transparent
 * HTTP/WS tunnel; see relay-core.js and bridge.js for the frame shapes.
 *
 * 公网挂载（mounts）是 v2 增量，wire 版本号不变、旧宿主不带这些字段即行为不变：
 * - `hello.gui`（默认 true）为 false 时中转面不挂整套 GUI，`/<code>/` 下只剩挂载别名；
 * - `hello.mounts` / `{t:'mounts',list}` 是全量语义，每项 `{ token, prefix, slug? }`：
 *   中转面按它增删 `/s/<token>` 受限路由，并给带 `slug` 的挂载加别名 `/<code>/<slug>/`
 *   （slug 即看板名，给人读的；`/s/<token>/` 不可猜的地址始终保留）；
 * - 受限请求复用 hreq/hend/hchunk/hres/hfail/habort 帧，外加 `s`（挂载 token），
 *   `p` = 挂载前缀 + 余段，`id` 以 `s` 开头（GUI 请求仍是 `h` 开头），宿主侧据此分流。
 */
import { randomBytes, randomInt, randomUUID, createHash } from 'node:crypto'

export const PROTOCOL_VERSION = 1

/** 当前这版宿主/中转面支持的增量能力；中转面在 hello ack 的 `features` 里回给宿主。 */
export const PROTOCOL_FEATURES = Object.freeze(['mounts'])

/** 中转面上公网挂载的路径形状：`/s/<token>/…`。 */
export const MOUNT_PUBLIC_PREFIX = '/s/'

/** 挂载 token：URL 安全的随机串（generateMountToken 给 24 字符），只凭它访问，必须不可猜。 */
export const MOUNT_TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/
export const MAX_MOUNTS_PER_HOST = 64

/** 挂载名（路径段）的长度上限，按码点计。 */
export const MAX_MOUNT_SLUG_LENGTH = 64

/**
 * 整套 GUI 开着时不许用的挂载名：它们是 `/<code>/` 下 GUI 自己的入口（mux 接口、静态资源），
 * 而别名 `/<code>/<slug>/` 优先于 GUI 隧道，同名会把它们截走。
 */
export function isReservedMountSlug(slug) {
  return typeof slug === 'string' && slug !== '' && (
    slug === 'api' || slug === 'assets' || slug === 'favicon.ico' || slug === 'robots.txt' ||
    slug.startsWith('dsh-remote') || slug.startsWith('.') || slug.startsWith('_')
  )
}

/**
 * 把看板名这类人读的名字变成单个路径段：空白折成 `-`，URL 里不便出现的字符换成 `-`，
 * 中文等非 ASCII 字符原样保留（浏览器访问时自己做百分号编码）。
 * 清洗后为空或只剩点，返回 fallback。
 */
export function sanitizeMountSlug(name, fallback = '') {
  const text = typeof name === 'string' ? name.normalize('NFC').trim() : ''
  let out = ''
  for (const ch of text) {
    out += /[A-Za-z0-9._~-]/.test(ch) || ch.codePointAt(0) > 0x7e ? ch : '-'
  }
  out = [...out.replace(/-{2,}/g, '-').replace(/^-+|-+$/g, '')].slice(0, MAX_MOUNT_SLUG_LENGTH).join('').replace(/^-+|-+$/g, '')
  return out === '' || out === '.' || out === '..' ? fallback : out
}

export function generateMountToken() {
  return randomBytes(18).toString('base64url')
}

export function isValidMountToken(token) {
  return typeof token === 'string' && MOUNT_TOKEN_PATTERN.test(token)
}

/**
 * 挂载前缀 = 宿主本机 webServer 上的绝对路径前缀。以 `/` 开头、不以 `/` 结尾、
 * 无空段与 `.`/`..` 段、不含查询串/片段/反斜杠/百分号编码。
 */
export function isValidMountPrefix(prefix) {
  if (typeof prefix !== 'string' || prefix.length < 2 || prefix.length > 200) return false
  if (!prefix.startsWith('/') || prefix.endsWith('/') || prefix.includes('//')) return false
  if (!/^[A-Za-z0-9._~!$&'()*+,;=:@/-]+$/.test(prefix)) return false
  return prefix.slice(1).split('/').every((segment) => segment !== '' && segment !== '.' && segment !== '..')
}

/**
 * 受限挂载永远不许指向的面：DSH 核心 API（`/api/…`，会话与工具都在里面）、
 * mux WebSocket、以及 relay 自己的属主接口/文件路由/控制管道。宿主侧与中转侧都按它拒绝。
 */
export function isReservedMountPrefix(prefix) {
  return typeof prefix === 'string' && (
    prefix === '/api' || prefix.startsWith('/api/') ||
    prefix === '/dsh-remote' || prefix.startsWith('/dsh-remote/') ||
    prefix === '/dsh-remote-relay' || prefix.startsWith('/dsh-remote-relay/')
  )
}

/** 校验挂载前缀并给出原因；合法返回 null。 */
export function mountPrefixProblem(prefix) {
  if (!isValidMountPrefix(prefix)) return '挂载前缀不合法：需要以 / 开头的绝对路径，不以 / 结尾，不含 . 或 .. 段 / invalid mount prefix'
  if (isReservedMountPrefix(prefix)) return '这个路径不允许挂到公网（核心 API 与 relay 自身接口） / this prefix cannot be mounted'
  return null
}

/** 归一化 hello.mounts / mounts.list：逐项校验、按 token 去重、条数封顶；非法项丢弃。slug 清洗后为空即只有 token 地址。 */
export function normalizeMountList(input) {
  const out = []
  const seen = new Set()
  if (!Array.isArray(input)) return out
  for (const item of input.slice(0, MAX_MOUNTS_PER_HOST)) {
    const token = item && typeof item.token === 'string' ? item.token : ''
    const prefix = item && typeof item.prefix === 'string' ? item.prefix : ''
    if (!isValidMountToken(token) || !isValidMountPrefix(prefix) || isReservedMountPrefix(prefix) || seen.has(token)) continue
    seen.add(token)
    out.push({ token, prefix, slug: sanitizeMountSlug(item.slug) })
  }
  return out
}

/** Exact upgrade path where hosts dial the relay. */
// Wire-compat: this constant is the host→relay upgrade path on the wire.
// 已部署的中继服务器（旧版 @skillpie/dsh-remote）只接受 /dsh-remote/host，
// 改包名不改这条管道协议——两端都用同一个常量，保持旧值即可兼容新旧部署。
export const HOST_UPGRADE_PATH = '/dsh-remote/host'

/** Owner panel JSON API, same-origin and behind the web GUI's session auth. */
export const OWNER_API_PATH = '/dsh-remote-relay/api'

/** An 8-digit code: 10000000..99999999, no leading zero. */
export function generateCode() {
  return String(randomInt(10_000_000, 100_000_000))
}

export function isValidCode(code) {
  return typeof code === 'string' && /^[1-9]\d{7}$/.test(code)
}

export function generateId() {
  return randomUUID()
}

/** Relay-side only: hosts carry plaintext tokens, the registry stores hashes. */
export function hashToken(token) {
  return createHash('sha256').update(String(token)).digest('hex')
}

/** Safe JSON frame parse with a hard byte cap. */
export function parseFrame(text, maxBytes = 64 * 1024) {
  if (typeof text !== 'string' || text.length > maxBytes) return null
  try {
    const frame = JSON.parse(text)
    return frame && typeof frame === 'object' ? frame : null
  } catch {
    return null
  }
}

export function nowSeconds() {
  return Math.floor(Date.now() / 1000)
}

/* ── GUI splice mode ────────────────────────────────────────────────────
 *
 * In `gui` mode the relay transparently mounts the host's real web GUI
 * under `/<code>/`: HTTP requests and the GUI's single mux WebSocket
 * (`/api/remote.mux`) are bridged frame-by-frame, the host side serving
 * them from its own web server over loopback with an automatically minted
 * owner session cookie.
 *
 * Frames (JSON text unless noted):
 *   relay → host  { t:'hreq',  id, m, p, h }     begin HTTP proxy request
 *                 { t:'hend',  id }               request body complete
 *                 { t:'wopen', id, p, h }         open spliced WebSocket
 *                 { t:'wclose', id, code, reason }
 *   host  → relay { t:'hres',  id, s, h, sc }     status, headers, set-cookie[]
 *                 { t:'hfail', id, error }
 *                 { t:'wok', id } / { t:'wfail', id, error }
 *                 { t:'wclose', id, code, reason }
 *   both          { t:'hchunk', id } (binary)     request/response body chunk
 *                 { t:'wdata', id }  (binary)     spliced socket bytes
 *
 * Binary envelope: `JSON(meta) 0x00 payload` — JSON never contains a raw
 * NUL, so the first 0x00 byte separates header from payload.
 */

export function encodeBin(meta, payload) {
  const header = Buffer.from(JSON.stringify(meta), 'utf8')
  const body = payload === undefined ? EMPTY : Buffer.isBuffer(payload) ? payload : Buffer.from(payload)
  return Buffer.concat([header, SEPARATOR, body])
}

export function decodeBin(buffer) {
  const at = buffer.indexOf(0)
  if (at === -1) return undefined
  try {
    const meta = JSON.parse(buffer.slice(0, at).toString('utf8'))
    return meta && typeof meta === 'object' ? { meta, payload: buffer.slice(at + 1) } : undefined
  } catch {
    return undefined
  }
}

const SEPARATOR = Buffer.from([0])
const EMPTY = Buffer.alloc(0)
