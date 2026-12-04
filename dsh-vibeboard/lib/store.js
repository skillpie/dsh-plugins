/**
 * dsh-vibeboard 的无头核心：看板与取数脚本的存储、HTML 页面准备、运行时注入、数据集执行。
 * 这里不依赖 Cordis，整套逻辑可以在纯 Node 进程里测试。
 *
 * @module dsh-vibeboard/store
 */

import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export const STORE_VERSION = 1
/** 页面文件上限：srcdoc 会把整页塞进 iframe，过大的页面没有意义。 */
export const MAX_HTML_BYTES = 4 * 1024 * 1024
/** 被内联的本地 js / css 单文件上限。 */
export const MAX_ASSET_BYTES = 2 * 1024 * 1024
export const MAX_DATASET_QUERIES = 20
export const MIN_DATASET_ROWS = 1
export const MAX_DATASET_ROWS = 50_000
export const DEFAULT_DATASET_ROWS = 1000
export const MAX_NAME_LENGTH = 80
/** 缩略图（页面自己回传的「照片」）上限：条数、单图与总体积——总体积要留在一半的请求体上限以内。 */
export const MAX_PREVIEW_CHARTS = 12
export const MAX_PREVIEW_KPIS = 12
export const MAX_PREVIEW_IMAGE_CHARS = 300_000
export const MAX_PREVIEW_TOTAL_CHARS = 600_000
export const PREVIEW_THEMES = Object.freeze(['light', 'dark'])
/** 定时刷新可选间隔（秒）；0 表示仅手动刷新。 */
export const REFRESH_INTERVALS = Object.freeze([0, 30, 60, 300, 900, 1800, 3600])
/** 页面里通过这个全局对象读取数据与主题。 */
export const RUNTIME_GLOBAL = 'DSH_VIBEBOARD'
/** 改名前的全局名（datascreen、dashboard 两代）：老页面还在用，运行时留了同名别名。 */
export const LEGACY_RUNTIME_GLOBALS = Object.freeze(['DSH_DASHBOARD', 'DSH_SCREEN'])
/** 宿主对外提供的静态资源（根绝对路径，iframe 内可直接引用）。 */
export const ASSETS = Object.freeze({ echarts: '/dsh-vibeboard/echarts.min.js' })

const KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/
const READONLY_SQL = /^(?:select|with|show|describe|desc|explain|pragma)\b/i
const THEME_KEY_PATTERN = /^--[a-zA-Z0-9-]+$/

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
  return { version: STORE_VERSION, vibeboards: [], datasets: [] }
}

/** 某条记录是否保留了必填字段；损坏的条目在加载时直接丢弃，不让一个坏键拖垮整个面板。 */
function isVibeboardRecord(value) {
  return !!value && typeof value === 'object' && typeof value.id === 'string' && typeof value.htmlPath === 'string'
}

function isDatasetRecord(value) {
  return (
    !!value &&
    typeof value === 'object' &&
    typeof value.id === 'string' &&
    typeof value.connectionId === 'string' &&
    Array.isArray(value.queries)
  )
}

function normalizeData(parsed) {
  const data = emptyData()
  const vibeboards = Array.isArray(parsed?.vibeboards) ? parsed.vibeboards : []
  const datasets = Array.isArray(parsed?.datasets) ? parsed.datasets : []
  data.vibeboards = vibeboards.filter(isVibeboardRecord).map((vibeboard) => ({
    id: vibeboard.id,
    name: normalizeName(vibeboard.name, '未命名看板'),
    htmlPath: vibeboard.htmlPath,
    datasetId: typeof vibeboard.datasetId === 'string' ? vibeboard.datasetId : null,
    refreshSeconds: normalizeInterval(vibeboard.refreshSeconds),
    createdAt: typeof vibeboard.createdAt === 'string' ? vibeboard.createdAt : nowIso(),
    updatedAt: typeof vibeboard.updatedAt === 'string' ? vibeboard.updatedAt : nowIso(),
    publishedAt: typeof vibeboard.publishedAt === 'string' ? vibeboard.publishedAt : null,
    publishedFrom: sanitizeProvenance(vibeboard.publishedFrom),
  }))
  data.datasets = datasets.filter(isDatasetRecord).map((dataset) => ({
    id: dataset.id,
    name: normalizeName(dataset.name, '未命名取数脚本'),
    connectionId: dataset.connectionId,
    queries: dataset.queries
      .filter((item) => item && typeof item.key === 'string' && typeof item.sql === 'string')
      .map((item) => ({ key: item.key, sql: item.sql })),
    maxRows: clampInt(dataset.maxRows, DEFAULT_DATASET_ROWS, MIN_DATASET_ROWS, MAX_DATASET_ROWS),
    createdAt: typeof dataset.createdAt === 'string' ? dataset.createdAt : nowIso(),
    updatedAt: typeof dataset.updatedAt === 'string' ? dataset.updatedAt : nowIso(),
    publishedFrom: sanitizeProvenance(dataset.publishedFrom),
  }))
  // 悬空引用在加载时清理，避免面板拿着一个不存在的取数脚本去取数。
  for (const vibeboard of data.vibeboards) {
    if (vibeboard.datasetId && !data.datasets.some((dataset) => dataset.id === vibeboard.datasetId)) vibeboard.datasetId = null
  }
  return data
}

function sanitizeProvenance(value) {
  if (!value || typeof value !== 'object') return null
  return {
    sessionId: typeof value.sessionId === 'string' ? value.sessionId : null,
    cwd: typeof value.cwd === 'string' ? value.cwd : null,
  }
}

// ── 输入规范化 ────────────────────────────────────────────────────────────

export function vibeboardHome(dshHome) {
  return join(dshHome, 'dsh-vibeboard')
}

/** 解析页面路径：支持 ~、file:// 与相对于会话工作目录的写法；只接受 .html / .htm。 */
export function normalizeHtmlPath(input, { cwd } = {}) {
  if (typeof input !== 'string' || input.trim() === '') {
    throw new Error('缺少页面路径 / missing html path')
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
    throw new Error('页面路径需要是绝对路径（或相对于会话工作目录）/ an absolute path is required')
  }
  const absolute = isAbsolute(value) ? resolve(value) : resolve(cwd, value)
  if (!/\.html?$/i.test(absolute)) {
    throw new Error('只支持 .html / .htm 页面 / only .html or .htm pages are supported')
  }
  return absolute
}

export function normalizeName(value, fallback) {
  const text =
    typeof value === 'string'
      ? value
          .replace(/[\u0000-\u001f\u007f]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
      : ''
  return (text || fallback || '未命名看板').slice(0, MAX_NAME_LENGTH)
}

export function normalizeInterval(value, fallback = 0) {
  const seconds = Number(value)
  return REFRESH_INTERVALS.includes(seconds) ? seconds : normalizeInterval(fallback, 0)
}

/**
 * 缩略图载荷来自页面（不可信输入）：只认 PNG data URL，文字裁到 40 字，条数与体积都有上限；
 * 不合规的单条直接丢掉，剩下的照常保存。
 */
export function normalizePreview(input) {
  const themeMode = input?.themeMode === 'dark' ? 'dark' : 'light'
  // 数值列常以数字回传；对象、数组一律当空的。
  const clip = (value) => (typeof value === 'string' || typeof value === 'number' ? String(value).replace(/\s+/g, ' ').trim().slice(0, 40) : '')
  const charts = []
  let total = 0
  for (const item of Array.isArray(input?.charts) ? input.charts : []) {
    if (charts.length >= MAX_PREVIEW_CHARTS) break
    const image = typeof item?.image === 'string' ? item.image : ''
    const w = Number(item?.w)
    const h = Number(item?.h)
    if (!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(image)) continue
    if (!(w >= 12 && h >= 12) || image.length > MAX_PREVIEW_IMAGE_CHARS || total + image.length > MAX_PREVIEW_TOTAL_CHARS) continue
    total += image.length
    charts.push({ w: Math.round(w), h: Math.round(h), image })
  }
  const kpis = []
  for (const item of Array.isArray(input?.kpis) ? input.kpis : []) {
    if (kpis.length >= MAX_PREVIEW_KPIS) break
    const entry = { label: clip(item?.label), value: clip(item?.value) }
    if (!entry.label && !entry.value) continue
    kpis.push(entry)
  }
  return {
    themeMode,
    hash: typeof input?.hash === 'string' ? input.hash.slice(0, 80) : '',
    charts,
    kpis,
    at: nowIso(),
  }
}

export function clampInt(value, fallback, min, max) {
  const parsed = Number.parseInt(value, 10)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, parsed))
}

/**
 * 把取数脚本规范化成 `[{ key, sql }]`。
 * 接受数组（`[{ key, sql }]` 或纯 SQL 字符串）或对象映射（`{ key: sql }`）。
 */
export function normalizeQueries(input) {
  let list = []
  if (Array.isArray(input)) {
    list = input
  } else if (input && typeof input === 'object') {
    list = Object.entries(input).map(([key, sql]) => ({ key, sql }))
  }
  if (list.length === 0) {
    throw new Error('取数脚本至少需要一条查询 / a dataset needs at least one query')
  }
  if (list.length > MAX_DATASET_QUERIES) {
    throw new Error(`取数脚本最多 ${MAX_DATASET_QUERIES} 条查询 / at most ${MAX_DATASET_QUERIES} queries per dataset`)
  }
  const seen = new Set()
  return list.map((item, index) => {
    const isPlain = typeof item === 'string'
    const key = isPlain || item?.key == null ? `q${index + 1}` : String(item.key).trim()
    const sql = isPlain ? item.trim() : typeof item?.sql === 'string' ? item.sql.trim() : ''
    if (!KEY_PATTERN.test(key)) {
      throw new Error(`数据键名只能包含字母、数字、下划线且不能以数字开头：${key} / invalid data key: ${key}`)
    }
    if (seen.has(key)) throw new Error(`数据键名重复：${key} / duplicate data key: ${key}`)
    if (!sql) throw new Error(`查询 ${key} 的 SQL 为空 / empty sql for ${key}`)
    seen.add(key)
    return { key, sql }
  })
}

/**
 * 取数脚本会在定时刷新里无人值守地反复执行，所以只放行只读的单条语句。
 * 数据源适配器自己也会做只读校验，这里是第二道闸。
 */
export function assertReadonlySql(sql) {
  const text = String(sql)
  const body = text
    .replace(/'(?:[^']|'')*'/g, "''")
    .replace(/"(?:[^"]|"")*"/g, '""')
    .replace(/`[^`]*`/g, '``')
    .replace(/--[^\n]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .trim()
  if (!READONLY_SQL.test(body)) {
    throw new Error(
      '取数脚本只允许查询语句（SELECT / WITH / SHOW / EXPLAIN / DESCRIBE）/ dataset queries must be read-only',
    )
  }
  if (/;\s*\S/.test(body)) {
    throw new Error('取数脚本每条查询只能是单条语句 / one statement per query')
  }
}

// ── 存储 ──────────────────────────────────────────────────────────────────

/**
 * vibeboards.json 的持有者：原子写入（临时文件 + rename），写入串行化避免并发覆盖。
 * 记录按 id 归并；看板的身份是 `htmlPath`，重复发布同一路径即更新。
 */
export class VibeboardStore {
  constructor({ dir }) {
    this.dir = dir
    this.file = join(dir, 'vibeboards.json')
    this.data = null
    this.loading = null
    this.writes = Promise.resolve()
    // 缩略图单独放一个文件：体积大（每张看板几百 KB），不跟 vibeboards.json 混在一起按行读写。
    this.previewFile = join(dir, 'previews.json')
    this.previews = null
    this.loadingPreviews = null
  }

  /** 缩略图表首次用到时才读；顺手清掉已删除看板的残留。 */
  async previewsReady() {
    await this.ready()
    if (this.previews) return this.previews
    this.loadingPreviews ??= (async () => {
      await mkdir(this.dir, { recursive: true, mode: 0o700 })
      let data = { version: 1, previews: {} }
      try {
        const parsed = JSON.parse(await readFile(this.previewFile, 'utf8'))
        if (parsed && typeof parsed.previews === 'object' && parsed.previews) data.previews = parsed.previews
      } catch (error) {
        if (error?.code !== 'ENOENT') console.warn('dsh-vibeboard: previews load failed, starting empty —', messageOf(error))
      }
      const alive = new Set(this.data.vibeboards.map((vibeboard) => vibeboard.id))
      let pruned = false
      for (const id of Object.keys(data.previews)) {
        if (!alive.has(id)) {
          delete data.previews[id]
          pruned = true
        }
      }
      this.previews = data.previews
      if (pruned) await this.#persistPreviews()
      return this.previews
    })().catch((error) => {
      this.loadingPreviews = null
      throw error
    })
    return this.loadingPreviews
  }

  /** 每个看板、每个主题一份元信息：有没有、什么时候拍的、对应哪个页面 hash。 */
  previewMeta(id) {
    const entry = this.previews?.[id] ?? {}
    const meta = {}
    for (const mode of PREVIEW_THEMES) {
      if (entry[mode]) meta[mode] = { at: entry[mode].at, hash: entry[mode].hash }
    }
    return meta
  }

  getPreview(id, themeMode) {
    return clone(this.previews?.[id]?.[themeMode] ?? null)
  }

  async savePreview(id, input) {
    await this.ready()
    if (!this.data.vibeboards.some((vibeboard) => vibeboard.id === id)) throw new Error('看板不存在 / vibeboard not found')
    await this.previewsReady()
    const preview = normalizePreview(input)
    if (preview.charts.length === 0 && preview.kpis.length === 0) throw new Error('缩略图没有内容 / empty preview')
    this.previews[id] = { ...(this.previews[id] ?? {}), [preview.themeMode]: preview }
    await this.#persistPreviews()
    return clone(preview)
  }

  async #persistPreviews() {
    const json = JSON.stringify({ version: 1, previews: this.previews })
    this.writes = this.writes.then(async () => {
      const temporary = `${this.previewFile}.${process.pid}.tmp`
      await writeFile(temporary, json, { mode: 0o600 })
      await rename(temporary, this.previewFile)
    })
    return this.writes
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
        console.warn('dsh-vibeboard: store load failed, starting empty —', messageOf(error))
      }
    }
    this.data = data
    return data
  }

  async snapshot() {
    return clone(await this.ready())
  }

  listVibeboards() {
    return clone(this.data?.vibeboards ?? [])
  }

  listDatasets() {
    return clone(this.data?.datasets ?? [])
  }

  getVibeboard(id) {
    return clone(this.data?.vibeboards.find((vibeboard) => vibeboard.id === id) ?? null)
  }

  getDataset(id) {
    return clone(this.data?.datasets.find((dataset) => dataset.id === id) ?? null)
  }

  findVibeboardsByPath(htmlPath) {
    return clone(this.data?.vibeboards.filter((vibeboard) => vibeboard.htmlPath === htmlPath) ?? [])
  }

  findVibeboardsUsingDataset(datasetId) {
    return clone(this.data?.vibeboards.filter((vibeboard) => vibeboard.datasetId === datasetId) ?? [])
  }

  /**
   * 新增或按 id / htmlPath 更新看板。
   * 未传（undefined）的 name / datasetId / refreshSeconds 沿用旧值；`datasetId` 传空字符串表示解绑。
   */
  async saveVibeboard(input) {
    await this.ready()
    const path = normalizeHtmlPath(input.htmlPath)
    const existing =
      (input.id ? this.data.vibeboards.find((vibeboard) => vibeboard.id === input.id) : null) ??
      this.data.vibeboards.find((vibeboard) => vibeboard.htmlPath === path) ??
      null
    const timestamp = nowIso()
    const record = {
      id: existing?.id ?? randomUUID(),
      name: normalizeName(input.name, existing?.name ?? defaultVibeboardName(path)),
      htmlPath: path,
      datasetId:
        input.datasetId === undefined
          ? existing?.datasetId ?? null
          : typeof input.datasetId === 'string' && input.datasetId !== ''
            ? input.datasetId
            : null,
      refreshSeconds: normalizeInterval(input.refreshSeconds, existing?.refreshSeconds ?? 0),
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
      publishedAt: existing?.publishedAt ?? timestamp,
      publishedFrom: sanitizeProvenance(input.publishedFrom) ?? existing?.publishedFrom ?? null,
    }
    if (record.datasetId && !this.data.datasets.some((dataset) => dataset.id === record.datasetId)) {
      throw new Error('取数脚本不存在 / dataset not found')
    }
    // 同一路径只保留一条记录：按 id 更新时如果换了路径，顺手吸收旧路径上的重复项。
    this.data.vibeboards = this.data.vibeboards.filter((vibeboard) => vibeboard.id !== record.id && vibeboard.htmlPath !== path)
    this.data.vibeboards.push(record)
    await this.#persist()
    return clone(record)
  }

  async removeVibeboard(id) {
    await this.ready()
    const index = this.data.vibeboards.findIndex((vibeboard) => vibeboard.id === id)
    if (index < 0) throw new Error('看板不存在 / vibeboard not found')
    const [removed] = this.data.vibeboards.splice(index, 1)
    await this.#persist()
    if (this.previews && this.previews[id]) {
      delete this.previews[id]
      await this.#persistPreviews()
    }
    return clone(removed)
  }

  /**
   * 新增或按 id 更新取数脚本。
   * 查询在保存时就做只读校验：不合法的语句进不了脚本，不用等到运行时才报错。
   */
  async saveDataset(input) {
    await this.ready()
    const existing = input.id ? this.data.datasets.find((dataset) => dataset.id === input.id) : null
    if (input.id && !existing) throw new Error('取数脚本不存在 / dataset not found')
    const timestamp = nowIso()
    const record = {
      id: existing?.id ?? randomUUID(),
      name: normalizeName(input.name, existing?.name ?? '未命名取数脚本'),
      connectionId: String(input.connectionId ?? ''),
      queries: normalizeQueries(input.queries).map((item) => {
        assertReadonlySql(item.sql)
        return item
      }),
      maxRows: clampInt(input.maxRows, existing?.maxRows ?? DEFAULT_DATASET_ROWS, MIN_DATASET_ROWS, MAX_DATASET_ROWS),
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
      publishedFrom: sanitizeProvenance(input.publishedFrom) ?? existing?.publishedFrom ?? null,
    }
    if (!record.connectionId) throw new Error('缺少数据源连接 / missing connectionId')
    this.data.datasets = this.data.datasets.filter((dataset) => dataset.id !== record.id)
    this.data.datasets.push(record)
    await this.#persist()
    return clone(record)
  }

  /** 删除取数脚本；仍被看板引用时拒绝，并把引用方带回去给调用方提示。 */
  async removeDataset(id) {
    await this.ready()
    const index = this.data.datasets.findIndex((dataset) => dataset.id === id)
    if (index < 0) throw new Error('取数脚本不存在 / dataset not found')
    const usedBy = this.data.vibeboards.filter((vibeboard) => vibeboard.datasetId === id).map((vibeboard) => vibeboard.name)
    if (usedBy.length > 0) {
      const error = new Error(`取数脚本正被看板使用：${usedBy.join('、')} / dataset is in use`)
      error.usedBy = usedBy
      throw error
    }
    const [removed] = this.data.datasets.splice(index, 1)
    await this.#persist()
    return clone(removed)
  }

  async #persist() {
    const json = JSON.stringify(this.data, null, 2)
    this.writes = this.writes.then(async () => {
      const temporary = `${this.file}.${process.pid}.tmp`
      await writeFile(temporary, json, { mode: 0o600 })
      await rename(temporary, this.file)
    })
    return this.writes
  }
}

/** 从页面路径推一个默认名称：去掉扩展名的文件名，`index.html` 再退一级取目录名。 */
export function defaultVibeboardName(htmlPath) {
  const base = String(htmlPath).split(/[\\/]/).pop() ?? ''
  const stem = base.replace(/\.html?$/i, '')
  if (stem && stem.toLowerCase() !== 'index') return stem
  const parent = dirname(String(htmlPath)).split(/[\\/]/).pop() ?? ''
  return parent || 'HTML 看板'
}

// ── 取数 ──────────────────────────────────────────────────────────────────

/**
 * 执行取数脚本：每条查询并行，单条失败不拖垮其它查询，错误进 `errors` 交给页面与工具栏展示。
 * `ds` 是 dsh-datasource 暴露的 `datasource` 服务。
 */
export async function runDataset(ds, dataset, { maxRows } = {}) {
  const started = Date.now()
  const data = {}
  const errors = []
  const queries = Array.isArray(dataset?.queries) ? dataset.queries : []
  if (!ds) throw new Error('数据看板需要「数据源」插件（dsh-datasource）/ dsh-datasource is required')
  if (!dataset?.connectionId) throw new Error('取数脚本没有绑定数据源 / dataset has no connection')
  const limit = clampInt(maxRows ?? dataset.maxRows, DEFAULT_DATASET_ROWS, MIN_DATASET_ROWS, MAX_DATASET_ROWS)
  await Promise.all(
    queries.map(async (item) => {
      try {
        assertReadonlySql(item.sql)
        const result = await ds.query(dataset.connectionId, item.sql, { limit, source: 'vibeboard' })
        const rows = Array.isArray(result?.rows) ? result.rows : []
        data[item.key] = {
          columns: Array.isArray(result?.columns) ? result.columns : [],
          rows,
          rowCount: rows.length,
          truncated: result?.truncated === true,
          elapsedMs: result?.elapsedMs ?? null,
        }
      } catch (error) {
        errors.push({ key: item.key, error: messageOf(error) })
      }
    }),
  )
  const elapsedMs = Date.now() - started
  for (const key of Object.keys(data)) if (data[key].elapsedMs == null) data[key].elapsedMs = elapsedMs
  return { data, errors, elapsedMs, ranAt: new Date().toISOString() }
}

// ── HTML 页面准备 ──────────────────────────────────────────────────────────

export function hashText(text) {
  return createHash('sha1').update(String(text)).digest('hex')
}

function fail(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}

/** 读取页面文件；错误带 `code`（ENOENT / NOT_FILE / TOO_LARGE），调用方可据此区分「文件不存在」与「文件不可用」。 */
export async function readHtmlFile(path) {
  let info
  try {
    info = await stat(path)
  } catch {
    throw fail('ENOENT', `页面文件不存在 / page not found: ${path}`)
  }
  if (!info.isFile()) throw fail('NOT_FILE', '页面路径不是文件 / page path is not a file')
  if (info.size > MAX_HTML_BYTES) {
    throw fail('TOO_LARGE', `页面文件过大（上限 ${MAX_HTML_BYTES / 1024 / 1024} MB）/ page is too large`)
  }
  return readFile(path, 'utf8')
}

export function inspectHtml(html) {
  const text = String(html)
  const title = text.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g, ' ').trim() ?? ''
  return {
    title: title.slice(0, 200),
    // 改名前写的页面用的是 DSH_SCREEN：同样算接入了运行时，否则发布时会误报「没有使用运行时」。
    usesRuntime: text.includes(RUNTIME_GLOBAL) || LEGACY_RUNTIME_GLOBALS.some((name) => text.includes(name)),
    usesTokens: /var\(\s*--dsw-alias-/.test(text),
    charset: /<meta[^>]+charset\s*=/i.test(text),
  }
}

function attrValue(attrs, name) {
  const pattern = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>\`]+))`, 'i')
  const match = pattern.exec(attrs)
  return match ? (match[1] ?? match[2] ?? match[3] ?? '') : ''
}

async function replaceAsync(text, pattern, replacer) {
  const output = []
  let last = 0
  for (const match of text.matchAll(pattern)) {
    output.push(text.slice(last, match.index))
    output.push(await replacer(...match))
    last = match.index + match[0].length
  }
  output.push(text.slice(last))
  return output.join('')
}

/**
 * 把页面引用的**同目录树内**相对 js / css 文件内联进 HTML——
 * srcdoc 里的相对路径没有可解析的基准，不内联就会 404。
 * 外链、根路径、module 脚本与越出目录树的引用原样保留。
 */
export async function inlineRelativeAssets(html, htmlPath) {
  const base = dirname(htmlPath)
  const inlined = []
  const localFile = (ref) => {
    const value = String(ref).trim()
    if (!value || /^(?:[a-z][a-z0-9+.-]*:|\/\/|\/|#)/i.test(value)) return null
    const clean = value.split(/[?#]/)[0]
    let decoded = clean
    try {
      decoded = decodeURIComponent(clean)
    } catch {
      // 保留原样
    }
    const file = resolve(base, decoded)
    const rel = relative(base, file)
    if (rel === '' || rel === '..' || rel.startsWith(`..${sep}`)) return null
    return { file, ref: decoded }
  }
  const readAsset = async (file) => {
    try {
      const info = await stat(file)
      if (!info.isFile() || info.size > MAX_ASSET_BYTES) return null
      return await readFile(file, 'utf8')
    } catch {
      return null
    }
  }
  let out = await replaceAsync(html, /<script\b([^>]*)>\s*<\/script>/gi, async (match, attrs) => {
    const src = attrValue(attrs, 'src')
    if (!src || /\btype\s*=\s*(?:"module"|'module'|module\b)/i.test(attrs)) return match
    const local = src ? localFile(src) : null
    if (!local) return match
    const content = await readAsset(local.file)
    if (content == null) return match
    inlined.push(local.ref)
    return `<script data-dsh-vibeboard-inlined="${local.ref.replace(/"/g, '&quot;')}">${content.replace(/<\/script/gi, '<\\/script')}</script>`
  })
  out = await replaceAsync(out, /<link\b([^>]*)>/gi, async (match, attrs) => {
    if (!/\brel\s*=\s*(?:"stylesheet"|'stylesheet'|stylesheet\b)/i.test(attrs)) return match
    const href = attrValue(attrs, 'href')
    const local = href ? localFile(href) : null
    if (!local) return match
    const content = await readAsset(local.file)
    if (content == null) return match
    inlined.push(local.ref)
    return `<style data-dsh-vibeboard-inlined="${local.ref.replace(/"/g, '&quot;')}">${content.replace(/<\/style/gi, '<\\/style')}</style>`
  })
  return { html: out, inlined }
}

// ── 运行时 ──────────────────────────────────────────────────────────────────

/**
 * 注入到页面里的运行时。写成真实函数再 `toString()` 序列化，
 * 这样它既能被单测直接调用，也不用在字符串里维护一份 JS。
 *
 * 页面通过 `window.DSH_VIBEBOARD` 读取：
 * - `data[key]`：取数脚本里每条查询的结果 `{ columns, rows, rowCount, truncated, elapsedMs }`
 * - `onData(cb)`：数据刷新时回调（注册时立即用当前数据回调一次）
 * - `onTheme(cb)`：主题切换时回调；同时把宿主主题 token 写到 `<html>` 的内联样式上
 */
export function vibeboardRuntime(init) {
  var state = {
    data: (init && init.data) || {},
    meta: (init && init.meta) || {},
    errors: (init && init.errors) || [],
    ranAt: (init && init.ranAt) || null,
    elapsedMs: init && init.elapsedMs != null ? init.elapsedMs : null,
  }
  var theme = init && init.theme && typeof init.theme === 'object' ? init.theme : {}
  var themeMode = (init && init.themeMode) || 'light'
  var dataListeners = []
  var themeListeners = []

  function emit(list, first, second) {
    list.slice().forEach(function (cb) {
      try {
        cb(first, second)
      } catch (error) {
        console.error('[dsh-vibeboard] listener failed', error)
      }
    })
  }

  function applyTheme(next, mode) {
    if (next && typeof next === 'object') theme = next
    if (typeof mode === 'string' && mode) themeMode = mode
    var root = document.documentElement
    if (!root) return
    try {
      root.style.colorScheme = themeMode
    } catch (error) {
      // 某些嵌入环境不允许改 colorScheme
    }
    root.setAttribute('data-dsh-theme', themeMode)
    Object.keys(theme).forEach(function (key) {
      if (/^--[a-zA-Z0-9-]+$/.test(key) && typeof theme[key] === 'string') root.style.setProperty(key, theme[key])
    })
  }

  function applyData(message) {
    if (!message || typeof message !== 'object') return
    if (message.data && typeof message.data === 'object') state.data = message.data
    if (message.meta && typeof message.meta === 'object') state.meta = message.meta
    state.errors = Array.isArray(message.errors) ? message.errors : []
    state.ranAt = message.ranAt || null
    state.elapsedMs = message.elapsedMs == null ? null : message.elapsedMs
    emit(dataListeners, state.data, state)
  }

  var api = {
    version: 1,
    onData: function (cb) {
      if (typeof cb !== 'function') return function () {}
      dataListeners.push(cb)
      try {
        cb(state.data, state)
      } catch (error) {
        console.error('[dsh-vibeboard] listener failed', error)
      }
      return function () {
        var index = dataListeners.indexOf(cb)
        if (index >= 0) dataListeners.splice(index, 1)
      }
    },
    onTheme: function (cb) {
      if (typeof cb !== 'function') return function () {}
      themeListeners.push(cb)
      try {
        cb(theme, themeMode)
      } catch (error) {
        console.error('[dsh-vibeboard] listener failed', error)
      }
      return function () {
        var index = themeListeners.indexOf(cb)
        if (index >= 0) themeListeners.splice(index, 1)
      }
    },
    format: {
      number: function (value, digits) {
        var n = Number(value)
        if (!isFinite(n)) return '-'
        return n.toLocaleString(undefined, { maximumFractionDigits: digits == null ? 2 : digits })
      },
      percent: function (value, digits) {
        var n = Number(value)
        if (!isFinite(n)) return '-'
        return (n * 100).toFixed(digits == null ? 1 : digits) + '%'
      },
      compact: function (value) {
        var n = Number(value)
        if (!isFinite(n)) return '-'
        try {
          return new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
        } catch (error) {
          return String(n)
        }
      },
    },
  }
  var readonly = { enumerable: true, configurable: true }
  Object.defineProperties(api, {
    data: { get: function () { return state.data }, ...readonly },
    meta: { get: function () { return state.meta }, ...readonly },
    errors: { get: function () { return state.errors }, ...readonly },
    ranAt: { get: function () { return state.ranAt }, ...readonly },
    elapsedMs: { get: function () { return state.elapsedMs }, ...readonly },
    theme: { get: function () { return theme }, ...readonly },
    themeMode: { get: function () { return themeMode }, ...readonly },
    assets: { value: (init && init.assets) || {}, ...readonly },
  })

  window.DSH_VIBEBOARD = api
  // 改名前写的页面读的是 window.DSH_DASHBOARD 或更早的 window.DSH_SCREEN：留上别名，老页面不用改也能继续取数、跟随主题。
  // 这个函数会被 toString() 后注入页面，不能引用模块里的常量，旧名字只能写在这里。
  for (var legacyName of ['DSH_DASHBOARD', 'DSH_SCREEN']) {
    try {
      if (!(legacyName in window)) window[legacyName] = api
    } catch (error) {
      // 页面把全局对象锁住了就不管
    }
  }

  // 页面脚本抛错（或没通过语法检查）时报给宿主面板，否则用户只看到一片空白；同一条报错 2 秒内只报一次。
  var lastError = { message: '', at: 0 }
  function reportError(message, name, line, column) {
    var text = String(message || 'script error').slice(0, 500)
    var now = Date.now()
    if (text === lastError.message && now - lastError.at < 2000) return
    lastError = { message: text, at: now }
    try {
      window.parent.postMessage({
        source: 'dsh-vibeboard',
        type: 'dsh-vibeboard:error',
        message: text,
        name: String(name || '').slice(0, 60),
        line: Number(line) || 0,
        column: Number(column) || 0,
      }, '*')
    } catch (error) {
      // 页面被单独打开时没有父窗口可通知
    }
  }
  window.addEventListener('error', function (event) {
    if (!event) return
    var error = event.error
    reportError((error && error.message) || event.message, error && error.name, event.lineno, event.colno)
  })
  window.addEventListener('unhandledrejection', function (event) {
    var reason = event && event.reason
    reportError(reason && reason.message ? reason.message : reason, reason && reason.name, 0, 0)
  })

  // 缩略图采集：沙箱 iframe 的像素宿主读不到，面板要缩略图时由页面自己「拍照」——
  // 把页面里的 ECharts 实例逐个导出成透明底小图（getDataURL 是 ECharts 自带的），KPI 卡片（data-dsh-kpi）只取文字。
  function clipText(value) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, 40)
  }
  function collectPreview() {
    var charts = []
    var kpis = []
    var budget = 600 * 1024
    try {
      var nodes = document.querySelectorAll('[_echarts_instance_]')
      for (var i = 0; i < nodes.length && charts.length < 12; i++) {
        var node = nodes[i]
        var instance = window.echarts && typeof window.echarts.getInstanceByDom === 'function' ? window.echarts.getInstanceByDom(node) : null
        if (!instance || typeof instance.getDataURL !== 'function') continue
        var rect = node.getBoundingClientRect()
        var w = Math.round(rect.width)
        var h = Math.round(rect.height)
        // 太小的是隐藏中的图表；像素比按「图高约 128px」取，缩略图里够清楚、文件又小
        if (w < 12 || h < 12) continue
        var image = ''
        try {
          image = instance.getDataURL({ type: 'png', pixelRatio: Math.min(2, Math.max(0.25, 128 / h)), backgroundColor: 'transparent' })
        } catch (error) {
          image = ''
        }
        if (typeof image !== 'string' || image.indexOf('data:image/png;base64,') !== 0) continue
        if (image.length > budget) continue
        budget -= image.length
        charts.push({ w: w, h: h, image: image })
      }
      var marks = document.querySelectorAll('[data-dsh-kpi]')
      for (var j = 0; j < marks.length && kpis.length < 12; j++) {
        var label = marks[j].querySelector('[data-dsh-kpi-label]')
        var value = marks[j].querySelector('[data-dsh-kpi-value]')
        kpis.push({ label: label ? clipText(label.textContent) : '', value: value ? clipText(value.textContent) : '' })
      }
    } catch (error) {
      // 页面禁了这些 API：能拿到多少算多少
    }
    return { source: 'dsh-vibeboard', type: 'dsh-vibeboard:preview', themeMode: themeMode, charts: charts, kpis: kpis }
  }

  window.addEventListener('message', function (event) {
    // 只听父窗口（宿主面板）的消息，页面里其它 postMessage 一律忽略。
    if (event.source !== window.parent) return
    var message = event.data
    if (!message || typeof message !== 'object') return
    if (message.type === 'dsh-vibeboard:data') applyData(message)
    else if (message.type === 'dsh-vibeboard:theme') {
      applyTheme(message.theme, message.themeMode)
      emit(themeListeners, theme, themeMode)
    } else if (message.type === 'dsh-vibeboard:preview') {
      var preview
      try {
        preview = collectPreview()
      } catch (error) {
        preview = { source: 'dsh-vibeboard', type: 'dsh-vibeboard:preview', themeMode: themeMode, charts: [], kpis: [] }
      }
      try {
        window.parent.postMessage(preview, '*')
      } catch (error) {
        // 页面被单独打开时没有父窗口可通知
      }
    }
  })
  applyTheme(theme, themeMode)
  try {
    window.parent.postMessage({ source: 'dsh-vibeboard', type: 'dsh-vibeboard:ready' }, '*')
  } catch (error) {
    // 页面被单独打开（不在 iframe 里）时没有父窗口可通知
  }
}

/** JSON 文本放进 `<script>` 前把 `<` 与行分隔符转义，避免数据里的 `</script>` 提前闭合标签。 */
function jsonForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

/** 使用了主题 token 的页面的底色：放在页面样式之前，页面自己写了背景就会覆盖它。 */
const BASE_THEME_STYLE =
  '<style data-dsh-vibeboard="base">html{background-color:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary)}</style>'

export function buildRuntimeScripts(payload) {
  const init = `window.__DSH_VIBEBOARD_INIT__=${jsonForScript(payload)};`
  const source = `(${vibeboardRuntime.toString()})(window.__DSH_VIBEBOARD_INIT__||{});`
  return `<script data-dsh-vibeboard="init">${init}</script><script data-dsh-vibeboard="runtime">${source}</script>`
}

/**
 * 把运行时插进页面：优先 `<head>` 内，其次 `<html>` 后，最后兜底到最前面。
 * 页面自己用了主题 token（`var(--dsw-alias-*)`）时顺带给 `<html>` 一个跟随主题的底色与字色，
 * 这样深色模式下不会出现「白底浅字」；完全写死颜色的静态页面保持浏览器默认白底，不受影响。
 */
export function injectRuntime(html, payload) {
  const block =
    (inspectHtml(html).charset ? '' : '<meta charset="utf-8">') +
    buildRuntimeScripts(payload) +
    (inspectHtml(html).usesTokens ? BASE_THEME_STYLE : '')
  let injected = false
  let out = String(html).replace(/<head[^>]*>/i, (match) => {
    injected = true
    return match + block
  })
  if (!injected) {
    out = out.replace(/<html[^>]*>/i, (match) => {
      injected = true
      return `${match}<head>${block}</head>`
    })
  }
  if (!injected) out = block + out
  return out
}

/** 注入段（运行时、内联的 ECharts、页面目录下内联进来的资源）都带这个标记，行号换算靠它识别。 */
const INJECTED_SEGMENT = /<(script|style)\b[^>]*\bdata-dsh-vibeboard(?:-inlined)?="[^"]*"[^>]*>[\s\S]*?<\/\1>/g

function countLines(text) {
  let lines = 0
  for (let index = 0; index < text.length; index += 1) if (text.charCodeAt(index) === 10) lines += 1
  return lines
}

/**
 * 统计最终 iframe 文档里每个注入段从第几行开始、占多少行。
 * 页面脚本报错时浏览器给的是 iframe 文档的行号；减去它前面注入段的行数，才是页面文件里的行号。
 */
export function lineOffsetsOf(srcdoc) {
  const text = String(srcdoc)
  const table = []
  let line = 1
  let last = 0
  for (const match of text.matchAll(INJECTED_SEGMENT)) {
    line += countLines(text.slice(last, match.index))
    const lines = countLines(match[0])
    if (lines > 0) table.push({ before: line, lines })
    line += lines
    last = match.index + match[0].length
  }
  return table
}

/**
 * 把 iframe 文档行号换算成页面文件行号。
 * 落在注入段里的行不是页面文件的行，返回 0（调用方据此不显示位置）。
 */
export function pageLineOf(table, srcdocLine) {
  const target = Number(srcdocLine) || 0
  if (target <= 0) return 0
  let offset = 0
  for (const item of Array.isArray(table) ? table : []) {
    if (!item || !(item.lines > 0)) continue
    if (item.before < target && target < item.before + item.lines) return 0
    if (item.before < target) offset += item.lines
  }
  return Math.max(target - offset, 0)
}

/**
 * 打开一个看板：读页面 → 内联本地资源 → 跑取数脚本 → 注入运行时，产出可直接给 iframe 的 `srcdoc`。
 */
export async function prepareVibeboard({ vibeboard, dataset, ds, theme = {}, themeMode = 'light', run = true, cached = null }) {
  const raw = await readHtmlFile(vibeboard.htmlPath)
  const { html, inlined } = await inlineRelativeAssets(raw, vibeboard.htmlPath)
  const info = inspectHtml(html)
  let result = { data: {}, errors: [], elapsedMs: 0, ranAt: null }
  if (!run && dataset && cached) {
    // 不查库时用宿主缓存的上一次结果：ranAt 停在那次取数的时刻，页面上的「数据时间」不会骗人。
    result = { data: cached.data, errors: [], elapsedMs: cached.elapsedMs, ranAt: cached.ranAt }
  } else if (run && dataset) {
    try {
      result = await runDataset(ds, dataset)
    } catch (error) {
      result = { data: {}, errors: [{ key: null, error: messageOf(error) }], elapsedMs: 0, ranAt: new Date().toISOString() }
    }
  }
  const safeTheme = {}
  for (const [key, value] of Object.entries(theme ?? {})) {
    if (THEME_KEY_PATTERN.test(key) && typeof value === 'string') safeTheme[key] = value
  }
  const srcdoc = injectRuntime(html, {
    data: result.data,
    meta: {
      vibeboardId: vibeboard.id,
      name: vibeboard.name,
      dataset: dataset ? { id: dataset.id, name: dataset.name, queries: dataset.queries.map((item) => item.key) } : null,
    },
    errors: result.errors,
    ranAt: result.ranAt,
    elapsedMs: result.elapsedMs,
    theme: safeTheme,
    themeMode: themeMode === 'dark' ? 'dark' : 'light',
    assets: ASSETS,
  })
  return {
    html: { ...info, hash: hashText(raw), size: Buffer.byteLength(raw), inlined },
    data: result.data,
    errors: result.errors,
    elapsedMs: result.elapsedMs,
    ranAt: result.ranAt,
    srcdoc,
  }
}
