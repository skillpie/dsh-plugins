import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { classifyLowBalanceEvent, startWatcher, MEMBER_RECHARGE_FEN } from '../lib/tokenhub/index.js'

/* ── 宿主 watcher：精确识别「该模型仅面向有充值余额的会员」 ──────────────── */
const exact = '该模型仅面向有充值余额的会员，请充值后使用'
const turnEnd = {
  type: 'turn/end',
  seq: 42,
  data: { turn: 3, reason: { kind: 'error', error: { code: 'MEMBER_PAID_BALANCE_REQUIRED', message: exact } } },
}
assert.deepEqual(classifyLowBalanceEvent(turnEnd), { reason: 'member-paid-balance', rechargeFen: 5000 })
assert.equal(MEMBER_RECHARGE_FEN, 5000)
assert.deepEqual(classifyLowBalanceEvent({
  type: 'assistant/message', seq: 7,
  data: { message: { content: [{ type: 'text', text: 'This model is reserved for members with a positive paid balance. Recharge to use it.' }] } },
}), { reason: 'member-paid-balance', rechargeFen: 5000 })
// JSON 里的 \uXXXX 转义也能识别
const escaped = JSON.stringify({ error: exact }).replace(/[^\x00-\x7f]/g, (ch) => '\\u' + ch.charCodeAt(0).toString(16))
assert.deepEqual(classifyLowBalanceEvent({ type: 'turn/end', seq: 8, data: JSON.parse(escaped) }), { reason: 'member-paid-balance', rechargeFen: 5000 })
// 普通 402 余额不足仍走旧路径，不误挂 ¥50 档位
const generic = { type: 'turn/end', seq: 9, data: { reason: { kind: 'error', error: { message: '402 insufficient balance' } } } }
assert.equal(classifyLowBalanceEvent(generic).reason, 'low-balance')
assert.equal(classifyLowBalanceEvent(generic).rechargeFen, undefined)
// 普通对话提到余额不误报
assert.equal(classifyLowBalanceEvent({ type: 'user/message', seq: 10, data: { content: [{ type: 'text', text: '我的 balance 还有多少？' }] } }), null)
assert.equal(classifyLowBalanceEvent(null), null)

// startWatcher 写出递增 seq、sessionSeq、rechargeFen，供客户端去重与预选档位
const queues = new Map()
const aborted = []
const sessionController = {
  async list() { return { items: [{ sessionId: 's1', updatedAt: 1, blank: false }] } },
  observeEvent(address, signal) {
    const queue = []
    queues.set(address.sessionId, queue)
    signal.addEventListener('abort', () => aborted.push(address.sessionId))
    return {
      async *[Symbol.asyncIterator]() {
        yield { type: 'ready' }
        while (true) {
          if (!queue.length) {
            if (signal.aborted) return
            await new Promise((r) => setTimeout(r, 5))
            continue
          }
          yield queue.shift()
        }
      },
    }
  },
}
const state = { lowBalanceEvent: null, lowBalanceSeq: 0 }
const stop = startWatcher({ sessionController }, state)
const waitFor = async (predicate) => {
  for (let i = 0; i < 100; i += 1) {
    if (predicate()) return
    await new Promise((r) => setTimeout(r, 10))
  }
  throw new Error('watcher did not produce expected event')
}
await waitFor(() => queues.has('s1'))
queues.get('s1').push({ type: 'event', event: turnEnd })
await waitFor(() => state.lowBalanceEvent?.seq === 1)
assert.equal(state.lowBalanceEvent.rechargeFen, 5000)
assert.equal(state.lowBalanceEvent.reason, 'member-paid-balance')
assert.equal(state.lowBalanceEvent.sessionSeq, 42)
assert.equal(state.lowBalanceEvent.sessionId, 's1')
assert.ok(state.lowBalanceEvent.message.includes(exact), '保留服务器错误原文供弹窗展示')
queues.get('s1').push({ type: 'event', event: { ...turnEnd, seq: 99 } })
await waitFor(() => state.lowBalanceEvent?.seq === 2)
assert.equal(state.lowBalanceEvent.sessionSeq, 99)
stop()
assert.deepEqual(aborted, ['s1'])

/* ── 客户端：收到 ¥50 事件后自动打开预选 50 元档位的充值面板 ─────────────── */
const code = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
let capturedDef = null
const reactStub = {
  createElement: (...a) => a,
  useState: (v) => [typeof v === 'function' ? v() : v, () => {}],
  useEffect: () => {}, useRef: (v) => ({ current: v }), useMemo: (f) => f(),
  useCallback: (f) => f, useLayoutEffect: () => {}, Fragment: 'fragment',
  Component: class {}, createContext: () => ({ Provider: 'p', Consumer: 'c' }),
}
const makeEl = () => ({
  style: {}, className: '', dataset: {}, textContent: '', innerHTML: '',
  appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {}, removeEventListener() {},
  querySelector() { return null }, querySelectorAll() { return [] }, click() {},
  classList: { add() {}, remove() {}, toggle() {} },
})
const gatewayModelsResponse = () => ({
  ok: true,
  json: async () => ({
    ok: true,
    models: [{ id: 'Hy4.1-Flash', memberOnly: true }],
    accessKey: 'sk-test',
  }),
})
const mockFetch = async (_url, init) => {
  let action = ''
  try { action = JSON.parse(init && init.body || '{}').action || '' } catch {}
  if (action === 'status') return { ok: true, json: async () => ({ ok: true, accessKey: 'sk-test' }) }
  if (action === 'gateway-models') return gatewayModelsResponse()
  if (action === 'credential-check' || action === 'credential-set') return { ok: true, json: async () => ({ ok: true, exists: true }) }
  return { ok: true, json: async () => ({}) }
}
const sandbox = {
  console,
  window: {
    __ModuleLoader__: { load(def) { capturedDef = def } },
    addEventListener() {}, removeEventListener() {},
    setInterval: globalThis.setInterval.bind(globalThis), clearInterval: globalThis.clearInterval.bind(globalThis),
    setTimeout: globalThis.setTimeout.bind(globalThis), clearTimeout: globalThis.clearTimeout.bind(globalThis),
    location: { origin: 'http://x', href: 'http://x/', host: 'x', pathname: '/', search: '', hash: '' },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    navigator: { clipboard: { writeText: async () => {} }, platform: 'web' },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    fetch: mockFetch,
    document: null,
  },
  document: {
    head: makeEl(), body: makeEl(), documentElement: makeEl(), createElement: makeEl,
    querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
    listeners: {},
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn) },
    removeEventListener(type, fn) { this.listeners[type] = (this.listeners[type] || []).filter((f) => f !== fn) },
    visibilityState: 'visible',
  },
  navigator: { clipboard: { writeText: async () => {} }, platform: 'web' },
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  fetch: mockFetch,
  URL, URLSearchParams, TextEncoder, TextDecoder,
  setTimeout: globalThis.setTimeout.bind(globalThis), clearTimeout: globalThis.clearTimeout.bind(globalThis),
  setInterval: globalThis.setInterval.bind(globalThis), clearInterval: globalThis.clearInterval.bind(globalThis),
  AbortSignal, Response, Request, Headers, crypto: globalThis.crypto,
  Math, Date, JSON, Object, Array, String, Number, Boolean, Error, Map, Set, Promise,
}
sandbox.window.document = sandbox.document
sandbox.window.window = sandbox.window
sandbox.window.self = sandbox.window
sandbox.globalThis = sandbox
let capturedTokenhubDef = null
let loader = sandbox.window.__ModuleLoader__.load
Object.defineProperty(sandbox.window.__ModuleLoader__, 'load', {
  get() { return loader },
  set(fn) {
    loader = function (def) {
      if (def.id === 'dsh-tokenhub') capturedTokenhubDef = def
      if (def.id === 'dsh-tokenbank-provider') capturedDef = def
      return fn(def)
    }
  },
})
vm.runInNewContext(code, sandbox, { filename: 'client.js' })
const mod = capturedDef.factory((name) => {
  if (name === 'react') return reactStub
  if (name === 'react-dom') return { createPortal: (...a) => a }
  throw new Error('unexpected require ' + name)
})
assert.ok(capturedTokenhubDef, 'client bundle registers dsh-tokenhub module')
const tokenhubMod = capturedTokenhubDef.factory((name) => {
  if (name === 'react') return reactStub
  if (name === 'react-dom') return { createPortal: (...a) => a }
  return { inject: () => {}, register: () => () => {} }
})
const slots = []
const inputTriggers = { register() { return () => {} }, registerSource() { return () => {} } }
const ctx = {
  effect(fn) { return fn() }, get(name) { return name === 'inputTriggers' ? inputTriggers : undefined },
  emit() {}, on() { return () => {} },
  locale: {
    register() {},
    bind() { return (k) => ({
      memberOnlyToast: '切换模型失败：需要开通会员',
      memberOnlyToastDetail: '该模型为会员专享，且仅可使用充值本金；请先充值后再使用',
    })[k] || k },
  },
  slots: { inject(owner, fn) { return fn() }, register(meta, Comp) { slots.push({ meta, Comp }); return () => {} } },
  remote: {}, 'remote.settings': { mutate: async () => ({ ok: true, revision: 1 }), document: { get: async () => null } },
  'remote.credentials': { get: async () => ({ ok: true, value: 'sk-test' }), set: async () => ({ ok: true }) },
  layout: { openPanel() {} }, inputTriggers,
}
const remoteSettings = { describe: async () => ({ namespaces: [] }), mutate: async () => ({ ok: true, revision: 1 }), document: { get: async () => null } }
const remoteCredentials = { get: async () => ({ ok: true, value: 'sk-test' }), set: async () => ({ ok: true }) }
ctx.remote.settings = remoteSettings
ctx.remote.credentials = remoteCredentials
ctx['remote.settings'] = remoteSettings
ctx['remote.credentials'] = remoteCredentials
mod.apply(ctx)
// 点击「模型」二级入口同步目录,让 memberModelIds 填上 Hy4.1-Flash
const tb = sandbox.window.__TB__
tb.store.set({ loggedIn: true })
const triggerListeners = sandbox.document.listeners.click || []
const trigger = {
  closest(sel) { return sel === 'button[role="menuitem"]' ? this : null },
  querySelector() { return { textContent: '模型' } },
}
triggerListeners.forEach((fn) => fn({ target: trigger }))
await new Promise((r) => setTimeout(r, 20))
assert.equal(typeof tb.autoRechargePatch, 'function')
const patch = tb.autoRechargePatch({ seq: 7, rechargeFen: 5000, reason: 'member-paid-balance', message: exact }, 0)
assert.equal(JSON.stringify(patch), JSON.stringify({
  seq: 7, lowBalanceSeq: 7, authOpen: true, startRecharge: true,
  rechargePresetFen: 5000, rechargeAutoFen: 5000,
  anchor: null,
  notify: { kind: 'error', title: '切换模型失败：需要开通会员', detail: '', seq: patch.notify.seq },
}))
assert.equal(tb.autoRechargePatch({ seq: 7, rechargeFen: 5000 }, 7), null, '同一事件只弹一次')
assert.equal(tb.autoRechargePatch({ seq: 8, rechargeFen: undefined }, 7), null, '普通余额不足不预选 ¥50')
// 充值面板在 presetFen=5000 时预选 ¥50，弹窗内不展示会员提示（提示只留在顶部 toast）
const tree = JSON.stringify(tb.rechargePanel({ presetFen: 5000 }))
assert.ok(!tree.includes(exact), '弹窗内不展示会员提示')
const btn50 = tree.match(/\{"key":5000,"type":"button"[^}]*\}/)
assert.ok(btn50 && btn50[0].includes('"fontWeight":700'), '¥50 档位按钮处于选中态')
assert.ok(code.includes('setInterval(tick, 3000)'), '3s 轮询及时响应服务器报错')
const qrView = code.slice(code.indexOf("if (waiting[0])"), code.indexOf("data-tb-recharge-qr"), code.indexOf("if (waiting[0])"))
assert.ok(!qrView.includes("props.notice"), '二维码视图不展示弹窗内提示')
assert.ok(code.includes('pay(autoCreateFen).catch'), 'autoCreateFen 命中时直接下单')
assert.ok(code.includes('cny_fen: explicitFen > 0 ? explicitFen : picked[0]'), '下单金额使用显式 ¥50 档位')

assert.ok(code.includes('localStorage.setItem(AUTO_RECHARGE_KEY'), '自动下单标记一次性消费')

// 非会员点击会员专享模型时,客户端捕获阶段拦下切换并直接弹 ¥50 充值界面
const clickListeners = sandbox.document.listeners.click || []
assert.ok(clickListeners.length >= 1, 'document 捕获阶段注册了点击监听')
const modelLabel = { getAttribute: () => 'Hy4.1-Flash' }
const row = { querySelector: () => modelLabel }
const ev = {
  target: {
    closest(selector) { return selector === 'button[role="menuitemradio"]' ? row : null },
  },
  preventDefault() { ev.blocked = true },
  stopPropagation() {},
  stopImmediatePropagation() {},
}
tb.store.set({ isMember: false, memberPaidBalanceNanoUSD: null, authOpen: false, rechargePresetFen: 0 })
clickListeners.forEach((fn) => fn(ev))
const afterGuard = tb.store.get()
assert.equal(ev.blocked, true, '阻止切换会员专享模型')
assert.equal(afterGuard.authOpen, true, '自动打开账户/充值弹窗')
assert.equal(afterGuard.startRecharge, true)
assert.equal(afterGuard.rechargePresetFen, 5000, '预选 ¥50 档位')
assert.equal(afterGuard.rechargeAutoFen, 5000, '直接创建 ¥50 订单并弹二维码')
assert.equal(afterGuard.rechargeNotice, undefined, '弹窗内不展示会员提示')
assert.equal(afterGuard.notify.kind, 'error', '保留原 toast 提示')
assert.ok('anchor' in afterGuard, '自动弹窗复用入口按钮锚点定位')
assert.ok(code.includes('function closeModelMenu'), '切换模型失败时收起模型下拉菜单')
assert.ok(code.includes('closeModelMenu()'), '客户端守卫立即关闭菜单')
assert.ok(afterGuard.notify.title.includes('需要开通会员') && afterGuard.notify.detail.includes('会员专享'), 'toast 文案完整')
console.log('member-recharge ok')
