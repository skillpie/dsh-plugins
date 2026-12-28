// dsh-featured 合并客户端：验证「社区精选」统一页头 + 顶部「精选插件 / 精选技能」Tab 切换。
// 直接从最终 bundle 抽出 createSkillpieModule（精选技能工厂），用迷你 hooks 运行时做浅渲染。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
const marker = '  function createFeaturedModule(require) {'
const end = source.indexOf(marker)
assert.ok(end > 0, 'bundle 中应存在 createFeaturedModule')
const prelude = source.slice(0, end)
assert.ok(prelude.includes('function createSkillpieModule(require)'), 'bundle 中应存在精选技能工厂')

function makeStorage() {
  const map = new Map()
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)) },
    removeItem: (key) => { map.delete(key) },
    clear: () => { map.clear() },
  }
}
const local = makeStorage()
const session = makeStorage()
globalThis.localStorage = local
globalThis.sessionStorage = session
globalThis.window = Object.assign(globalThis.window || {}, {
  localStorage: local,
  sessionStorage: session,
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  addEventListener() {}, removeEventListener() {},
})

function makeReact() {
  const runtime = {
    slots: [],
    cursor: 0,
    createElement(type, props, ...children) {
      return { type, props: props || {}, children: children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false) }
    },
    Fragment: 'Fragment',
    useState(init) {
      const i = runtime.cursor++
      if (!(i in runtime.slots)) runtime.slots[i] = typeof init === 'function' ? init() : init
      return [runtime.slots[i], (next) => { runtime.slots[i] = typeof next === 'function' ? next(runtime.slots[i]) : next }]
    },
    useRef(init) {
      const i = runtime.cursor++
      if (!(i in runtime.slots)) runtime.slots[i] = { current: init }
      return runtime.slots[i]
    },
    useEffect() { runtime.cursor++ },
    useLayoutEffect() { runtime.cursor++ },
  }
  return runtime
}

const React = makeReact()
const ReactDOM = { createPortal: (child) => child }
const requireStub = (name) => {
  if (name === 'react') return React
  if (name === 'react-dom') return ReactDOM
  throw new Error(`unexpected require ${name}`)
}
const makeSkillpie = new Function('require', `return (${prelude}\n  return createSkillpieModule(require)\n})())`)
const skillpie = makeSkillpie(requireStub)

const dicts = {}
const ctx = {
  effect(fn) { fn(); return () => {} },
  slots: {
    inject(owner, fn) { return fn() },
    register() { return () => {} },
  },
  get() { return undefined },
  locale: {
    register(ns, value) { dicts[ns] = value.zh || {}; return () => {} },
    bind(ns) { return (key) => (dicts[ns] && dicts[ns][key]) || key },
  },
}
assert.equal(typeof skillpie.apply, 'function')
skillpie.apply(ctx)
assert.equal(typeof skillpie.Page, 'function')

const PluginsTab = (props) => React.createElement('div', { className: 'test-plugins-tab' }, 'PLUGINS_CONTENT')
const hasPlugins = (tree) => findAll(tree, (n) => n.type === PluginsTab).length > 0
const pageProps = { pluginsTab: PluginsTab, install() {}, update() {}, t: (key) => (dicts['dsh-skillhub'] && dicts['dsh-skillhub'][key]) || key }

function renderPage() {
  React.cursor = 0
  return skillpie.Page(pageProps)
}
function walk(node, visit) {
  if (!node && node !== 0) return
  if (Array.isArray(node)) { for (const item of node) walk(item, visit); return }
  if (typeof node !== 'object') return
  visit(node)
  if (node.children) for (const child of node.children) walk(child, visit)
  if (node.props && node.props.children !== undefined) walk(node.props.children, visit)
}
const findAll = (tree, predicate) => {
  const out = []
  walk(tree, (node) => { if (predicate(node)) out.push(node) })
  return out
}
const textOf = (node) => {
  const parts = []
  walk(node, (item) => { for (const child of item.children || []) if (typeof child === 'string') parts.push(child) })
  return parts.join('')
}
const tabButtons = (tree) => findAll(tree, (n) => n.type === 'button' && n.props.role === 'tab')
const hasClass = (tree, cls) => findAll(tree, (n) => typeof n.props?.className === 'string' && n.props.className.split(/\s+/).includes(cls)).length > 0

let tree = renderPage()
// 统一页头换成 Segmented 双 Tab，各板块副标题随 Tab 切换并显示在 Tab 右侧
const head = findAll(tree, (n) => n.props?.className === 'dsh-skillhub-page-head')
assert.equal(head.length, 1, '统一页头应渲染一次')
assert.ok(textOf(head[0]).includes('精选插件') && textOf(head[0]).includes('精选技能'))
assert.ok(!textOf(head[0]).includes('技能派'), '页头不再显示旧大标题')
assert.equal(findAll(head[0], (n) => n.props?.className === 'dsh-skillhub-head-mark').length, 0, '左上角不显示品牌 Logo')
assert.equal(findAll(head[0], (n) => n.type === 'svg').length, 0, '标题栏无 Logo 图形')
const headTabs = findAll(head[0], (n) => typeof n.props?.className === 'string' && n.props.className.split(/\s+/).includes('dsh-skillhub-segtabs') && n.props.className.split(/\s+/).includes('dsh-skillhub-head-tabs'))
assert.equal(headTabs.length, 1, '页头应有一个 Segmented Tab 组')
assert.equal(headTabs[0].props.role, 'tablist', 'Tab 组使用 tablist role')
const tabs = tabButtons(tree)
assert.equal(tabs.length, 2, '顶部应有两个 Tab')
assert.deepEqual(tabs.map(textOf), ['精选插件', '精选技能'])
assert.ok(tabs.every((tab) => tab.props.className.split(/\s+/).includes('dsh-skillhub-segtab')), 'Tab 使用 Segmented 样式')
assert.equal(tabs[0].props['aria-selected'], 'true', '默认选中精选插件')
assert.equal(tabs[1].props['aria-selected'], 'false')
const subtitles = findAll(head[0], (n) => n.props?.className === 'dsh-skillhub-head-subtitle')
assert.equal(subtitles.length, 1, '页头显示当前板块副标题')
assert.equal(textOf(subtitles[0]), '发现优质 DSH 插件与社区内容', '精选插件副标题')
const headChildren = head[0].children || []
const tabsIndex = headChildren.indexOf(headTabs[0])
const subtitleIndex = headChildren.indexOf(subtitles[0])
assert.ok(tabsIndex >= 0 && subtitleIndex === tabsIndex + 1, '副标题位于 Tab 右方')
assert.equal(findAll(tree, (n) => typeof n.props?.className === 'string' && n.props.className.includes('dsh-skillhub-top-tabs')).length, 0, '不再保留旧顶部 Tab 行')
assert.ok(hasPlugins(tree), '默认渲染精选插件内容')
assert.ok(!hasClass(tree, 'dsh-skillhub'), '默认不渲染技能市场内容')

// 切到精选技能：同一页头，副标题变更为技能板块，主体换成技能市场内容
tabs[1].props.onClick()
tree = renderPage()
const head2 = findAll(tree, (n) => n.props?.className === 'dsh-skillhub-page-head')
assert.equal(head2.length, 1, '切换 Tab 页头保留')
const tabs2 = tabButtons(tree)
assert.equal(tabs2.length, 2)
assert.equal(tabs2[0].props['aria-selected'], 'false')
assert.equal(tabs2[1].props['aria-selected'], 'true', '点击后选中精选技能')
const subtitle2 = findAll(head2[0], (n) => n.props?.className === 'dsh-skillhub-head-subtitle')
assert.equal(subtitle2.length, 1)
assert.equal(textOf(subtitle2[0]), '探索技能 · 轻松集成 · 一键发布 · 创作变现', '精选技能副标题与精选插件不同')
assert.notEqual(textOf(subtitle2[0]), '发现优质 DSH 插件与社区内容')
assert.ok(!hasPlugins(tree), '精选技能 Tab 不应渲染精选插件内容')
assert.ok(hasClass(tree, 'dsh-skillhub'), '精选技能 Tab 渲染原技能市场内容')

// 精选技能页：工具条带同高修饰类；筛选入口合并排序与价格，分类行不再保留排序。
const skillToolbars = findAll(tree, (n) => typeof n.props?.className === 'string' && n.props.className.split(/\s+/).includes('dsh-skillhub-market-toolbar'))
assert.equal(skillToolbars.length, 1, '精选技能工具条应带同高修饰类')
const filterTrigger = findAll(skillToolbars[0], (n) => n.type === 'button' && n.props['aria-haspopup'] === 'menu')[0]
assert.ok(filterTrigger, '精选技能工具条应有筛选入口')
assert.equal(filterTrigger.props['aria-expanded'], 'false')
assert.equal(textOf(filterTrigger), '筛选')
assert.equal(findAll(tree, (n) => n.props?.className === 'dsh-skillhub-categories-end').length, 0, '分类行右侧不再保留排序')
const categoryNodes = findAll(tree, (n) => n.props?.className === 'dsh-skillhub-categories')
for (const categoryNode of categoryNodes) assert.equal(findAll(categoryNode, (n) => n.type === 'select').length, 0, '分类行不再使用原生排序下拉')
assert.equal(findAll(tree, (n) => n.props?.role === 'menu').length, 0, '筛选菜单默认关闭')
filterTrigger.props.onClick()
tree = renderPage()
assert.equal(findAll(tree, (n) => n.type === 'button' && n.props['aria-haspopup'] === 'menu')[0].props['aria-expanded'], 'true', '点击后筛选入口展开')
const filterMenu = findAll(tree, (n) => n.props?.role === 'menu')[0]
assert.ok(filterMenu, '点击筛选入口应展开菜单')
const filterOptions = findAll(filterMenu, (n) => n.type === 'button' && n.props.role === 'menuitemradio')
assert.deepEqual(filterOptions.map((n) => textOf(n).replace('✓', '')), ['综合排序', '最新上架', '最多下载', '最多点赞', '最近更新', '全部', '免费', '付费'], '筛选菜单包含排序与价格两组选项')
assert.equal(filterOptions.find((n) => textOf(n).startsWith('综合排序')).props['aria-checked'], 'true', '默认排序为综合排序')
assert.equal(filterOptions.find((n) => textOf(n).startsWith('全部')).props['aria-checked'], 'true', '默认价格为全部')
filterOptions.find((n) => textOf(n).startsWith('付费')).props.onClick()
tree = renderPage()
let rerenderedOptions = findAll(tree, (n) => n.props?.role === 'menuitemradio')
assert.equal(rerenderedOptions.find((n) => textOf(n).startsWith('付费')).props['aria-checked'], 'true', '选择价格筛选后选中态更新')
assert.equal(rerenderedOptions.find((n) => textOf(n).startsWith('免费')).props['aria-checked'], 'false')
rerenderedOptions.find((n) => textOf(n).startsWith('最新上架')).props.onClick()
tree = renderPage()
rerenderedOptions = findAll(tree, (n) => n.props?.role === 'menuitemradio')
assert.equal(rerenderedOptions.find((n) => textOf(n).startsWith('最新上架')).props['aria-checked'], 'true', '选择排序后选中态更新')
assert.equal(rerenderedOptions.find((n) => textOf(n).startsWith('综合排序')).props['aria-checked'], 'false')
findAll(tree, (n) => n.type === 'button' && n.props['aria-haspopup'] === 'menu')[0].props.onClick()
tree = renderPage()
assert.equal(findAll(tree, (n) => n.props?.role === 'menu').length, 0, '再次点击筛选入口关闭菜单')

// 切回精选插件
tabs2[0].props.onClick()
tree = renderPage()
assert.equal(tabButtons(tree)[0].props['aria-selected'], 'true')
assert.ok(hasPlugins(tree), '切回后恢复精选插件内容')
assert.equal(textOf(findAll(tree, (n) => n.props?.className === 'dsh-skillhub-head-subtitle')[0]), '发现优质 DSH 插件与社区内容', '切回后恢复精选插件副标题')

console.log('dsh-featured tabs smoke: ok')
