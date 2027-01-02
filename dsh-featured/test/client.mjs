// dsh-featured client 半冒烟：模块形态、侧栏/主面板注册、远程安装调用。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
const skillhubSource = readFileSync(new URL('../lib/skillhub/client.js', import.meta.url), 'utf8')
for (const [label, text] of [['lib/client.js', source], ['lib/skillhub/client.js', skillhubSource]]) {
  assert.ok(text.includes('featuredSlots: 1') && text.includes('featuredSlots: 3') && text.includes('featuredSlots: 10'), `${label}: 会员兜底档位应包含 1/3/10 个精选位`)
  assert.ok(text.includes("payBenefitFeaturedSlots: '解锁 {slots} 个精选位'"), `${label}: 会员档位权益应展示解锁的精选位数量`)
  assert.ok(text.includes("payBenefitMaxPrice: '解锁标价 {price} 积分以内的付费技能'") && text.includes("payBenefitAllPrice: '解锁任意标价的付费技能'"), `${label}: 付费技能权益文案应为解锁付费技能`)
}
assert.ok(!skillhubSource.includes('payFeaturedRuleTitle') && !skillhubSource.includes('dsh-skillhub-member-featured-rule'), '开通会员弹窗不展示精选位规则卡片')
const featuredSource = source.slice(source.indexOf('function createFeaturedModule'))
assert.ok(featuredSource.includes('window.__ModuleLoader__.load('), '应是 module loader 形态')
assert.ok(featuredSource.includes("id: 'dsh-featured'"), '模块 id 应为 dsh-featured')
assert.ok(!featuredSource.includes("name: 'plugins.tab'"), '不应再注册官方插件页 tab')
assert.ok(!featuredSource.includes('profile/plugins'), '不应恢复旧的 profile/plugins 申请入口')
assert.ok(featuredSource.includes('申请收录'), '社区精选页应提供公开的申请收录文案')
assert.ok(featuredSource.includes('function PluginApplyDialog'), '应包含公开的申请收录弹窗')
assert.ok(featuredSource.includes('const APPLY_SELECT_CHEVRON'), '申请收录弹窗的下拉箭头常量应在社区精选模块内定义')
assert.ok(!/\bSELECT_CHEVRON\b/.test(featuredSource), '社区精选模块不得引用技能市场模块作用域内的 SELECT_CHEVRON')
assert.ok(featuredSource.includes("const APPLICATION_ROUTE = '/dsh-featured/plugin-applications'"), '申请收录走宿主公开代理路由')
assert.ok(!featuredSource.includes('applyBtn'), '申请收录入口不复用旧的 applyBtn 样式')
assert.ok(featuredSource.includes('requestJson(APPLICATION_ROUTE') && featuredSource.includes("method: 'POST'") && featuredSource.includes("JSON.stringify({ name, categoryId: form.categoryId })"), '申请弹窗应只提交 npm 包名与分类')
assert.ok(featuredSource.includes("alreadyFeatured") && featuredSource.includes("pendingApplication"), '申请弹窗应提示已收录或待审核的重复状态')
assert.ok(!featuredSource.includes('__DSH_FEATURED_ENTRY__'), '不应再维护旧内联让位通道')
// 性能回归：分页/前端缓存、README 截图懒加载、滚动加载更多、安装只做局部更新。
assert.ok(featuredSource.includes('const PAGE_SIZE = 24'), '每页 24 条')
assert.ok(featuredSource.includes('pageCacheKey') && featuredSource.includes('CLIENT_CACHE_TTL_MS'), '应有前端分页缓存')
assert.ok(featuredSource.includes('fetchCatalogPage(query, activeCat, nextPage'), '加载更多走服务端分页')
assert.ok(featuredSource.includes('IntersectionObserver') && featuredSource.includes("loading: 'lazy'"), 'README 截图应视口懒加载')
assert.ok(featuredSource.includes('readmeShotsCache') && featuredSource.includes('readmeShotsInflight'), 'README 解析结果/并发请求复用')
assert.ok(featuredSource.includes('loadingMoreRef'), '滚动翻页应有并发防重')
assert.ok(featuredSource.includes('prev.entries.concat(appended)'), '下一页应追加而不是整表刷新')
assert.ok(featuredSource.includes('onInstalled') && featuredSource.includes('overridesRef'), '安装成功后仅局部更新已安装状态')
assert.ok(featuredSource.includes("className: 'dsh-skillhub dsh-skillhub--fill'") && featuredSource.includes("className: 'dsh-skillhub-scroll'"), '精选插件应复用技能市场的填充布局与独立滚动容器')
assert.ok(source.includes('.dsh-skillhub-rail::-webkit-scrollbar{display:none}') && source.includes('scroll-padding-left:2px') && featuredSource.includes('item.offsetLeft'), '最近收录横向栏应隐藏滚动条、对齐内边距并按卡片 offsetLeft 精确翻页')
assert.ok(!featuredSource.includes('FEATURED_CONTENT_TABS') && !featuredSource.includes('tabPlugins'), '当前没有其他精选内容，不应保留页面 Tab')
assert.ok(featuredSource.includes("pageSubtitle: '发现优质 DSH 插件与社区内容'") && !featuredSource.includes('pageSubtitle: \'SkillPie'), '页面头部应显示不含品牌的社区精选副标题')
assert.ok(featuredSource.includes("className: 'dsh-skillhub-cards'"), '插件卡片应使用与技能市场一致的栅格容器')
// 精选插件「最近收录」横向栏:推广位不进横向栏,留在「精选插件」主列表并加「精选」标签。
assert.ok(featuredSource.includes('const FEATURED_RAIL_TICK_MS = 5000') && featuredSource.includes('function featuredRailMetrics') && featuredSource.includes('function featuredRailPageOffset'), '精选插件最近收录栏应支持自动翻页与分屏定位')
assert.ok(featuredSource.includes('function FeaturedLatestRail(') && featuredSource.includes("key: 'latest-rail'") && featuredSource.includes('entries: state.rail'), '默认视图应渲染精选插件最近收录横向栏')
assert.ok(featuredSource.includes("latestTitle: '最近收录'") && featuredSource.includes("latestTitle: 'Recently added'") && featuredSource.includes("railPrev: '向左翻'") && featuredSource.includes("railNext: '向右翻'"), '精选插件最近收录栏应有中英文案')
assert.ok(featuredSource.includes('rail: Array.isArray(body.data.rail)') && featuredSource.includes("'isPromoted', 'isFeatured'") && featuredSource.includes('dsh-skillhub-card dsh-skillhub-plugin-card dsh-skillhub-rail-card'), '推广位标记与最近收录栏数据应透传到卡片')
assert.ok(featuredSource.includes("className: props.className || 'dsh-skillhub-card dsh-skillhub-plugin-card'"), 'FeaturedCard 应支持横向栏复用')
assert.ok(featuredSource.includes("e.isPromoted === true") && featuredSource.includes("className: 'dsh-skillhub-tag dsh-skillhub-tag-feature'") && featuredSource.includes("featuredBadge: '精选'") && featuredSource.includes("featuredBadge: 'Featured'"), '推广位插件应在精选插件卡片元信息行显示「精选」标签')
assert.ok(!featuredSource.includes('function computeMasonryLayout') && !featuredSource.includes('useMasonryEffect'), '插件卡片不再使用绝对定位瀑布流')
assert.ok(!featuredSource.includes("columns: '300px'"), '插件列表不应使用 CSS 多列布局')
assert.ok(featuredSource.includes('function fmtCategoryCount'), '分类计数应支持 K/M 缩写')
assert.ok(featuredSource.includes('function parsePluginVersion') && featuredSource.includes('function hasPluginUpdate'), '已安装插件是否可更新按站点版本与已安装版本判定')
const versionHelpers = new Function(featuredSource.slice(featuredSource.indexOf('function parsePluginVersion'), featuredSource.indexOf('function shotCandidates')) + '; return { comparePluginVersions, hasPluginUpdate }')()
assert.equal(versionHelpers.comparePluginVersions('1.2.0', '1.1.9') > 0, true, '1.2.0 比 1.1.9 新')
assert.equal(versionHelpers.comparePluginVersions('1.0.0', '1.0.0'), 0, '同版本相等')
assert.equal(versionHelpers.comparePluginVersions('1.0.0', '1.0.1') > 0, false, '旧版本不算更新')
assert.equal(versionHelpers.comparePluginVersions('2.0.1-alpha.1', '2.0.0') > 0, true, '预发布版本比上一正式版新')
assert.equal(versionHelpers.comparePluginVersions('2.0.1', '2.0.1-alpha.1') > 0, true, '正式版高于预发布版')
assert.equal(versionHelpers.hasPluginUpdate({ version: '1.2.0' }, '1.1.0', true), true, '宿主标记可更新且站点版本更新才显示更新')
assert.equal(versionHelpers.hasPluginUpdate({ version: '1.2.0' }, '1.1.0', false), false, '宿主未标记 updatable 不显示更新')
assert.equal(versionHelpers.hasPluginUpdate({ version: '1.1.0' }, '1.2.0', true), false, '已装版本不低于站点版本不显示更新')
const dateFormatter = new Function(source.slice(source.indexOf('const DATE ='), source.indexOf('const SIZE =')) + '; return DATE')()
const skillhubDateFormatter = new Function(skillhubSource.slice(skillhubSource.indexOf('const DATE ='), skillhubSource.indexOf('const SIZE =')) + '; return DATE')()
const featureDateFormatter = new Function(featuredSource.slice(featuredSource.indexOf('function FeatureDate'), featuredSource.indexOf('function FeaturedModalAuthor')) + '; return FeatureDate')()
const dateSample = new Date(2026, 11, 28, 12, 0, 0).getTime()
assert.equal(dateFormatter(dateSample), '2026/12/28', '技能更新日期统一 yyyy/MM/dd')
assert.equal(skillhubDateFormatter(dateSample), '2026/12/28', '技能源文件日期同步为 yyyy/MM/dd')
assert.equal(featureDateFormatter(dateSample), '2026/12/28', '插件更新日期统一 yyyy/MM/dd')
assert.equal(featureDateFormatter(new Date(2026, 11, 28, 12, 0, 0).toISOString()), '2026/12/28', 'ISO 格式的插件更新日期统一 yyyy/MM/dd')
assert.equal(featureDateFormatter(Math.floor(dateSample / 1000)), '2026/12/28', '秒级时间戳同样格式化为 yyyy/MM/dd')
assert.equal(dateFormatter(0), '', '无效技能日期返回空')
assert.equal(featureDateFormatter(''), '', '空插件更新日期返回空')
assert.ok(!source.includes("toLocaleDateString(undefined, { year: 'numeric'") && !skillhubSource.includes("toLocaleDateString(undefined, { year: 'numeric'"), '更新日期不再使用本地化长格式')
assert.ok(featuredSource.includes('pluginCount'), '分类胶囊应显示站点返回的分类计数')
assert.ok(featuredSource.includes("'aria-pressed'") && featuredSource.includes('dsh-skillhub-chip dsh-skillhub-chip-all') && featuredSource.includes('dsh-skillhub-category-scroll'), '分类胶囊应复用技能市场的选中态与横向滚动')
assert.ok(featuredSource.includes('ref: scrollRef') && featuredSource.includes('root: rootEl'), '滚动翻页应观察独立内容滚动区')
assert.ok(featuredSource.includes("if (tag === 'br' || tag === 'hr')"), 'README 中的 br/hr 空元素不得传 children（React #137）')
// 筛选下拉：移除搜索行总数，保留与宿主查询参数对应的排序/方向/时间分组。
assert.ok(!featuredSource.includes("t('count')(state.total)"), '搜索行右侧不再显示插件总数')
assert.ok(!featuredSource.includes('count:'), '不再保留旧计数文案')
assert.ok(featuredSource.includes('const FILTER_SORTS') && featuredSource.includes('const FILTER_ORDERS') && featuredSource.includes('const FILTER_RANGES'), '筛选下拉应有三组选项')
assert.ok(featuredSource.includes("filterSortBy: '排序字段'") && featuredSource.includes("filterDirection: '排序方向'") && featuredSource.includes("filterRange: '收录时间范围'"), '筛选分组文案')
assert.ok(featuredSource.includes("'aria-haspopup': 'menu'") && featuredSource.includes("role: 'menuitemradio'"), '筛选按钮与选项应可访问')
assert.ok(featuredSource.includes('...&sort=') || featuredSource.includes("'&sort='"), '筛选条件应随宿主查询参数传递')
assert.ok(featuredSource.includes('pageCacheKey') && featuredSource.includes('f.sort'), '分页缓存键应区分筛选条件')
// 搜索框与筛选下拉复用技能市场工具条类名；搜索框右侧提供刷新按钮并绕过前台/宿主缓存。
assert.ok(featuredSource.includes("className: 'dsh-skillhub-toolbar dsh-skillhub-market-toolbar'") && featuredSource.includes("className: 'dsh-skillhub-searchbox'") && featuredSource.includes("className: 'dsh-skillhub-search'"), '工具条应复用技能市场样式')
assert.ok(featuredSource.includes('搜索插件名称、简介、作者或标签…') && featuredSource.includes('Search by name, description, author or tag…'), '精选插件搜索提示应包含作者')
assert.ok(source.includes('搜索技能名称、简介或作者…') && source.includes('搜索插件名称、简介或作者…') && source.includes('Search by name, description or author…'), '精选插件/精选技能搜索提示应包含作者')
assert.ok(featuredSource.includes('dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-icon'), '刷新按钮应与技能市场同款')
assert.ok(featuredSource.includes("key: 'refresh'") && featuredSource.includes("'aria-label': t('refresh')"), '搜索框右侧应有可访问的刷新按钮')
assert.ok(featuredSource.includes('refreshControl,\n        filterControl,\n        applyControl))'), '刷新按钮、筛选下拉与申请收录入口应依次位于搜索框右侧')
// 「精选插件 / 精选技能」板块标题行不再重复放刷新按钮，刷新只在搜索框右侧保留一个。
assert.ok(!featuredSource.includes("t('featuredPluginsRefresh')"), '精选插件标题行不应再渲染重复的刷新按钮')
assert.ok(!source.includes("T('featuredPluginRefresh')") && !source.includes("T('featuredRefresh')"), '精选技能/插件标题行不应再渲染重复的刷新按钮')
assert.ok(!skillhubSource.includes("T('featuredPluginRefresh')") && !skillhubSource.includes("T('featuredRefresh')"), '轻量客户端标题行不应再渲染重复的刷新按钮')
assert.ok(featuredSource.includes("if (force) url += '&refresh=1'") && featuredSource.includes('pageCache.clear()'), '刷新应清空客户端缓存并要求宿主强制回源')
// 两个 Tab 的搜索框右侧控件统一与 32px 搜索框同高；精选技能页的筛选入口合并排序与价格，分类行不再保留排序。
assert.equal(source.split("className: 'dsh-skillhub-toolbar dsh-skillhub-market-toolbar'").length - 1, 2, '精选插件与精选技能工具条都应带同高修饰类')
assert.ok(source.includes('.dsh-skillhub-market-toolbar .dsh-skillhub-button{height:32px') && source.includes('.dsh-skillhub-market-toolbar .dsh-skillhub-button.dsh-skillhub-button-icon{width:32px'), '工具条右侧控件应与 32px 搜索框同高')
assert.ok(source.includes('const skillFilterControl') && source.includes("'aria-haspopup': 'menu'") && source.includes("role: 'menuitemradio'"), '精选技能页应有可访问的筛选入口')
assert.ok(source.includes("skillFilterGroup('sort', 'sortLabel', 'sort', SORTS, sort, setSort)") && source.includes("skillFilterGroup('filter', 'filterLabel', 'filter', FILTERS, filter, setFilter)"), '精选技能筛选应包含排序与价格两组')
assert.ok(!source.includes('const sortBox =') && !source.includes('dsh-skillhub-categories-end'), '精选技能分类行右侧不再保留排序下拉')
assert.ok(source.includes("const marketVisible = view.mode === 'market' && activeTab === 'skills'"), '精选技能分页观察器应随 Tab 可见性重挂,首次切到该 Tab 即生效')

for (const [label, text] of [['lib/client.js', source], ['lib/skillhub/client.js', skillhubSource]]) {
  assert.ok(text.includes('const LATEST_PAGE = 18'), `${label}: 精选技能最近收录应扩到 18 张`)
  assert.ok(text.includes('const PLUGIN_LATEST_PAGE = 9'), `${label}: 精选插件最近收录应保持 9 张`)
  assert.ok(text.includes('parsed.v !== 2') && text.includes('{ v: 2, at: Date.now(), items, installed: excluded }'), `${label}: 最近收录缓存版本应升级,旧 9 条缓存不再命中`)
  assert.ok(text.includes("api('list', { sort: 'latest', limit: LATEST_FETCH, exclude: excluded })") && text.includes('slice(0, LATEST_PAGE)'), `${label}: 技能最近收录按 18 张切片`)
  assert.ok(text.includes("api('plugins', { sort: 'latest', limit: PLUGIN_LATEST_FETCH })") && text.includes('slice(0, PLUGIN_LATEST_PAGE)'), `${label}: 插件最近收录仍按 9 张切片`)
}

let face = null
const sandbox = {
  __ModuleLoader__: { load(options) { face = options.factory(makeRequire()) } },
}
function makeRequire() {
  return (id) => {
    if (id === 'react') {
      return {
        createElement: (type, props, ...kids) => ({ type, props, kids }),
        useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
        useEffect: () => {}, useLayoutEffect: () => {}, useMemo: (fn) => fn(), useRef: () => ({ current: null }), memo: (c) => c,
      }
    }
    if (id === 'react-dom') return { createPortal: (node) => node }
    throw new Error('unexpected require: ' + id)
  }
}
const fn = new Function('window', 'require', 'document', 'fetch', source)
const storage = new Map()
const trackCalls = []
const pageWindow = {
  __ModuleLoader__: sandbox.__ModuleLoader__,
  localStorage: {
    getItem(key) { return storage.has(key) ? storage.get(key) : null },
    setItem(key, value) { storage.set(key, String(value)) },
  },
}
const fakeFetch = async (url, options) => {
  trackCalls.push({ url, options })
  return { ok: true, json: async () => ({ ok: true }) }
}
fn(pageWindow, makeRequire(), { getElementById() { return null }, createElement() { return {} }, head: { appendChild() {} } }, fakeFetch)
assert.ok(face)
assert.equal(face.name, 'dsh-featured')
assert.deepEqual(face.inject, ['slots', 'locale', 'remote', 'remote.pluginManager'])
assert.ok(face.inject.every((name) => !String(name).startsWith('remote:')), 'remote 子服务 inject 必须使用点号写法（remote.pluginManager），不能用冒号')
assert.equal(typeof face.apply, 'function')

const registered = []
let installCalls = []
let disposeCount = 0
let dict = {}
const ctx = {
  effect(fn2) { fn2(); return () => { disposeCount += 1 } },
  locale: { register(ns, value) { dict = value; return () => {} }, bind() { return (key) => (dict.zh && dict.zh[key]) || (dict.en && dict.en[key]) || key } },
  slots: { inject(key, cb) { return cb() }, register(spec, component) { registered.push({ spec, component }); return () => {} } },
  remote: {
    pluginManager: {
      async listBundles() { return { ok: true, value: [] } },
      async installBundle(spec, options) { installCalls.push({ spec, options }); return { ok: true, value: { application: 'applied', changed: true } } },
    },
  },
}
face.apply(ctx)
const sidebar = registered.find((r) => r.spec.name === 'sidebar.panellist')
const main = registered.find((r) => r.spec.name === 'main')
assert.ok(sidebar && main, '应注册侧栏入口与主面板')
assert.equal(sidebar.spec.id, main.spec.key)
assert.equal(sidebar.spec.order, 0.01)
assert.equal(sidebar.spec.label(), '社区精选')
assert.equal(typeof sidebar.component, 'function', '侧栏图标组件必须作为 register 第二参传入')
const glyph = sidebar.component({ size: 18, active: false })
assert.equal(glyph.type, 'svg')
const glyphText = JSON.stringify(glyph)
assert.ok(glyphText.includes('aria-hidden') && glyphText.includes('linearGradient') && glyphText.includes('animateTransform'), '菜单图标应为彩色渐变动态图标')
assert.ok(glyphText.includes('dsh-featured-glyph-grad') && glyphText.includes('#4F7CFF') && glyphText.includes('#FFD166'), '菜单图标应使用独立渐变与金色点缀')
assert.ok(glyphText.includes('"type":"rotate"') && glyphText.includes('"from":"0 12 12"') && glyphText.includes('"to":"360 12 12"'), '渐变应绕中心旋转，而不是横向平移')
assert.ok(!glyphText.includes('"type":"translate"'), '渐变不应再使用从左到右的平移动画')
assert.equal(glyph.props.width, 18, '菜单图标按传入尺寸渲染')
assert.ok(glyphText.includes('"fill":"none"'), '菜单图标应为描边样式，不使用实心填充')
const activeGlyph = sidebar.component({ size: 16, active: true })
assert.equal(activeGlyph.props.width, 16, '宿主传入 16px 时按 16px 渲染，与之前静态图标尺寸一致')
assert.ok(JSON.stringify(activeGlyph).includes('"strokeWidth":2.2'), '选中态描边加粗')
const previousMatchMedia = pageWindow.matchMedia
pageWindow.matchMedia = () => ({ matches: true })
const reducedGlyphText = JSON.stringify(sidebar.component({ size: 18, active: false }))
if (previousMatchMedia === undefined) delete pageWindow.matchMedia
else pageWindow.matchMedia = previousMatchMedia
assert.ok(reducedGlyphText.includes('linearGradient') && !reducedGlyphText.includes('animateTransform') && !reducedGlyphText.includes('"type":"animate"'), '减少动态效果时保留彩色渐变但停止动画')

// 主面板统一由技能市场页面(原技能派)承载：顶部两个 Tab「精选插件 / 精选技能」，
// 默认显示精选插件(原社区精选内容区)。
assert.ok(source.includes("topTabPlugins: '精选插件'") && source.includes("topTabSkills: '精选技能'"), '顶部应有精选插件/精选技能两个 Tab 文案')
assert.ok(source.includes("const [activeTab, setActiveTab] = useState('plugins')"), '默认 Tab 应为精选插件')
const page = main.component({})
assert.equal(typeof page.type, 'function')
assert.equal(typeof page.props.pluginsTab, 'function', '统一页面应注入精选插件 Tab 组件')
assert.equal(typeof page.props.install, 'function')
assert.equal(typeof page.props.update, 'function')
const pluginsTab = page.props.pluginsTab({})
assert.equal(typeof pluginsTab.type, 'function', '精选插件 Tab 应渲染原 FeaturedSection')
const section = pluginsTab
assert.equal(typeof section.props.install, 'function')
// 页面直接渲染 FeaturedSection 并注入 install；调用 install 必须经过 remote.pluginManager。
const value = await section.props.install({ spec: 'dsh-demo@1.0.0', pkg: 'dsh-demo', version: '1.0.0' })
assert.equal(value.application, 'applied')
assert.equal(installCalls.length, 1)
assert.equal(installCalls[0].spec, 'dsh-demo@1.0.0')
assert.equal(installCalls[0].options.enabled, true)
assert.ok(installCalls[0].options.requestId.startsWith('dsh-featured-'))
assert.equal(trackCalls.length, 0, '未保存推广 AppKey 时不上报归因')

// 集成方安装时写入 AppKey 后，安装插件成功必须向宿主归因路由上报插件包名与版本。
storage.set('dsh-featured.promoterAppKey', 'sk_' + 'a'.repeat(64))
const value2 = await section.props.install({ spec: 'dsh-demo@1.0.0', pkg: 'dsh-demo', version: '1.0.0' })
assert.equal(value2.application, 'applied')
assert.equal(trackCalls.length, 1)
assert.equal(trackCalls[0].url, '/dsh-featured/track-install')
assert.equal(trackCalls[0].options.method, 'POST')
assert.deepEqual(JSON.parse(trackCalls[0].options.body), {
  appKey: 'sk_' + 'a'.repeat(64),
  plugin: 'dsh-demo',
  version: '1.0.0',
})

// 已安装且站点有新版本：走 updateBundle，不重复上报 CPA 推广归因。
const updateCalls = []
ctx.remote.pluginManager.updateBundle = async (name, version, options) => {
  updateCalls.push({ name, version, options })
  return { ok: true, value: { from: '1.0.0', to: version, step: 'install', result: { application: 'applied', changed: true, version } } }
}
const updated = await section.props.update({ pkg: 'dsh-demo', version: '1.2.0' })
assert.equal(updated.application, 'applied')
assert.equal(updateCalls.length, 1)
assert.equal(updateCalls[0].name, 'dsh-demo')
assert.equal(updateCalls[0].version, '1.2.0')
assert.equal(typeof updateCalls[0].options.requestId, 'string')
assert.ok(updateCalls[0].options.requestId.startsWith('dsh-featured-'))
assert.equal(trackCalls.length, 1, '更新不触发安装 CPA 归因')

// 更新失败结果：抛出宿主诊断信息供卡片展示。
ctx.remote.pluginManager.updateBundle = async () => ({
  ok: true,
  value: { from: '1.0.0', to: '1.2.0', step: 'check', result: { application: 'failed', changed: false, stage: 'install', target: 'dsh-demo', error: { code: 'incompatible-version', diagnostic: 'not compatible' } } },
})
await assert.rejects(() => section.props.update({ pkg: 'dsh-demo', version: '1.2.0' }), /not compatible/)

// 更新触发宿主重载/relay 重连导致 502：连接恢复后回查已落盘的新版本，按成功处理。
ctx.remote.pluginManager.updateBundle = async () => { throw new Error('transport failure for /api/pluginManager/updateBundle: HTTP 502') }
ctx.remote.pluginManager.listBundles = async () => ({ ok: true, value: [{ name: 'dsh-demo', installed: true, enabled: true, version: '1.2.0' }] })
const recoveredUpdate = await section.props.update({ pkg: 'dsh-demo', version: '1.2.0' })
assert.equal(recoveredUpdate.application, 'applied')
assert.equal(recoveredUpdate.recovered, true)
assert.equal(recoveredUpdate.version, '1.2.0')
assert.equal(trackCalls.length, 1, '更新恢复成功也不触发安装 CPA 归因')

// 宿主插件管理器缺少 updateBundle 时给出明确错误。
const savedUpdate = ctx.remote.pluginManager.updateBundle
delete ctx.remote.pluginManager.updateBundle
await assert.rejects(() => section.props.update({ pkg: 'dsh-demo', version: '1.2.0' }), /插件管理器不可用，无法更新/)
ctx.remote.pluginManager.updateBundle = savedUpdate

// 失败结果必须抛错，供卡片展示「安装失败」。
ctx.remote.pluginManager.installBundle = async () => ({ ok: true, value: { application: 'failed', error: { message: 'boom' } } })
await assert.rejects(() => section.props.install({ spec: 'x' }), /boom/)

// 安装触发宿主重载/relay 重连时响应可能丢失成 502；连接恢复后回查确认已安装，应按成功处理。
let installedAfterReload = false
const listRequests = []
ctx.remote.pluginManager.installBundle = async () => { installedAfterReload = true; throw new Error('transport failure for /api/pluginManager/installBundle: HTTP 502') }
ctx.remote.pluginManager.listBundles = async function (request) {
  if (arguments.length !== 1) throw new Error(`client api: pluginManager/listBundles expected 1 argument(s), got ${arguments.length}`)
  listRequests.push(request)
  return { ok: true, value: installedAfterReload ? [{ name: 'dsh-demo2', installed: true, enabled: true, version: '2.0.0' }] : [] }
}
const recovered = await section.props.install({ spec: 'dsh-demo2@2.0.0', pkg: 'dsh-demo2', version: '2.0.0' })
assert.equal(recovered.application, 'applied')
assert.equal(recovered.recovered, true)
assert.equal(recovered.version, '2.0.0')
assert.ok(listRequests.length > 0 && listRequests.every((request) => request && typeof request === 'object' && !Array.isArray(request)), '宿主 0.4 远程 listBundles 需要传入请求参数对象')

// 误点已安装卡片时宿主返回 already-installed：目标版本已启用则视为成功。
ctx.remote.pluginManager.installBundle = async () => ({ ok: true, value: { application: 'failed', error: { code: 'already-installed' } } })
ctx.remote.pluginManager.listBundles = async () => ({ ok: true, value: [{ name: 'dsh-demo4', installed: true, enabled: true, version: '4.0.0' }] })
const already = await section.props.install({ spec: 'dsh-demo4@4.0.0', pkg: 'dsh-demo4', version: '4.0.0' })
assert.equal(already.application, 'applied')
assert.equal(already.recovered, true)
assert.equal(already.version, '4.0.0')

// 服务器报告安装失败（而非传输中断）时不能靠回查状态掩盖错误。
ctx.remote.pluginManager.installBundle = async () => ({ ok: true, value: { application: 'failed', error: { message: 'still boom' } } })
ctx.remote.pluginManager.listBundles = async () => ({ ok: true, value: [{ name: 'dsh-demo3', installed: true, enabled: true, version: '3.0.0' }] })
await assert.rejects(() => section.props.install({ spec: 'dsh-demo3@3.0.0', pkg: 'dsh-demo3', version: '3.0.0' }), /still boom/)
// 详情弹窗必须同样提供安装入口，并在安装后复用列表的已安装状态。
assert.ok(source.includes('onClick: onInstall'), 'detail modal renders an install button')
assert.ok(source.includes('done || (installed && !canUpdate)'), 'detail modal switches to installed state')
assert.ok(source.includes('const canUpdate = installed && hasPluginUpdate(e, props.installedVersion, props.updatable === true)'), 'detail modal and card determine update availability from installed version + host updatable flag')
assert.ok(source.includes('t(canUpdate ? \'update\' : \'install\')') && source.includes('t(canUpdate ? \'updating\' : \'installing\')'), 'buttons show 更新/更新中 for updatable plugins and 安装/安装中 otherwise')
assert.ok(source.includes("canUpdate ? update : install"), 'click routes to update when an update is available')
assert.ok(source.includes("updateFailed") && source.includes("updateUnavailable"), 'update failure and unavailable messages exist')
assert.ok(source.includes('updatable: data.updatable || {}') && source.includes('updatable: Object.assign({}, prev.updatable, { [entry.package]: false })'), 'list state carries updatable flags and clears them after update success')
assert.ok(source.includes("installedVersion: state.installed[e.package] || ''"), 'cards receive installed version for update comparison')
assert.ok(featuredSource.includes("className: 'dsh-skillhub-dialog dsh-skillhub-plugin-dialog'") && featuredSource.includes("role: 'dialog'") && featuredSource.includes("'aria-modal': 'true'") && featuredSource.includes('aria-labelledby'), 'detail modal uses the shared accessible plugin dialog shell')
assert.ok(featuredSource.includes("className: 'dsh-skillhub-skill-head-meta'") && featuredSource.includes("className: 'dsh-skillhub-skill-author-side'") && featuredSource.includes('dsh-skillhub-fact-pill'), 'detail modal follows the skill detail meta bar and fact pills')
assert.ok(featuredSource.includes('FeatureDate') && featuredSource.includes("t('descriptionTitle')") && featuredSource.includes("t('readmeTitle')"), 'detail modal shows description/readme sections and formatted update date')
assert.ok(featuredSource.includes("'ownerDisplayName', 'ownerAvatarUrl'") && featuredSource.includes("'readme', 'createdAt', 'updatedAt'"), 'featured entry normalization keeps author avatar/name and updatedAt')
assert.ok(featuredSource.includes('FEATURED_PLUGIN_DETAIL_FALLBACK') && featuredSource.includes("'dsh-skillhub-plugin-detail-icon'"), 'detail modal uses the shared 32px plugin icon with fallback')
const footStart = featuredSource.indexOf("className: 'dsh-skillhub-dialog-foot'")
const closeIdx = featuredSource.indexOf("onClick: onClose }, t('close'))", footStart)
const spacerIdx = featuredSource.indexOf("className: 'dsh-skillhub-spacer'", footStart)
const actionIdx = featuredSource.indexOf('onClick: onInstall, disabled: busy', footStart)
assert.ok(footStart >= 0 && closeIdx > footStart && closeIdx < spacerIdx && spacerIdx < actionIdx, 'detail modal footer has close on the left and install on the right')
assert.ok(source.includes('install, update, installed: !!state.installed[detail.package]'), 'detail modal receives install/update handlers and installed state')

// 站内信：头像菜单「消息列表」在「进入官网」上方，点击打开弹窗；弹窗走宿主代理调 SkillPie 接口。
const skillpieSource = source.slice(0, source.indexOf('function createFeaturedModule'))
assert.ok(skillpieSource.includes('function NotificationsDialog({ onClose })'), '应包含站内信弹窗组件')
assert.ok(skillpieSource.includes("className: 'dsh-skillhub-dialog dsh-skillhub-notif-dialog'") && skillpieSource.includes("role: 'dialog'"), '站内信应使用对话框')
assert.ok(skillpieSource.includes('.dsh-skillhub-notif-dialog{'), '站内信弹窗样式应存在')
const messageMenuPos = skillpieSource.indexOf("T('messageList')")
const siteMenuPos = skillpieSource.indexOf("onOpenSite() } }, T('enterSite'))")
assert.ok(messageMenuPos > 0 && siteMenuPos > messageMenuPos, '「消息列表」应位于「进入官网」之前')
assert.ok(skillpieSource.includes('dsh-skillhub-menu-item-count'), '消息列表右侧应显示未读数')
assert.ok(skillpieSource.includes('(${count(unreadCount)})'), '未读数应以 (X) 形式展示')
assert.ok(skillpieSource.includes("api('notifications-unread-count')"), '未读数走宿主通知计数接口')
assert.ok(skillpieSource.includes('unreadCount: unreadNotifications'), '头像菜单应拿到未读数')
assert.ok(skillpieSource.includes('const [notificationsOpen, setNotificationsOpen] = useState(false)'), '页面应持有站内信弹窗开关')
assert.ok(skillpieSource.includes('onOpenNotifications: () => { refreshUnreadNotifications(); setNotificationsOpen(true) }'), '头像菜单应能打开站内信弹窗')
assert.ok(skillpieSource.includes("h(NotificationsDialog, { key: 'notifications'"), '页面应渲染站内信弹窗')
assert.ok(skillpieSource.includes("api('notifications', { page: targetPage, unreadOnly })"), '列表走宿主通知接口')
assert.ok(skillpieSource.includes("api('notifications-read', { id: item.id })"), '点击未读标记已读')
assert.ok(skillpieSource.includes("api('notifications-read-all')"), '支持全部已读')
for (const key of ['messageList', 'notificationTitle', 'notificationUnreadCount', 'notificationAllRead', 'notificationTabAll', 'notificationTabUnread', 'notificationMarkAll', 'notificationMarkingAll', 'notificationLoadFailed', 'notificationActionFailed', 'notificationEmptyAll', 'notificationEmptyUnread', 'notificationUntitled', 'notificationLoadMore', 'notificationOpen', 'backToList']) {
  assert.ok(skillpieSource.includes(`      ${key}: `), `站内信文案键 ${key} 应存在`)
}

// 社区精选自更新：进入页面异步检查 npm，有新版本且可更新时自动更新并刷新；失败才保留手动重试按钮。
assert.ok(skillpieSource.includes("api('self-update-check')"), '社区精选页挂载时应检查 npm 新版本')
assert.ok(skillpieSource.includes("if (!(data && data.hasUpdate === true && data.updatable === true))"), '仅当 npm 有新版本且当前安装可更新时才自动更新')
assert.ok(skillpieSource.includes('await updateSelf({ auto: true, version: info.latestVersion })'), '检测到新版本后自动触发宿主自更新，无需用户点击')
assert.ok(skillpieSource.includes("api('self-update')"), '自更新走宿主自更新动作')
assert.ok(skillpieSource.includes('selfUpdateAutoRef'), '自动更新应有防重复触发标记')
assert.ok(skillpieSource.includes('readSelfUpdateAttempt') && skillpieSource.includes('writeSelfUpdateAttempt') && skillpieSource.includes("const STORAGE_SELF_UPDATE = 'dsh-featured.self-update'"), '自更新尝试状态应记入 sessionStorage，避免失败后反复自动重试')
assert.ok(skillpieSource.includes("result.application === 'restart-required'"), '宿主需要重启时单独处理，不能当作已生效直接刷新')
assert.ok(skillpieSource.includes('setTimeout(reloadPage, 800)'), '自动更新成功后自动刷新页面以加载新 client bundle')
assert.ok(skillpieSource.includes('window.location.reload'), '刷新使用页面 reload')
assert.ok(skillpieSource.includes('selfUpdateRestartPending') && skillpieSource.includes('selfUpdateRestart'), '重启生效场景应给出明确提示')
assert.ok(skillpieSource.includes('setSelfUpdate(info)'), '自动更新失败时才保留手动重试按钮状态')
assert.ok(skillpieSource.includes('selfUpdate\n          ? h(SelfUpdateButton'), '有可重试更新时用更新按钮替换 Star 按钮')
assert.ok(skillpieSource.includes("if (selfUpdate) accountChildren.push(h(SelfUpdateButton"), '未登录时也在登录按钮前展示更新重试按钮')
assert.ok(skillpieSource.includes('.dsh-skillhub-star-btn.dsh-skillhub-self-update-btn{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary-foreground)}'), '更新按钮使用主色黑底与前景色文字')
assert.ok(skillpieSource.includes("disabled: busy") && skillpieSource.includes("busy ? T('pluginUpdating') : T('pluginUpdate')"), '更新中按钮禁用并显示进行中文案')
for (const key of ['selfUpdateAutoStart', 'selfUpdateAutoDone', 'selfUpdateDone', 'selfUpdateRestart', 'selfUpdateRestartPending']) {
  assert.ok(skillpieSource.includes(`      ${key}: `), `自更新文案键 ${key} 应存在`)
}
console.log('dsh-featured client smoke: ok')
