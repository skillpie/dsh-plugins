// dsh-featured client 半冒烟：模块形态、侧栏/主面板注册、远程安装调用。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
assert.ok(source.includes('window.__ModuleLoader__.load('), '应是 module loader 形态')
assert.ok(source.includes("id: 'dsh-featured'"), '模块 id 应为 dsh-featured')
assert.ok(!source.includes("name: 'plugins.tab'"), '不应再注册官方插件页 tab')
assert.ok(!source.includes('profile/plugins'), '不应保留用户发布/申请收录入口')
assert.ok(!source.includes('__DSH_FEATURED_ENTRY__'), '不应再维护旧内联让位通道')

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
        useEffect: () => {}, useMemo: (fn) => fn(), useRef: () => ({ current: null }), memo: (c) => c,
      }
    }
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
fn(pageWindow, makeRequire(), { createElement() { return {} }, head: { appendChild() {} } }, fakeFetch)
assert.ok(face)
assert.equal(face.name, 'dsh-featured')
assert.deepEqual(face.inject, ['slots', 'locale', 'remote', 'remote.pluginManager'])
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
const glyph = sidebar.spec.icon({ size: 18, active: false })
assert.equal(glyph.type, 'svg')

// 主面板渲染出 FeaturedSection 并注入 install；调用 install 必须经过 remote.pluginManager。
const page = main.component({})
assert.equal(typeof page.type, 'function')
const section = page.kids[0]
assert.equal(typeof section.props.install, 'function')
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

// 失败结果必须抛错，供卡片展示「安装失败」。
ctx.remote.pluginManager.installBundle = async () => ({ ok: false, error: { message: 'boom' } })
await assert.rejects(() => section.props.install({ spec: 'x' }), /boom/)
console.log('dsh-featured client smoke: ok')
