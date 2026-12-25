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
assert.equal(typeof mod.apply, 'function')

const ctx = {
  effect(fn) { return fn() }, get() { return undefined }, emit() {}, on() { return () => {} },
  locale: { register() {}, bind() { return (k) => k } },
  slots: {
    inject(owner, fn) { return fn() },
    register(meta, Comp) { slots.push({ meta, Comp }); return () => {} },
  },
  remote: {}, 'remote.settings': {}, 'remote.credentials': {},
  layout: { openPanel() {} }, inputTriggers: { register() { return () => {} } },
}
mod.apply(ctx)
const names = slots.map((s) => `${s.meta.name}:${s.meta.key || s.meta.id}`)
assert.ok(!names.some((n) => n.includes('tokenbank-provider')), 'no TokenBank sidebar/main entry')
assert.ok(names.includes('main:skillpie'), names.join(','))
assert.ok(names.includes('sidebar.panellist:skillpie'), names.join(','))
assert.ok(names.includes('main:coupons'), names.join(','))
assert.ok(names.includes('sidebar.panellist:coupons'), names.join(','))
assert.ok(names.includes('conversation.input.right:dsh-tokenhub-entry'), 'tokenhub composer entry kept')
const skillMain = slots.find((s) => s.meta.name === 'main' && s.meta.key === 'skillpie')
const couponMain = slots.find((s) => s.meta.name === 'main' && s.meta.key === 'coupons')
assert.equal(typeof skillMain.Comp, 'function')
assert.equal(typeof couponMain.Comp, 'function')
const skillGlyph = slots.find((s) => s.meta.name === 'sidebar.panellist' && s.meta.id === 'skillpie').Comp
const glyphTree = JSON.stringify(skillGlyph({}))
assert.ok(glyphTree.includes('dsh-skillhub-glyph-grad'), 'skillpie sidebar glyph defines its gradient')
assert.ok(glyphTree.includes('linearGradient'), 'skillpie sidebar glyph uses a linear gradient')
assert.ok(glyphTree.includes('userSpaceOnUse'), 'glyph gradient spans the whole icon')
assert.ok(glyphTree.includes('url(#dsh-skillhub-glyph-grad)'), 'glyph strokes use the gradient')
assert.ok(glyphTree.includes('#3fa9ff') && glyphTree.includes('#d966ff'), 'glyph gradient uses the SkillPie palette')
assert.ok(glyphTree.includes('spreadMethod') && glyphTree.includes('repeat'), 'glyph gradient tiles seamlessly')
assert.ok(glyphTree.includes('animateTransform') && glyphTree.includes('gradientTransform') && glyphTree.includes('2.8s'), 'glyph gradient flows')
assert.ok(!glyphTree.includes('currentColor'), 'skillpie sidebar glyph is no longer a monochrome stroke')
const couponGlyph = slots.find((s) => s.meta.name === 'sidebar.panellist' && s.meta.id === 'coupons').Comp
const couponGlyphTree = JSON.stringify(couponGlyph({}))
assert.ok(couponGlyphTree.includes('cpn-glyphEye'), 'coupon glyph eyes carry the blink animation class')
assert.ok(couponGlyphTree.includes('#E14948'), 'coupon sidebar glyph uses ClawBot red')
assert.ok(couponGlyphTree.includes('#FFFFFF'), 'coupon sidebar glyph eyes are white')
assert.ok(!couponGlyphTree.includes('linearGradient'), 'coupon sidebar glyph has no gradient')
const savedMatchMedia = sandbox.window.matchMedia
sandbox.window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} })
const stillGlyphTree = JSON.stringify(skillGlyph({}))
assert.ok(stillGlyphTree.includes('linearGradient') && !stillGlyphTree.includes('animateTransform'), 'reduced motion keeps the gradient static')
sandbox.window.matchMedia = savedMatchMedia
// 发布/更新技能:中英文案、归属判断与配对登录续接流程
const clientText = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
const lines = clientText.split('\n')
const zhStart = lines.findIndex((line) => line.includes('const zh = {'))
const enStart = lines.findIndex((line) => line.includes('const en = {'))
assert.ok(zhStart >= 0 && enStart > zhStart, 'client defines zh and en dictionaries')
for (const [label, block] of [['zh', lines.slice(zhStart, enStart).join('\n')], ['en', lines.slice(enStart).join('\n')]]) {
  for (const key of ['publishUpdateTitle', 'publishUpdateStepDone', 'publishUpdatable', 'publishOthersExists', 'publishUpdateVersion', 'publishPricingUnchanged', 'publishUpdateSubmit', 'publishUpdating', 'publishUpdateDoneText', 'publishUpdateNeedLogin', 'publishNotUpdated', 'pairWaitingForUpdate']) {
    assert.ok(block.includes(`      ${key}:`), `locale ${label} missing ${key}`)
    for (const key of ['installedVersion', 'updateTo', 'upToDate']) {
      assert.ok(block.includes(`      ${key}:`), `locale ${label} missing ${key}`)
    }
  }
}
assert.ok(clientText.includes("status: userId && result.existing.ownerUserId && result.existing.ownerUserId === userId ? 'updatable' : 'exists'"), 'publishChecks marks only own skills updatable')
assert.ok(clientText.includes("mode: update ? 'update' : 'publish'"), 'PublishDialog records update mode')
assert.ok(clientText.includes("api('publish', { name: form.name, mode: form.mode"), 'PublishDialog forwards mode to host')
assert.ok(clientText.includes("if (flow.next.type === 'publish' || flow.next.type === 'update') runPublishCheck()"), 'pair login resumes update flow')
// 技能详情顶部元信息:作者同行、右侧标签胶囊,底部不再重复竖排信息块
assert.ok(clientText.includes("h('div', { key: 'meta', className: 'dsh-skillhub-skill-head-meta' }"), 'skill detail keeps top meta row')
assert.ok(clientText.includes("h('div', { className: 'dsh-skillhub-skill-author-side' }"), 'skill detail author side')
assert.ok(clientText.includes("h('div', { className: 'dsh-skillhub-skill-facts-inline' }, factPills)"), 'skill detail renders fact pills at right')
assert.ok(clientText.includes('.dsh-skillhub-fact-pill{display:inline-flex'), 'fact pills have styling')
assert.ok(!clientText.includes("className: 'dsh-skillhub-facts'"), 'bottom facts block removed')
assert.ok(clientText.includes("h('div', { className: 'dsh-skillhub-dialog-title-wrap' }"), 'invoke label sits next to skill title')
// 已安装页:版本号与站点不一致才显示更新按钮
assert.ok(clientText.includes('function installedHasUpdate(skill, versions)'), 'client compares installed and remote versions')
assert.ok(clientText.includes('hasUpdate ? h(\'button\''), 'update button is gated on version mismatch')
assert.ok(clientText.includes("loadInstalledVersions(skills.filter((skill) => skill.managed)"), 'loadInstalled fetches remote versions')
assert.ok(clientText.includes("body = h(InstalledList, { skills: installedList, busy, versions: installedVersions"), 'InstalledList receives remote versions')

console.log('client-smoke ok', names.length, 'slots')
