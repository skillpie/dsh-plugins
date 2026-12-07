/**
 * publicMount 服务（中立契约）与挂载注册表。
 *
 * 任何「公网网关」插件都可以实现这个服务；本插件（dsh-remote-relay）的宿主角色
 * 把它实现成「受限挂载」：把宿主本机的一个路径前缀，用一个独立于远程码的
 * token 暴露到中转面的 `/s/<token>/`。挂载通道只走 GET/HEAD/POST、不带任何
 * 会话身份——被挂的路径必须是插件自己声明为公开、不需要登录的那几个。
 *
 * 服务接口（全部同步、按 key 幂等；契约全文见 README「publicMount 契约」）：
 *   mount({ key, prefix, label }) → MountInfo   再次 mount 同一个 key = 更新 prefix/label
 *   unmount(key) → boolean                       立即失效
 *   status(key) → MountInfo | undefined
 *   list() → MountInfo[]
 *   onChange(cb) → 退订函数                       挂载表或链路状态变化时回调
 * MountInfo = { key, prefix, label, token, url, localUrl, state, reason }
 *   url      当前最可用的访问地址；没有可用链路时为 ''
 *   localUrl 本机直连地址（开了 direct 才有，否则为 ''）
 *   state    online（链路已确认）| offline（链路在重连/等待确认）| unsupported（中转服务端太旧）
 *            | disabled（没有任何可用链路）| error（中转面拒绝了这条挂载）
 */
import {
  generateMountToken,
  isValidMountToken,
  mountPrefixProblem,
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
  return { key: entry.key, prefix: entry.prefix, label: entry.label, token: entry.token, createdAt: entry.createdAt }
}

export class MountRegistry {
  constructor({ log = () => {} } = {}) {
    this.log = log
    /** key → { key, prefix, label, token, createdAt } */
    this.entries = new Map()
    /** id → { id, kind, connected(), supportsMounts(), syncMounts(list), urlOf(token) } */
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

  /** 把持久化的挂载表并进来（内存里已有的 key 以内存为准）。 */
  load(stored) {
    let added = false
    for (const item of Array.isArray(stored) ? stored : []) {
      if (!isStoredEntry(item) || this.entries.has(item.key)) continue
      this.entries.set(item.key, {
        key: item.key,
        prefix: item.prefix,
        label: typeof item.label === 'string' ? item.label.slice(0, 80) : '',
        token: item.token,
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
      })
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

  mount({ key, prefix, label } = {}) {
    if (typeof key !== 'string' || !KEY_PATTERN.test(key)) {
      throw new Error('挂载标识不合法（1–120 位，仅字母数字与 _ . : / -）/ invalid mount key')
    }
    if (typeof prefix !== 'string') {
      throw new Error('挂载前缀必须是字符串 / mount prefix must be a string')
    }
    const problem = mountPrefixProblem(prefix)
    if (problem) throw new Error(problem)
    const name = typeof label === 'string' ? label.trim().slice(0, 80) : ''
    const existing = this.entries.get(key)
    // 什么都没变就不下发、不通知：消费方（如看板总览轮询）会反复调 mount 补挂。
    if (existing && existing.prefix === prefix && existing.label === name) return this.status(key)
    const entry = existing
      ? { ...existing, prefix, label: name }
      : { key, prefix, label: name, token: generateMountToken(), createdAt: new Date().toISOString() }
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
    const list = this.persisted().map(({ token, prefix }) => ({ token, prefix }))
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
    let localUrl = ''
    for (const transport of this.transports.values()) {
      if (!transport.connected()) {
        if (state === 'disabled') { state = 'offline'; reason = `${transport.kind} disconnected` }
        continue
      }
      if (transport.kind === 'direct') localUrl = transport.urlOf(entry.token) || ''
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
        const candidate = transport.urlOf(entry.token)
        if (candidate) { state = 'online'; reason = ''; url = candidate; break }
        if (state === 'disabled') { state = 'offline'; reason = 'no public origin' }
        continue
      }
      if (state === 'disabled' || state === 'offline') { state = 'error'; reason = ack.error }
    }
    if (!url && localUrl) {
      url = localUrl
      if (state === 'offline' || state === 'unsupported' || state === 'disabled') { state = 'online'; reason = 'via direct' }
    }
    return { key: entry.key, prefix: entry.prefix, label: entry.label, token: entry.token, url, localUrl, state, reason }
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
