import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const code = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
let capturedDef = null
const reactStub = {
  createElement: (...a) => a,
  useState: (v) => [typeof v === 'function' ? v() : v, () => {}],
  useEffect: () => {},
  useRef: (v) => ({ current: v }),
  useMemo: (f) => f(),
  useCallback: (f) => f,
  useLayoutEffect: () => {},
  Fragment: 'fragment',
  Component: class {},
  createContext: () => ({ Provider: 'p', Consumer: 'c' }),
}
const makeEl = () => ({
  style: {}, className: '', dataset: {}, textContent: '', innerHTML: '',
  appendChild() {}, removeChild() {}, setAttribute() {},
  addEventListener() {}, removeEventListener() {},
  querySelector() { return null }, querySelectorAll() { return [] },
  click() {}, classList: { add() {}, remove() {}, toggle() {} },
})
const slots = []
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
  document: {
    head: makeEl(), body: makeEl(), documentElement: makeEl(), createElement: makeEl,
    querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
    addEventListener() {}, removeEventListener() {}, visibilityState: 'visible',
  },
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
sandbox.window.document = sandbox.document
sandbox.window.window = sandbox.window
sandbox.window.self = sandbox.window
sandbox.globalThis = sandbox
vm.runInNewContext(code, sandbox, { filename: 'client.js' })
assert.ok(capturedDef, 'client bundle calls ModuleLoader.load')
assert.equal(capturedDef.id, 'dsh-tokenbank-provider')
const mod = capturedDef.factory((name) => {
  if (name === 'react') return reactStub
  if (name === 'react-dom') return { createPortal: (...a) => a }
  throw new Error(`unexpected require ${name}`)
})
assert.equal(mod.name, 'dsh-tokenbank-provider')
assert.ok(Array.isArray(mod.inject) && mod.inject.includes('slots'))
assert.ok(mod.inject.includes('remote.pluginManager'), 'inject 必须包含 remote.pluginManager')
assert.ok(mod.inject.includes('remote.settings'), 'inject 必须包含 remote.settings')
assert.ok(mod.inject.includes('remote.credentials'), 'inject 必须包含 remote.credentials')
assert.ok(mod.inject.every((name) => !String(name).startsWith('remote:')), 'remote 子服务 inject 必须使用点号写法（remote.pluginManager），不能用冒号')
assert.equal(typeof mod.apply, 'function')

const slashSources = []
const inputTriggers = {
  register() { return () => {} },
  registerSource(source) { slashSources.push(source); return () => {} },
}
const ctx = {
  effect(fn) { return fn() }, get(name) { return name === 'inputTriggers' ? inputTriggers : undefined }, emit() {}, on() { return () => {} },
  locale: { register() {}, bind() { return (k) => k } },
  slots: {
    inject(owner, fn) { return fn() },
    register(meta, Comp) { slots.push({ meta, Comp }); return () => {} },
  },
  remote: {}, 'remote.settings': {}, 'remote.credentials': {},
  layout: { openPanel() {} }, inputTriggers,
}
mod.apply(ctx)
const names = slots.map((s) => `${s.meta.name}:${s.meta.key || s.meta.id}`)
assert.ok(!names.some((n) => n.includes('tokenbank-provider')), 'no TokenBank sidebar/main entry')
assert.ok(!names.some((n) => n === 'main:skillpie' || n === 'sidebar.panellist:skillpie'), 'skill market slots moved to dsh-featured')
assert.ok(names.includes('main:coupons'), names.join(','))
assert.ok(names.includes('sidebar.panellist:coupons'), names.join(','))
assert.ok(names.includes('conversation.input.right:dsh-tokenhub-entry'), 'tokenhub composer entry kept')
const couponMain = slots.find((s) => s.meta.name === 'main' && s.meta.key === 'coupons')
assert.equal(typeof couponMain.Comp, 'function')
const couponGlyph = slots.find((s) => s.meta.name === 'sidebar.panellist' && s.meta.id === 'coupons').Comp
const couponGlyphTree = JSON.stringify(couponGlyph({}))
assert.ok(couponGlyphTree.includes('cpn-glyphEye'), 'coupon glyph eyes carry the blink animation class')
assert.ok(couponGlyphTree.includes('#E14948'), 'coupon sidebar glyph uses ClawBot red')
assert.ok(couponGlyphTree.includes('#FFFFFF'), 'coupon sidebar glyph eyes are white')
assert.ok(!couponGlyphTree.includes('linearGradient'), 'coupon sidebar glyph has no gradient')
const clientText = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
assert.ok(!clientText.includes("id: 'dsh-skillhub'"), 'old skillhub module definition removed from tokenbank client')
assert.ok(clientText.includes('integrateCommunityFeatured(ctx'), 'lightweight community featured entry kept')
assert.ok(!clientText.includes('function createMarketModule('), 'skill market module no longer in tokenbank bundle')
console.log('client-smoke ok', names.length, 'slots')
