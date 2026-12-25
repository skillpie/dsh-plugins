// SkillPie 精选插件侧栏快捷入口（已贴进 lib/client.js 的 integrateMarketShortcut）冒烟：
// 载入真实 client.js，用桩 slots 模拟官方插件页 main entry（key 'plugins'）和
// plugins.tab 的 'discover' entry，验证：就绪注册、点击顺序、幂等、晚到等待、DOM 兜底。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const code = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
const SIDEBAR = 'sidebar.panellist'
const SHORTCUT = 'skillpie-featured'
const NS = 'dsh-tokenbank-provider:featured-shortcut'

const makeEl = () => ({
  style: {}, className: '', dataset: {}, textContent: '', innerHTML: '',
  appendChild() {}, removeChild() {}, setAttribute() {},
  addEventListener() {}, removeEventListener() {},
  querySelector() { return null }, querySelectorAll() { return [] },
  click() {}, classList: { add() {}, remove() {}, toggle() {} },
})

function createEnv({ plugins = true, discover = true, subscribe = true, tabStore = true, tabs = [] } = {}) {
  const calls = []
  const entries = new Map()
  const listeners = new Map()
  const added = []
  const dicts = {}
  const effectFns = []

  const notify = (name) => {
    for (const fn of [...(listeners.get(name) || [])]) fn()
  }
  const pushEntry = (name, entry) => {
    const arr = entries.get(name) || []
    arr.push(entry)
    entries.set(name, arr)
    notify(name)
  }

  // 官方插件页的 main entry：store.create().actions.setTab('discover')
  if (plugins) {
    const store = tabStore
      ? { create() { return { actions: { setTab(id) { calls.push(['tab', id]) } } } } }
      : undefined
    pushEntry('main', { options: { key: 'plugins' }, store })
  }
  if (discover) pushEntry('plugins.tab', { options: { id: 'discover' } })

  const slots = {
    inject(owner, fn) { return fn() },
    register(meta, Comp) {
      added.push({ name: meta.name, meta, Comp })
      pushEntry(meta.name, { options: meta, component: Comp })
      return () => {}
    },
    entries(name) { return entries.get(name) || [] },
    entriesOfSlot(name) { return entries.get(name) || [] },
  }
  if (subscribe) {
    slots.subscribe = (name, fn) => {
      const set = listeners.get(name) || new Set()
      set.add(fn)
      listeners.set(name, set)
      return () => { set.delete(fn) }
    }
  }

  const locale = {
    register(ns, dictionaries) { dicts[ns] = dictionaries; return () => {} },
    bind(ns) { return (key) => (dicts[ns] && (dicts[ns].zh[key] ?? dicts[ns].en[key])) ?? key },
  }
  const ctx = {
    effect(fn) { return fn() }, get() { return undefined }, emit() {}, on() { return () => {} },
    locale,
    slots,
    layout: { selectPanel(id) { calls.push(['panel', id]) } },
    remote: {}, 'remote.settings': {}, 'remote.credentials': {},
    inputTriggers: { register() { return () => {} } },
  }

  let capturedDef = null
  const reactStub = {
    createElement: (...a) => a,
    useState: (v) => [typeof v === 'function' ? v() : v, () => {}],
    useEffect: (fn) => { effectFns.push(fn) },
    useRef: (v) => ({ current: v }),
    useMemo: (f) => f(),
    useCallback: (f) => f,
    useLayoutEffect: () => {},
    Fragment: 'fragment',
    Component: class {},
    createContext: () => ({ Provider: 'p', Consumer: 'c' }),
  }
  const fakeTabs = tabs
  const documentStub = {
    head: makeEl(), body: makeEl(), documentElement: makeEl(), createElement: makeEl,
    querySelector: () => null,
    querySelectorAll: (sel) => (sel === '[role="tab"]' ? fakeTabs : []),
    getElementById: () => null,
    addEventListener() {}, removeEventListener() {}, visibilityState: 'visible',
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
      fetch: async () => ({ ok: true, json: async () => ({}) }),
      document: null,
    },
    document: documentStub,
    navigator: { clipboard: { writeText: async () => {} }, platform: 'web' },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    fetch: async () => ({ ok: true, json: async () => ({}) }),
    URL, URLSearchParams, TextEncoder, TextDecoder,
    setTimeout: globalThis.setTimeout.bind(globalThis), clearTimeout: globalThis.clearTimeout.bind(globalThis),
    setInterval: globalThis.setInterval.bind(globalThis), clearInterval: globalThis.clearInterval.bind(globalThis),
    AbortSignal, Response, Request, Headers, crypto: globalThis.crypto,
    Math, Date, JSON, Object, Array, String, Number, Boolean, Error, Map, Set, Promise,
  }
  sandbox.window.document = documentStub
  sandbox.window.window = sandbox.window
  sandbox.window.self = sandbox.window
  sandbox.globalThis = sandbox
  vm.runInNewContext(code, sandbox, { filename: 'client.js' })
  assert.ok(capturedDef, 'client bundle calls ModuleLoader.load')
  const mod = capturedDef.factory((name) => {
    if (name === 'react') return reactStub
    if (name === 'react-dom') return { createPortal: (...a) => a }
    throw new Error(`unexpected require ${name}`)
  })

  const findSidebar = () => added.find((s) => s.name === SIDEBAR && s.meta.id === SHORTCUT)
  const findMain = () => added.find((s) => s.name === 'main' && s.meta.key === SHORTCUT)
  const countSidebar = () => added.filter((s) => s.name === SIDEBAR && s.meta.id === SHORTCUT).length
  function clickShortcut() {
    const main = findMain()
    assert.ok(main, 'shortcut main key is registered')
    main.Comp({})
    const pending = effectFns.splice(0)
    for (const fn of pending) fn()
  }
  return { mod, ctx, slots, calls, added, dicts, pushEntry, findSidebar, findMain, countSidebar, clickShortcut, reactStub }
}

// ① 就绪：侧栏入口 order 0.01（官方插件 0 与插件市场 1 之间）、中英文案、五角星 currentColor；点击先切 discover 再选插件面板
{
  const env = createEnv()
  env.mod.apply(env.ctx)
  const side = env.findSidebar()
  assert.ok(side, 'shortcut registers sidebar entry')
  assert.equal(side.meta.order, 0.01, 'order 0.01 sits below official plugins (0) and above 插件市场 (dshmarket order 1)')
  assert.ok(side.meta.order > 0 && side.meta.order < 1)
  assert.equal(side.meta.locale, NS)
  assert.equal(side.meta.label(), '精选插件')
  assert.equal(env.dicts[NS].en.sidebarLabel, 'Featured plugins')
  const icon = JSON.stringify(side.Comp({ size: 20, active: true }))
  assert.ok(icon.includes('currentColor'), 'icon follows theme via currentColor')
  assert.ok(icon.includes('"fill":"currentColor"'), 'active icon is filled')
  assert.ok(env.findMain(), 'zero-content main key is registered')
  env.clickShortcut()
  assert.deepEqual(env.calls, [['tab', 'discover'], ['panel', 'plugins']], 'switch to discover tab, then select plugins panel')
  // ② 重复 apply 只保留一份
  env.mod.apply(env.ctx)
  assert.equal(env.countSidebar(), 1, 'second apply does not duplicate the sidebar entry')
}

// ③ 官方插件页 / 发现 tab 没就绪：不注册死入口
{
  const env = createEnv({ plugins: false, discover: false })
  env.mod.apply(env.ctx)
  assert.equal(env.countSidebar(), 0, 'no official plugin page -> no shortcut')
}
{
  const env = createEnv({ discover: false })
  env.mod.apply(env.ctx)
  assert.equal(env.countSidebar(), 0, 'no discover tab -> no shortcut')
}

// ④ 官方页晚到：subscribe 等待，main 的 plugins 到了还不够，discover 到了才注册
{
  const env = createEnv({ plugins: false, discover: false })
  env.mod.apply(env.ctx)
  assert.equal(env.countSidebar(), 0)
  env.pushEntry('main', { options: { key: 'plugins' }, store: { create() { return { actions: { setTab(id) { env.calls.push(['tab', id]) } } } } } })
  assert.equal(env.countSidebar(), 0, 'plugins main alone is not enough')
  env.pushEntry('plugins.tab', { options: { id: 'discover' } })
  assert.equal(env.countSidebar(), 1, 'subscribe wakes up when discover tab arrives')
  env.clickShortcut()
  assert.deepEqual(env.calls, [['tab', 'discover'], ['panel', 'plugins']])
}

// ⑤ 官方 store 形状变了（无 setTab）→ 面板先切过去，DOM 兜底点 id 后缀 -discover 的 tab
{
  const clicked = []
  const env = createEnv({ tabs: [{ id: 'r1-discover', click() { clicked.push('discover') } }], tabStore: false })
  env.mod.apply(env.ctx)
  env.clickShortcut()
  assert.deepEqual(env.calls, [['panel', 'plugins']], 'panel selected first')
  await new Promise((resolve) => setTimeout(resolve, 120))
  assert.deepEqual(clicked, ['discover'], 'fallback clicks the discover tab by id suffix')
}

console.log('market-shortcut client-smoke ok')
