import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import { test } from 'node:test'

const file = new URL('../lib/client.js', import.meta.url)
const code = await readFile(file, 'utf8')

// ── 迷你渲染器：够把输入框旁的数据库选择器跑一遍 ──────────────────────────
// 写法同 dsh-vibeboard/test/client.test.js：函数组件就地调用，宿主元素保留为
// { type, props, children }；带 ref 的元素把 ref.current 指向渲染结果，并补一个
// getBoundingClientRect，选择器打开菜单前要量一次按钮位置。

function createReact() {
  const cells = new Map()
  const ran = new Map()
  const stack = []
  const effects = []
  let index = 0
  // 上一帧渲染过的组件（按组件函数记）；这一帧没再渲染的就是卸载了，帧末跑它的 effect 清理。
  const rendered = new Set()
  let previousFrame = new Set()
  const current = () => stack[stack.length - 1]
  const cell = (initial) => {
    const owner = current()
    const list = cells.get(owner.component) ?? []
    const at = index++
    // 初始值是函数（惰性）时直接把返回值当 cell；对象直接当 cell；其余包成 { value }。
    if (!list[at]) list[at] = typeof initial === 'function' ? initial() : initial !== null && typeof initial === 'object' ? initial : { value: initial }
    cells.set(owner.component, list)
    return list[at]
  }
  const sameDeps = (deps, last) => !!last && !!deps && deps.length === last.deps.length && deps.every((value, i) => Object.is(value, last.deps[i]))
  const createElement = (type, props, ...children) => ({ type, props: { ...(props ?? {}), children: children.length <= 1 ? children[0] : children }, children })
  const React = {
    createElement,
    useState(initial) {
      const slot = cell(() => ({ value: typeof initial === 'function' ? initial() : initial }))
      return [
        slot.value,
        (next) => {
          slot.value = typeof next === 'function' ? next(slot.value) : next
        },
      ]
    },
    useRef(initial) {
      // 初始值要留在 cell 里：组件里 React.useRef(x).current 拿到的就是 x
      return cell(() => ({ current: initial }))
    },
    // 与真实 React 一致：依赖数组逐项 Object.is 比较，变了才重跑；重跑前先跑上一次的清理。
    useEffect(effect, deps) {
      const owner = current()
      const at = index++
      const done = ran.get(owner.component) ?? new Map()
      ran.set(owner.component, done)
      owner.effects.push(() => {
        const last = done.get(at)
        if (sameDeps(deps, last)) return
        if (last !== undefined) last.run()
        const slot = { deps, cleanup: effect(), run() { if (typeof this.cleanup === 'function') this.cleanup(); this.cleanup = undefined } }
        done.set(at, slot)
        const record = () => slot.run()
        record.component = owner.component
        effects.push(record)
      })
    },
  }
  return {
    React,
    render(node) {
      if (node === null || node === undefined || typeof node === 'boolean') return null
      if (typeof node === 'string' || typeof node === 'number') return String(node)
      if (Array.isArray(node)) return node.map((child) => this.render(child))
      if (typeof node.type === 'function') {
        const owner = { component: node.type, effects: [] }
        stack.push(owner)
        index = 0
        let output
        try {
          output = node.type(node.props)
        } finally {
          stack.pop()
        }
        const tree = this.render(output)
        for (const run of owner.effects) run()
        rendered.add(node.type)
        return tree
      }
      const element = { type: node.type, props: node.props, children: node.children.map((child) => this.render(child)) }
      if (node.props.ref && typeof node.props.ref === 'object') {
        node.props.ref.current = element
        element.getBoundingClientRect = () => ({ left: 24, top: 560, width: 160, height: 28 })
      }
      return element
    },
    cleanups: effects,
    /** 渲染一整帧：结束时跑掉这一帧没再渲染的组件的 effect 清理（= 卸载）。 */
    frame(node) {
      rendered.clear()
      try {
        return this.render(node)
      } finally {
        for (const component of previousFrame) {
          if (rendered.has(component)) continue
          // 卸载：跑它的 effect 清理；再挂载回来是全新的实例，状态回到初始值
          const done = ran.get(component)
          if (done) for (const slot of done.values()) slot.run()
          for (const record of [...effects]) if (record.component === component) effects.splice(effects.indexOf(record), 1)
          cells.delete(component)
          ran.delete(component)
        }
        previousFrame = new Set(rendered)
      }
    },
  }
}

function flatten(tree) {
  if (!tree || typeof tree !== 'object') return []
  if (Array.isArray(tree)) return tree.flatMap(flatten)
  return [tree, ...flatten(tree.children)]
}
const byClass = (tree, className) => flatten(tree).filter((node) => typeof node.type === 'string' && String(node.props.className ?? '').split(' ').includes(className))
function text(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(text).join('')
  if (typeof node === 'object') return text(node.children)
  return ''
}

/** 极简假定时器：语义同真实定时器——interval 到点触发后按周期续约。 */
function fakeTimers() {
  let now = 0
  let seq = 0
  const map = new Map()
  const add = (fn, ms, once) => {
    const id = ++seq
    map.set(id, { fn, ms, at: now + ms, once })
    return id
  }
  return {
    setInterval: (fn, ms) => add(fn, ms, false),
    clearInterval: (id) => map.delete(id),
    setTimeout: (fn, ms) => add(fn, ms, true),
    clearTimeout: (id) => map.delete(id),
    pending: () => map.size,
    tick(ms) {
      const end = now + ms
      for (;;) {
        const due = [...map].filter(([, item]) => item.at <= end).sort((a, b) => a[1].at - b[1].at)[0]
        if (!due) break
        now = due[1].at
        if (due[1].once) map.delete(due[0])
        else due[1].at += due[1].ms
        due[1].fn()
      }
      now = end
    },
  }
}

async function flush(times = 12) {
  for (let round = 0; round < times; round++) await new Promise((resolve) => setImmediate(resolve))
}

function deferred() {
  let resolve
  const promise = new Promise((done) => { resolve = done })
  return { promise, resolve }
}

function setup(t, { respond = () => ({ ok: true }), timers = fakeTimers(), services = {} } = {}) {
  const renderer = createReact()
  const styles = []
  const calls = []
  const registrations = []
  const document = {
    querySelector() { return null },
    createElement(tag) {
      return { tagName: tag, dataset: {}, textContent: '', setAttribute() {}, remove() {} }
    },
    head: { appendChild(node) { styles.push(node) } },
    addEventListener() {},
    removeEventListener() {},
  }
  let captured = null
  const windowListeners = {}
  const sandbox = {
    console,
    document,
    setInterval: timers.setInterval,
    clearInterval: timers.clearInterval,
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
    fetch(url, init) {
      const body = JSON.parse(init.body)
      calls.push({ url, body })
      // respond 可以抛错：走 response.json() 被拒的路径
      return Promise.resolve({ ok: true, status: 200, statusText: 'OK', json: () => Promise.resolve().then(() => respond(body)) })
    },
    window: {
      innerWidth: 1280,
      innerHeight: 800,
      addEventListener(type, listener) { windowListeners[type] = listener },
      removeEventListener(type, listener) {
        if (windowListeners[type] === listener) delete windowListeners[type]
      },
      setInterval: timers.setInterval,
      clearInterval: timers.clearInterval,
      __ModuleLoader__: { load(definition) { captured = definition } },
    },
  }
  vm.runInNewContext(code, sandbox, { filename: 'client.js' })
  assert.ok(captured, 'the bundle must register a module factory')
  assert.equal(captured.id, 'dsh-datasource')
  const client = captured.factory((request) => {
    if (request === 'react') return renderer.React
    throw new Error('unexpected require: ' + request)
  })
  assert.ok(Array.isArray(client.inject) && client.inject.includes('remote.pluginManager'), 'inject 必须包含 remote.pluginManager')
  assert.ok(client.inject.every((name) => !String(name).startsWith('remote:')), 'remote 子服务 inject 必须使用点号写法（remote.pluginManager），不能用冒号')
  const ctx = {
    get(name) {
      // 可选服务（宿主的指令菜单等）由用例按需提供
      return Object.hasOwn(services, name) ? services[name] : undefined
    },
    effect(fn) {
      const cleanup = fn()
      if (typeof cleanup === 'function') renderer.cleanups.push(cleanup)
    },
    locale: {
      register() { return () => {} },
      bind() { return (key) => key },
    },
    slots: {
      inject(_name, callback) { callback() },
      register(options, component) {
        registrations.push({ options, component })
        return () => {}
      },
    },
  }
  client.apply(ctx)
  const registration = (name) => registrations.find((row) => row.options.name === name)
  t.after(() => { for (const cleanup of renderer.cleanups.splice(0)) cleanup() })
  return { renderer, styles, calls, registrations, registration, timers }
}

/** 组件必须经由渲染器调用（而不是直接当函数调），hook 才知道当前组件是谁。 */
function mount(renderer, Component, props = {}) {
  return renderer.frame(renderer.React.createElement(Component, props))
}
/** 等异步请求落地后再渲染两帧取第二帧：状态在 effect / 回调里更新，要到下一帧才看得到。 */
async function settle(renderer, Component, props) {
  await flush()
  mount(renderer, Component, props)
  return mount(renderer, Component, props)
}
/**
 * 把「请求 A 落地 → 重渲染才发起请求 B → B 落地 → 重渲染才出结果」的链路走到底：
 * 每次 settle 只等一轮在途请求，链路有两跳就等两轮。
 */
async function settleTimes(renderer, Component, props, rounds = 2) {
  let tree
  for (let round = 0; round < rounds; round++) tree = await settle(renderer, Component, props)
  return tree
}
/** 从零挂载到稳定：先渲染一帧发起会话状态请求，再等「会话状态 → 状态请求 → 结果」两跳落地。 */
async function boot(renderer, Component, props) {
  mount(renderer, Component, props)
  return settleTimes(renderer, Component, props, 2)
}

// ── 用例 ──────────────────────────────────────────────────────────────────

test('client bundle registers a sidebar entry and a main panel', (context) => {
  const commandRegistrations = []
  const env = setup(context, {
    services: {
      commandUi: {
        register(contribution) {
          commandRegistrations.push(contribution)
          return () => {}
        },
      },
    },
  })
  const main = env.registration('main')
  assert.ok(main, 'must register the main panel')
  assert.equal(main.options.key, 'dba')
  assert.equal(main.options.locale, 'dsh-datasource')
  assert.equal(env.registration('sidebar.panellist'), undefined, 'the sidebar entry must stay removed')
  assert.equal(env.registration('conversation.view'), undefined, 'the conversation header database tab must stay removed')
  const picker = env.registration('conversation.input.left')
  assert.ok(picker, 'must register the composer multi-select')
  assert.equal(picker.options.id, 'dba')
  // 底部状态栏的入口已移除：连接状态改由下拉列表每行左侧的数据库图标（红 / 绿）表达
  assert.equal(env.registration('conversation.composer.dock'), undefined, 'the composer status strip must stay removed')
  const command = commandRegistrations.find((row) => row.name === 'db')
  assert.ok(command, 'must register the /db slash command')
  assert.equal(command.ui.kind, 'action')
  assert.equal(typeof command.icon, 'function')
  assert.equal(typeof command.label, 'function')
  assert.equal(env.styles.length, 1, 'the bundle injects its stylesheet once')
  const css = env.styles[0].textContent
  assert.equal(css.includes('.dshdb-page'), true)
  assert.equal(css.includes('.dshdb-statuspill'), false, 'the status strip styles must go with the strip')
  assert.equal(css.includes('.dshdb-dot'), false, 'the status dots must go with the strip')
  assert.equal(css.includes('.dshdb-picker-btnicon'), false, 'the composer trigger icon must not be tinted')
  assert.equal(css.includes('.dshdb-picker-menuicon.ok{'), true, 'the green light lives on the picker rows')
  assert.equal(css.includes('.dshdb-picker-menuicon.bad{'), true, 'the red light lives on the picker rows')
})

const CONNECTIONS = [
  { id: 'scm', name: 'SCM生产库', kind: 'mysql', readOnly: true, host: '10.0.0.1', port: 3306, database: 'scm' },
  { id: 'bank', name: 'tokenbank', kind: 'postgres', readOnly: false, host: '10.0.0.2', port: 5432, database: 'tokenbank' },
  { id: 'test', name: 'SCM测试库', kind: 'mysql', readOnly: false, host: '10.0.0.3', port: 3306, database: 'scm_test' },
]
const row = (id, status) => ({ ...CONNECTIONS.find((connection) => connection.id === id), ...status })
const stateReply = (ids) => ({
  ok: true,
  sessionId: 's1',
  cwd: '/work',
  connections: CONNECTIONS,
  selectedIds: ids,
  selected: ids.map((id) => CONNECTIONS.find((connection) => connection.id === id)),
})
const statusReply = (...rows) => ({ ok: true, sessionId: 's1', checkedAt: 1, connections: rows })
const OK_SCM = row('scm', { ok: true, latencyMs: 902, tableCount: 196 })
const OK_BANK = row('bank', { ok: true, latencyMs: 627, tableCount: 40 })
const BAD_BANK = row('bank', { ok: false, latencyMs: 6000, error: 'connection timed out' })
const OK_TEST = row('test', { ok: true, latencyMs: 300, tableCount: 216 })
// 槽位框架传给组件的 t：返回带 {n} 占位的模板，客户端自己插值
const templates = {
  databaseCount: '{n} 个数据库',
  tableCount: '{n} 张表',
  statusFailed: '连接失败',
  selectDatabase: '选择数据库',
  dataSource: '数据源',
  countShort: '共 {n} 个',
  tagReadonly: '只读',
  tagReadWrite: '读写',
  openPanel: '管理数据源',
  title: '数据源',
}
const translate = (key) => templates[key] ?? key
const PROPS = { sessionId: 's1', t: translate }
const pickerButton = (tree) => byClass(tree, 'dshdb-picker-btn')[0]
const menuItems = (tree) => byClass(tree, 'dshdb-picker-menuitem')
const menuItem = (tree, name) => menuItems(tree).find((node) => text(node).includes(name))
// 每行左侧的数据库图标（兼作连接状态灯）上的类名
const rowIconClass = (tree, name) => byClass(menuItem(tree, name), 'dshdb-picker-menuicon')[0].props.className
const ROWS = ['SCM生产库', 'tokenbank', 'SCM测试库']
const rowIcons = (tree) => ROWS.map((name) => rowIconClass(tree, name))
const actionCalls = (env, action) => env.calls.filter((call) => call.body.action === action)
/** 输入框旁的触发按钮保持原样：图标是直接的 svg 子节点，整棵树里没有任何着色类。 */
function assertTriggerPlain(tree) {
  const button = pickerButton(tree)
  assert.ok(button, 'must render the picker button')
  assert.equal(button.children[0].type, 'svg', 'the trigger icon is a bare svg, as before')
  assert.equal(
    flatten(tree).some((node) => String(node.props.className ?? '').includes('dshdb-picker-btnicon')),
    false,
    'the trigger icon carries no light class'
  )
}
/** 打开列表：点按钮 → 下一帧量出按钮位置 → 再一帧才渲染出列表。 */
async function openList(renderer, Picker, props) {
  pickerButton(mount(renderer, Picker, props)).props.onClick({ stopPropagation() {} })
  return settle(renderer, Picker, props)
}

test('列表每行的数据库图标即连接状态灯：选中且连通为绿、选中但失败为红；输入框旁的按钮图标不染色', async (context) => {
  // 第 1 条是挂载后即扣住的应答；之后按顺序：30 秒复查（tokenbank 失败）→ 再下一次复查（请求本身出错）
  const first = deferred()
  const replies = [first.promise, statusReply(OK_SCM, BAD_BANK), new Error('boom')]
  const env = setup(context, {
    respond(body) {
      if (body.action === 'session-state') return stateReply(['scm', 'bank'])
      if (body.action === 'session-status') {
        const reply = replies.shift()
        if (reply instanceof Error) throw reply
        return reply
      }
      throw new Error('unexpected action: ' + body.action)
    },
  })
  const Picker = env.registration('conversation.input.left').component
  const PLAIN = 'dshdb-picker-menuicon'

  // 1) 首帧：会话状态还没回来——没有选中库就不发状态请求
  let tree = mount(env.renderer, Picker, PROPS)
  assertTriggerPlain(tree)
  assert.equal(actionCalls(env, 'session-status').length, 0)
  assert.equal(pickerButton(tree).props.title, '选择数据库')

  // 2) 会话状态落地（选中 scm + bank）：立刻查一次状态并挂上 30 秒轮询。
  //    这时打开列表：结果还没回来，所有行都是默认色
  tree = await settle(env.renderer, Picker, PROPS)
  assert.equal(actionCalls(env, 'session-status').length, 1)
  assert.equal(env.timers.pending(), 1)
  tree = await openList(env.renderer, Picker, PROPS)
  assert.equal(menuItems(tree).length, CONNECTIONS.length + 1, 'one row per connection plus the "manage" row')
  assert.deepEqual(rowIcons(tree), [PLAIN, PLAIN, PLAIN])
  assertTriggerPlain(tree)
  assert.equal(pickerButton(tree).props.title, 'SCM生产库, tokenbank', 'the trigger tooltip stays the plain name list')
  assert.equal(menuItem(tree, 'SCM生产库').props.title, '10.0.0.1:3306/scm', 'without a result the row tooltip is just the target')

  // 3) 全部连通 → 选中的两行为绿，没选中的 SCM测试库 保持默认色（它不参与轮询）；
  //    触发按钮的图标不跟着变色；行悬停提示带上表数 / 耗时
  first.resolve(statusReply(OK_SCM, OK_BANK))
  tree = await settle(env.renderer, Picker, PROPS)
  assert.deepEqual(rowIcons(tree), [`${PLAIN} ok`, `${PLAIN} ok`, PLAIN])
  assertTriggerPlain(tree)
  assert.equal(pickerButton(tree).props.title, 'SCM生产库, tokenbank')
  assert.equal(menuItem(tree, 'SCM生产库').props.title, '10.0.0.1:3306/scm · 196 张表 · 902 ms')
  assert.equal(menuItem(tree, 'tokenbank').props.title, '10.0.0.2:5432/tokenbank · 40 张表 · 627 ms')
  assert.equal(menuItem(tree, 'SCM测试库').props.title, '10.0.0.3:3306/scm_test')

  // 4) 30 秒后复查：tokenbank 连接超时 → 只有这一行变红，原因放在该行的悬停提示里
  env.timers.tick(30000)
  tree = await settle(env.renderer, Picker, PROPS)
  assert.equal(actionCalls(env, 'session-status').length, 2)
  assert.deepEqual(rowIcons(tree), [`${PLAIN} ok`, `${PLAIN} bad`, PLAIN])
  assertTriggerPlain(tree)
  assert.equal(menuItem(tree, 'tokenbank').props.title, '10.0.0.2:5432/tokenbank · connection timed out')

  // 5) 状态请求本身失败 → 没有可用结果，各行回到默认色，轮询照常继续
  env.timers.tick(30000)
  tree = await settle(env.renderer, Picker, PROPS)
  assert.equal(actionCalls(env, 'session-status').length, 3)
  assert.deepEqual(rowIcons(tree), [PLAIN, PLAIN, PLAIN])
  assert.equal(env.timers.pending(), 1)

  // 6) 卸载：轮询停掉
  env.renderer.frame(null)
  assert.equal(env.timers.pending(), 0)
})

test('切换选中库：取消勾选的行立刻回到默认色、其余行不闪灰；新勾选的行等复查回来才着色', async (context) => {
  const afterDeselect = deferred()
  const afterSelect = deferred()
  // 宿主只查它当时记录的选中集合
  const replies = [statusReply(OK_SCM, BAD_BANK), afterDeselect.promise, afterSelect.promise]
  const env = setup(context, {
    respond(body) {
      if (body.action === 'session-state') return stateReply(['scm', 'bank'])
      if (body.action === 'session-set') return stateReply(body.ids)
      if (body.action === 'session-status') {
        const reply = replies.shift()
        assert.ok(reply, 'unexpected extra status check')
        return reply
      }
      throw new Error('unexpected action: ' + body.action)
    },
  })
  const Picker = env.registration('conversation.input.left').component
  const PLAIN = 'dshdb-picker-menuicon'
  let tree = await boot(env.renderer, Picker, PROPS)
  assert.equal(menuItems(tree).length, 0, 'the list is closed until the trigger is clicked')
  assertTriggerPlain(tree)

  // 打开列表：SCM生产库 绿、tokenbank 红、没选中的 SCM测试库 默认色
  tree = await openList(env.renderer, Picker, PROPS)
  assert.deepEqual(rowIcons(tree), [`${PLAIN} ok`, `${PLAIN} bad`, PLAIN])
  assert.equal(actionCalls(env, 'session-status').length, 1)

  // 取消勾选 tokenbank：session-set 落地后按剩下的 scm 立刻复查（这一轮先扣住）。
  // tokenbank 行马上回到默认色；SCM生产库 行沿用上一轮的绿色，不因为复查在途闪灰
  menuItem(tree, 'tokenbank').props.onClick()
  tree = await settleTimes(env.renderer, Picker, PROPS)
  assert.deepEqual(actionCalls(env, 'session-set').map((call) => call.body.ids), [['scm']])
  assert.equal(actionCalls(env, 'session-status').length, 2)
  assert.deepEqual(rowIcons(tree), [`${PLAIN} ok`, PLAIN, PLAIN])
  assertTriggerPlain(tree)
  assert.equal(pickerButton(tree).props.title, 'SCM生产库')

  afterDeselect.resolve(statusReply(OK_SCM))
  tree = await settle(env.renderer, Picker, PROPS)
  assert.deepEqual(rowIcons(tree), [`${PLAIN} ok`, PLAIN, PLAIN])

  // 勾选 SCM测试库：复查回来之前它是默认色，SCM生产库 行仍是绿色；回来后才变绿
  menuItem(tree, 'SCM测试库').props.onClick()
  tree = await settleTimes(env.renderer, Picker, PROPS)
  assert.deepEqual(actionCalls(env, 'session-set').map((call) => call.body.ids), [['scm'], ['scm', 'test']])
  assert.equal(actionCalls(env, 'session-status').length, 3)
  assert.deepEqual(rowIcons(tree), [`${PLAIN} ok`, PLAIN, PLAIN])
  assert.equal(env.timers.pending(), 1)

  afterSelect.resolve(statusReply(OK_SCM, OK_TEST))
  tree = await settle(env.renderer, Picker, PROPS)
  assert.deepEqual(rowIcons(tree), [`${PLAIN} ok`, PLAIN, `${PLAIN} ok`])
  assertTriggerPlain(tree)
  assert.equal(pickerButton(tree).props.title, 'SCM生产库, SCM测试库')
  assert.equal(env.timers.pending(), 1, 'one poll timer, however many times the selection changed')
})

test('复查在途时切换选中集合：那一轮结束后按新的选中集合补查一次，新选上的库不会一直没颜色', async (context) => {
  const first = deferred()
  const second = deferred()
  const replies = [first.promise, second.promise, statusReply(OK_SCM, OK_TEST)]
  const env = setup(context, {
    respond(body) {
      if (body.action === 'session-state') return stateReply(['scm'])
      if (body.action === 'session-set') return stateReply(body.ids)
      if (body.action === 'session-status') {
        const reply = replies.shift()
        assert.ok(reply, 'unexpected extra status check')
        return reply
      }
      throw new Error('unexpected action: ' + body.action)
    },
  })
  const Picker = env.registration('conversation.input.left').component
  const PLAIN = 'dshdb-picker-menuicon'

  // 挂载后的第一次复查在途（会话状态落地后才会发起）
  let tree = await boot(env.renderer, Picker, PROPS)
  assert.equal(actionCalls(env, 'session-status').length, 1)
  // 选中集合没变：在途期间到点的轮询不重复发请求，结束后也不补查
  env.timers.tick(30000)
  assert.equal(actionCalls(env, 'session-status').length, 1)
  first.resolve(statusReply(OK_SCM))
  tree = await settle(env.renderer, Picker, PROPS)
  assert.equal(actionCalls(env, 'session-status').length, 1)

  // 下一轮复查在途时勾选 SCM测试库：在途那轮查的还是旧的选中集合（只有 scm）
  tree = await openList(env.renderer, Picker, PROPS)
  env.timers.tick(30000)
  tree = await settle(env.renderer, Picker, PROPS)
  assert.equal(actionCalls(env, 'session-status').length, 2)
  menuItem(tree, 'SCM测试库').props.onClick()
  tree = await settleTimes(env.renderer, Picker, PROPS)
  assert.deepEqual(actionCalls(env, 'session-set').map((call) => call.body.ids), [['scm', 'test']])
  assert.equal(actionCalls(env, 'session-status').length, 2, 'no second request while one is in flight')
  assert.deepEqual(rowIcons(tree), [`${PLAIN} ok`, PLAIN, PLAIN])

  // 在途那轮带着旧结果回来 → 紧接着按新的选中集合补查 → SCM测试库 这才有颜色
  second.resolve(statusReply(OK_SCM))
  tree = await settleTimes(env.renderer, Picker, PROPS)
  assert.equal(actionCalls(env, 'session-status').length, 3, 'the stale round is followed by a fresh check')
  assert.deepEqual(rowIcons(tree), [`${PLAIN} ok`, PLAIN, `${PLAIN} ok`])
  assert.equal(env.timers.pending(), 1)
})

test('未选库时不轮询：列表里的行都是默认色', async (context) => {
  const env = setup(context, {
    respond(body) {
      if (body.action === 'session-state') return stateReply([])
      throw new Error('unexpected action: ' + body.action)
    },
  })
  const Picker = env.registration('conversation.input.left').component
  // 会话状态落地（一个库都没选）之后：不发状态请求、不挂定时器
  let tree = await boot(env.renderer, Picker, PROPS)
  assertTriggerPlain(tree)
  assert.equal(actionCalls(env, 'session-status').length, 0)
  assert.equal(env.timers.pending(), 0)
  tree = await openList(env.renderer, Picker, PROPS)
  assert.equal(menuItems(tree).length, CONNECTIONS.length + 1, 'the list still offers every connection')
  assert.deepEqual(rowIcons(tree), ['dshdb-picker-menuicon', 'dshdb-picker-menuicon', 'dshdb-picker-menuicon'])
  assert.equal(pickerButton(tree).props.title, '选择数据库')
})
