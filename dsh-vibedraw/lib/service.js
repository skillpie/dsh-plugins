/**
 * dsh-vibedraw 的无头服务：绘图记录、公网分享 + 面板 / 助手工具共用的操作。
 * 不依赖 Cordis，HTTP 处理器与工具定义都只是这些操作的薄封装。
 *
 * @module dsh-vibedraw/service
 */

import { stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { PROMPT_TEMPLATES, TEMPLATE_FALLBACK } from './prompt-templates.js'
import { seedSamples } from './samples.js'
import { ShareStore, ensureShareMount, releaseShareMount, settleShareMount, sharePathOf } from './share.js'
import { DIAGRAM_KINDS, DrawStore, MAX_SVG_BYTES, assertSvg, drawHome, fileStamp, normalizeSvgPath, readSvg } from './store.js'

const MAX_SVG_MB = Math.round(MAX_SVG_BYTES / 1024 / 1024)

function messageOf(error) {
  return error?.message ? String(error.message) : String(error)
}

function provenance(session) {
  return { sessionId: session?.id ?? null, cwd: session?.cwd ?? null }
}

/** 请求所属的会话：优先取调用方显式给出的会话，其次按 body.sessionId 解析工作目录。 */
function sessionOf(body, options) {
  const explicit = options?.session
  if (explicit && typeof explicit.id === 'string') return explicit
  const sessionId = typeof body?.sessionId === 'string' ? body.sessionId : ''
  if (sessionId === '') return null
  let cwd = null
  try {
    cwd = typeof options?.cwdOf === 'function' ? options.cwdOf(sessionId) : null
  } catch {
    cwd = null
  }
  return { id: sessionId, cwd: typeof cwd === 'string' ? cwd : null }
}

/** 助手工具调用所属的会话。 */
export function sessionOfExec(exec) {
  const session = exec?.agent?.session
  if (!session?.id) return null
  return { id: session.id, cwd: session.header?.cwd ?? null }
}

/** 文件在磁盘上的版本（改动时间 + 大小）；读不到（不存在 / 不是文件）返回 null。 */
async function stampOf(path) {
  try {
    const stats = await stat(path)
    return stats.isFile() ? fileStamp(stats) : null
  } catch {
    return null
  }
}

const ACTIONS = {
  async ping() {
    return { pong: Date.now() }
  },

  async overview(service) {
    const store = await service.ready()
    // 每条记录带上文件的「版本」：面板靠它判断缩略图要不要重新取，文件没了也在这里如实反映
    const drawings = await Promise.all(
      store.list().map(async (drawing) => ({ ...drawing, file: await stampOf(drawing.svgPath) })),
    )
    return {
      drawings,
      kinds: DIAGRAM_KINDS,
      limits: { maxSvgBytes: MAX_SVG_BYTES },
      tools: { ...service.tools, names: [...service.tools.names], errors: service.tools.errors.map((item) => ({ ...item })) },
      // 公网链接：每次总览都顺手补挂（幂等），网关重启后链接不用等属主点一下才恢复。
      shares: await shareViews(service),
      // 卡片上「复制提示词」用的模板：图类型 → 提示词正文，`{sample}` 处由面板填同类型那张预置图的名称
      promptTemplates: buildPromptTemplates(),
    }
  },

  /** 收录前检查：文件在不在、是不是 SVG、标题与尺寸、是否已经收录过。 */
  async 'drawing-check'(service, body, options) {
    const path = service.resolvePath(body.path, sessionOf(body, options))
    const store = await service.ready()
    let stats
    try {
      stats = await stat(path)
    } catch (error) {
      if (error?.code === 'ENOENT') return { path, exists: false, isSvg: false, info: null, drawings: [] }
      throw error
    }
    if (!stats.isFile()) throw new Error('不是文件 / not a file')
    if (stats.size > MAX_SVG_BYTES) {
      throw new Error(`SVG 文件超过 ${MAX_SVG_MB} MB / svg file is larger than ${MAX_SVG_MB} MB`)
    }
    const loaded = await readSvg(path)
    return { path, exists: true, size: stats.size, isSvg: loaded.info.isSvg, info: loaded.info, drawings: store.findByPath(path) }
  },

  /**
   * 新增或更新一条记录。不带 id 时按路径找旧记录：同一个文件再次收录就是更新。
   * 只改名称 / 类型时不带 path：沿用记录里的路径，也不去读文件（文件暂时不在也允许改名）。
   */
  async 'drawing-save'(service, body, options) {
    const session = sessionOf(body, options)
    const store = await service.ready()
    const byId = typeof body.id === 'string' && body.id !== '' ? store.get(body.id) : null
    if (body.id && !byId) throw new Error('绘图不存在 / drawing not found')
    const keepPath = byId !== null && (body.path === undefined || body.path === null || body.path === '')
    const svgPath = keepPath ? byId.svgPath : service.resolvePath(body.path, session)
    const previous = byId ?? store.findByPath(svgPath)[0] ?? null
    let title
    if (!keepPath) {
      title = assertSvg(await readSvg(svgPath), svgPath).info.title
    }
    const drawing = await store.save({ id: previous?.id, svgPath, name: body.name, kind: body.kind, title, publishedFrom: provenance(session) })
    return { drawing, created: previous === null }
  },

  async 'drawing-remove'(service, body) {
    const store = await service.ready()
    const id = typeof body.id === 'string' ? body.id : ''
    // 图没了，公网链接一起撤掉，不给已经不存在的图留一条对外可达的入口。
    await revokeSharesOf(service, id)
    return { drawing: await store.remove(id) }
  },

  /** 打开一张图：每次都重新读文件，所以改了 SVG 不用重新收录。文件不在了返回 `missing: true`。 */
  async 'drawing-open'(service, body) {
    const store = await service.ready()
    const drawing = store.get(typeof body.id === 'string' ? body.id : '')
    if (!drawing) throw new Error('绘图不存在 / drawing not found')
    const loaded = await readSvg(drawing.svgPath)
    const file = await stampOf(drawing.svgPath)
    if (loaded.missing) return { drawing: { ...drawing, file }, missing: true, svg: null, info: null, hash: '' }
    return { drawing: { ...drawing, file }, missing: false, svg: loaded.svg, info: loaded.info, hash: loaded.hash }
  },

  /**
   * 「补齐示例图」：把预置示例里被删掉的文件 / 记录找回来（用户改过名称的不动）。
   * 返回补了多少、新收录了多少；一个都不缺时两个数都是 0。
   */
  async 'samples-restore'(service) {
    if (!service.seedEnabled) throw new Error('预置示例图已被关闭 / sample diagrams are disabled')
    const store = await service.ready()
    const seeded = await seedSamples(store, { examplesDir: join(store.dir, 'examples') })
    return { ...seeded }
  },

  /**
   * 给一张图开一条公网分享。幂等：已有分享只同步名称与类型（图改过名后用户点「同步名称」、
   * 或助手再开一次，都走这里）。
   */
  async 'share-create'(service, body) {
    const store = await service.ready()
    const drawing = store.get(typeof body.id === 'string' ? body.id : '')
    if (!drawing) throw new Error('绘图不存在 / drawing not found')
    const shares = await service.shares()
    const existing = shares.listByDrawing(drawing.id)[0] ?? null
    const share = existing
      ? await shares.update(existing.id, { name: drawing.name, kind: drawing.kind })
      : await shares.create({ drawingId: drawing.id, name: drawing.name, kind: drawing.kind })
    return { share: await shareView(service, share, { settle: true }) }
  },

  async 'share-list'(service) {
    return { shares: await shareViews(service) }
  },

  async 'share-revoke'(service, body) {
    const shares = await service.shares()
    const share = shares.get(typeof body.id === 'string' ? body.id : '')
    if (!share) throw new Error('分享不存在 / share not found')
    await releaseShareMount(share, service.gateway())
    await shares.remove(share.id)
    return { id: share.id }
  },
}

/** 给面板的提示词模板：十一种图类型各一份，外加一份通用的（类型不在其内时用）。 */
function buildPromptTemplates() {
  const out = {}
  for (const kind of DIAGRAM_KINDS) out[kind] = (PROMPT_TEMPLATES[kind] || TEMPLATE_FALLBACK)('{sample}')
  out.__fallback = TEMPLATE_FALLBACK('{sample}')
  return out
}

/** 一条分享的属主视图：本机路径、公网地址（有网关才有）与链路状态。 */
async function shareView(service, share, { settle = false } = {}) {
  const gateway = service.gateway()
  const mounted = await ensureShareMount(share, gateway)
  const mount = settle ? await settleShareMount(share, gateway, mounted) : mounted
  const path = sharePathOf(share)
  const origin = service.origin()
  return {
    id: share.id,
    drawingId: share.drawingId,
    token: share.token,
    name: share.name,
    kind: share.kind,
    path,
    url: mount.url,
    localUrl: mount.localUrl || (origin ? origin + path : path),
    state: mount.state,
    reason: mount.reason,
    createdAt: share.createdAt,
    lastAccessAt: share.lastAccessAt,
    hits: share.hits,
  }
}

async function shareViews(service) {
  const store = await service.ready()
  const shares = await service.shares()
  const list = []
  for (const share of shares.snapshot().shares) {
    // 图已经不在的分享顺手清掉（正常路径由 drawing-remove 连带撤销，这里兜底）。
    if (!store.get(share.drawingId)) {
      await releaseShareMount(share, service.gateway())
      await shares.remove(share.id)
      continue
    }
    list.push(await shareView(service, share))
  }
  return list
}

/** 撤销一张图的全部分享（图被移除时调用）。 */
async function revokeSharesOf(service, drawingId) {
  const shares = await service.shares()
  for (const share of shares.listByDrawing(drawingId)) {
    await releaseShareMount(share, service.gateway())
    await shares.remove(share.id)
  }
}

/**
 * 分发一个操作。成功返回 `{ ok: true, ...结果 }`；业务错误抛出，由 HTTP / 工具边界转成提示。
 */
export async function dispatch(service, body, options = {}) {
  const action = typeof body?.action === 'string' ? body.action : ''
  const handler = Object.hasOwn(ACTIONS, action) ? ACTIONS[action] : null
  if (!handler) throw new Error(`未知操作 / unknown action: ${action}`)
  const result = await handler(service, body ?? {}, options)
  return { ok: true, ...result }
}

/**
 * 无头服务：存储 + 公网分享 + 路径解析 + 助手工具的注册状态。
 * `cwdOf` 把会话 id 解析成工作目录，助手给的相对路径按它来解析。
 * `getGateway` / `getOrigin` 每次调用时才去取服务：公网网关（`publicMount`）与宿主地址都是可选的，
 * 拿不到时分享只有插件自己的相对路径。
 */
export function createDrawService({ dshHome = join(homedir(), '.dsh'), cwdOf, getGateway, getOrigin, seed = true } = {}) {
  let store = null
  let shareStore = null
  // 助手工具的注册状态：注册不上时面板要能说出原因（宿主日志里看不到插件的 console.warn）
  const tools = { state: 'pending', names: [], errors: [], reason: '' }
  let seeded = null
  const ready = async () => {
    store ??= new DrawStore({ dir: drawHome(dshHome) })
    await store.ready()
    // 首次加载后把预置示例图安顿好（写文件 + 收录）；只做一次，之后面板里怎么改都以面板为准。
    // `seed: false` 关掉预置（测试里需要从空面板起步）。
    seeded ??= (seed
      ? seedSamples(store, { examplesDir: join(store.dir, 'examples') })
      : Promise.resolve({ added: 0, restored: 0 })
    ).catch((error) => {
      seeded = null
      console.warn('dsh-vibedraw: samples not seeded —', messageOf(error))
    })
    await seeded
    return store
  }
  /** 分享记录：与绘图存储同目录（`shares.json`），第一次用到才加载。 */
  const shares = async () => {
    const current = await ready()
    if (!shareStore) shareStore = new ShareStore({ dir: current.dir })
    await shareStore.ready()
    return shareStore
  }
  /** 公网网关（`publicMount` 服务）：惰性取，异常或不存在都回 null。 */
  const gateway = () => {
    try {
      const value = typeof getGateway === 'function' ? getGateway() : null
      return value && typeof value === 'object' ? value : null
    } catch {
      return null
    }
  }
  /** 宿主的本机访问地址（不带结尾斜杠）；读不到回空串。 */
  const origin = () => {
    try {
      const value = typeof getOrigin === 'function' ? getOrigin() : ''
      return typeof value === 'string' ? value.replace(/\/+$/, '') : ''
    } catch {
      return ''
    }
  }
  const resolvePath = (input, session) => normalizeSvgPath(input, { cwd: session?.cwd ?? undefined })
  return { ready, resolvePath, shares, gateway, origin, tools, dshHome, seedEnabled: seed === true }
}
