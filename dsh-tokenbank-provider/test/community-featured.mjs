// community-featured inline client smoke test.
import assert from 'node:assert/strict'
import fs from 'node:fs'
const source = fs.readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
const startMarker = '// >>> community-featured lightweight integration (integrate-skillpie-index)'
const endMarker = '// <<< community-featured lightweight integration (integrate-skillpie-index)'
const start = source.indexOf(startMarker)
const end = source.indexOf(endMarker, start) + endMarker.length
if (start < 0 || end < start + startMarker.length) throw new Error('inline helper block not found')
let block = source.slice(start, end).split('\n').map((line) => (line.startsWith('    ') ? line.slice(4) : line)).join('\n')
block = block.replace('function integrateCommunityFeatured', 'export function integrateCommunityFeatured')
const { integrateCommunityFeatured } = await import('data:text/javascript;base64,' + Buffer.from(block).toString('base64'))

const ENTRY = 'community-featured-install'
const APP_KEY = 'sk_' + 'a'.repeat(64)
const PROMOTER_KEY = 'dsh-featured.promoterAppKey'
if (typeof globalThis.window === 'undefined' || !globalThis.window.localStorage) {
  const store = new Map()
  globalThis.window = Object.assign(globalThis.window || {}, {
    localStorage: {
      getItem(key) { return store.has(key) ? store.get(key) : null },
      setItem(key, value) { store.set(key, String(value)) },
      removeItem(key) { store.delete(key) },
    },
  })
}

function makeReact() {
  return {
    createElement(tag, props, ...children) {
      return { tag, props: props || {}, children: children.flat().filter((c) => c !== null && c !== undefined && c !== false) }
    },
    useState(initial) {
      const ctx = makeReact.current
      const i = ctx.index++
      if (!(i in ctx.hooks)) ctx.hooks[i] = initial
      const set = (value) => { ctx.hooks[i] = typeof value === 'function' ? value(ctx.hooks[i]) : value }
      return [ctx.hooks[i], set]
    },
    useEffect(fn) {
      makeReact.current.effects.push(fn)
    },
  }
}
function render(component, props) {
  const ctx = { hooks: component.__hooks || (component.__hooks = []), index: 0, effects: [] }
  makeReact.current = ctx
  const out = component(props || {})
  return { out, effects: ctx.effects }
}

function makeEnv({ bundles = [], installResult, layout = true, inspect = true, latestVersion = '0.3.0', inspectFailOfficial = false, listBundles, inspectWrapped = true } = {}) {
  const calls = { installs: [], inspects: [], panels: [], lists: 0, listArgs: [], locale: [] }
  try { window.localStorage.removeItem(PROMOTER_KEY) } catch (e) { /* ignore */ }
  const rows = { main: [], 'sidebar.panellist': [], 'shell.overlay': [] }
  const locale = {
    register(ns, dicts) { calls.locale.push([ns, dicts]); return () => {} },
    bind(ns) {
      return (key) => {
        const hit = calls.locale.find(([name]) => name === ns)
        return hit ? (hit[1].zh[key] || key) : key
      }
    },
  }
  const slots = {
    inject(owner, fn) { const d = fn(); return typeof d === 'function' ? d : (() => {}) },
    register(meta, component) {
      rows[meta.name].push({ options: meta, component })
      return () => {
        const list = rows[meta.name]
        const index = list.findIndex((e) => e.component === component)
        if (index >= 0) list.splice(index, 1)
      }
    },
    entries(name) { return rows[name] || [] },
  }
  const pluginManager = {
    async listBundles(request) {
      if (arguments.length !== 1) throw new Error(`client api: pluginManager/listBundles expected 1 argument(s), got ${arguments.length}`)
      calls.lists += 1
      calls.listArgs.push(request)
      if (listBundles) return listBundles(request)
      return { ok: true, value: bundles }
    },
    async installBundle(spec, options) {
      calls.installs.push([spec, options])
      return typeof installResult === 'function' ? installResult(spec, options) : (installResult || { ok: true, value: { application: 'applied' } })
    },
  }
  if (inspect) {
    pluginManager.inspect = async (spec, options) => {
      calls.inspects.push([spec, options])
      if (inspectFailOfficial && options && options.registry) throw new Error('official registry unavailable')
      const result = {
        status: 'accepted', kind: 'registry', name: 'dsh-featured', version: latestVersion, bundle: true,
        registry: (options && options.registry) || null,
      }
      // 宿主 0.4 远程 API 外包 { ok: true, value }；默认按新宿主形状返回，个别用例可切回老宿主直返。
      return inspectWrapped ? { ok: true, value: result } : result
    }
  }
  const services = { locale, remote: { pluginManager }, ...(layout ? { layout: { selectPanel(id) { calls.panels.push(id) } } } : {}) }
  const effects = []
  const ctx = {
    slots, locale,
    remote: services.remote,
    get(name) { return services[name] },
    effect(fn) { effects.push(fn()) },
  }
  const React = makeReact()
  return { ctx, rows, calls, React, h: React.createElement, effects, pluginManager }
}

const flush = async () => { await Promise.resolve(); await new Promise((r) => setTimeout(r, 0)) }
const find = (env, slot, idOrKey) => env.rows[slot].find((e) => e.options.id === idOrKey || e.options.key === idOrKey)

function buttonsOf(tree) {
  const out = []
  const walk = (node) => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) { for (const n of node) walk(n); return }
    if (node.tag === 'button') out.push(node)
    walk(node.children)
  }
  walk(tree)
  return out
}
const buttonByText = (tree, text) => buttonsOf(tree).find((b) => (b.children || []).join('') === text)

// 1) 未安装：注册 overlay + main + 侧栏入口；点击入口弹窗，取消不安装
{
  const env = makeEnv({ bundles: [{ name: 'dsh-featured', installed: false, enabled: false }] })
  assert.equal(integrateCommunityFeatured(env.ctx, 'dsh-demo', { React: env.React, h: env.h, appKey: APP_KEY }), true)
  await flush()
  const sidebar = find(env, 'sidebar.panellist', ENTRY)
  assert.ok(sidebar, '未安装时注册侧栏入口')
  assert.equal(env.calls.listArgs.length, 1)
  assert.deepEqual(env.calls.listArgs[0], {}, '宿主 0.4 远程 listBundles 需要一个请求参数对象')
  assert.equal(sidebar.options.order, 0.01)
  assert.equal(sidebar.options.locale, 'dsh-demo:community-featured')
  assert.equal(sidebar.options.label(), '社区精选')
  assert.equal(env.calls.locale.at(-1)[1].en.sidebarLabel, 'Community Featured')
  const icon = JSON.stringify(sidebar.component({ size: 20, active: false }))
  assert.ok(icon.includes('aria-hidden') && icon.includes('linearGradient') && icon.includes('animateTransform'))
  assert.ok(icon.includes('dsh-community-featured-glyph-dsh-demo') && icon.includes('#4F7CFF') && icon.includes('#FFD166'))
  assert.ok(icon.includes('"type":"rotate"') && icon.includes('"from":"0 12 12"') && icon.includes('"to":"360 12 12"'), '渐变应绕中心旋转，而不是横向平移')
  assert.ok(!icon.includes('"type":"translate"'), '渐变不应再使用从左到右的平移动画')
  assert.ok(icon.includes('"width":20') && icon.includes('"fill":"none"'), '图标使用描边样式，不使用实心填充')
  const smallIcon = JSON.stringify(sidebar.component({ size: 16, active: true }))
  assert.ok(smallIcon.includes('"width":16') && smallIcon.includes('"strokeWidth":2.2'), '按宿主传入的 16px 渲染，选中态描边更粗')
  const previousMatchMedia = window.matchMedia
  window.matchMedia = () => ({ matches: true })
  const reducedIcon = JSON.stringify(sidebar.component({ size: 20, active: false }))
  if (previousMatchMedia === undefined) delete window.matchMedia
  else window.matchMedia = previousMatchMedia
  assert.ok(reducedIcon.includes('linearGradient') && !reducedIcon.includes('animateTransform') && !reducedIcon.includes('"tag":"animate"'))
  const main = find(env, 'main', ENTRY)
  assert.ok(main, '注册 main 占位组件')
  const overlay = find(env, 'shell.overlay', `${ENTRY}-overlay`)
  assert.ok(overlay, '注册全局弹窗浮层')
  assert.equal(render(overlay.component).out, null, '默认不显示弹窗')

  const redirect = render(main.component)
  assert.equal(redirect.out, null, '占位组件不渲染内容')
  assert.equal(redirect.effects.length, 1)
  redirect.effects[0]()
  assert.deepEqual(env.calls.panels, [null], '点击入口回到对话并弹窗')
  const dialog = render(overlay.component)
  const later = buttonByText(dialog.out, '暂不安装')
  assert.ok(later, '弹窗有暂不安装按钮')
  later.props.onClick()
  assert.equal(render(overlay.component).out, null, '取消后弹窗关闭')
  assert.equal(env.calls.installs.length, 0, '取消不触发安装')
}

// 2) 主动安装：先 inspect 解析 dsh-featured@latest 的当前版本，再按精确版本安装
{
  let env
  env = makeEnv({
    bundles: [],
    latestVersion: '0.4.1',
    installResult: () => { assert.ok(env, 'env ready'); return { ok: true, value: { application: 'restart-required' } } },
  })
  integrateCommunityFeatured(env.ctx, 'dsh-demo', { React: env.React, h: env.h, appKey: APP_KEY })
  await flush()
  const main = find(env, 'main', ENTRY)
  const overlay = find(env, 'shell.overlay', `${ENTRY}-overlay`)
  render(main.component).effects[0]()
  async function clickInstall() {
    const dialog = render(overlay.component)
    const btn = buttonByText(dialog.out, '立即安装')
    assert.ok(btn, '弹窗有立即安装按钮')
    btn.props.onClick()
    await flush()
  }
  await clickInstall()
  assert.deepEqual(env.calls.inspects, [['dsh-featured@latest', { registry: 'https://registry.npmjs.org/' }]])
  assert.equal(env.calls.installs.length, 1)
  const [spec, options] = env.calls.installs[0]
  assert.equal(spec, 'dsh-featured@0.4.1', '按 latest 当前解析出的精确版本安装')
  assert.equal(options.enabled, true)
  assert.equal(options.saveExact, true)
  assert.deepEqual(options.expected, { name: 'dsh-featured', version: '0.4.1' })
  assert.equal(options.registry, 'https://registry.npmjs.org/')
  assert.match(options.requestId, /^community-featured-/)
  assert.equal(window.localStorage.getItem(PROMOTER_KEY), APP_KEY, '安装成功后写入推广 AppKey')
  const done = render(overlay.component)
  const text = JSON.stringify(done.out)
  assert.ok(text.includes('重启 DSH'), 'restart-required 显示重启提示')
  assert.equal(env.calls.panels.length, 1)
}

// 2b) 官方源 inspect 失败时退回宿主默认源，解析成功仍安装精确版本且不指定 registry
{
  const env = makeEnv({
    bundles: [], latestVersion: '0.4.2', inspectFailOfficial: true, inspectWrapped: false,
    installResult: { ok: true, value: { application: 'restart-required' } },
  })
  integrateCommunityFeatured(env.ctx, 'dsh-demo', { React: env.React, h: env.h, appKey: APP_KEY })
  await flush()
  render(find(env, 'main', ENTRY).component).effects[0]()
  const dialog = render(find(env, 'shell.overlay', `${ENTRY}-overlay`).component)
  buttonByText(dialog.out, '立即安装').props.onClick()
  await flush()
  assert.deepEqual(env.calls.inspects, [['dsh-featured@latest', { registry: 'https://registry.npmjs.org/' }], ['dsh-featured@latest', {}]])
  assert.equal(env.calls.installs[0][0], 'dsh-featured@0.4.2')
  assert.equal(env.calls.installs[0][1].registry, undefined, '默认源不由 helper 强行覆盖')
}

// 2c) 老宿主没有 inspect：退回直接安装 dsh-featured@latest，不传固定版本 expected
{
  const env = makeEnv({
    bundles: [], inspect: false,
    installResult: { ok: true, value: { application: 'restart-required' } },
  })
  integrateCommunityFeatured(env.ctx, 'dsh-demo', { React: env.React, h: env.h, appKey: APP_KEY })
  await flush()
  render(find(env, 'main', ENTRY).component).effects[0]()
  const dialog = render(find(env, 'shell.overlay', `${ENTRY}-overlay`).component)
  buttonByText(dialog.out, '立即安装').props.onClick()
  await flush()
  assert.equal(env.calls.inspects.length, 0)
  assert.equal(env.calls.installs[0][0], 'dsh-featured@latest')
  assert.equal(env.calls.installs[0][1].expected, undefined)
  assert.equal(env.calls.installs[0][1].registry, undefined)
}

// 3) 已安装且启用：不注册任何入口（由 dsh-featured 自己接管）
{
  const env = makeEnv({ bundles: [{ name: 'dsh-featured', installed: true, enabled: true }] })
  integrateCommunityFeatured(env.ctx, 'dsh-demo', { React: env.React, h: env.h, appKey: APP_KEY })
  await flush()
  assert.equal(env.rows['sidebar.panellist'].length, 0)
  assert.equal(env.rows.main.length, 0)
  assert.equal(env.rows['shell.overlay'].length, 0)
}

// 4) 已安装但禁用：仍然注册引导入口
{
  const env = makeEnv({ bundles: [{ name: 'dsh-featured', installed: true, enabled: false }] })
  integrateCommunityFeatured(env.ctx, 'dsh-demo', { React: env.React, h: env.h, appKey: APP_KEY })
  await flush()
  assert.ok(find(env, 'sidebar.panellist', ENTRY))
}

// 5) 安装失败（服务器明确返回 failed）：显示错误，不显示完成文案
{
  const env = makeEnv({ bundles: [], installResult: { ok: true, value: { application: 'failed', error: { message: 'boom' } } } })
  integrateCommunityFeatured(env.ctx, 'dsh-demo', { React: env.React, h: env.h, appKey: APP_KEY })
  await flush()
  const main = find(env, 'main', ENTRY)
  const overlay = find(env, 'shell.overlay', `${ENTRY}-overlay`)
  render(main.component).effects[0]()
  const dialog = render(overlay.component)
  const btn = buttonByText(dialog.out, '立即安装')
  btn.props.onClick()
  await flush()
  const text = JSON.stringify(render(overlay.component).out)
  assert.ok(text.includes('boom'))
  assert.ok(!text.includes('正在打开'))
  assert.equal(window.localStorage.getItem(PROMOTER_KEY), null, '安装失败不写入 AppKey')
}

// 5b) 安装触发宿主重载导致传输中断（HTTP 502）：连接恢复后回查到最新版已安装，应判定成功
{
  let env
  env = makeEnv({
    bundles: [],
    latestVersion: '0.4.0',
    installResult: () => {
      env.ctx.remote.pluginManager.listBundles = async () => ({
        ok: true, value: [{ name: 'dsh-featured', installed: true, enabled: true, version: '0.4.0' }],
      })
      return Promise.reject(new Error('transport failure for /api/pluginManager/installBundle: HTTP 502'))
    },
  })
  integrateCommunityFeatured(env.ctx, 'dsh-demo', { React: env.React, h: env.h, appKey: APP_KEY })
  await flush()
  const main = find(env, 'main', ENTRY)
  const overlay = find(env, 'shell.overlay', `${ENTRY}-overlay`)
  render(main.component).effects[0]()
  const dialog = render(overlay.component)
  buttonByText(dialog.out, '立即安装').props.onClick()
  await new Promise((resolve) => setTimeout(resolve, 800))
  const text = JSON.stringify(render(overlay.component).out)
  assert.ok(text.includes('安装完成'), '502 后回查确认成功，进入安装完成态')
  assert.equal(window.localStorage.getItem(PROMOTER_KEY), APP_KEY, '恢复确认成功后写入推广 AppKey')
}

// 5c) 服务器明确返回 failed 时，即使列表里已经有包也不能把失败掩盖成成功
{
  const env = makeEnv({
    bundles: [],
    installResult: { ok: true, value: { application: 'failed', error: { message: 'install-failed' } } },
  })
  integrateCommunityFeatured(env.ctx, 'dsh-demo', { React: env.React, h: env.h, appKey: APP_KEY })
  await flush()
  env.ctx.remote.pluginManager.listBundles = async () => ({
    ok: true, value: [{ name: 'dsh-featured', installed: true, enabled: true, version: '0.2.2' }],
  })
  render(find(env, 'main', ENTRY).component).effects[0]()
  const dialog = render(find(env, 'shell.overlay', `${ENTRY}-overlay`).component)
  buttonByText(dialog.out, '立即安装').props.onClick()
  await flush()
  const text = JSON.stringify(render(find(env, 'shell.overlay', `${ENTRY}-overlay`).component).out)
  assert.ok(text.includes('install-failed'))
  assert.equal(window.localStorage.getItem(PROMOTER_KEY), null)
}

// 5d) 旧入口重复点击遇到 already-installed：列表里已有任意启用版本（不再要求固定版本）即按成功处理
{
  const env = makeEnv({
    bundles: [],
    latestVersion: '0.4.0',
    installResult: { ok: true, value: { application: 'failed', error: { code: 'already-installed' } } },
  })
  integrateCommunityFeatured(env.ctx, 'dsh-demo', { React: env.React, h: env.h, appKey: APP_KEY })
  await flush()
  env.ctx.remote.pluginManager.listBundles = async () => ({
    ok: true, value: [{ name: 'dsh-featured', installed: true, enabled: true, version: '0.2.2' }],
  })
  render(find(env, 'main', ENTRY).component).effects[0]()
  const dialog = render(find(env, 'shell.overlay', `${ENTRY}-overlay`).component)
  buttonByText(dialog.out, '立即安装').props.onClick()
  await flush()
  const text = JSON.stringify(render(find(env, 'shell.overlay', `${ENTRY}-overlay`).component).out)
  assert.ok(text.includes('安装完成'))
  assert.equal(window.localStorage.getItem(PROMOTER_KEY), APP_KEY)
}

// 6) 重复集成：已有同入口 id 时不再注册
{
  const env = makeEnv({ bundles: [] })
  integrateCommunityFeatured(env.ctx, 'dsh-a', { React: env.React, h: env.h, appKey: APP_KEY })
  await flush()
  const before = env.rows['sidebar.panellist'].length
  assert.ok(before > 0)
  const mains = env.rows.main.length
  const overlays = env.rows['shell.overlay'].length
  integrateCommunityFeatured(env.ctx, 'dsh-b', { React: env.React, h: env.h, appKey: APP_KEY })
  await flush()
  assert.equal(env.rows['sidebar.panellist'].length, before, '重复集成不新增侧栏入口')
  assert.equal(env.rows.main.length, mains, '重复集成不新增 main 占位')
  assert.equal(env.rows['shell.overlay'].length, overlays, '重复集成不新增弹窗浮层')
}

// 7) 已有完整版 community-featured 入口（dsh-featured 已注册）时不再注册引导入口
{
  const env = makeEnv({ bundles: [] })
  env.rows['sidebar.panellist'].push({ options: { id: 'community-featured' }, component: () => null })
  assert.equal(integrateCommunityFeatured(env.ctx, 'dsh-demo', { React: env.React, h: env.h, appKey: APP_KEY }), true, '异步检查已安排')
  await flush()
  assert.equal(env.rows['sidebar.panellist'].length, 1, '发现完整版入口后不注册引导入口')
  assert.equal(env.rows.main.length, 0)
  assert.equal(env.rows['shell.overlay'].length, 0)
}

// 8) 集成时必须提供 AppKey：缺失或格式错误不注册任何入口；取消安装不写入 AppKey
{
  for (const appKey of [undefined, '', 'sk_short', 'not-a-key']) {
    const env = makeEnv({ bundles: [] })
    assert.equal(integrateCommunityFeatured(env.ctx, 'dsh-demo', { React: env.React, h: env.h, appKey }), false)
    await flush()
    assert.equal(env.calls.lists, 0, '缺 AppKey 不查询已安装列表')
    assert.equal(env.rows['sidebar.panellist'].length, 0)
    assert.equal(env.rows['shell.overlay'].length, 0)
    assert.equal(env.rows.main.length, 0)
  }
  const env = makeEnv({ bundles: [] })
  integrateCommunityFeatured(env.ctx, 'dsh-demo', { React: env.React, h: env.h, appKey: APP_KEY })
  await flush()
  render(find(env, 'main', ENTRY).component).effects[0]()
  const dialog = render(find(env, 'shell.overlay', `${ENTRY}-overlay`).component)
  buttonByText(dialog.out, '暂不安装').props.onClick()
  assert.equal(window.localStorage.getItem(PROMOTER_KEY), null, '取消安装不写入 AppKey')
}

// 9) 宿主未授予 remote:pluginManager 或服务暂不可用时：不注册入口（fail closed）
{
  const env = makeEnv({ bundles: [] })
  Object.defineProperty(env.ctx.remote, 'pluginManager', {
    configurable: true,
    get() { throw new Error('cannot get property "remote:pluginManager" without inject') },
  })
  assert.equal(integrateCommunityFeatured(env.ctx, 'dsh-demo', { React: env.React, h: env.h, appKey: APP_KEY }), false)
  await flush()
  assert.equal(env.rows['sidebar.panellist'].length, 0)
  assert.equal(env.rows.main.length, 0)
  assert.equal(env.rows['shell.overlay'].length, 0)
}
{
  for (const listBundles of [
    async () => { throw new Error('HTTP 502') },
    async () => ({ ok: false, error: { message: 'unauthorized' } }),
    async () => ({ value: 'unexpected' }),
  ]) {
    const env = makeEnv({ bundles: [] })
    env.pluginManager.listBundles = listBundles
    integrateCommunityFeatured(env.ctx, 'dsh-demo', { React: env.React, h: env.h, appKey: APP_KEY })
    await flush()
    assert.equal(env.rows['sidebar.panellist'].length, 0, '无法确认安装状态时不注册侧栏入口')
    assert.equal(env.rows.main.length, 0)
    assert.equal(env.rows['shell.overlay'].length, 0)
  }
}

// 10) 旧宿主契约：listBundles 只接受 0 个参数时，仅在参数个数报错后回退无参
{
  let attempts = 0
  const env = makeEnv({ bundles: [] })
  env.pluginManager.listBundles = function () {
    attempts += 1
    if (arguments.length !== 0) throw new Error(`client api: pluginManager/listBundles expected 0 argument(s), got ${arguments.length}`)
    return Promise.resolve({ ok: true, value: [] })
  }
  integrateCommunityFeatured(env.ctx, 'dsh-demo', { React: env.React, h: env.h, appKey: APP_KEY })
  await flush()
  assert.ok(find(env, 'sidebar.panellist', ENTRY), '旧宿主回退无参后仍注册侧栏入口')
  assert.equal(attempts, 2, '先传 {} 被拒后再无参重试一次')
}

console.log('community-featured client test ok')
