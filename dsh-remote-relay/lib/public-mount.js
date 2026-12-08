/**
 * publicMount 服务（中立契约）与挂载注册表。
 *
 * 任何「公网网关」插件都可以实现这个服务；本插件（dsh-remote-relay）的宿主角色
 * 把它实现成「受限挂载」：把宿主本机的一个路径前缀公开到中转面。挂载通道只走
 * GET/HEAD/POST、不带任何会话身份——被挂的路径必须是插件自己声明为公开、不需要登录的那几个。
 *
 * 每条挂载有两个地址，指向同一个受限通道：
 *   /<远程码>/<看板名>/   给人读的地址（看板名 = slug，同一宿主内唯一，重名自动加 -2、-3…）
 *   /s/<token>/           不可猜的地址，始终保留（看板改名后旧的人读地址会失效，它不会）
 *
 * 服务接口（全部同步、按 key 幂等；契约全文见 README「publicMount 契约」）：
 *   mount({ key, prefix, label, slug? }) → MountInfo   再次 mount 同一个 key = 更新 prefix/label/slug
 *   unmount(key) → boolean                       立即失效
 *   status(key) → MountInfo | undefined
 *   list() → MountInfo[]
 *   onChange(cb) → 退订函数                       挂载表或链路状态变化时回调
 * slug 缺省取 label（看板名），并跟着 label 走——看板改名，链接跟着改；显式传了 slug 就固定住。
 * MountInfo = { key, prefix, label, slug, token, url, tokenUrl, localUrl, state, reason }
 *   url       当前最可用的访问地址（有人读地址就用它）；没有可用链路时为 ''
 *   tokenUrl  /s/<token>/ 形态的公网地址（链路可用时才有，否则为 ''）
 *   localUrl  本机直连地址（开了 direct 才有，否则为 ''）
 *   state     online（链路已确认）| offline（链路在重连/等待确认）| unsupported（中转服务端太旧）
 *             | disabled（没有任何可用链路）| error（中转面拒绝了这条挂载）
 */
import {
  generateMountToken,
  isValidMountToken,
  mountPrefixProblem,
  sanitizeMountSlug,
} from './protocol.js'

export const PUBLIC_MOUNT_SERVICE = 'publicMount'
/** 挂载表持久化在凭据记录里（token 是公网访问凭据，与身份记录同等对待）。 */
export const MOUNTS_CREDENTIAL_KEY = 'dsh-remote-relay/mounts'
const KEY_PATTERN = /^[\w.:/-]{1,120}$/

function isStoredEntry(item) {
  return Boolean(item) && typeof item === 'object'
    && typeof item.key === 'string' && KEY_PATTERN.test(item.key)
    && typeof item.prefix === 'string' && mountPrefixProblem(item.prefix) === null
    && isValidMountToken(item.token)
}

function snapshotOf(entry) {
  return {
    key: entry.key,
    prefix: entry.prefix,
    label: entry.label,
    token: entry.token,
    slug: entry.slug,
    slugPinned: entry.slugPinned === true,
    createdAt: entry.createdAt,
  }
}

export class MountRegistry {
  constructor({ log = () => {} } = {}) {
    this.log = log
    /** key → { key, prefix, label, token, slug, slugPinned, createdAt } */
    this.entries = new Map()
    /**
     * id → { id, kind, connected(), supportsMounts(), syncMounts(list), urlOf(token), aliasOf(slug) }
     * urlOf   /s/<token>/ 形态的地址
     * aliasOf /<远程码>/<看板名>/ 形态的地址（看板名原样，不做百分号编码）
     */
    this.transports = new Map()
    /** transportId → Map(token → { ok, error })，中转面每确认一次更新一次 */
    this.acks = new Map()
    this.listeners = new Set()
  }

  onChange(cb) {
    this.listeners.add(cb)
    return () => { this.listeners.delete(cb) }
  }

  #emit() {
    for (const cb of [...this.listeners]) {
      try { cb() } catch (error) { this.log('mount', `订阅者异常（已隔离）: ${String(error?.message ?? error)}`) }
    }
  }

  #slugTaken(slug, exceptKey) {
    if (slug === '') return false
    for (const entry of this.entries.values()) {
      if (entry.key !== exceptKey && entry.slug === slug) return true
    }
    return false
  }

  /** 看板名在同一宿主内唯一：重名依次加 -2、-3…；极端情况排不开，就带上 token 的前几位。 */
  #uniqueSlug(slug, exceptKey, token) {
    if (slug === '') return ''
    let candidate = slug
    for (let n = 2; this.#slugTaken(candidate, exceptKey) && n < 100; n += 1) candidate = `${slug}-${n}`
    if (this.#slugTaken(candidate, exceptKey)) candidate = `${slug.slice(0, 56)}-${token.slice(0, 6)}`
    return candidate
  }

  /** 把持久化的挂载表并进来（内存里已有的 key 以内存为准）；旧记录没有 slug，按 label 补。 */
  load(stored) {
    let added = false
    for (const item of Array.isArray(stored) ? stored : []) {
      if (!isStoredEntry(item) || this.entries.has(item.key)) continue
      const entry = {
        key: item.key,
        prefix: item.prefix,
        label: typeof item.label === 'string' ? item.label.slice(0, 80) : '',
        token: item.token,
        slug: '',
        slugPinned: false,
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
      }
      const wanted = sanitizeMountSlug(item.slugPinned === true ? item.slug : (typeof item.slug === 'string' && item.slug ? item.slug : entry.label))
      entry.slug = this.#uniqueSlug(wanted, entry.key, entry.token)
      entry.slugPinned = item.slugPinned === true
      this.entries.set(item.key, entry)
      added = true
    }
    if (added) this.#push()
    return added
  }

  /** 可持久化的形态（不含运行时状态）。 */
  persisted() {
    return [...this.entries.values()].map(snapshotOf)
  }

  hasMounts() {
    return this.entries.size > 0
  }

  mount({ key, prefix, label, slug } = {}) {
    if (typeof key !== 'string' || !KEY_PATTERN.test(key)) {
      throw new Error('挂载标识不合法（1–120 位，仅字母数字与 _ . : / -）/ invalid mount key')
    }
    if (typeof prefix !== 'string') {
      throw new Error('挂载前缀必须是字符串 / mount prefix must be a string')
    }
    const problem = mountPrefixProblem(prefix)
    if (problem) throw new Error(problem)
    const name = typeof label === 'string' ? label.trim().slice(0, 80) : ''
    const explicit = typeof slug === 'string' && slug.trim() !== ''
    const existing = this.entries.get(key)
    // 看板名的来源：显式给了就固定住；否则跟着 label 走（看板改名，人读地址跟着改）。
    const pinned = explicit ? true : (existing ? existing.slugPinned : false)
    const wanted = sanitizeMountSlug(explicit ? slug : (pinned && existing ? existing.slug : name))
    // 什么都没变就不下发、不通知：消费方（如看板总览轮询）会反复调 mount 补挂。
    if (existing && existing.prefix === prefix && existing.label === name && existing.slug === wanted) return this.status(key)
    const entry = existing
      ? { ...existing, prefix, label: name }
      : { key, prefix, label: name, token: generateMountToken(), slug: '', slugPinned: false, createdAt: new Date().toISOString() }
    entry.slugPinned = pinned
    entry.slug = existing && existing.slug === wanted ? existing.slug : this.#uniqueSlug(wanted, key, entry.token)
    this.entries.set(key, entry)
    this.#push()
    this.#emit()
    return this.status(key)
  }

  unmount(key) {
    if (!this.entries.delete(key)) return false
    this.#push()
    this.#emit()
    return true
  }

  status(key) {
    const entry = this.entries.get(key)
    return entry ? this.#view(entry) : undefined
  }

  list() {
    return [...this.entries.values()].map((entry) => this.#view(entry))
  }

  attachTransport(transport) {
    this.transports.set(transport.id, transport)
    this.acks.set(transport.id, new Map())
    this.#push(transport.id)
    this.#emit()
  }

  detachTransport(id) {
    this.transports.delete(id)
    this.acks.delete(id)
    this.#emit()
  }

  /** 链路状态变了（连上、断开、特性变化）：补发挂载表并通知订阅者。 */
  transportChanged(id) {
    const transport = this.transports.get(id)
    if (!transport) return
    this.acks.get(id)?.clear()
    this.#push(id)
    this.#emit()
  }

  /** 中转面对挂载表的确认：[{ token, ok, error? }]。 */
  noteAck(id, results) {
    const table = this.acks.get(id)
    if (!table) return
    for (const item of Array.isArray(results) ? results : []) {
      if (!item || typeof item.token !== 'string') continue
      table.set(item.token, item.ok === true ? { ok: true } : { ok: false, error: String(item.error ?? 'rejected') })
    }
    this.#emit()
  }

  #push(onlyId) {
    const list = this.persisted().map(({ token, prefix, slug }) => ({ token, prefix, slug }))
    for (const [id, transport] of this.transports) {
      if (onlyId && id !== onlyId) continue
      try {
        if (transport.connected() && transport.supportsMounts()) transport.syncMounts(list)
      } catch (error) {
        this.log('mount', `挂载表下发失败（${transport.kind}）: ${String(error?.message ?? error)}`)
      }
    }
  }

  #view(entry) {
    let state = 'disabled'
    let reason = 'no transport'
    let url = ''
    let tokenUrl = ''
    let localUrl = ''
    for (const transport of this.transports.values()) {
      if (!transport.connected()) {
        if (state === 'disabled') { state = 'offline'; reason = `${transport.kind} disconnected` }
        continue
      }
      if (transport.kind === 'direct') {
        localUrl = (entry.slug && transport.aliasOf?.(entry.slug)) || transport.urlOf(entry.token) || ''
      }
      if (!transport.supportsMounts()) {
        if (state === 'disabled') { state = 'unsupported'; reason = `${transport.kind} does not support mounts` }
        continue
      }
      const ack = this.acks.get(transport.id)?.get(entry.token)
      if (!ack) {
        if (state === 'disabled') { state = 'offline'; reason = 'awaiting ack' }
        continue
      }
      if (ack.ok) {
        // 有人读地址（/<远程码>/<看板名>/）优先；这条挂载没有看板名就只有 /s/<token>/。
        const candidate = (entry.slug && transport.aliasOf?.(entry.slug)) || transport.urlOf(entry.token)
        if (candidate) { state = 'online'; reason = ''; url = candidate; tokenUrl = transport.urlOf(entry.token) || ''; break }
        if (state === 'disabled') { state = 'offline'; reason = 'no public origin' }
        continue
      }
      if (state === 'disabled' || state === 'offline') { state = 'error'; reason = ack.error }
    }
    if (!url && localUrl) {
      url = localUrl
      if (state === 'offline' || state === 'unsupported' || state === 'disabled') { state = 'online'; reason = 'via direct' }
    }
    return { key: entry.key, prefix: entry.prefix, label: entry.label, slug: entry.slug, token: entry.token, url, tokenUrl, localUrl, state, reason }
  }
}

export function createPublicMountService(registry) {
  return Object.freeze({
    mount: (input) => registry.mount(input),
    unmount: (key) => registry.unmount(key),
    status: (key) => registry.status(key),
    list: () => registry.list(),
    onChange: (cb) => registry.onChange(cb),
  })
}
