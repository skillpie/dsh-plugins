/**
 * dsh-vibedraw 的无头核心：绘图记录的存储、SVG 文件路径与内容检查。
 * 这里不依赖 Cordis，整套逻辑可以在纯 Node 进程里测试。
 *
 * @module dsh-vibedraw/store
 */

import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, extname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const STORE_VERSION = 1
export const MAX_SVG_BYTES = 8 * 1024 * 1024
export const MAX_NAME_LENGTH = 80
export const MAX_KIND_LENGTH = 40
/** 技能里约定的十一种图类型：面板的类型下拉用它，别的时间线上的写法原样保留。 */
export const DIAGRAM_KINDS = Object.freeze([
  '系统架构图',
  '调用链路图',
  '部署架构图',
  '数据流图',
  '时序图',
  '状态图',
  '流程图',
  '泳道图',
  '核心原理图',
  '领域模型图',
  '思维导图',
])

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g

function messageOf(error) {
  return error?.message ? String(error.message) : String(error)
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function nowIso() {
  return new Date().toISOString()
}

function emptyData() {
  return { version: STORE_VERSION, drawings: [] }
}

function isDrawingRecord(value) {
  return Boolean(value) && typeof value === 'object' && typeof value.id === 'string' && typeof value.svgPath === 'string'
}

function sanitizeProvenance(value) {
  if (!value || typeof value !== 'object') return null
  return {
    sessionId: typeof value.sessionId === 'string' ? value.sessionId : null,
    cwd: typeof value.cwd === 'string' ? value.cwd : null,
  }
}

/** 读盘时逐条清洗：坏记录丢掉，缺的字段补默认值，不让一条坏数据拖垮整个面板。 */
function normalizeData(parsed) {
  const source = parsed && typeof parsed === 'object' && Array.isArray(parsed.drawings) ? parsed.drawings : []
  const seen = new Set()
  const drawings = []
  for (const item of source) {
    if (!isDrawingRecord(item) || seen.has(item.id)) continue
    seen.add(item.id)
    drawings.push({
      id: item.id,
      name: normalizeName(item.name, defaultDrawingName(item.svgPath)),
      svgPath: item.svgPath,
      kind: normalizeKind(item.kind),
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : '',
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : '',
      publishedAt: typeof item.publishedAt === 'string' ? item.publishedAt : '',
      publishedFrom: sanitizeProvenance(item.publishedFrom),
    })
  }
  return { version: STORE_VERSION, drawings }
}

// ── 输入规范化 ────────────────────────────────────────────────────────────

export function drawHome(dshHome) {
  return join(dshHome, 'dsh-vibedraw')
}

/** 解析 SVG 路径：支持 ~、file:// 与相对于会话工作目录的写法；只接受 .svg。 */
export function normalizeSvgPath(input, { cwd } = {}) {
  if (typeof input !== 'string' || input.trim() === '') {
    throw new Error('缺少 SVG 路径 / missing svg path')
  }
  let value = input.trim()
  if (/^file:\/\//i.test(value)) {
    try {
      value = fileURLToPath(value)
    } catch {
      // 不是合法 file URL 时按普通路径继续处理
    }
  }
  if (value === '~' || value.startsWith('~/')) value = join(homedir(), value.slice(1))
  if (!isAbsolute(value) && !cwd) {
    throw new Error('SVG 路径需要是绝对路径（或相对于会话工作目录）/ an absolute path is required')
  }
  const absolute = isAbsolute(value) ? resolve(value) : resolve(cwd, value)
  if (!/\.svg$/i.test(absolute)) {
    throw new Error('只支持 .svg 文件 / only .svg files are supported')
  }
  return absolute
}

function cleanText(value) {
  return typeof value === 'string'
    ? value
        .replace(CONTROL_CHARS, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    : ''
}

export function normalizeName(value, fallback) {
  return (cleanText(value) || cleanText(fallback) || '未命名绘图').slice(0, MAX_NAME_LENGTH)
}

/** 图类型是自由文本（技能给中文名，用户也可以手填）；空字符串表示清除。 */
export function normalizeKind(value) {
  if (typeof value !== 'string') return null
  return cleanText(value).slice(0, MAX_KIND_LENGTH) || null
}

/** 默认名称：SVG 里的 <title> 优先，没有就用文件名。 */
export function defaultDrawingName(svgPath, title) {
  const text = cleanText(title)
  if (text) return text.slice(0, MAX_NAME_LENGTH)
  return basename(svgPath, extname(svgPath)).trim() || '未命名绘图'
}

/** 文件在磁盘上的「版本」：改动时间 + 大小。面板用它判断缩略图要不要重新取。 */
export function fileStamp(stats) {
  if (!stats || !Number.isFinite(stats.mtimeMs)) return null
  return `${Math.floor(stats.mtimeMs)}:${stats.size}`
}

// ── SVG 内容检查 ──────────────────────────────────────────────────────────

/** 数字字符引用超出 Unicode 范围时用替换符顶上，不让一个坏实体把整次读取搞崩。 */
function codePoint(value) {
  const point = Number(value)
  return Number.isInteger(point) && point >= 0 && point <= 0x10ffff ? String.fromCodePoint(point) : '\ufffd'
}

function decodeEntities(text) {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => codePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, decimal) => codePoint(decimal))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

/** `width="800"` / `height="600px"` → 数字；百分比、`auto` 等一律当没写。 */
function parseLength(value) {
  if (typeof value !== 'string') return null
  const match = /^\s*(-?\d+(?:\.\d+)?)\s*(?:px)?\s*$/i.exec(value)
  if (!match) return null
  const number = Number(match[1])
  return Number.isFinite(number) && number > 0 ? number : null
}

function parseViewBox(value) {
  if (typeof value !== 'string') return null
  const match = /^\s*(-?\d+(?:\.\d+)?)[\s,]+(-?\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)\s*$/.exec(value)
  if (!match) return null
  const [x, y, width, height] = match.slice(1).map(Number)
  if (!(width > 0) || !(height > 0)) return null
  return { x, y, width, height }
}

function attributesOf(tag) {
  const attrs = {}
  const pattern = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g
  let match
  while ((match = pattern.exec(tag)) !== null) attrs[match[1]] = match[2] ?? match[3] ?? ''
  return attrs
}

const NOT_SVG = Object.freeze({
  isSvg: false,
  title: null,
  width: null,
  height: null,
  viewBox: null,
  animated: false,
  hasScript: false,
  externalRefs: false,
})

/**
 * 只读 SVG 文本的开头与特征，不做完整解析：
 * 是不是 SVG、标题、固有尺寸、有没有动画 / 脚本 / 外部引用。
 * 面板把 SVG 当图片显示（脚本不会执行），这些信息用于命名、布局和收录时的提醒。
 */
export function inspectSvg(input) {
  const text = typeof input === 'string' ? input : ''
  const open = /<svg\b[^>]*>/i.exec(text)
  if (!open) return { ...NOT_SVG }
  // <svg> 必须是第一个元素：前面只允许 XML 声明、注释、DOCTYPE、处理指令
  const head = text
    .slice(0, open.index)
    .replace(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<!DOCTYPE[^>]*>/gi, '')
  if (/<\s*[A-Za-z]/.test(head)) return { ...NOT_SVG }

  const attrs = attributesOf(open[0])
  const viewBox = parseViewBox(attrs.viewBox)
  const titleMatch = /<title\b[^>]*>([^<]*)<\/title>/i.exec(text)
  const title = titleMatch ? cleanText(decodeEntities(titleMatch[1])) : ''
  return {
    isSvg: true,
    title: title ? title.slice(0, MAX_NAME_LENGTH) : null,
    width: parseLength(attrs.width) ?? viewBox?.width ?? null,
    height: parseLength(attrs.height) ?? viewBox?.height ?? null,
    viewBox,
    animated: /@keyframes|<animate(?:Transform|Motion)?\b|\banimation(?:-name)?\s*:/.test(text),
    hasScript: /<script\b|\son[a-z]+\s*=|\bjavascript:/i.test(text),
    externalRefs: /\b(?:href|src)\s*=\s*["'](?:https?:)?\/\/|url\(\s*["']?(?:https?:)?\/\//i.test(text),
  }
}

/** 内容指纹：面板按它判断手里的 SVG 是不是最新的。 */
export function svgHash(text) {
  return createHash('sha1').update(String(text)).digest('hex').slice(0, 16)
}

const MAX_SVG_MB = Math.round(MAX_SVG_BYTES / 1024 / 1024)

/**
 * 读一个 SVG 文件。不存在时返回 `{ missing: true }`，由调用方决定怎么处理；
 * 内容不是 SVG 也不抛错，只在 `info.isSvg` 上如实报告。
 */
export async function readSvg(path) {
  let buffer
  try {
    buffer = await readFile(path)
  } catch (error) {
    if (error?.code === 'ENOENT') return { missing: true, svg: null, info: null, hash: '' }
    if (error?.code === 'EISDIR') throw new Error('不是文件 / not a file')
    throw error
  }
  if (buffer.length > MAX_SVG_BYTES) {
    throw new Error(`SVG 文件超过 ${MAX_SVG_MB} MB / svg file is larger than ${MAX_SVG_MB} MB`)
  }
  // 去掉 BOM：带 BOM 的文本在浏览器里当图片解析会失败
  const svg = buffer.toString('utf8').replace(/^\uFEFF/, '')
  const info = inspectSvg(svg)
  return { missing: false, svg, info, hash: svgHash(svg) }
}

/** 不是合法 SVG 时抛的错（收录与分享共用同一句文案）。 */
const NOT_SVG_ERROR = '不是 SVG 文件（根元素需要是 <svg>）/ not an svg file'

/** 收录与分享共用的检查：文件在、且是 SVG；否则抛出带固定文案的错误。 */
export function assertSvg(loaded, path) {
  if (loaded.missing) throw new Error(`找不到 SVG 文件 / svg file not found: ${path}`)
  if (!loaded.info.isSvg) throw new Error(NOT_SVG_ERROR)
  return loaded
}

// ── 存储 ──────────────────────────────────────────────────────────────────

export class DrawStore {
  constructor({ dir }) {
    this.dir = dir
    this.file = join(dir, 'drawings.json')
    this.data = null
    this.loading = null
    this.writes = Promise.resolve()
  }

  async ready() {
    if (this.data) return this.data
    this.loading ??= this.#load().catch((error) => {
      this.loading = null
      throw error
    })
    return this.loading
  }

  async #load() {
    await mkdir(this.dir, { recursive: true, mode: 0o700 })
    let data = emptyData()
    try {
      data = normalizeData(JSON.parse(await readFile(this.file, 'utf8')))
    } catch (error) {
      if (error?.code !== 'ENOENT') {
        console.warn('dsh-vibedraw: store load failed, starting empty —', messageOf(error))
      }
    }
    this.data = data
    return data
  }

  async snapshot() {
    return clone(await this.ready())
  }

  list() {
    return clone(this.data?.drawings ?? [])
  }

  get(id) {
    return clone(this.data?.drawings.find((drawing) => drawing.id === id) ?? null)
  }

  findByPath(svgPath) {
    return clone(this.data?.drawings.filter((drawing) => drawing.svgPath === svgPath) ?? [])
  }

  /**
   * 新增或按 id / svgPath 更新一条记录。未传（undefined）的 name / kind 沿用旧值。
   * 同一个文件只保留一条记录：按 id 更新时换了路径，顺手吸收新路径上的旧记录。
   */
  async save(input) {
    await this.ready()
    const svgPath = normalizeSvgPath(input.svgPath)
    const existing =
      (input.id ? this.data.drawings.find((drawing) => drawing.id === input.id) : null) ??
      this.data.drawings.find((drawing) => drawing.svgPath === svgPath) ??
      null
    const timestamp = nowIso()
    const record = {
      id: existing?.id ?? randomUUID(),
      name: normalizeName(input.name, existing?.name ?? defaultDrawingName(svgPath, input.title)),
      svgPath,
      kind: input.kind === undefined ? (existing?.kind ?? null) : normalizeKind(input.kind),
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
      publishedAt: existing?.publishedAt ?? timestamp,
      publishedFrom: sanitizeProvenance(input.publishedFrom) ?? existing?.publishedFrom ?? null,
    }
    this.data.drawings = this.data.drawings.filter((drawing) => drawing.id !== record.id && drawing.svgPath !== svgPath)
    this.data.drawings.push(record)
    await this.#persist()
    return clone(record)
  }

  async remove(id) {
    await this.ready()
    const index = this.data.drawings.findIndex((drawing) => drawing.id === id)
    if (index < 0) throw new Error('绘图不存在 / drawing not found')
    const [removed] = this.data.drawings.splice(index, 1)
    await this.#persist()
    return clone(removed)
  }

  /** 串行落盘：先写临时文件再改名，断电也不会留下半截 JSON；上一次写失败不拖累这一次。 */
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
