/**
 * dsh-remote-relay 客户端半冒烟：不依赖浏览器，也不依赖 DSH 进程。
 *
 * 用一个刚好够跑一遍的 React 替身把界面渲染出来：
 * - 入口只有一个弹窗、两处触发：侧栏「新会话」行右侧的远程图标（HOC 席位，原按钮原样保留）
 *   和远程页面左上角的设备浮标；没有侧栏菜单行，也没有页脚图标
 * - 「远程控制」弹窗·左栏「远程设备」（对齐 ZCode 远程协助）：本机固定第一项（远程页面开着
 *   时整卡可点 = 回到本机），远程设备显示别名、脱敏码、状态；整卡即入口（含当前设备）→
 *   device-use + 打开远程页面；卡上改名/移除/复制/在浏览器中打开，当前设备可重新加载；
 *   「进入远程设备时收起本机侧栏」开关；添加（空输入不提交、宿主拒绝显示原因、成功后打开）
 * - 「远程控制」弹窗·右栏「本机远程访问」：公网挂载卡片（列表、撤销、手动添加、空态）
 * - 「远程设备」页面：有当前设备 = 内嵌框铺满（`/<码>/?embed=1`，不给顶层导航）；进入时
 *   收起本机侧栏、离开恢复（开关可关、进来前已收起则保持）；按内嵌页回报决定是否让出
 *   顶部标题栏带；对方离线撤框给说明，中转站抖动保留现场；没有当前设备 = 空态
 *
 * Run: node test/client-smoke.mjs
 */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

const code = await readFile(process.env.DSH_RELAY_CLIENT ?? new URL('../lib/client.js', import.meta.url), 'utf8')
const TOKEN = 'AbCdEfGhIjKlMnOpQrStUvWx'
const status = {
  ok: true,
  status: {
    enabled: false,
    link: true,
    mountsSupported: true,
    name: 'MacBook-Air.local',
    code: 12345678,
    relayOrigin: 'https://relay.example',
    devices: [],
    activeCode: '',
    relayUrlPublic: 'https://relay.example/12345678/',
    directUrl: '',
    relayFace: null,
    log: [],
    mounts: [
      { key: 'dsh-vibeboard:share:1', prefix: '/dsh-vibeboard/share/AbC', label: '销售看板', token: TOKEN, url: `https://relay.example/s/${TOKEN}/`, localUrl: '', state: 'online', reason: '' },
      { key: 'manual:/dsh-x', prefix: '/dsh-x', label: '', token: 'x'.repeat(24), url: '', localUrl: '', state: 'unsupported', reason: 'relay does not support mounts' },
    ],
  },
}

/* ── 迷你 React：状态按「组件名:钩子序号」存放，effect 同步执行 ─────────── */
const cells = new Map()
const effects = []
const cleanups = []
let currentName = ''
let index = 0
const key = () => `${currentName}:${index++}`
const run = (name, fn) => {
  const prevName = currentName
  const prevIndex = index
  currentName = name
  index = 0
  try { return fn() } finally { currentName = prevName; index = prevIndex }
}
const React = {
  createElement(type, props, ...children) {
    const key = props?.key
    // 同真 React：没有 rest 子节点时保留 props.children（HOC 席位经 props 传 children）。
    const merged = { ...(props ?? {}) }
    if (children.length > 0) merged.children = children.length <= 1 ? children[0] : children
    return { type, key, props: merged, children }
  },
  useState(initial) {
    const k = key()
    if (!cells.has(k)) cells.set(k, typeof initial === 'function' ? initial() : initial)
    return [cells.get(k), (next) => { cells.set(k, typeof next === 'function' ? next(cells.get(k)) : next) }]
  },
  useRef(initial) {
    const k = key()
    if (!cells.has(k)) cells.set(k, { current: initial })
    return cells.get(k)
  },
  useEffect(effect, deps) {
    const k = `e:${key()}`
    const last = cells.get(k)
    if (last && deps && last.deps.length === deps.length && last.deps.every((value, i) => Object.is(value, deps[i]))) return
    if (last && typeof last.cleanup === 'function') last.cleanup()
    const entry = { deps, cleanup: undefined }
    cells.set(k, entry)
    effects.push(() => { entry.cleanup = effect() })
  },
  useLayoutEffect(effect, deps) { React.useEffect(effect, deps) },
}
/** 最近一次渲染里的 RemoteFrame 元素：内嵌页的状态回报经它的 onEmbedState 进来（真实环境走 message 事件）。 */
let lastRemoteFrame = null
function render(node) {
  if (node === null || node === undefined || node === false || node === true) return null
  if (Array.isArray(node)) return node.flatMap(render)
  if (typeof node === 'object') {
    if (typeof node.type === 'function') {
      if (node.type.name === 'RemoteFrame') lastRemoteFrame = node
      return render(run(node.type.name || 'anon', () => node.type(node.props)))
    }
    return { ...node, children: render(node.children) }
  }
  return String(node)
}
function flushEffects() {
  for (const effect of effects.splice(0)) {
    const cleanup = effect()
    if (typeof cleanup === 'function') cleanups.push(cleanup)
  }
}
function textOf(node) {
  if (node === null || node === undefined) return ''
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (typeof node === 'string') return node
  return textOf(node.children)
}
function findAll(node, predicate, found = []) {
  if (node === null || node === undefined) return found
  if (Array.isArray(node)) { for (const item of node) findAll(item, predicate, found); return found }
  if (typeof node !== 'object') return found
  if (predicate(node)) found.push(node)
  return findAll(node.children, predicate, found)
}
/** 「只有一个按钮、没有别的控件」：入口不带自己的菜单。 */
const buttonless = (tree) => findAll(tree, (n) => n.type === 'button').length === 1 && findAll(tree, (n) => n.props && n.props.role === 'menu').length === 0
const buttonNamed = (tree, label) => findAll(tree, (n) => n.type === 'button' && textOf(n) === label)
const inputNamed = (tree, label) => findAll(tree, (n) => n.type === 'input' && n.props['aria-label'] === label)
// fetch 的 then 回调在微任务里落地，渲染前先让出几个宏任务。
const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((resolve) => setTimeout(resolve, 0)) }

 /* ── 环境替身 ─────────────────────────────────────────────────────────── */
const calls = []
const selectedPanels = []
/** 已注册的槽条目：slot 名 → { id|key: Component }；register 的返回值是删除它的 disposer（同运行时）。 */
const registered = {}
const definitions = {}
const comp = (slot, id) => registered[slot]?.[id]
const has = (slot, id) => Boolean(comp(slot, id))
/** 宿主替身对各个属主动作的应答（action → 函数）；未登记的一律 { ok: true }。 */
const replies = new Map()
const callsOf = (action) => calls.filter((call) => call.action === action)
let zh = {}
let module = null
/** toggleLeft：侧栏「收起/展开」按钮的横坐标（入口不再依赖它，仅 toggleSidebar 相关断言使用）。 */
const sidebar = { collapsed: false, toggleLeft: 244 }
const storage = new Map()
/** 记录组件注册的 <html> 属性观察者回调（迷你环境没有 MutationObserver，测试手动触发）。 */
const observers = []
/** 替身：只记录回调与它盯的属性（迷你环境没有 MutationObserver，测试手动触发）。 */
const observerStub = function (cb) { this.cb = cb; this.filters = []; this.observe = (target, init) => { this.filters = (init && init.attributeFilter) || []; observers.push(this) }; this.disconnect = () => {} }
/** 触发所有盯着某个属性的观察者（模拟 <html> 上该属性变化）。 */
const fireAttribute = (name) => { for (const o of [...observers]) if (o.filters.includes(name)) o.cb() }
const sandbox = {
  window: {
    __ModuleLoader__: { load(definition) { module = definition } },
    confirm: () => true,
    open: () => {},
  },
  navigator: {},
  localStorage: { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: (k) => storage.delete(k) },
  document: {
    addEventListener() {}, removeEventListener() {},
    body: { appendChild() {}, removeChild() {} },
    /** <html> 上的标记（沉浸式远程页面用它隐藏宿主左上角的窗口控件）。 */
    documentElement: {
      attrs: {},
      setAttribute(k, v) { this.attrs[k] = v },
      removeAttribute(k) { delete this.attrs[k] },
      getAttribute(k) { return k in this.attrs ? this.attrs[k] : null },
      hasAttribute(k) { return k in this.attrs },
    },
    /** 注入的样式表在这里收集（入口悬停底色靠它）。 */
    head: { appended: [], appendChild(el) { this.appended.push(el) } },
    createElement: () => ({ textContent: '', remove() {} }),
    querySelector(selector) {
      if (selector === '[data-sidebar-collapsed]') return sidebar.collapsed ? {} : null
      // 入口的两个锚点：侧栏可见 → 商标行右端的「收起侧栏」按钮；收起 → 主区左缘。
      if (selector === '[data-sidebar-toggle]') return sidebar.collapsed ? null : { getBoundingClientRect: () => ({ left: sidebar.toggleLeft, right: sidebar.toggleLeft + 28, top: 21, width: 28, height: 28 }) }
      // 账号行（settingsArea）：侧栏底部那一行，入口图标钉在它的右端。收起时不存在。
      if (selector === 'div[class*="settingsArea"]') return sidebar.collapsed ? null : { getBoundingClientRect: () => ({ left: 8, right: 8 + 264, top: 854, width: 264, height: 40 }), closest: () => null }
      if (selector === '[data-global-panel]') return { getBoundingClientRect: () => ({ left: sidebar.collapsed ? 56 : 280 }) }
      return null
    },
  },
  setTimeout, clearTimeout, setInterval, clearInterval,
  // 只有 RemoteSession 的全屏观察者走这个替身（主题/侧栏的观察者同款，回调只做无害的 setState）
  MutationObserver: observerStub,
  console,
  fetch: async (_url, init) => {
    const body = JSON.parse(init.body)
    calls.push(body)
    if (body.action === 'status') return { ok: true, status: 200, json: async () => status }
    const reply = replies.get(body.action)
    return { ok: true, status: 200, json: async () => (reply ? reply(body) : { ok: true }) }
  },
}
vm.runInNewContext(code, sandbox, { filename: 'client.js' })
assert.ok(module && module.id === 'dsh-remote-relay', 'module not registered')
const client = module.factory((name) => { assert.equal(name, 'react'); return React })
assert.ok(Array.isArray(client.inject) && client.inject.includes('remote.pluginManager'), 'inject 必须包含 remote.pluginManager')
assert.ok(client.inject.every((name) => !String(name).startsWith('remote:')), 'remote 子服务 inject 必须使用点号写法（remote.pluginManager），不能用冒号')

/** 把某个组件的钩子格清掉：模拟「卸载后再次挂载」（迷你 React 不会自己回收）。 */
const unmountComponent = (name) => {
  for (const _name of Array.isArray(name) ? name : [name]) unmountOne(_name)
}
const unmountOne = (name) => {
  for (const key of [...cells.keys()]) {
    if (!key.startsWith(`e:${name}:`)) continue
    const cleanup = cells.get(key)?.cleanup
    if (typeof cleanup === 'function') { try { cleanup() } catch { /* best-effort */ } }
  }
  for (const key of [...cells.keys()]) if (key.startsWith(`${name}:`) || key.startsWith(`e:${name}:`)) cells.delete(key)
}

const PANEL = 'dsh-remote-relay-remote'
const ENTRY = 'dsh-remote-relay-entry'
const layoutState = { activePanelId: null }
const layoutListeners = new Set()
const ctx = {
  locale: {
    register(_ns, dictionaries) { zh = dictionaries.zh; return () => {} },
    bind: () => (key) => (zh[key] != null ? zh[key] : key),
  },
  effect(setup) { const dispose = setup(); if (typeof dispose === 'function') cleanups.push(dispose) },
  layout: {
    // 同运行时：选中未注册的 main key 会抛错。
    selectPanel(id) {
      if (id !== null && !has('main', id)) throw new Error(`layout.selectPanel: main panel "${id}" is not registered`)
      selectedPanels.push(id)
      layoutState.activePanelId = id
      for (const listener of layoutListeners) listener()
    },
    toggleSidebar() { sidebar.collapsed = !sidebar.collapsed },
    // 同运行时的 HostObservable：弹窗据此知道「远程设备」页面是否在前台。
    panelInfo: {
      getSnapshot: () => layoutState,
      subscribe(listener) { layoutListeners.add(listener); return () => { layoutListeners.delete(listener) } },
    },
  },
  slots: {
    // 同运行时：inject 回调里的注册随插件上下文生命周期撤掉。
    inject(_name, fn) { const dispose = fn(); if (typeof dispose === 'function') cleanups.push(dispose); return dispose },
    register(definition, Component) {
      const bucket = (registered[definition.name] ??= {})
      const id = definition.id ?? definition.key ?? definition.name
      if (bucket[id]) throw new Error(`slot "${definition.name}" already has an entry "${id}"`)
      bucket[id] = Component
      definitions[`${definition.name}:${id}`] = definition
      return () => { delete bucket[id] }
    },
  },
}
client.apply(ctx)
// 注册面：主区页面 + 两个全局浮层（顶部入口、弹窗）。没有侧栏菜单行、页脚图标。
assert.deepEqual(Object.keys(registered).sort(), ['main', 'shell.overlay'], 'slot registrations')
assert.ok(has('main', PANEL) && has('shell.overlay', ENTRY) && has('shell.overlay', 'dsh-remote-relay-overlay'), 'the top entry, the popup and the page are always registered')

// 顶部入口：全局浮层里的一枚图标。侧栏可见时落在商标行右端（「收起侧栏」按钮左侧 8px，与它同高）
const entryOf = () => render(run('RemoteEntry', () => React.createElement(comp('shell.overlay', ENTRY), null)))
const remoteButton = (t) => findAll(t, (n) => n.type === 'button' && n.props['aria-label'] === zh.title)[0]
const entryBox = (t) => findAll(t, (n) => n.props && n.props['data-dsh-remote-relay-entry'] !== undefined)[0]
/** 重新挂载入口：先渲染（排入测量 effect）、跑 effect、再渲染一次拿到量到的位置。 */
const mountEntry = () => { unmountComponent('RemoteEntry'); entryOf(); flushEffects(); return entryOf() }
let tree = mountEntry()
assert.ok(remoteButton(tree), 'top entry missing')
assert.equal(entryBox(tree).props.style.left, 8 + 264 - 28 - 12, 'sidebar visible: the entry sits at the right end of the account row (12px in from its right edge)')
assert.equal(entryBox(tree).props.style.top, 854 + (40 - 28) / 2, '…vertically centred on the account row')
assert.equal(entryBox(tree).props.style.left, 232, 'i.e. x 232–260 in the default 280px sidebar — well clear of the "更多" label, which ends at x≈70')
// 外观与侧栏「收起/展开」按钮同款：透明底、无边框；悬停灰底走 apply 里注入的样式表
assert.equal(remoteButton(tree).props.className, 'dsh-remote-relay-entry', 'the entry carries the hover class')
assert.equal(remoteButton(tree).props.style.background, undefined, 'no inline background (it would beat the hover rule)')
assert.equal(remoteButton(tree).props.style.border, 'none', 'no border')
assert.equal(findAll(remoteButton(tree), (n) => n.type === 'svg').length, 1, 'no device open yet: the plain remote icon')
assert.equal(remoteButton(tree).props['aria-expanded'], 'false', 'popup starts closed')
assert.ok(buttonless(tree), 'the entry is a single button')
{
  const css = sandbox.document.head.appended.map((el) => el.textContent).join('\n')
  assert.ok(css.includes('.dsh-remote-relay-entry{background-color:transparent}'), 'the entry is transparent at idle (stylesheet, not inline)')
  assert.ok(css.includes('@media (hover:hover){.dsh-remote-relay-entry:hover{background-color:var(--dsw-alias-interactive-bg-hover)}'), 'hover uses the same grey as the sidebar icon buttons')
  assert.ok(css.includes('html[data-dsh-remote-relay-immersive] [class*="leadingSeat"]{display:none!important}'), 'immersive remote page hides the host leading controls')
}
// 锚不到账号行（宿主结构变了）→ 保持隐藏，绝不落在猜的位置上
const seatStub = sandbox.document.querySelector
let seatMissing = false
sandbox.document.querySelector = (sel) => (sel === 'div[class*="settingsArea"]' && seatMissing) ? null : seatStub(sel)
seatMissing = true
tree = mountEntry()
assert.equal(entryBox(tree).props.style.left, -9999, 'no account row: the entry is hidden rather than misplaced')
seatMissing = false
sandbox.document.querySelector = seatStub
tree = mountEntry()
assert.equal(entryBox(tree).props.style.left, 232, '…and back on the account row once it can be found')

// 点顶部入口 → 弹窗打开；第一次 status 请求随后落地
const openPopup = async () => {
  remoteButton(entryOf()).props.onClick()
  dialog()
  flushEffects()
  await settle()
  return dialog()
}
const dialog = () => render(run('dialog', () => React.createElement(comp('shell.overlay', 'dsh-remote-relay-overlay'), null)))
tree = await openPopup()
assert.equal(remoteButton(entryOf()).props['aria-expanded'], 'true', 'the entry reflects the open popup')
let text = textOf(tree)
assert.ok(text.includes('远程控制已关闭'), 'status banner missing')
assert.ok(text.includes(zh.mountsTitle), 'mounts card missing')
assert.ok(text.includes('销售看板'), 'mount label missing')
assert.ok(text.includes('https://relay.example/s/' + TOKEN + '/'), 'mount url missing')
assert.ok(text.includes(zh.mountStateOnline) && text.includes(zh.mountStateUnsupported), 'mount state labels missing')
assert.ok(text.includes('/dsh-vibeboard/share/AbC') && text.includes('/dsh-x'), 'mount prefixes missing')
assert.ok(text.includes(zh.mountsLinkOnly), 'link-only hint missing')
assert.ok(!text.includes(zh.mountEmpty), 'empty state shown while mounts exist')
assert.ok(!buttonNamed(tree, zh.backToLocal).length, 'no "back to local" while no remote page is open')

// 撤销 → mount-remove
const remove = buttonNamed(tree, zh.mountRemove)
assert.equal(remove.length, 2, 'expected one remove button per mount')
remove[0].props.onClick()
assert.deepEqual(calls.at(-1), { action: 'mount-remove', key: 'dsh-vibeboard:share:1' })

// 手动添加：前缀必填 → mount-create，成功后清空输入
const inputs = [...inputNamed(tree, zh.mountPrefix), ...inputNamed(tree, zh.mountLabel)]
assert.equal(inputs.length, 2, 'expected prefix + note inputs')
const addButton = buttonNamed(tree, zh.mountAdd)[0]
addButton.props.onClick()
assert.ok(!calls.some((call) => call.action === 'mount-create'), 'empty prefix must not submit')
inputs[0].props.onChange({ target: { value: '/dsh-y/public' } })
inputs[1].props.onChange({ target: { value: '报表' } })
await settle()
tree = dialog()
buttonNamed(tree, zh.mountAdd)[0].props.onClick()
assert.deepEqual(calls.at(-1), { action: 'mount-create', prefix: '/dsh-y/public', label: '报表' })
await settle()
tree = dialog()
assert.deepEqual([...inputNamed(tree, zh.mountPrefix), ...inputNamed(tree, zh.mountLabel)].map((n) => n.props.value), ['', ''], 'inputs not cleared after success')

// 空态 + 链路未启动时不显示「仅挂载」提示
status.status.mounts = []
status.status.link = false
tree = dialog()
text = textOf(tree)
assert.ok(text.includes(zh.mountEmpty) && !text.includes(zh.mountsLinkOnly), 'empty state missing')

// GUI 开启时不显示「仅挂载」提示
status.status.enabled = true
tree = dialog()
assert.ok(!textOf(tree).includes(zh.mountsLinkOnly), 'link-only hint shown while GUI enabled')
const closePopup = () => { findAll(dialog(), (n) => n.type === 'button' && n.props['aria-label'] === zh.close)[0].props.onClick() }
closePopup()
assert.equal(dialog(), null, 'close button must close the dialog')

/* ── 远程页面（还没有任何设备）────────────────────────────────────────── */
const tick = () => new Promise((resolve) => setTimeout(resolve, 8))
/** 页面及其子树整体卸载（迷你 React 的钩子格按组件名共享，子组件也要清）：模拟「离开后再次进入」。 */
const PAGE_PARTS = ['RemotePage', 'RemoteSession', 'DeviceChip', 'StatePanel', 'RemoteFrame']
const mountRemote = async () => {
  unmountComponent(PAGE_PARTS)
  const page = () => render(run('RemotePage', () => React.createElement(comp('main', PANEL), null)))
  page()
  flushEffects() // 状态、探测、侧栏收起的 effect
  await settle()
  return page
}
let page = await mountRemote()
assert.ok(textOf(page()).includes(zh.emptyTitle) && findAll(page(), (n) => n.type === 'iframe').length === 0, 'no current device: empty page')
assert.equal(sidebar.collapsed, false, 'the empty page does not touch the sidebar')

/* ── 弹窗左栏：远程设备卡片 ───────────────────────────────────────────── */
status.status.devices = [
  { code: 11111111, origin: '', name: '办公室台式机', named: true, addedAt: 1, lastUsedAt: 1 },
  { code: 22222222, origin: '', name: 'DSH 22222222', named: false, addedAt: 2, lastUsedAt: 2 },
]
status.status.activeCode = 11111111
// 同宿主：device-use 记下当前设备；device-remove 把它从表里去掉（删的是当前设备则清空）
replies.set('device-use', (body) => { status.status.activeCode = body.code; return { ok: true } })
replies.set('device-remove', (body) => {
  status.status.devices = status.status.devices.filter((device) => device.code !== body.code)
  if (status.status.activeCode === body.code) status.status.activeCode = ''
  return { ok: true, removed: true }
})
replies.set('devices-probe', () => ({ ok: true, devices: status.status.devices, probes: [{ code: 11111111, state: 'online' }, { code: 22222222, state: 'offline' }] }))
/** 宿主侧设备表变了 → 客户端下一次状态刷新（弹窗里的任一属主操作都会带一次）把它同步过来。 */
const resync = async () => {
  tree = await openPopup()
  buttonNamed(tree, status.status.enabled ? zh.stop : zh.enable)[0].props.onClick()
  await settle()
}
await resync()
// 注册面不随设备表变化：侧栏里不逐台列行
assert.equal(Object.keys(registered.main).join(','), PANEL, 'one remote page')
assert.deepEqual(Object.keys(registered['shell.overlay']).sort(), [ENTRY, 'dsh-remote-relay-overlay'], 'one top entry + one popup')

// 关掉再重开：打开即强制探测一次
closePopup()
tree = await openPopup()
text = textOf(tree)
assert.ok(text.includes(zh.devicesTitle) && text.includes(zh.devicesHint), 'devices card missing')
assert.ok(text.includes(zh.localBadge) && text.includes('MacBook-Air.local') && text.includes('12****78'), 'local card missing')
assert.ok(text.includes('办公室台式机') && text.includes('DSH 22222222'), 'device names missing')
// 链接行脱敏；缺省别名「DSH <码>」本身带码（中转站没报上宿主名时的兜底，同 ZCode 的「<码>的ZCode」）。
assert.ok(text.includes('11****11') && text.includes('22****22'), 'remote code lines must be masked')
assert.ok(text.includes(zh.stateOnline) && text.includes(zh.stateOffline), 'device state labels missing')
assert.ok(!text.includes(zh.devicesEmpty), 'empty hint shown while devices exist')

// 整卡即入口：两台都可点。点非当前设备 → device-use → 远程页面 + 关弹窗
const cardOf = (t, device) => findAll(t, (n) => n.props && n.props.role === 'button' && n.props.title === zh.devicesHint && textOf(n).includes(device))
assert.equal(cardOf(tree, '办公室台式机').length + cardOf(tree, 'DSH 22222222').length, 2, 'every device card is selectable')
assert.ok(cardOf(tree, '办公室台式机')[0].props.style.cursor === 'pointer' && cardOf(tree, 'DSH 22222222')[0].props.style.cursor === 'pointer', 'device cards show a pointer cursor')
assert.equal(buttonNamed(tree, zh.addDevice)[0].props.style.marginTop, 12, 'the add-device entry keeps its distance from the last card')
const current = findAll(tree, (n) => n.props && n.props['aria-current'] === 'true')
assert.equal(current.length, 1, 'exactly one highlighted card (the last opened device)')
assert.ok(textOf(current[0]).includes('办公室台式机'), 'the active device is the highlighted one')
cardOf(tree, 'DSH 22222222')[0].props.onClick({ target: { closest: () => null } })
await settle()
assert.deepEqual(callsOf('device-use').at(-1), { action: 'device-use', code: 22222222 })
assert.equal(selectedPanels.at(-1), PANEL, 'must navigate to the remote page')
assert.equal(dialog(), null, 'dialog must close after selecting a device')

// 点当前设备：回到它的页面
tree = await openPopup()
cardOf(tree, '办公室台式机')[0].props.onClick({ target: { closest: () => null } })
await settle()
assert.equal(selectedPanels.at(-1), PANEL, 'clicking the current card reopens the page')

// 删除 → device-remove（任何设备都能删）
tree = await openPopup()
const trash = findAll(tree, (n) => n.type === 'button' && n.props['aria-label'] === zh.remove)
assert.equal(trash.length, 2, 'every remote device has a remove button')
assert.ok(trash.every((n) => !n.props.disabled), 'any device can be removed')
trash[1].props.onClick()
await settle()
assert.deepEqual(callsOf('device-remove').at(-1), { action: 'device-remove', code: 22222222 })

// 卡上的「在浏览器中打开」：网页版入口（不带内嵌参数）
let opened = ''
sandbox.window.open = (url) => { opened = url }
const external = findAll(tree, (n) => n.type === 'button' && n.props['aria-label'] === zh.openInBrowser)
assert.equal(external.length, 2, 'every device card can be opened in the browser')
external[0].props.onClick()
assert.equal(opened, 'https://relay.example/11111111/', 'open-in-browser uses the plain web entry (no embed params)')

// 添加：空输入不提交；宿主拒绝（这是本机的码）→ 显示对应文案
buttonNamed(tree, zh.addDevice)[0].props.onClick()
tree = dialog()
const addInput = () => inputNamed(tree, zh.addPlaceholder)[0]
buttonNamed(tree, zh.addConfirm)[0].props.onClick()
assert.ok(!calls.some((call) => call.action === 'device-add'), 'empty input must not submit')
addInput().props.onChange({ target: { value: '12345678' } })
replies.set('device-add', () => ({ ok: false, error: 'device-self-code' }))
tree = dialog()
buttonNamed(tree, zh.addConfirm)[0].props.onClick()
await settle()
tree = dialog()
assert.ok(textOf(tree).includes(zh.errSelfCode), 'host rejection reason missing')

// 添加成功且在线：入库 + 设为当前 + 打开远程页面
replies.set('device-add', () => {
  status.status.devices.push({ code: 33333333, origin: '', name: '家里的小主机', named: true, addedAt: 3, lastUsedAt: 3 })
  status.status.activeCode = 33333333
  return { ok: true, device: { code: 33333333 }, probe: { state: 'online', name: '家里的小主机' } }
})
addInput().props.onChange({ target: { value: 'https://relay.example/33333333/' } })
tree = dialog()
buttonNamed(tree, zh.addConfirm)[0].props.onClick()
await settle()
assert.deepEqual(callsOf('device-add').at(-1), { action: 'device-add', input: 'https://relay.example/33333333/' })
assert.equal(selectedPanels.at(-1), PANEL, 'adding an online device opens the remote page')
assert.equal(dialog(), null, 'dialog closes after adding')

/* ── 远程页面：铺满的内嵌框 + 左上角设备浮标（入口）──────────────────── */
replies.set('devices-probe', () => ({ ok: true, probes: [{ code: 11111111, state: 'online' }, { code: 33333333, state: 'online' }] }))
page = await mountRemote()
tree = page()
assert.ok(sidebar.collapsed, 'entering the remote page collapses the local sidebar')
// 页面本身只有一个本机控件：左下角的悬浮「切回本地」（入口图标是全局的，见下）
assert.equal(findAll(tree, (n) => n.type === 'button').length, 1, 'exactly one local control on the remote page')
const backOf = (x) => findAll(x, (n) => n.type === 'button' && n.props['aria-label'] === zh.backToNative)[0]
assert.ok(backOf(tree), 'it is the "back to local" handle')
assert.equal(textOf(backOf(tree)), '', 'no visible text')
assert.equal(backOf(tree).props.className, 'dsh-remote-relay-back', 'the handle is styled by the stylesheet')
assert.equal(backOf(tree).props.style, undefined, 'the handle carries no inline position: the stylesheet pins it to the bottom-left corner')
const barOf = (x) => findAll(backOf(x), (n) => n.props && n.props.className === 'dsh-remote-relay-back-bar')[0]
assert.ok(barOf(tree), 'the visible glass bar lives inside a larger, transparent hit area')
assert.equal(findAll(barOf(tree), (n) => n.type === 'polygon').length, 1, 'a solid left triangle inside')
assert.ok(!(backOf(tree).props.style && backOf(tree).props.style.background), 'no inline background (it would beat the hover rule)')
assert.equal(findAll(backOf(tree), (n) => n.type === 'svg').length, 1, 'triangle icon inside')
assert.ok(!(backOf(tree).props.style && backOf(tree).props.style.background), 'no inline background (it would beat the hover rule)')
{
  const css = sandbox.document.head.appended.map((el) => el.textContent).join('\n')
  assert.ok(css.includes('.dsh-remote-relay-back{position:absolute;z-index:5;left:0;bottom:49px;width:10px;height:40px;'), 'the handle sits in the bottom-left corner, lifted clear of the last sidebar row')
  assert.ok(css.includes('.dsh-remote-relay-back-bar{display:flex;align-items:center;justify-content:center;width:10px;height:40px;'), 'hit area === visible glass strip (10×40): no invisible clickable margin')
  assert.ok(css.includes('.dsh-remote-relay-back-bar{display:flex;align-items:center;justify-content:center;width:10px;height:40px;border-radius:0 999px 999px 0;'), 'the visible handle: the original 10px-wide glass strip hugging the left edge')
  assert.ok(css.includes('backdrop-filter:blur(14px) saturate(1.6)'), 'frosted glass')
  assert.ok(css.includes('.dsh-remote-relay-back:hover .dsh-remote-relay-back-bar{background:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-label-primary-foreground)}'), 'hover anywhere in the icon area: blue with a white triangle')
  assert.ok(!css.includes(':hover{width:'), 'hover must not widen the handle')
}
const frame = findAll(tree, (n) => n.type === 'iframe')[0]
assert.ok(frame, 'online device must be embedded')
assert.equal(frame.props.src, 'https://relay.example/33333333/?embed=1&theme=light', 'not a windowed macOS app: no traffic-light param')
assert.equal(sandbox.document.documentElement.attrs['data-dsh-remote-relay-darwin'], undefined, 'not a windowed macOS app: no darwin marker')
assert.ok(!/allow-top-navigation/.test(frame.props.sandbox) && /allow-scripts/.test(frame.props.sandbox), 'frame sandbox must forbid top navigation')
const sessionRootOf = (t) => findAll(t, (n) => n.type === 'div' && n.props.style && n.props.style.position === 'relative' && n.props.style.height === '100%' && n.props.style.background === 'var(--dsw-alias-bg-base)' && n.props.style.width === undefined)[0]
const frameHostOf = (root) => findAll(root, (n) => n.type === 'div' && n.props.style && n.props.style.inset === 0)[0]
assert.equal(sessionRootOf(tree).props.style.paddingTop, undefined, 'sidebar visible: no title strip, the remote fills the panel')
assert.equal(sandbox.document.documentElement.attrs['data-dsh-remote-relay-immersive'], undefined, 'sidebar expanded: host controls are not touched')

// 全局入口在远程页面上：显示当前设备的头像（而不是通用图标）
tree = mountEntry()
assert.equal(textOf(remoteButton(tree)), '家', 'on a remote page the entry shows the device initial')
assert.ok((remoteButton(tree).props.title || '').includes('家里的小主机') && (remoteButton(tree).props.title || '').includes('33****33'), 'entry tooltip names the device')

// 入口点开 = 弹窗（没有自己的下拉菜单）
remoteButton(tree).props.onClick()
dialog()
flushEffects()
await settle()
assert.equal(remoteButton(entryOf()).props['aria-expanded'], 'true', 'the entry opens the shared popup')
tree = dialog()
// 远程页面开着 → 本机卡片可点 = 回到本机
const localCard = findAll(tree, (n) => n.props && n.props.role === 'button' && n.props.title === zh.backToLocal)[0]
assert.ok(localCard && textOf(localCard).includes(zh.localBadge), 'while a remote page is open the local card is selectable')
assert.equal(buttonNamed(tree, zh.backToLocal).length, 1, 'a "back to local" button on the local card')
// 卡上的「重新加载」只出现在当前设备上；点击重建内嵌框并留在它的页面
const reloadButtons = findAll(tree, (n) => n.type === 'button' && n.props['aria-label'] === zh.reload)
assert.equal(reloadButtons.length, 1, 'only the current device offers a reload')
reloadButtons[0].props.onClick()
await settle()
assert.deepEqual(callsOf('device-use').at(-1), { action: 'device-use', code: 33333333 })
assert.equal(dialog(), null, 'the popup closes after reload')
assert.equal(sidebar.collapsed, true, 'reloading the current device keeps the sidebar collapsed')
tree = page()
assert.equal(findAll(tree, (n) => n.key === 'frame-1').length, 1, 'reload rebuilds the embedded frame')
assert.equal(findAll(tree, (n) => n.type === 'iframe').length, 1, 'exactly one frame after reload')
// 弹窗 → 切到另一台设备
tree = await openPopup()
assert.deepEqual(selectedPanels.slice(-1), [PANEL], 'staying on the remote page while the popup is open') // noop guard for readability
cardOf(tree, '办公室台式机')[0].props.onClick({ target: { closest: () => null } })
await settle()
assert.deepEqual(callsOf('device-use').at(-1), { action: 'device-use', code: 11111111 })
assert.equal(textOf(remoteButton(mountEntry())), '办', 'the entry now shows the other device')
assert.equal(sidebar.collapsed, true, 'switching devices keeps the sidebar collapsed')
// 回到本机：弹窗关、页面卸载（下一拍恢复侧栏）
tree = await openPopup()
buttonNamed(tree, zh.backToLocal)[0].props.onClick()
assert.deepEqual(selectedPanels.slice(-1), [null], 'back to the local conversation')
assert.equal(dialog(), null, 'the popup closes')
assert.equal(remoteButton(mountEntry()).props.style.color, 'var(--dsw-alias-state-business-primary)', 'back on the local view the entry keeps hinting the last device in brand colour')
unmountComponent(PAGE_PARTS)
await tick()
assert.equal(sidebar.collapsed, false, 'leaving the remote page restores the sidebar')

// 自动收起本机侧栏不是选项：弹窗里没有开关，进入远程页面一律收起、离开一律恢复（上面已验证）
tree = await openPopup()
assert.equal(findAll(tree, (n) => n.type === 'input' && n.props.type === 'checkbox').length, 0, 'no sidebar switch in the popup')
assert.ok(!textOf(tree).includes('收起本机侧栏'), 'no sidebar preference copy in the popup')
closePopup()

// 进来前就是收起的（宿主控件浮在主区左上角）：离开后保持收起。
// （上一段全屏验证里「切回本地」触发的恢复排在下一拍——先让它落地，再按「进来前已收起」重挂。）
sidebar.collapsed = false
await tick()
sidebar.collapsed = true
page = await mountRemote()
{
  const t = page()
  // 本机侧栏收起：入口不显示（左上角那一排是宿主自己的窗口控件）
  const et = mountEntry()
  assert.equal(entryBox(et).props.style.left, -9999, 'sidebar collapsed: the entry is hidden')
  // 沉浸式：不留标题栏带；宿主左上角的窗口控件在页面挂载期间被藏起来（<html> 上的标记）
  const root = sessionRootOf(t)
  assert.equal(root.props.style.paddingTop, undefined, 'no title strip: the remote fills the panel top to bottom')
  assert.ok(frameHostOf(root) && findAll(frameHostOf(root), (n) => n.type === 'iframe').length === 1, 'the remote frame fills the panel')
  assert.equal(sandbox.document.documentElement.attrs['data-dsh-remote-relay-immersive'], '', 'sidebar collapsed: host leading controls are hidden while the remote page is mounted')
  // 贴边的「切回本地」：内嵌页回报状态只是更新布局信息，把手位置不变
  assert.ok(lastRemoteFrame && typeof lastRemoteFrame.props.onEmbedState === 'function', 'the frame reports embed state through onEmbedState')
  // 把手固定在左下角，不随内嵌页回报的布局移动（远程侧栏收起/展开、窗口高度变化都不影响）
  lastRemoteFrame.props.onEmbedState({ brandless: true, sidebarCollapsed: false, anchorY: 24, newSessionY: 130, newSessionX: 68 })
  await settle()
  assert.ok(backOf(page()) && backOf(page()).props.style === undefined, 'embedded state does not move the handle')
  lastRemoteFrame.props.onEmbedState({ brandless: true, sidebarCollapsed: true, anchorY: 24, newSessionY: null, newSessionX: null })
  await settle()
  assert.ok(backOf(page()), 'the handle stays also when the remote sidebar is collapsed to a rail')
  // macOS 窗口模式（有红绿灯）：<html> 打 darwin 标记、内嵌地址带 ?darwin=1（远程侧栏自己给红绿灯让位）；
  // 把手没拿到锚点时也先按让位后的高度放。全屏（data-fullscreen）没有红绿灯 → 标记摘掉、地址不带参数。
  // 内嵌主文档版本：探测结果带 doc（12 位十六进制）时内嵌地址加 &v=，中转站才给这份文档长缓存。
  // 没带 / 带得不对（旧中转站、格式非法）→ 宿主侧（devices.js）不会把版本送到这里，地址里就没有 &v=
  // （前面所有不带 &v= 的地址断言就是这种情形）。下面这次重挂载前让探测带上版本。
  replies.set('devices-probe', () => ({ ok: true, probes: [{ code: 11111111, state: 'online', doc: 'deadbeef1234' }] }))
  sandbox.document.documentElement.attrs['data-platform'] = 'darwin'
  unmountComponent(PAGE_PARTS)
  page = await mountRemote()
  assert.equal(sandbox.document.documentElement.attrs['data-dsh-remote-relay-darwin'], '1', 'windowed macOS: the darwin marker is set')
  assert.equal(findAll(page(), (n) => n.type === 'iframe')[0].props.src, 'https://relay.example/11111111/?embed=1&theme=light&darwin=1&v=deadbeef1234', 'the embed URL asks the remote sidebar to leave room for the traffic lights AND carries the probed document version (&v=)')
  lastRemoteFrame.props.onEmbedState({ brandless: true, sidebarCollapsed: false, anchorY: 60, newSessionY: 174, newSessionX: 68, darwin: true })
  await settle()
  assert.ok(backOf(page()), 'windowed macOS: the handle is there (bottom-left, away from the traffic lights)')
  // 迷你 React 没有属性变更通知：这里模拟观察者回调（真机上由 MutationObserver 触发同一个函数）
  sandbox.document.documentElement.attrs['data-fullscreen'] = ''
  fireAttribute('data-fullscreen')
  await settle()
  assert.equal(sandbox.document.documentElement.attrs['data-dsh-remote-relay-darwin'], undefined, 'fullscreen: no traffic lights → marker removed')
  assert.equal(findAll(page(), (n) => n.type === 'iframe')[0].props.src, 'https://relay.example/11111111/?embed=1&theme=light&v=deadbeef1234', 'fullscreen: the remote sidebar is back at the top (the document version stays on the URL)')
  // 内嵌页在新的（未让位的）布局下回报新的锚点 → 把手跟着回去
  lastRemoteFrame.props.onEmbedState({ brandless: true, sidebarCollapsed: false, anchorY: 36, newSessionY: 130, newSessionX: 68, darwin: false })
  await settle()
  assert.ok(backOf(page()), 'fullscreen: the handle is still there')
  backOf(page()).props.onClick()
  assert.deepEqual(selectedPanels.slice(-1), [null], 'the floating button returns to the local conversation')
  unmountComponent(PAGE_PARTS)
  await tick()
  assert.equal(sandbox.document.documentElement.attrs['data-dsh-remote-relay-darwin'], undefined, 'leaving the page: the darwin marker is cleared')
  delete sandbox.document.documentElement.attrs['data-fullscreen']
  delete sandbox.document.documentElement.attrs['data-platform']
  // 展开本机侧栏后：宿主控件回来、入口回来（仍然打开同一个弹窗）。
  // （替身没有 MutationObserver，「收起→展开」的实时更新靠真机；这里按展开态重新挂载验证效果。）
  sidebar.collapsed = false
  page = await mountRemote()
  assert.equal(sandbox.document.documentElement.attrs['data-dsh-remote-relay-immersive'], undefined, 'sidebar expanded: host controls come back')
  assert.equal(sandbox.document.documentElement.attrs['data-dsh-remote-relay-darwin'], undefined, 'sidebar expanded (not macOS windowed): no darwin marker either')
  assert.ok(backOf(page()), 'the back handle stays with the sidebar expanded')
  remoteButton(mountEntry()).props.onClick()
  dialog()
  flushEffects()
  await settle()
  assert.ok(remoteButton(entryOf()).props['aria-expanded'] === 'true' && dialog(), 'the entry opens the popup from the remote page too')
  closePopup()
  }
  unmountComponent(PAGE_PARTS)
  await tick()
  assert.equal(sidebar.collapsed, false, 'entered with the sidebar expanded → leaving keeps it expanded')
  // 进来前是收起的：离开后保持收起（卸载不触发恢复）
  sidebar.collapsed = true
  page = await mountRemote()
  unmountComponent(PAGE_PARTS)
  await tick()
  assert.equal(sidebar.collapsed, true, 'a sidebar that was already collapsed stays collapsed')
  assert.equal(sandbox.document.documentElement.attrs['data-dsh-remote-relay-immersive'], undefined, 'leaving the page restores host controls')
  sidebar.collapsed = false

// 对方离线：撤下内嵌框，给出原因 + 重试；浮标仍在，可以切走
replies.set('devices-probe', () => ({ ok: true, probes: [{ code: 11111111, state: 'offline' }] }))
page = await mountRemote()
tree = page()
assert.equal(findAll(tree, (n) => n.type === 'iframe').length, 0, 'offline device must not be embedded')
assert.ok(textOf(tree).includes(zh.stateOffline) && textOf(tree).includes(zh.retry), 'offline state panel missing')
assert.ok(remoteButton(mountEntry()), 'the entry stays available to switch away') // sidebar is expanded here
// 中转站瞬时连不上：保留现场（远程界面自己显示重连）
replies.set('devices-probe', () => ({ ok: true, probes: [{ code: 11111111, state: 'unreachable' }] }))
page = await mountRemote()
assert.equal(findAll(page(), (n) => n.type === 'iframe').length, 1, 'a relay blip must not tear down the remote frame')
unmountComponent(PAGE_PARTS)
await tick()

// 当前设备被移除：页面回到空态
status.status.devices = status.status.devices.filter((device) => device.code !== 11111111)
status.status.activeCode = ''
tree = await openPopup()
buttonNamed(tree, zh.stop)[0].props.onClick()
await settle()
assert.equal(buttonNamed(tree = dialog(), zh.backToLocal).length, 0, 'no remote page → the local card is no longer selectable')
closePopup()
page = await mountRemote()
assert.ok(textOf(page()).includes(zh.emptyTitle) && findAll(page(), (n) => n.type === 'iframe').length === 0, 'no current device: back to the empty page')

// 卸载插件：注册全部撤掉
for (const dispose of cleanups.splice(0).reverse()) { try { dispose() } catch { /* best-effort */ } }
assert.deepEqual(Object.keys(registered.main ?? {}), [], 'plugin unload removes the page')
assert.deepEqual(Object.keys(registered['shell.overlay'] ?? {}), [], 'plugin unload removes the top entry and the popup')
console.log('CLIENT SMOKE OK')
process.exit(0)
