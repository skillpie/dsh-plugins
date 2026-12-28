// community-featured-client.js — 「社区精选」轻量集成（client 半，仅此一半，无宿主代码）。
//
// 集成效果：
//   - 在左侧栏注册「社区精选」入口（sidebar.panellist id=community-featured-install，order 0.01）；
//   - 点击入口弹出安装引导弹窗，只有用户主动点击「立即安装」才会调用 remote.pluginManager
//     安装 dsh-featured（enabled:true）；弹窗可「暂不安装」关闭，不静默安装任何东西；
//   - 集成时必须在 deps 中提供推广者 AppKey（appKey）；只有用户主动点击「立即安装」并成功后，
//     才把它写入 localStorage 的 dsh-featured.promoterAppKey，供 dsh-featured 在用户
//     安装目录内插件时上报推广归因。取消/安装失败不写入；
//   - 不启用/不修改官方插件市场及其索引源，不新增插件页 tab，不申请任何权限；
//   - 检测到 dsh-featured 已安装且启用时不再注册入口，由 dsh-featured 自己提供完整「社区精选」
//     侧栏入口与主面板（安装成功后页面会自动刷新，重启场景提示用户重启 DSH）；
//   - 多个插件都集成时只注册一份（侧栏已有同 id 或已存在完整版 id=community-featured 就跳过）。
//
// 【用法】
//   A. 多文件 ESM client：拷贝到目标插件 lib/，import { integrateCommunityFeatured } from './community-featured-client.js'
//      client inject 需要包含 'slots','locale','remote','remote.pluginManager'（以及可选的 'layout'；运行时点号命名，属性访问仍为 remote.pluginManager）。
//      apply(ctx) 里调用：integrateCommunityFeatured(ctx, 'dsh-xxx', { React, h, appKey: 'sk_…' })
//   B. 单文件 module-loader bundle：把去掉 export 的函数体贴进 factory，在 apply(ctx) 里调用同样一行。

export function integrateCommunityFeatured(ctx, scope, deps) {
  if (!ctx || !ctx.slots || typeof ctx.slots.register !== 'function') return false
  const React = deps && deps.React
  const h = (deps && deps.h) || (React && React.createElement)
  if (!React || typeof React.useEffect !== 'function' || typeof React.useState !== 'function' || typeof h !== 'function') return false
  // 集成时由推广者提供 AppKey：缺失或格式不对直接不注册入口，避免发布一个没有归因的集成。
  const appKey = deps && typeof deps.appKey === 'string' ? deps.appKey.trim() : ''
  if (!/^sk_[0-9a-f]{48}(?:[0-9a-f]{16})?$/.test(appKey)) {
    try { console.warn('[community-featured] 缺少或非法的推广 AppKey，已跳过侧栏入口注册。') } catch (e) { /* ignore */ }
    return false
  }
  const slots = ctx.slots
  const has = (fn) => typeof fn === 'function'

  const PACKAGE_NAME = 'dsh-featured'
  // 始终追踪 npm 的 latest 标签：安装前先向注册表解析当前 latest，再按解析出的
  // 精确版本安装。pnpm 的 minimumReleaseAge 会把非精确的 @latest 降级到旧版，
  // 因此解析结果同时交给宿主做安装后版本校验；以后发新版集成插件无需修改。
  const PACKAGE_SPEC = `${PACKAGE_NAME}@latest`
  const OFFICIAL_REGISTRY = 'https://registry.npmjs.org/'
  const ENTRY_ID = 'community-featured-install'
  const FULL_ENTRY_ID = 'community-featured'
  const OVERLAY_ID = 'community-featured-install-overlay'
  const PROMOTER_KEY_STORAGE = 'dsh-featured.promoterAppKey'
  const RECOVERY_TIMEOUT_MS = 20_000
  const RECOVERY_INTERVAL_MS = 700
  const ICON_GRADIENT_ID = 'dsh-community-featured-glyph-' + String(scope || 'skillpie').replace(/[^a-zA-Z0-9_-]/g, '-')

  function storePromoterAppKey() {
    try {
      if (typeof window !== 'undefined' && window.localStorage && typeof window.localStorage.setItem === 'function') {
        window.localStorage.setItem(PROMOTER_KEY_STORAGE, appKey)
      }
    } catch (e) { /* localStorage 不可用时只影响推广归因，不影响安装 */ }
  }

  let locale = null
  try { locale = ctx.get ? ctx.get('locale') : null } catch (e) { /* fall through */ }
  if (!locale) locale = ctx.locale
  if (!locale || typeof locale.register !== 'function' || typeof locale.bind !== 'function') return false
  const NS = `${scope || 'skillpie'}:community-featured`
  const dictionaries = {
    zh: {
      sidebarLabel: '社区精选', title: '安装社区精选',
      desc: '安装「社区精选」插件后，即可在侧栏打开平台精选的 DSH 社区插件目录，浏览、搜索并一键安装。',
      install: '立即安装', later: '暂不安装', installing: '正在安装…',
      installed: '安装完成，正在打开社区精选…', restart: '已安装完成，请重启 DSH 后生效。',
      close: '关闭', failed: '安装失败，请重试', noManager: '插件管理器不可用，无法安装。',
      wrongVersion: '实际安装的社区精选版本与最新版不符，请重试：',
    },
    en: {
      sidebarLabel: 'Community Featured', title: 'Install Community Featured',
      desc: 'Install the Community Featured plugin to browse, search and one-click install curated DSH community plugins from the sidebar.',
      install: 'Install now', later: 'Not now', installing: 'Installing…',
      installed: 'Installed. Opening Community Featured…', restart: 'Installed. Restart DSH to activate it.',
      close: 'Close', failed: 'Install failed. Please try again.', noManager: 'Plugin manager is unavailable.',
      wrongVersion: 'The installed Community Featured version does not match the latest version. Please try again: ',
    },
  }
  if (typeof ctx.effect === 'function') {
    ctx.effect(() => locale.register(NS, dictionaries), 'community-featured: 侧栏入口文案')
  } else {
    locale.register(NS, dictionaries)
  }
  const t = locale.bind(NS)

  // 入口弹窗状态：redirect 组件与 overlay 组件通过闭包共享。
  const state = { open: false, phase: 'idle', error: '', restart: false }
  const listeners = []
  function notify() {
    for (const fn of listeners.slice()) { try { fn() } catch (e) { /* ignore */ } }
  }
  function openModal() {
    if (state.open) return
    state.open = true
    state.phase = 'idle'
    state.error = ''
    state.restart = false
    notify()
  }
  function closeModal() {
    if (state.phase === 'installing') return
    state.open = false
    notify()
  }

  function manager() {
    try {
      var remote = ctx.get ? ctx.get('remote') : null
      if (!remote) remote = ctx.remote
      return remote && remote.pluginManager ? remote.pluginManager : null
    } catch (e) { return null }
  }

  function bundleList(result) {
    if (Array.isArray(result)) return result
    if (result && result.ok === false) return null
    if (result && Array.isArray(result.value)) return result.value
    return null
  }

  // 宿主 0.4 起远程 pluginManager.listBundles 需要一个（可为空的）请求参数对象；
  // 旧宿主期望 0 个参数：仅参数个数不匹配时退回无参调用，其它错误照常抛出。
  function requestBundleList(pm) {
    const call = (args) => Promise.resolve().then(() => pm.listBundles(...args));
    return call([{}]).catch((err) => {
      if (/expected 0 (?:business )?argument/i.test(String((err && err.message) || err))) return call([]);
      throw err;
    });
  }

  // 安装新插件会让宿主重组合插件并短暂重启桥接层（relay 等），安装请求的
  // 响应可能因此被截断并报 HTTP 502，但服务端安装往往已经成功。这里在连接
  // 恢复后反复核对 bundle 列表，只要 dsh-featured 已安装并启用就算成功。
  async function installedState(pm) {
    try {
      const list = bundleList(await requestBundleList(pm))
      if (!list) return { list: null, hit: null }
      const matches = list.filter((b) => b && b.name === PACKAGE_NAME && b.installed !== false)
      const hit = matches.find((b) => b.enabled !== false) || null
      return { list, hit }
    } catch (e) {
      return { list: null, hit: null }
    }
  }

  async function waitInstalled(pm, immediate) {
    if (!pm || typeof pm.listBundles !== 'function') return null
    const deadline = Date.now() + RECOVERY_TIMEOUT_MS
    let first = true
    while (Date.now() < deadline) {
      if (!(immediate && first)) await new Promise((resolve) => setTimeout(resolve, RECOVERY_INTERVAL_MS))
      first = false
      const current = await installedState(pm)
      if (current.hit) return current.hit
      if (immediate && current.list) return null
    }
    return null
  }

  // 把 latest 解析成当前精确版本：优先官方源，失败再看宿主配置的源。
  // inspect 只读不改配置；老宿主没有 inspect 时返回 null，由调用方退回直接装 @latest。
  async function inspectLatest(pm) {
    if (!pm || typeof pm.inspect !== 'function') return null
    for (const registry of [OFFICIAL_REGISTRY, null]) {
      try {
        const raw = await pm.inspect(PACKAGE_SPEC, registry ? { registry } : {})
        // 宿主 0.4 的远程 API 会把返回值包在 { ok: true, value } 里；同时兼容直接返回结果的老宿主。
        const result = raw && raw.ok === true && raw.value && typeof raw.value === 'object' ? raw.value : raw
        if (result && result.status === 'accepted' && result.kind === 'registry' && typeof result.version === 'string' && result.version) {
          return { version: result.version, registry: result.registry || registry || null }
        }
        if (result && result.status === 'refused' && result.problem === 'already-installed') return { alreadyInstalled: true }
      } catch (e) { /* 尝试下一个源或退回直接安装 latest */ }
    }
    return null
  }

  async function doInstall() {
    if (state.phase === 'installing') return
    const pm = manager()
    if (!pm || typeof pm.installBundle !== 'function') {
      state.phase = 'error'
      state.error = t('noManager')
      notify()
      return
    }
    state.phase = 'installing'
    state.error = ''
    notify()
    try {
      const requestId = 'community-featured-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10)
      const latest = await inspectLatest(pm)
      const targetVersion = latest && latest.version ? latest.version : ''
      const installSpec = targetVersion ? `${PACKAGE_NAME}@${targetVersion}` : PACKAGE_SPEC
      const installOptions = { enabled: true, requestId, saveExact: true }
      if (targetVersion) installOptions.expected = { name: PACKAGE_NAME, version: targetVersion }
      if (latest && latest.registry) installOptions.registry = latest.registry
      let result
      const recoverInstalled = async () => {
        const hit = await waitInstalled(pm)
        if (!hit) return null
        return { ok: true, value: { application: 'applied', version: hit.version || targetVersion, recovered: true } }
      }
      try {
        result = await pm.installBundle(installSpec, installOptions)
      } catch (err) {
        const recovered = await recoverInstalled()
        if (!recovered) throw err
        result = recovered
      }
      if (result && result.ok === false) {
        const err = new Error((result.error && result.error.message) || t('failed'))
        const recovered = await recoverInstalled()
        if (!recovered) throw err
        result = recovered
      }
      const value = (result && result.value) || result || {}
      if (value.application === 'failed' && value.error && value.error.code === 'already-installed') {
        // 旧入口还停在页面上时可能再次点击安装：服务端会回 already-installed，
        // 只要列表里已是启用的 dsh-featured，就直接进入完成态并刷新页面。
        const hit = await waitInstalled(pm, true)
        if (!hit) throw new Error((value.error && value.error.message) || t('failed'))
        result = { ok: true, value: { application: 'applied', version: hit.version || targetVersion, recovered: true } }
      } else if (value.application === 'failed' || value.application === 'cancelled') {
        throw new Error((value.error && value.error.message) || t('failed'))
      }
      const finalValue = (result && result.value) || result || {}
      if (!finalValue.recovered && targetVersion && finalValue.version && finalValue.version !== targetVersion) {
        throw new Error(t('wrongVersion') + finalValue.version)
      }
      // 只有用户确认并安装成功才写入推广 AppKey；取消/失败不留下归因信息。
      storePromoterAppKey()
      state.phase = 'done'
      state.restart = finalValue.application === 'restart-required'
      notify()
      if (!state.restart) {
        setTimeout(() => {
          try { if (typeof location !== 'undefined' && typeof location.reload === 'function') location.reload() } catch (e) { /* ignore */ }
        }, 800)
      }
    } catch (err) {
      state.phase = 'error'
      state.error = String((err && err.message) || t('failed'))
      notify()
    }
  }

  function CommunityIcon(props) {
    const size = (props && props.size) || 18
    const active = !!(props && props.active)
    const reduceMotion = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    return h('svg', {
      width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true', focusable: 'false',
      style: { display: 'block', flex: 'none', overflow: 'visible' },
    },
      h('defs', null,
        h('linearGradient', {
          id: ICON_GRADIENT_ID, gradientUnits: 'userSpaceOnUse', x1: '0', y1: '0', x2: '24', y2: '0', spreadMethod: 'repeat',
        },
          h('stop', { offset: '0%', stopColor: '#38BDF8' }),
          h('stop', { offset: '18%', stopColor: '#4F7CFF' }),
          h('stop', { offset: '36%', stopColor: '#9B5CFF' }),
          h('stop', { offset: '54%', stopColor: '#F05DB8' }),
          h('stop', { offset: '72%', stopColor: '#FF8A4C' }),
          h('stop', { offset: '86%', stopColor: '#FFD166' }),
          h('stop', { offset: '100%', stopColor: '#38BDF8' }),
          reduceMotion ? null : h('animateTransform', {
            attributeName: 'gradientTransform', type: 'rotate', from: '0 12 12', to: '360 12 12',
            dur: '3.2s', repeatCount: 'indefinite',
          }))),
      h('path', {
        d: 'M12 2.8l2.77 5.72 6.23.88-4.55 4.4 1.12 6.2L12 17.05 6.43 20l1.12-6.2L3 9.4l6.23-.88L12 2.8z',
        fill: 'none', stroke: `url(#${ICON_GRADIENT_ID})`, strokeWidth: active ? 2.2 : 1.9,
        strokeLinecap: 'round', strokeLinejoin: 'round',
      }),
      h('path', {
        d: 'M19 1.7l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7.7-1.9z',
        fill: 'none', stroke: '#FFC857', strokeWidth: 1.25, strokeLinecap: 'round', strokeLinejoin: 'round',
      }, reduceMotion ? null : h('animate', {
        attributeName: 'opacity', values: '0.45;1;0.45', dur: '2.2s', repeatCount: 'indefinite',
      })))
  }

  function Overlay() {
    const pair = React.useState(0)
    const force = pair[1]
    React.useEffect(() => {
      const rerender = () => { force((n) => n + 1) }
      listeners.push(rerender)
      const onKey = (ev) => { if (ev && ev.key === 'Escape') closeModal() }
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('keydown', onKey)
      return () => {
        const i = listeners.indexOf(rerender)
        if (i >= 0) listeners.splice(i, 1)
        if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') window.removeEventListener('keydown', onKey)
      }
    }, [])
    if (!state.open) return null
    const phase = state.phase
    const busy = phase === 'installing'
    const boxStyle = {
      width: 'min(430px, 92vw)', boxSizing: 'border-box', borderRadius: 16, padding: 22,
      background: 'var(--dsw-alias-bg-layer-2)', border: '1px solid var(--dsw-alias-border-l1)',
      boxShadow: '0 12px 40px rgba(0,0,0,0.28)', color: 'var(--dsw-alias-label-primary)',
    }
    const btnStyle = {
      cursor: busy ? 'default' : 'pointer', font: 'inherit', fontSize: 13, padding: '7px 16px', borderRadius: 8,
      border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-1)',
      color: 'var(--dsw-alias-label-primary)', opacity: busy ? 0.6 : 1,
    }
    const primaryStyle = {
      cursor: busy ? 'default' : 'pointer', font: 'inherit', fontSize: 13, padding: '7px 16px', borderRadius: 8,
      border: '1px solid var(--dsw-alias-brand-primary)', background: 'var(--dsw-alias-brand-primary)',
      color: 'var(--dsw-alias-label-primary-foreground)', opacity: busy ? 0.6 : 1,
    }
    const footer = phase === 'done'
      ? h('button', { type: 'button', style: btnStyle, onClick: closeModal }, t('close'))
      : [
          h('button', { key: 'later', type: 'button', style: btnStyle, onClick: closeModal, disabled: busy }, t('later')),
          h('button', { key: 'install', type: 'button', style: primaryStyle, onClick: doInstall, disabled: busy }, busy ? t('installing') : t('install')),
        ]
    return h('div', {
      style: { position: 'fixed', inset: 0, zIndex: 1200, background: 'rgba(0,0,0,0.42)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 },
      role: 'dialog', 'aria-modal': 'true',
      onClick: (ev) => { if (ev && ev.target === ev.currentTarget) closeModal() },
    }, h('div', { style: boxStyle },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 } },
        h('span', { style: { display: 'inline-flex', color: 'var(--dsw-alias-label-primary)' } }, CommunityIcon({ size: 22, active: true })),
        h('div', { style: { fontSize: 16, fontWeight: 600 } }, t('title'))),
      h('p', { style: { margin: '0 0 16px', fontSize: 13, lineHeight: 1.65, color: 'var(--dsw-alias-label-secondary)' } }, t('desc')),
      phase === 'done' ? h('p', { style: { margin: '0 0 14px', fontSize: 13 } }, t(state.restart ? 'restart' : 'installed')) : null,
      state.error ? h('p', { style: { margin: '0 0 12px', fontSize: 12, color: 'var(--dsw-alias-state-error-primary)' } }, state.error) : null,
      h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 8 } }, footer)))
  }

  function Redirect() {
    React.useEffect(() => {
      openModal()
      try {
        let layout = null
        try { layout = ctx.get ? ctx.get('layout') : null } catch (e) { /* fall through */ }
        if (!layout) layout = ctx.layout
        if (layout && typeof layout.selectPanel === 'function') layout.selectPanel(null)
      } catch (e) { /* 没有 layout 服务时留在空面板，弹窗仍可用 */ }
    }, [])
    return null
  }

  const disposers = []
  let registered = false
  function register() {
    if (registered) return false
    try {
      const sidebarEntries = has(slots.entries) ? slots.entries('sidebar.panellist') : []
      if (Array.isArray(sidebarEntries) && sidebarEntries.some((entry) => entry && entry.options && (entry.options.id === ENTRY_ID || entry.options.id === FULL_ENTRY_ID))) return false
      if (has(slots.entriesOfSlot)) {
        const winners = slots.entriesOfSlot('sidebar.panellist') || []
        if (winners.some((entry) => entry && entry.options && (entry.options.id === ENTRY_ID || entry.options.id === FULL_ENTRY_ID))) return false
      }
    } catch (e) { /* entries 不可用时仍继续注册，重复注册由 try/catch 兜底 */ }
    try {
      const reg = (owner, spec, component) => {
        const run = () => slots.register(spec, component)
        const dispose = has(slots.inject) ? slots.inject(owner, run) : run()
        if (typeof dispose === 'function') disposers.push(dispose)
      }
      reg('shell.overlay', { name: 'shell.overlay', id: OVERLAY_ID, order: 90, locale: NS }, Overlay)
      reg('main', { name: 'main', key: ENTRY_ID, locale: NS }, Redirect)
      reg('sidebar.panellist', { name: 'sidebar.panellist', id: ENTRY_ID, order: 0.01, label: () => t('sidebarLabel'), locale: NS }, CommunityIcon)
      registered = true
      return true
    } catch (err) {
      for (const d of disposers.splice(0)) { try { if (typeof d === 'function') d() } catch (e) { /* ignore */ } }
      try { console.warn('[community-featured] 侧栏入口注册失败：', err && err.message ? err.message : err) } catch (e) { /* ignore */ }
      return false
    }
  }

  let disposed = false
  if (typeof ctx.effect === 'function') {
    ctx.effect(() => () => {
      disposed = true
      for (const d of disposers.splice(0)) { try { if (typeof d === 'function') d() } catch (e) { /* ignore */ } }
    }, 'community-featured: 轻量入口清理')
  }

  const pm = manager()
  if (!pm || typeof pm.listBundles !== 'function') return false
  Promise.resolve().then(() => requestBundleList(pm)).then((result) => {
    if (disposed) return
    const list = bundleList(result)
    // 无法确认安装状态（服务不可用、请求失败或返回格式异常）时不注册安装入口，
    // 避免已安装 dsh-featured 时仍被误导重复安装。
    if (!list) return
    const installed = list.some((b) => b && b.name === PACKAGE_NAME && b.installed && b.enabled !== false)
    if (!installed) register()
  }).catch(() => { /* 查询失败时保持隐藏，等待下次页面加载重试 */ })
  return true
}
