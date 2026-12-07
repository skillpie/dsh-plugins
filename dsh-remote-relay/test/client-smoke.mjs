/**
 * dsh-remote-relay 客户端半冒烟：不依赖浏览器，也不依赖 DSH 进程。
 *
 * 用一个刚好够跑一遍的 React 替身把属主面板渲染出来，确认「公网挂载」卡片：
 * - 列表：每条挂载显示备注、状态文案、本机前缀、公网链接
 * - GUI 关着但挂载通道在跑时给出提示；没有挂载时是空态
 * - 「撤销」→ mount-remove；手动添加 → mount-create（前缀必填，成功后清空输入）
 *
 * Run: node test/client-smoke.mjs
 */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

const code = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8')
const TOKEN = 'AbCdEfGhIjKlMnOpQrStUvWx'
const status = {
  ok: true,
  status: {
    enabled: false,
    link: true,
    mountsSupported: true,
    code: 12345678,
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
    return { type, props: { ...(props ?? {}), children: children.length <= 1 ? children[0] : children }, children }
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
  useLayoutEffect() { /* 几何测量需要真实 DOM，本冒烟不覆盖 */ },
}
function render(node) {
  if (node === null || node === undefined || node === false || node === true) return null
  if (Array.isArray(node)) return node.flatMap(render)
  if (typeof node === 'object') {
    if (typeof node.type === 'function') return render(run(node.type.name || 'anon', () => node.type(node.props)))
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
const buttonNamed = (tree, label) => findAll(tree, (n) => n.type === 'button' && textOf(n) === label)
const inputNamed = (tree, label) => findAll(tree, (n) => n.type === 'input' && n.props['aria-label'] === label)
// fetch 的 then 回调在微任务里落地，渲染前先让出几个宏任务。
const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((resolve) => setTimeout(resolve, 0)) }

/* ── 环境替身 ─────────────────────────────────────────────────────────── */
const calls = []
let zh = {}
let module = null
const registered = {}
const sandbox = {
  window: {
    __ModuleLoader__: { load(definition) { module = definition } },
    confirm: () => true,
    open: () => {},
  },
  navigator: {},
  document: { addEventListener() {}, removeEventListener() {}, body: { appendChild() {}, removeChild() {} }, createElement: () => ({ select() {} }) },
  setTimeout, clearTimeout, setInterval, clearInterval,
  console,
  fetch: async (_url, init) => {
    const body = JSON.parse(init.body)
    calls.push(body)
    return { ok: true, json: async () => (body.action === 'status' ? status : { ok: true }) }
  },
}
vm.runInNewContext(code, sandbox, { filename: 'client.js' })
assert.ok(module && module.id === 'dsh-remote-relay', 'module not registered')
const client = module.factory((name) => { assert.equal(name, 'react'); return React })

const ctx = {
  locale: {
    register(_ns, dictionaries) { zh = dictionaries.zh; return () => {} },
    bind: () => (key) => (zh[key] != null ? zh[key] : key),
  },
  effect(setup) { const dispose = setup(); if (typeof dispose === 'function') cleanups.push(dispose) },
  slots: {
    inject(_name, fn) { fn() },
    register(definition, Component) { registered[definition.name] = Component },
  },
}
client.apply(ctx)
assert.deepEqual(Object.keys(registered).sort(), ['shell.overlay', 'sidebar.footer.action'], 'slot registrations')

// 打开面板：点侧栏图标 → setPanelOpen(true)
const footer = render(run('footer', () => React.createElement(registered['sidebar.footer.action'], { wide: true })))
flushEffects()
const iconButton = findAll(footer, (n) => n.type === 'button')[0]
assert.ok(iconButton, 'footer icon button missing')
iconButton.props.onClick()
const dialog = () => render(run('dialog', () => React.createElement(registered['shell.overlay'], null)))

let tree = dialog()
flushEffects() // useStatus 发出第一次 status 请求
await settle()
tree = dialog()
let text = textOf(tree)
assert.ok(text.includes('远程控制已关闭'), 'status banner missing')
assert.ok(text.includes(zh.mountsTitle), 'mounts card missing')
assert.ok(text.includes('销售看板'), 'mount label missing')
assert.ok(text.includes('https://relay.example/s/' + TOKEN + '/'), 'mount url missing')
assert.ok(text.includes(zh.mountStateOnline) && text.includes(zh.mountStateUnsupported), 'mount state labels missing')
assert.ok(text.includes('/dsh-vibeboard/share/AbC') && text.includes('/dsh-x'), 'mount prefixes missing')
assert.ok(text.includes(zh.mountsLinkOnly), 'link-only hint missing')
assert.ok(!text.includes(zh.mountEmpty), 'empty state shown while mounts exist')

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

for (const dispose of cleanups.splice(0).reverse()) { try { dispose() } catch { /* best-effort */ } }
console.log('CLIENT SMOKE OK')
process.exit(0)
