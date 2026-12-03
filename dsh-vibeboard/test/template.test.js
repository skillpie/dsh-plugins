/**
 * 内置示例看板模板的冒烟测试。
 *
 * 页面脚本是一整段字符串，写错一个括号就是整页空白，而这类错误只有浏览器解析时才暴露
 * （示例看板上线前就被这样一个多余的 `)` 空白过）。这里把模板和技能文档里的内联脚本
 * 逐个交给 JS 引擎做语法检查，再用一个最小 DOM 把页面脚本真正跑一遍：图表必须在面板
 * 挂进文档之后才创建，否则量不到宽高、画出来一片空白。
 */

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import vm from 'node:vm'

import { buildTemplateHtml } from '../lib/template.js'

const SKILL = new URL('../skills/vibeboard/SKILL.md', import.meta.url)

/** 取出 HTML 里所有内联脚本（没有 src 的 <script>）。 */
function inlineScripts(html) {
  return [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((match) => match[1])
}

function assertParses(sources, label) {
  assert.ok(sources.length > 0, `${label} 必须有内联脚本`)
  sources.forEach((source, index) => {
    assert.doesNotThrow(() => new vm.Script(source, { filename: `${label}-${index}.js` }), `${label} 第 ${index + 1} 段内联脚本有语法错误`)
  })
}

// ── 最小 DOM 与图表库替身 ──────────────────────────────────────────────────

/** 只够跑页面脚本的最小 DOM：能回答「这个节点在不在文档里」。 */
function fakePage({ data = {}, echarts } = {}) {
  const make = (tag) => {
    const node = {
      tagName: tag.toUpperCase(),
      childNodes: [],
      parentNode: null,
      className: '',
      hidden: false,
      text: '',
      get isConnected() {
        for (let cursor = this; cursor; cursor = cursor.parentNode) if (cursor.tagName === '#DOCUMENT') return true
        return false
      },
      appendChild(child) {
        child.parentNode = this
        this.childNodes.push(child)
        return child
      },
      removeChild(child) {
        this.childNodes = this.childNodes.filter((item) => item !== child)
        child.parentNode = null
        return child
      },
      attrs: {},
      setAttribute(name, value) {
        this.attrs[name] = value
      },
      getAttribute(name) {
        return this.attrs[name] ?? null
      },
      getContext() {
        throw new Error('no canvas outside a browser')
      },
    }
    Object.defineProperty(node, 'textContent', {
      get: () => node.text,
      set: (value) => {
        node.text = String(value)
        if (node.text === '') node.childNodes = []
      },
    })
    return node
  }
  const root = make('#document')
  const byId = {}
  for (const id of ['app', 'title', 'clock', 'stamp', 'banner']) {
    byId[id] = make('div')
    root.appendChild(byId[id])
  }
  const head = make('head')
  root.appendChild(head)
  const document = {
    documentElement: root,
    head,
    getElementById: (id) => byId[id] ?? null,
    createElement: make,
    createTextNode: (value) => {
      const node = make('#text')
      node.text = String(value)
      return node
    },
  }
  const handlers = { data: [], theme: [] }
  const runtime = {
    data,
    errors: [],
    elapsedMs: 1,
    ranAt: '2026-12-03T12:00:00.000Z',
    meta: {},
    onData(listener) {
      handlers.data.push(listener)
      listener(data, this)
    },
    onTheme(listener) {
      handlers.theme.push(listener)
    },
  }
  const listeners = {}
  const window = { DSH_VIBEBOARD: runtime, echarts, addEventListener(type, listener) { listeners[type] = listener } }
  return { window, document, head, app: byId.app, banner: byId.banner, runtime, handlers, listeners }
}

/** 记录创建图表时容器在不在文档里——不在的话真实图表库会按 0×0 初始化。 */
function fakeEcharts() {
  const instances = []
  return {
    instances,
    init(stage) {
      const instance = { stage, connected: stage.isConnected, options: [], disposed: false, resizes: 0 }
      instance.setOption = (option) => instance.options.push(option)
      instance.resize = () => (instance.resizes += 1)
      instance.dispose = () => (instance.disposed = true)
      instances.push(instance)
      return instance
    },
  }
}

function runPageScript(source, env) {
  vm.runInNewContext(
    source,
    { window: env.window, document: env.document, getComputedStyle: () => ({ getPropertyValue: () => '' }), setInterval: () => 0, clearInterval() {}, console },
    { filename: 'page.js' }
  )
}

const walk = (node) => [node, ...node.childNodes.flatMap(walk)]
const byClass = (node, className) => walk(node).filter((item) => item.className.split(' ').includes(className))
const text = (node) => node.text + node.childNodes.map(text).join('')

/** 模板生成的页面脚本（最后一段内联脚本）。 */
const pageScript = () => inlineScripts(buildTemplateHtml()).at(-1)

// ── 用例 ──────────────────────────────────────────────────────────────────

test('示例看板页面：内联脚本通过语法检查，并通过 DSH_VIBEBOARD 取数', () => {
  const html = buildTemplateHtml()
  assert.match(html, /<title>[^<]+<\/title>/)
  assert.ok(html.includes('window.DSH_VIBEBOARD'), '示例页面按契约从 DSH_VIBEBOARD 取数')
  assertParses(inlineScripts(html), 'template')
})

test('技能文档里的页面骨架：代码块中的内联脚本通过语法检查', async () => {
  const skill = await readFile(SKILL, 'utf8')
  const blocks = [...skill.matchAll(/```html\r?\n([\s\S]*?)```/g)].map((match) => match[1])
  assert.ok(blocks.length > 0, 'SKILL.md 必须带 html 骨架')
  blocks.forEach((html, index) => assertParses(inlineScripts(html), `skill-${index}`))
})

test('页面脚本：图表在面板挂进文档之后才创建；数据更新时销毁重建', () => {
  const echarts = fakeEcharts()
  const env = fakePage({ echarts })
  runPageScript(pageScript(), env)

  // 没绑取数脚本：展示内置示例，两份查询各一张图
  assert.deepEqual(echarts.instances.map((item) => item.connected), [true, true], '创建图表时容器必须已在文档里，否则量不到宽高')
  assert.deepEqual(echarts.instances.map((item) => item.options[0].series[0].type), ['pie', 'line'])
  assert.equal(byClass(env.app, 'sample-hint').length, 1)
  assert.equal(byClass(env.app, 'kpi').length, 6, '每份查询三张 KPI：行数 / 数值合计 / 文本去重')
  assert.equal(byClass(env.app, 'table').length, 2)
  assert.equal(typeof env.handlers.data[0], 'function')
  assert.equal(typeof env.listeners.resize, 'function', '监听窗口尺寸变化')

  // 新数据到达：旧图表销毁，按新数据的形状重新决定画不画图
  const [first, second] = echarts.instances
  env.runtime.data = { one: { columns: ['name', 'n'], rows: [{ name: 'a', n: 1 }] } }
  env.handlers.data[0](env.runtime.data, env.runtime)
  assert.ok(first.disposed && second.disposed, '旧图表要销毁，否则后台刷新会泄漏画布')
  assert.equal(echarts.instances.length, 2, '只有一行数据时不画图')
  assert.equal(byClass(env.app, 'chart').length, 0)
  assert.equal(byClass(env.app, 'table').length, 1)
  assert.equal(byClass(env.app, 'sample-hint').length, 0, '有取数脚本后不再展示示例')

  // 多行数据：首份查询类别不多时画饼图，类别多了画柱状图
  env.runtime.data = { one: { columns: ['name', 'n'], rows: [{ name: 'a', n: 1 }, { name: 'b', n: 2 }] } }
  env.handlers.data[0](env.runtime.data, env.runtime)
  assert.equal(echarts.instances.at(-1).connected, true)
  assert.equal(echarts.instances.at(-1).options[0].series[0].type, 'pie')
  assert.deepEqual(
    echarts.instances.at(-1).options[0].series[0].data.map(function (item) { return item.name; }),
    ['a', 'b'],
    '饼图按文本类别分块，而不是按日期列'
  )
  env.runtime.data = { one: { columns: ['name', 'n'], rows: Array.from({ length: 13 }, (_, i) => ({ name: 'n' + i, n: i })) } }
  env.handlers.data[0](env.runtime.data, env.runtime)
  assert.equal(echarts.instances.at(-1).connected, true)
  assert.equal(echarts.instances.at(-1).options[0].series[0].type, 'bar')

  // 窗口尺寸变化 → 图表跟着重新量尺寸
  env.listeners.resize()
  assert.equal(echarts.instances.at(-1).resizes, 1)

  // 主题变化 → 用当前数据重画
  env.handlers.theme[0]({}, 'dark')
  assert.equal(echarts.instances.at(-1).options.length, 1, '重画会销毁旧图再建新图')
  assert.equal(echarts.instances.length, 5)
})

test('页面脚本：查询失败时显示报错而不是内置示例；图表库建不出图时撤掉占位', () => {
  const echarts = fakeEcharts()
  const env = fakePage({ echarts })
  runPageScript(pageScript(), env)

  env.handlers.data[0]({}, { errors: [{ key: 'orders', error: 'connection refused' }] })
  assert.equal(env.banner.hidden, false)
  assert.ok(text(env.banner).includes('connection refused'))
  assert.equal(byClass(env.app, 'sample-hint').length, 0, '查询失败不该伪装成「还没绑定取数脚本」')
  assert.equal(byClass(env.app, 'kpi').length, 0)
  assert.equal(byClass(env.app, 'placeholder').length, 1)
  assert.ok(text(env.app).includes('没有可展示的数据'))
  assert.equal(echarts.instances.filter((item) => item.disposed).length, 2)

  // 一份查询空、一份有数据：空的给占位，不画图
  env.runtime.data = { empty: { columns: ['n'], rows: [] }, rows: { columns: ['name', 'n'], rows: [{ name: 'a', n: 1 }, { name: 'b', n: 2 }] } }
  env.handlers.data[0](env.runtime.data, env.runtime)
  assert.equal(env.banner.hidden, true)
  const placeholders = byClass(env.app, 'placeholder')
  assert.equal(placeholders.length, 1)
  assert.ok(text(placeholders[0]).includes('这条查询没有返回数据'))
  assert.equal(echarts.instances.length, 3)

  // 图表库抛错：撤掉占位，表格照常显示，其余内容不受影响
  echarts.init = () => {
    throw new Error('canvas unavailable')
  }
  const errors = []
  const originalError = console.error
  console.error = (...args) => errors.push(args.map(String).join(' '))
  try {
    env.handlers.data[0](env.runtime.data, env.runtime)
  } finally {
    console.error = originalError
  }
  assert.equal(byClass(env.app, 'chart').length, 0, '不留空白占位')
  assert.equal(byClass(env.app, 'table').length, 1)
  assert.equal(byClass(env.app, 'placeholder').length, 1)
  assert.equal(byClass(env.app, 'kpi').length, 5, '空查询只有行数与全空列的去重两张 KPI')
  assert.equal(errors.length, 1, '建不起图的原因要写进控制台')
  assert.match(errors[0], /canvas unavailable/)
})

test('页面脚本：图表库不在时从 CDN 加载，加载失败也照常展示表格', () => {
  const env = fakePage()
  const errors = []
  const originalError = console.error
  console.error = (...args) => errors.push(args.map(String).join(' '))
  try {
    runPageScript(pageScript(), env)
  } finally {
    console.error = originalError
  }
  assert.equal(env.handlers.data.length, 0, '图表库就绪前不渲染')
  const loader = env.head.childNodes.at(-1)
  assert.match(loader.src, /echarts/)
  loader.onerror()
  assert.equal(env.handlers.data.length, 1)
  assert.equal(byClass(env.app, 'kpi').length, 6)
  assert.equal(byClass(env.app, 'table').length, 2)
  assert.equal(byClass(env.app, 'chart').length, 0, '没有图表库就不留空白占位')
})

test('页面脚本：KPI 卡片带 data-dsh-kpi 标记，列表缩略图靠它取标签和数值', () => {
  const env = fakePage({ echarts: fakeEcharts() })
  runPageScript(pageScript(), env)
  const cards = walk(env.app).filter((node) => node.attrs['data-dsh-kpi'] !== undefined)
  assert.equal(cards.length, 6, '六张 KPI 卡都有标记')
  for (const card of cards) {
    const label = walk(card).find((node) => node.attrs['data-dsh-kpi-label'] !== undefined)
    const value = walk(card).find((node) => node.attrs['data-dsh-kpi-value'] !== undefined)
    assert.ok(label && value, '标签和数值各自有标记')
    assert.equal(text(label), text(byClass(card, 'kpi-metric')[0]), '标记只包住指标名，不带数据键前缀')
    assert.equal(label.attrs['data-dsh-kpi-label'], '')
    assert.equal(text(value), text(byClass(card, 'kpi-value')[0]))
  }
})
