/**
 * dsh-remote-relay — Web client half (module-loader bundle).
 *
 * 两个界面，对应「被控」与「控制」两个方向：
 *
 * 1. 「远程控制」弹窗（shell.overlay）——唯一的入口，由窗口左上角的一枚远程图标打开：本机
 *    侧栏可见时它在商标行右端（「收起侧栏」按钮左侧），收起时排在宿主「打开侧边栏」之后；
 *    远程页面开着时显示当前设备的头像。没有侧栏菜单行，也没有页脚图标。
 *    左栏「远程设备」：本机固定第一项（开启/停止、复制链接、重新生成远程码；远程页面开着
 *    时整卡可点 = 回到本机），其余是登记的其它宿主机（整卡即入口：点击在应用内打开那台
 *    机器的 DSH；改名、复制、在浏览器中打开、删除在卡上，当前设备多一个「重新加载」），
 *    下方是「进入远程设备时收起本机侧栏」开关和「添加远程设备」（粘贴链接或码，核实通过
 *    才入库）。右栏「本机远程访问」：现状、链接、公网挂载、活动记录。
 * 2. 「远程设备」主区页面（只能从弹窗进）：正文是当前设备的真实 GUI（经中转站隧道，
 *    ?embed=1：不摘地址栏、不注册 SW、跟随本应用主题、去商标行并回报侧栏状态），铺满
 *    整个主区。进入时收起本机侧栏、离开时恢复，看起来就是「这套界面切到了另一台机器上」。
 *
 * 远程 GUI 是另一台机器上的完整应用，有自己的主题与 locale，只能整页承载（内嵌框）；
 * 本插件自己的界面全部是 React + 主题 token。内嵌框禁顶层导航，远程页面碰不到本机应用。
 *
 * 设备表存在宿主侧（凭据记录，码即那些机器的控制凭证），这里只经属主 API 读写；探测
 * 同样由宿主代劳——浏览器对中转站跨源，读不到响应。
 *
 * Host conventions: theme tokens only, locale dictionaries for visible
 * text, React from the module table, no DOM writes outside the React tree,
 * components with hooks rendered through h(Component, props).
 */
window.__ModuleLoader__.load({
  id: 'dsh-remote-relay',
  factory(require) {
    var React = require('react')
    var h = React.createElement
    var NS = 'dsh-remote-relay'
    var API = '/dsh-remote-relay/api'
    /** 主区「远程设备」页面：sidebar.panellist 的 id 与 main 的 key 必须同值。 */
    var PANEL = 'dsh-remote-relay-remote'
    /** apply 时拿到插件上下文，供模块级的「打开远程页面」使用。 */
    var pluginCtx = null

    var zh = {
      title: '远程控制',
      codeLabel: '远程码',
      relayUrl: '远程链接',
      directUrl: '本机直连',
      copy: '复制',
      copied: '已复制',
      open: '打开',
      relay: '中转站',
      direct: '直连',
      online: '已连接',
      offline: '未连接',
      disabled: '远程控制已关闭',
      regenerate: '重新生成远程码',
      log: '活动记录',
      loading: '正在读取状态…',
      actionFailed: '操作失败',
      confirmRegenerate: '重新生成后旧链接立即失效，确认？',
      stop: '停止',
      enable: '开启',
      statusActive: '远程控制已开启',
      riskNote: '风险提示：远程码等同于本机完整控制权限，请妥善保管、仅分享给信任的人；不再使用时请停止并重新生成。',
      relayFaceHosts: '中转面已注册宿主机',
      offlineHost: '离线',
      close: '关闭',
      mountsTitle: '公网挂载',
      mountsHint: '把本机某个路径前缀以独立链接公开到公网：只放行 GET/HEAD/POST，不带任何登录态。地址形如 /<远程码>/<名称>/，名称取自下方备注（重名自动加序号）；不填备注的挂载地址是一串随机字符。数据看板等插件的分享链接会出现在这里，也可以手动添加。',
      mountsLinkOnly: 'GUI 远程访问已关闭，目前只有公网挂载通道在运行。',
      mountEmpty: '还没有公网挂载',
      mountPrefix: '本机路径前缀',
      mountLabel: '名称（可选，用作链接里的名称）',
      mountAdd: '添加挂载',
      mountRemove: '撤销',
      confirmRemoveMount: '撤销后这个公网链接立即失效，确认？',
      mountStateOnline: '已上线',
      mountStateOffline: '等待中转连接',
      mountStateUnsupported: '中转站版本过旧，不支持挂载',
      mountStateDisabled: '链路未启动',
      mountStateError: '被中转站拒绝',
      ownerTitle: '本机远程访问',
      devicesTitle: '远程设备',
      devicesHint: '点击设备即可在应用内打开它的 DSH；第一项是本机。',
      dialogHint: '让别的设备控制本机，或在应用内直接控制别的设备。',
      devicesEmpty: '还没有远程设备。向对方要 8 位远程码，点下方添加。',
      localBadge: '本机',
      remoteBadge: '远程',
      addDevice: '添加远程设备',
      addPlaceholder: '粘贴远程链接或 8 位远程码',
      addConfirm: '添加并打开',
      addVerifying: '正在核实…',
      cancel: '取消',
      rename: '改名',
      remove: '移除',
      confirmRemove: '只从本机列表移除，不影响对方设备。确认移除？',
      copyLink: '复制链接',
      regenerateCode: '重新生成远程码',
      stateOnline: '在线',
      stateOffline: '离线',
      stateNogui: '对方已关闭远程 GUI',
      stateUnknown: '远程码无效',
      stateUnreachable: '无法连接中转站',
      stateChecking: '正在核实…',
      errInvalidCode: '请输入 8 位远程码或完整的远程链接',
      errSelfCode: '这是本机的远程码',
      errLimit: '远程设备数量已达上限',
      errNotFound: '中转站不认识这个远程码：请核对，或确认对方已开启远程控制',
      apiMissing: '当前 profile 没有挂载远程控制的属主接口（例如只当中转站用的服务器），这里无法使用。',
      backToLocal: '回到本机',
      backToNative: '切回本地',
      reloadHint: '重新加载这台设备的远程界面',
      reload: '重新加载',
      openInBrowser: '在浏览器中打开',
connecting: '正在连接…',
      opening: '正在打开',
      retry: '重试',
      emptyTitle: '还没有远程设备',
      emptyHint: '向对方要 8 位远程码，添加后就能在这里直接操作它的 DSH。',
    }
    var en = {
      title: 'Remote control',
      codeLabel: 'Remote code',
      relayUrl: 'Remote link',
      directUrl: 'Direct link',
      copy: 'Copy',
      copied: 'Copied',
      open: 'Open',
      relay: 'Relay',
      direct: 'Direct',
      online: 'connected',
      offline: 'not connected',
      disabled: 'Remote control is disabled',
      regenerate: 'Regenerate remote code',
      log: 'Activity',
      loading: 'Loading status…',
      actionFailed: 'Action failed',
      confirmRegenerate: 'The old link stops working immediately. Regenerate?',
      stop: 'Stop',
      enable: 'Enable',
      statusActive: 'Remote control is on',
      riskNote: 'Risk notice: the remote code grants full control of this machine. Please keep it safe and share it only with people you trust; stop and regenerate it when no longer needed.',
      relayFaceHosts: 'Relay face registered hosts',
      offlineHost: 'offline',
      close: 'Close',
      mountsTitle: 'Public mounts',
      mountsHint: 'Expose a local path prefix at its own public link: GET/HEAD/POST only, never carrying a session. Links look like /<code>/<name>/, with the name taken from the note below (duplicates get a suffix); a mount without a note gets a random-string address. Shares from plugins such as dashboards show up here; you can also add one by hand.',
      mountsLinkOnly: 'Remote GUI access is off; only the public-mount channel is running.',
      mountEmpty: 'No public mounts yet',
      mountPrefix: 'Local path prefix',
      mountLabel: 'Name (optional, used in the link)',
      mountAdd: 'Add mount',
      mountRemove: 'Remove',
      confirmRemoveMount: 'The public link stops working immediately. Remove?',
      mountStateOnline: 'Live',
      mountStateOffline: 'Waiting for relay',
      mountStateUnsupported: 'Relay is too old to support mounts',
      mountStateDisabled: 'Channel not started',
      mountStateError: 'Rejected by relay',
      ownerTitle: 'Remote access to this machine',
      devicesTitle: 'Remote devices',
      devicesHint: 'Click a device to open its DSH inside the app; the first entry is this machine.',
      dialogHint: 'Let other devices control this machine, or control another machine right here.',
      devicesEmpty: 'No remote devices yet. Ask for an 8-digit remote code and add it below.',
      localBadge: 'This machine',
      remoteBadge: 'Remote',
      addDevice: 'Add a remote device',
      addPlaceholder: 'Paste a remote link or an 8-digit code',
      addConfirm: 'Add and open',
      addVerifying: 'Checking…',
      cancel: 'Cancel',
      rename: 'Rename',
      remove: 'Remove',
      confirmRemove: 'Only removes it from this list; the other device is not affected. Remove?',
      copyLink: 'Copy link',
      regenerateCode: 'Regenerate remote code',
      stateOnline: 'Online',
      stateOffline: 'Offline',
      stateNogui: 'Remote GUI is turned off',
      stateUnknown: 'Invalid remote code',
      stateUnreachable: 'Relay unreachable',
      stateChecking: 'Checking…',
      errInvalidCode: 'Enter an 8-digit remote code or a full remote link',
      errSelfCode: 'This is the remote code of this machine',
      errLimit: 'The remote device list is full',
      errNotFound: 'The relay does not know this code. Check it, or make sure remote control is enabled on the other machine',
      apiMissing: 'This profile does not mount the remote-control owner API (for example a relay-only server), so this page cannot be used here.',
      backToLocal: 'Back to this machine',
      backToNative: 'Back to local',
      reloadHint: 'Reload this device’s remote view',
      reload: 'Reload',
      openInBrowser: 'Open in browser',
connecting: 'Connecting…',
      opening: 'Opening',
      retry: 'Retry',
      emptyTitle: 'No remote devices yet',
      emptyHint: 'Ask for an 8-digit remote code; once added you can operate that DSH right here.',
    }
    var pageT = function (key) { return key }

    /* ── 共享状态（模块级 store：一处变更，所有订阅的组件同步）───────────── */

    function createUiStore(initial) {
      var value = initial
      var listeners = new Set()
      return {
        get: function () { return value },
        set: function (next) {
          value = typeof next === 'function' ? next(value) : next
          listeners.forEach(function (listener) { listener() })
        },
        subscribe: function (listener) {
          listeners.add(listener)
          return function () { listeners.delete(listener) }
        },
      }
    }
    function same(value) { return value }
    function useUiStore(store, select) {
      var state = React.useState(function () { return select(store.get()) })
      var setValue = state[1]
      React.useEffect(function () {
        var update = function () {
          var next = select(store.get())
          setValue(function (prev) { return Object.is(prev, next) ? prev : next })
        }
        update()
        return store.subscribe(update)
      }, [store, select])
      return state[0]
    }
    var identity = same

    // 弹窗开关：顶部入口 / 远程页面的设备浮标 ⇄ overlay。
    var openStore = createUiStore(false)
    function setPanelOpen(value) { openStore.set(value) }
    function usePanelOpen() {
      var open = useUiStore(openStore, identity)
      return [open, setPanelOpen]
    }

    /* ── icon ─────────────────────────────────────────────────────────── */

    // ZCode 同款远程控制图标（lucide MonitorSmartphone，24 网格 stroke 风格）。
    function RemoteIcon(props) {
      var size = props && props.size ? props.size : 16
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', 'stroke-width': 2,
        'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        style: { display: 'block', flex: 'none' },
      },
        h('path', { d: 'M18 8V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h8' }),
        h('path', { d: 'M10 19v-3.96 3.15' }),
        h('path', { d: 'M7 19h5' }),
        h('rect', { width: 6, height: 10, x: 16, y: 12, rx: 2 }),
      )
    }

    // lucide unplug（停止/断开按钮图标，与 ZCode 停止钮同款）。
    function UnplugIcon(props) {
      var size = props && props.size ? props.size : 14
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', 'stroke-width': 2,
        'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        style: { display: 'block', flex: 'none' },
      },
        h('path', { d: 'm19 5 3-3' }),
        h('path', { d: 'm2 22 3-3' }),
        h('path', { d: 'M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4Z' }),
        h('path', { d: 'M7.5 13.5 10 11' }),
        h('path', { d: 'M10.5 16.5 13 14' }),
        h('path', { d: 'm12 6 6 6 2.3-2.3a2.4 2.4 0 0 0 0-3.4l-2.6-2.6a2.4 2.4 0 0 0-3.4 0Z' }),
      )
    }

    // lucide plug（开启/连接按钮图标，与停止钮的 unplug 配对同风格）。
    function PlugIcon(props) {
      var size = props && props.size ? props.size : 14
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', 'stroke-width': 2,
        'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        style: { display: 'block', flex: 'none' },
      },
        h('path', { d: 'M12 22v-5' }),
        h('path', { d: 'M9 8V2' }),
        h('path', { d: 'M15 8V2' }),
        h('path', { d: 'M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z' }),
      )
    }

    // lucide triangle-alert（风险提示卡图标）。
    function AlertIcon(props) {
      var size = props && props.size ? props.size : 14
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', 'stroke-width': 2,
        'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        style: { display: 'block', flex: 'none' },
      },
        h('path', { d: 'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z' }),
        h('path', { d: 'M12 9v4' }),
        h('path', { d: 'M12 17h.01' }),
      )
    }

    /* ── 属主 API + 状态轮询（全插件共用一个轮询器）────────────────────── */

    var statusStore = createUiStore(undefined)
    var probeStore = createUiStore({})
    /** 远程码 → 内嵌主文档版本（宿主侧探测从中转站的信息端点拿到）。内嵌地址带上它才能长缓存。 */
    var docVersionStore = createUiStore({})
    var errorStore = createUiStore('')
    var pollers = 0
    var pollTimer = null

    function post(body) {
      return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json() })
    }
    // statusStore：undefined = 还在读；null = 这个 profile 根本没挂属主接口（例如只当中转站用的
    // 服务器 profile：宿主面全关，属主 API 不挂载），界面给出说明而不是永远转圈。
    function refreshStatus() {
      return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'status' }) })
        .then(function (res) {
          if (res.status === 404 || res.status === 405) { statusStore.set(null); return { ok: false, error: 'owner API not mounted' } }
          if (!res.ok) throw new Error('HTTP ' + res.status)
          return res.json()
        }).then(function (data) {
          if (data && data.ok) statusStore.set(data.status)
          return data
        }).catch(function () { /* transient; next tick retries */ })
    }
    /** 第一个订阅者启动 3s 轮询，最后一个退订时停止。 */
    function useStatus() {
      React.useEffect(function () {
        pollers += 1
        if (pollers === 1) {
          refreshStatus()
          pollTimer = setInterval(refreshStatus, 3000)
        }
        return function () {
          pollers -= 1
          if (pollers === 0 && pollTimer) { clearInterval(pollTimer); pollTimer = null }
        }
      }, [])
      return useUiStore(statusStore, identity)
    }
    function useProbes() { return useUiStore(probeStore, identity) }

    var probeBusy = false
    var probeAt = 0
    /**
     * 让宿主逐台问中转站。定时器的调用 2s 内合并（弹窗打开、页面挂载、重试可能撞车）；
     * force（弹窗刚打开、进入远程页面、用户点重试）不受合并限制。
     */
    function probeAll(force) {
      if (probeBusy || (!force && Date.now() - probeAt < 2000)) return Promise.resolve()
      probeBusy = true
      probeAt = Date.now()
      return post({ action: 'devices-probe' }).then(function (data) {
        if (!(data && data.ok && Array.isArray(data.probes))) return
        var next = {}
        data.probes.forEach(function (probe) { next[probe.code] = probe.state })
        // 顺带记下各设备的内嵌主文档版本（只有在线设备带）。
        var versions = Object.assign({}, docVersionStore.get())
        data.probes.forEach(function (probe) { if (typeof probe.doc === 'string') versions[probe.code] = probe.doc })
        docVersionStore.set(versions)
        probeStore.set(next)
        // 未起别名的设备可能刚拿到宿主展示名。
        var status = statusStore.get()
        if (status && Array.isArray(data.devices)) statusStore.set(Object.assign({}, status, { devices: data.devices }))
      }).catch(function () { /* transient */ }).then(function () { probeBusy = false })
    }

    /** run：发一次属主请求，失败原因写进共享 error；成功清除。 */
    function run(body) {
      return post(body).then(function (data) {
        errorStore.set(data && data.ok ? '' : ((data && data.error) || pageT('actionFailed')))
        return data
      }).catch(function (error) { errorStore.set(String(error)); return { ok: false, error: String(error) } })
    }

    /**
     * 设为当前设备并打开「远程设备」页面（弹窗随之关闭）。页面按「当前设备」渲染，所以先等
     * 状态刷新落地再切页——提前切会先闪一下上一台。进入时收起本机左侧栏、离开时恢复
     * （见下方 useRemoteFocus）。
     */
    function connectDevice(code) {
      return post({ action: 'device-use', code: code })
        .then(function () { return refreshStatus() })
        .then(function () {
          setPanelOpen(false)
          try {
            if (pluginCtx && pluginCtx.layout) pluginCtx.layout.selectPanel(PANEL)
          } catch (error) { /* main 槽尚未就绪：留在当前页，侧栏入口仍可进 */ }
        })
        .catch(function () { return { ok: false } })
    }
    /** 「远程设备」页面此刻是否在前台（弹窗据此决定「回到本机」是否可用）。 */
    function isRemoteActive() {
      try {
        var info = pluginCtx && pluginCtx.layout && pluginCtx.layout.panelInfo
        return !!(info && info.getSnapshot && info.getSnapshot().activePanelId === PANEL)
      } catch (error) {
        return false
      }
    }
    function useRemoteActive() {
      var state = React.useState(isRemoteActive)
      React.useEffect(function () {
        var info = pluginCtx && pluginCtx.layout && pluginCtx.layout.panelInfo
        if (!info || typeof info.subscribe !== 'function') return undefined
        var update = function () { state[1](isRemoteActive()) }
        update()
        return info.subscribe(update)
      }, [])
      return state[0]
    }
    /** 回到本机：离开「远程设备」页面（侧栏按规则恢复），弹窗随之关闭。 */
    function backToLocal() {
      setPanelOpen(false)
      try {
        if (pluginCtx && pluginCtx.layout) pluginCtx.layout.selectPanel(null)
      } catch (error) { /* ignore */ }
    }
    /** 重新加载信号：弹窗里的「重新加载」+1，远程页面据此重建内嵌框。 */
    var reloadStore = createUiStore(0)

    /* ── owner panel pieces ───────────────────────────────────────────── */

    var cardStyle = {
      background: 'var(--dsw-alias-bg-layer-1)',
      border: '1px solid var(--dsw-alias-border-l1)',
      borderRadius: 12,
      padding: '16px 18px',
    }
    var labelStyle = { fontSize: 12, color: 'var(--dsw-alias-label-secondary)', marginBottom: 6 }
    var buttonStyle = {
      display: 'inline-flex', alignItems: 'center', gap: 6, height: 28, padding: '0 12px',
      whiteSpace: 'nowrap', flex: 'none',
      borderRadius: 8, border: '1px solid var(--dsw-alias-border-l1)', cursor: 'pointer',
      background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)', fontSize: 12,
    }
    var codeStyle = {
      fontFamily: 'var(--dsw-font-mono, ui-monospace, Menlo, monospace)',
      fontSize: 30, letterSpacing: 6, fontWeight: 700,
      color: 'var(--dsw-alias-label-primary)',
    }

    function LinkRow(props) {
      var t = props.t
      var label = props.label
      var url = props.url
      var state = React.useState(false)
      var copied = state[0]
      var setCopied = state[1]
      if (!url) return null
      var copy = function () {
        var done = function () { setCopied(true); setTimeout(function () { setCopied(false) }, 1500) }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(done, done)
        } else {
          var ta = document.createElement('textarea')
          ta.value = url
          document.body.appendChild(ta)
          ta.select()
          try { document.execCommand('copy') } catch (e) { /* noop */ }
          document.body.removeChild(ta)
          done()
        }
      }
      return h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 } },
        h('span', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)', flex: 'none', width: 62 } }, label),
        h('code', {
          style: {
            flex: 1, fontSize: 12, fontFamily: 'var(--dsw-font-mono, ui-monospace, Menlo, monospace)',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            color: 'var(--dsw-alias-label-primary)',
          },
        }, url),
        h('button', { type: 'button', onClick: copy, style: buttonStyle }, copied ? t('copied') : t('copy')),
        h('button', {
          type: 'button', style: buttonStyle,
          title: t('open'), 'aria-label': t('open'),
          onClick: function () { window.open(url, '_blank', 'noopener') },
        }, t('open')),
      )
    }

    // 活动记录（调试用）：默认折叠，点标题展开/收起。
    // 带 hooks 的组件必须以 h(Component, props) 渲染，禁止当普通函数调用。
    function LogCard(props) {
      var t = props.t
      var log = props.log
      var openPair = React.useState(false)
      var open = openPair[0]
      var setOpen = openPair[1]
      var entries = (log || []).slice().reverse()
      return h('div', { style: cardStyle },
        h('div', {
          role: 'button', tabIndex: 0,
          'aria-expanded': open ? 'true' : 'false',
          onClick: function () { setOpen(!open) },
          onKeyDown: function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setOpen(!open) } },
          style: {
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            cursor: 'pointer', userSelect: 'none', color: 'var(--dsw-alias-label-secondary)',
            marginBottom: open ? 6 : 0,
          },
        },
          h('span', { style: Object.assign({}, labelStyle, { marginBottom: 0 }) },
            t('log') + (entries.length ? '（' + String(entries.length) + '）' : '')),
          h('span', { style: { fontSize: 10, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' } }, '▾'),
        ),
        open ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 3, maxHeight: 220, overflowY: 'auto' } },
          entries.map(function (entry, index) {
            return h('div', { key: index, style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)', display: 'flex', gap: 8 } },
              h('span', { style: { flex: 'none', fontFamily: 'var(--dsw-font-mono, monospace)' } }, new Date(entry.time).toLocaleTimeString()),
              h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, entry.text),
            )
          }),
        ) : null,
      )
    }

    var MOUNT_STATE_KEYS = {
      online: 'mountStateOnline', offline: 'mountStateOffline', unsupported: 'mountStateUnsupported',
      disabled: 'mountStateDisabled', error: 'mountStateError',
    }
    var MOUNT_STATE_COLORS = {
      online: 'var(--dsw-alias-state-success-primary)',
      offline: 'var(--dsw-alias-label-secondary)',
      unsupported: 'var(--dsw-alias-state-warn-primary)',
      disabled: 'var(--dsw-alias-label-tertiary)',
      error: 'var(--dsw-alias-state-error-primary)',
    }
    var monoFamily = 'var(--dsw-font-mono, ui-monospace, Menlo, monospace)'
    var mutedStyle = { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' }

    // 复制到剪贴板：无论成败都回调（无剪贴板权限时也给「已复制」反馈）。
    function copyText(text, done) {
      var fallback = function () {
        var ta = document.createElement('textarea')
        ta.value = text
        document.body.appendChild(ta)
        ta.select()
        try { document.execCommand('copy') } catch (e) { /* noop */ }
        document.body.removeChild(ta)
        done()
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, fallback)
      } else {
        fallback()
      }
    }

    // 带 hooks 的组件必须以 h(Component, props) 渲染，禁止当普通函数调用。
    function CopyButton(props) {
      var t = props.t
      var state = React.useState(false)
      var copied = state[0]
      var setCopied = state[1]
      return h('button', {
        type: 'button', style: buttonStyle,
        onClick: function () {
          copyText(props.text, function () {
            setCopied(true)
            setTimeout(function () { setCopied(false) }, 1500)
          })
        },
      }, copied ? t('copied') : t('copy'))
    }

    // 公网挂载卡片：挂在 publicMount 上的每个前缀一行（状态、本机前缀、公网链接），
    // 底部可手动添加。GUI 关着时它照样显示——挂载通道与 GUI 开关是解耦的。
    function MountsCard(props) {
      var t = props.t
      var status = props.status
      var run = props.onAction
      var mounts = (status && Array.isArray(status.mounts)) ? status.mounts : []
      var prefixState = React.useState('')
      var labelState = React.useState('')
      var prefix = prefixState[0].trim()
      var add = function () {
        if (prefix === '') return
        run({ action: 'mount-create', prefix: prefix, label: labelState[0].trim() }).then(function (data) {
          if (data && data.ok) { prefixState[1](''); labelState[1]('') }
        })
      }
      var inputStyle = {
        height: 28, boxSizing: 'border-box', padding: '0 10px', borderRadius: 8,
        border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-base)',
        color: 'var(--dsw-alias-label-primary)', fontSize: 12, minWidth: 0, flex: 1,
      }
      // 一条链接：等宽地址 + 复制 + 打开。
      var linkRow = function (url) {
        return h('div', {
          title: url,
          style: { display: 'flex', alignItems: 'center', gap: 6 },
        },
          h('code', {
            style: {
              flex: 1, minWidth: 0, fontFamily: monoFamily, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              color: 'var(--dsw-alias-label-primary)',
            },
          }, url),
          h(CopyButton, { t: t, text: url }),
          h('button', {
            type: 'button', style: buttonStyle,
            title: t('open'), 'aria-label': t('open'),
            onClick: function () { window.open(url, '_blank', 'noopener') },
          }, t('open')),
        )
      }
      // plain：嵌在右栏的折叠卡里，不再套一层卡片、不重复标题。
      return h('div', { style: props.plain ? { minWidth: 0 } : cardStyle },
        props.plain ? null : h('div', { style: labelStyle }, t('mountsTitle')),
        h('div', { style: Object.assign({}, mutedStyle, { lineHeight: 1.5 }) }, t('mountsHint')),
        status.link && !status.enabled
          ? h('div', { style: Object.assign({}, mutedStyle, { marginTop: 6 }) }, t('mountsLinkOnly'))
          : null,
        mounts.length === 0
          ? h('div', { style: Object.assign({}, mutedStyle, { marginTop: 8 }) }, t('mountEmpty'))
          : h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 } },
            mounts.map(function (mount) {
              var stateKey = MOUNT_STATE_KEYS[mount.state] || 'mountStateOffline'
              return h('div', {
                key: mount.key,
                style: {
                  display: 'flex', flexDirection: 'column', gap: 4, padding: '8px 10px',
                  border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 8, fontSize: 12,
                },
              },
                h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
                  h('span', {
                    title: mount.key,
                    style: { fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--dsw-alias-label-primary)' },
                  }, mount.label || mount.key),
                  h('span', {
                    title: mount.reason || '',
                    style: { flex: 'none', color: MOUNT_STATE_COLORS[mount.state] || MOUNT_STATE_COLORS.offline },
                  }, t(stateKey)),
                  h('span', { style: { flex: 1 } }),
                  h('button', {
                    type: 'button', style: buttonStyle,
                    onClick: function () {
                      if (window.confirm(t('confirmRemoveMount'))) run({ action: 'mount-remove', key: mount.key })
                    },
                  }, t('mountRemove')),
                ),
                h('div', {
                  title: mount.prefix,
                  style: { fontFamily: monoFamily, color: 'var(--dsw-alias-label-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
                }, mount.prefix),
                mount.url
                  ? linkRow(mount.url)
                  : null,
              )
            }),
          ),
        h('div', { style: { display: 'flex', gap: 8, marginTop: 12, alignItems: 'center', flexWrap: 'wrap' } },
          h('input', {
            type: 'text', value: prefixState[0], placeholder: '/dsh-vibeboard/share/…', 'aria-label': t('mountPrefix'),
            onChange: function (ev) { prefixState[1](ev.target.value) },
            onKeyDown: function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); add() } },
            style: Object.assign({}, inputStyle, { flex: 2 }),
          }),
          h('input', {
            type: 'text', value: labelState[0], placeholder: t('mountLabel'), 'aria-label': t('mountLabel'),
            onChange: function (ev) { labelState[1](ev.target.value) },
            onKeyDown: function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); add() } },
            style: inputStyle,
          }),
          h('button', { type: 'button', style: buttonStyle, onClick: add, disabled: prefix === '' }, t('mountAdd')),
        ),
      )
    }

    /* ── 远程设备（控制端：本机去连别的宿主机）───────────────────────── */

    // 通用线性图标（lucide 24 网格，与下方 ZCode 同款远程图标同一笔画风格）。
    var ICON_PATHS = {
      plus: ['M5 12h14', 'M12 5v14'],
      trash: ['M3 6h18', 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6', 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2', 'M10 11v6', 'M14 11v6'],
      pencil: ['M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z', 'm15 5 4 4'],
      check: ['M20 6 9 17l-5-5'],
      refresh: ['M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8', 'M21 3v5h-5', 'M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16', 'M8 16H3v5'],
    back: ['m15 18-6-6 6-6'],
      more: ['M5 12h.01', 'M12 12h.01', 'M19 12h.01'],
      external: ['M15 3h6v6', 'M10 14 21 3', 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6'],
    }
    function Icon(props) {
      var size = props && props.size ? props.size : 14
      var args = ['svg', {
        viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', 'stroke-width': 2,
        'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        style: { display: 'block', flex: 'none' },
      }]
      ;(ICON_PATHS[(props && props.name) || ''] || []).forEach(function (d) { args.push(h('path', { d: d })) })
      return h.apply(null, args)
    }

    /** 链接里的码脱敏展示中间 4 位（防旁人瞥见）；复制走完整地址。 */
    function maskCode(code) {
      code = String(code == null ? '' : code)
      return code.length === 8 ? code.slice(0, 2) + '****' + code.slice(6) : code
    }
    function deviceLink(status, device) {
      return (device.origin || status.relayOrigin || '') + '/' + device.code + '/'
    }
    var STATE_KEYS = {
      online: 'stateOnline', offline: 'stateOffline', nogui: 'stateNogui',
      unknown: 'stateUnknown', unreachable: 'stateUnreachable',
    }
    var STATE_COLORS = {
      online: 'var(--dsw-alias-state-success-primary)',
      offline: 'var(--dsw-alias-label-tertiary)',
      nogui: 'var(--dsw-alias-state-warn-primary)',
      unknown: 'var(--dsw-alias-state-error-primary)',
      unreachable: 'var(--dsw-alias-state-warn-primary)',
    }
    function stateLabel(t, state) {
      if (!state) return t('stateChecking')
      return STATE_KEYS[state] ? t(STATE_KEYS[state]) : state
    }
    function StateDot(props) {
      return h('span', {
        'aria-hidden': true,
        style: { width: 8, height: 8, borderRadius: 999, flex: 'none', background: STATE_COLORS[props.state] || 'var(--dsw-alias-label-tertiary)' },
      })
    }
    var ERR_KEYS = {
      'device-invalid-code': 'errInvalidCode', 'device-self-code': 'errSelfCode',
      'device-limit': 'errLimit', 'device-not-found': 'errNotFound',
    }
    function errorText(t, error) {
      if (!error) return ''
      return ERR_KEYS[error] ? t(ERR_KEYS[error]) : String(error)
    }

    var inputStyle = {
      height: 28, boxSizing: 'border-box', padding: '0 10px', borderRadius: 8,
      border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-base)',
      color: 'var(--dsw-alias-label-primary)', fontSize: 12, minWidth: 0, flex: 1,
    }
    var primaryButtonStyle = Object.assign({}, buttonStyle, {
      background: 'var(--dsw-alias-state-business-primary)', border: '1px solid var(--dsw-alias-state-business-primary)',
      color: 'var(--dsw-alias-label-primary-foreground)',
    })
    var iconButtonStyle = {
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 26, height: 26, padding: 0,
      borderRadius: 7, border: '1px solid transparent', background: 'transparent', flex: 'none',
      color: 'var(--dsw-alias-label-secondary)', cursor: 'pointer',
    }
    var badgeStyle = {
      display: 'inline-flex', alignItems: 'center', flex: 'none', height: 20, padding: '0 8px', borderRadius: 999,
      border: '1px solid var(--dsw-alias-border-l1)', fontSize: 11, lineHeight: 1,
      color: 'var(--dsw-alias-label-secondary)', background: 'var(--dsw-alias-bg-base)',
    }
    var rowCardStyle = {
      border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 12, background: 'var(--dsw-alias-bg-base)',
      padding: '9px 12px', display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, textAlign: 'left',
    }
    var cardRowStyle = { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px 8px', minWidth: 0 }
    var cardNameStyle = {
      minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 'none', maxWidth: '46%',
      fontSize: 13, fontWeight: 600, color: 'var(--dsw-alias-label-primary)',
    }
    var cardCodeStyle = Object.assign({}, mutedStyle, { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: monoFamily })

    // 「已复制」反馈 1.5s 的复制小按钮。
    function CopyLinkButton(props) {
      var t = props.t
      var state = React.useState(false)
      var copied = state[0]
      var setCopied = state[1]
      return h('button', {
        type: 'button', style: buttonStyle, disabled: !!props.disabled,
        title: props.text ? props.text : undefined,
        onClick: function () {
          copyText(props.text, function () {
            setCopied(true)
            setTimeout(function () { setCopied(false) }, 1500)
          })
        },
      }, copied ? t('copied') : t('copyLink'))
    }

    // 本机卡片：固定第一项。远程页面开着时整卡可点 = 回到本机（与远程设备卡片对称）；
    // 主操作是开启/停止，另有复制链接、重新生成远程码。
    function LocalCard(props) {
      var t = props.t
      var status = props.status
      var remoteActive = !!props.remoteActive
      var busyState = React.useState(false)
      var busy = busyState[0]
      var setBusy = busyState[1]
      var toggle = function () {
        setBusy(true)
        Promise.resolve(props.onToggle(!status.enabled)).then(function () { setBusy(false) }, function () { setBusy(false) })
      }
      var back = function () {
        if (remoteActive && typeof props.onBack === 'function') props.onBack()
      }
      return h('div', {
        role: remoteActive ? 'button' : undefined,
        tabIndex: remoteActive ? 0 : undefined,
        title: remoteActive ? t('backToLocal') : undefined,
        onClick: function (ev) {
          if (!remoteActive) return
          var target = ev.target
          if (target && typeof target.closest === 'function' && target.closest('button, input, a')) return
          back()
        },
        onKeyDown: function (ev) {
          if (!remoteActive || ev.target !== ev.currentTarget) return
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); back() }
        },
        style: Object.assign({}, rowCardStyle, { cursor: remoteActive ? 'pointer' : 'default' }),
      },
        h('div', { style: cardRowStyle },
          h('span', { style: badgeStyle }, t('localBadge')),
          h('span', { style: Object.assign({}, cardNameStyle, { flex: 1, maxWidth: 'none' }), title: status.name }, status.name),
          remoteActive
            ? h('button', { type: 'button', style: primaryButtonStyle, onClick: back },
              h(Icon, { name: 'back', size: 13 }), t('backToLocal'))
            : null,
          h('button', {
            type: 'button', style: buttonStyle, disabled: busy, onClick: toggle,
            title: status.enabled ? t('riskNote') : t('enable'),
          },
            status.enabled ? h(UnplugIcon, { size: 13 }) : h(PlugIcon, { size: 13 }),
            status.enabled ? t('stop') : t('enable')),
        ),
        h('div', { style: cardRowStyle },
          h('span', {
            title: status.enabled ? t('statusActive') : t('disabled'),
            style: { display: 'inline-flex', alignItems: 'center', gap: 5, flex: 'none', fontSize: 12, color: STATE_COLORS[status.enabled ? 'online' : 'offline'] },
          },
            h(StateDot, { state: status.enabled ? 'online' : 'offline' }),
            h('code', { style: Object.assign({}, cardCodeStyle, { flex: 'none', fontSize: 12 }) }, maskCode(status.code))),
          h('span', { style: { flex: 1 } }),
          h(CopyLinkButton, { t: t, text: status.enabled ? status.relayUrlPublic : '' }),
          h('button', {
            type: 'button', style: buttonStyle, title: t('confirmRegenerate'),
            onClick: function () { if (window.confirm(t('confirmRegenerate'))) props.onRegenerate() },
          }, t('regenerateCode')),
        ),
      )
    }

    // 远程设备卡片（对齐 ZCode AssistMachineRowCard）：整卡即入口——点击即在应用内打开那台
    // 机器；当前设备（上次打开的）高亮，再点一次是回到它的页面。改名就地编辑；卡内按钮不冒泡触发选中。
    function DeviceCard(props) {
      var t = props.t
      var device = props.device
      var active = props.active
      var state = props.state
      var editingState = React.useState(false)
      var editing = editingState[0]
      var setEditing = editingState[1]
      var draftState = React.useState('')
      var draft = draftState[0]
      var setDraft = draftState[1]
      var busyState = React.useState(false)
      var busy = busyState[0]
      var setBusy = busyState[1]
      var selectable = !editing
      var commit = function () {
        setEditing(false)
        if (draft.trim() === device.name) return
        props.onRename(device.code, draft)
      }
      return h('div', {
        role: selectable ? 'button' : undefined,
        tabIndex: selectable ? 0 : undefined,
        'aria-current': active ? 'true' : undefined,
        title: selectable ? t('devicesHint') : undefined,
        onClick: function (ev) {
          if (!selectable) return
          var target = ev.target
          if (target && typeof target.closest === 'function' && target.closest('button, input, a')) return
          props.onSelect(device.code)
        },
        onKeyDown: function (ev) {
          if (!selectable || ev.target !== ev.currentTarget) return
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); props.onSelect(device.code) }
        },
        style: Object.assign({}, rowCardStyle, { cursor: selectable ? 'pointer' : 'default' }, active
          ? { borderColor: 'var(--dsw-alias-state-business-primary)', background: 'var(--dsw-alias-bg-layer-2)' }
          : ({})),
      },
        h('div', { style: cardRowStyle },
          h('span', { style: badgeStyle }, t('remoteBadge')),
          editing
            ? h('input', {
              type: 'text', value: draft, autoFocus: true, 'aria-label': t('rename'), disabled: busy,
              onChange: function (ev) { setDraft(ev.target.value) },
              onBlur: function () { if (!busy) commit() },
              onKeyDown: function (ev) {
                if (ev.key === 'Enter') { ev.preventDefault(); commit() }
                if (ev.key === 'Escape') { ev.preventDefault(); setEditing(false) }
              },
              style: Object.assign({}, inputStyle, { height: 24 }),
            })
            : h('span', { style: cardNameStyle, title: device.name }, device.name),
          editing ? null : h('button', {
            type: 'button', style: iconButtonStyle, title: t('rename'), 'aria-label': t('rename'),
            onClick: function () { setDraft(device.name); setEditing(true) },
          }, h(Icon, { name: 'pencil', size: 13 })),
          h('span', { style: { flex: 1 } }),
          h('span', {
            title: stateLabel(t, state),
            style: { display: 'inline-flex', alignItems: 'center', gap: 5, flex: 'none', fontSize: 12, color: STATE_COLORS[state] || 'var(--dsw-alias-label-tertiary)' },
          },
            h(StateDot, { state: state }),
            stateLabel(t, state)),
          h('button', {
            type: 'button', style: iconButtonStyle, disabled: busy,
            title: t('remove'), 'aria-label': t('remove'),
            onClick: function () {
              if (busy) return
              if (!window.confirm(t('confirmRemove'))) return
              setBusy(true)
              Promise.resolve(props.onRemove(device.code)).then(function () { setBusy(false) }, function () { setBusy(false) })
            },
          }, h(Icon, { name: 'trash', size: 13 })),
        ),
        h('div', { style: cardRowStyle },
          h('code', { style: cardCodeStyle, title: deviceLink(props.status, device) }, maskCode(device.code)),
          h(CopyLinkButton, { t: t, text: deviceLink(props.status, device) }),
          h('button', {
            type: 'button', style: buttonStyle, title: t('openInBrowser'), 'aria-label': t('openInBrowser'),
            onClick: function () { window.open(deviceLink(props.status, device), '_blank', 'noopener') },
          }, t('openInBrowser')),
          active
            ? h('button', {
              type: 'button', style: buttonStyle, title: t('reloadHint'), 'aria-label': t('reload'),
              onClick: function () { if (typeof props.onReload === 'function') props.onReload(device.code) },
            }, h(Icon, { name: 'refresh', size: 13 }), t('reload'))
            : null,
        ),
      )
    }

    // 添加远程设备：粘贴链接或 8 位码（分组也行）。格式校验与预检都在宿主侧——预检通过才入库
    // （与 ZCode 的 redeem 同义：只核实、不消费），成功后直接设为当前设备并打开。
    function AddDeviceForm(props) {
      var t = props.t
      var valueState = React.useState('')
      var value = valueState[0]
      var setValue = valueState[1]
      var busyState = React.useState(false)
      var busy = busyState[0]
      var setBusy = busyState[1]
      var errState = React.useState('')
      var err = errState[0]
      var setErr = errState[1]
      var submit = function () {
        if (busy) return
        var input = value.trim()
        if (input === '') { setErr(t('errInvalidCode')); return }
        setBusy(true)
        setErr('')
        post({ action: 'device-add', input: input }).then(function (data) {
          setBusy(false)
          if (data && data.ok) { setValue(''); props.onAdded(data); return }
          setErr(errorText(t, data && data.error) || t('actionFailed'))
        }).catch(function (error) {
          setBusy(false)
          setErr(String(error))
        })
      }
      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 6, marginTop: 'auto', padding: '10px 12px', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 12, background: 'var(--dsw-alias-bg-base)' } },
        h('div', { style: { display: 'flex', gap: 8, alignItems: 'center' } },
          h('input', {
            type: 'text', value: value, placeholder: t('addPlaceholder'), 'aria-label': t('addPlaceholder'),
            autoFocus: true, inputMode: 'url', spellCheck: false, disabled: busy, style: inputStyle,
            onChange: function (ev) { setValue(ev.target.value); setErr('') },
            onKeyDown: function (ev) {
              if (ev.key === 'Enter') { ev.preventDefault(); submit() }
              if (ev.key === 'Escape' && !busy) props.onCancel()
            },
          }),
          h('button', { type: 'button', style: buttonStyle, disabled: busy, onClick: props.onCancel }, t('cancel')),
          h('button', {
            type: 'button', style: primaryButtonStyle, disabled: busy || value.trim() === '', onClick: submit,
          }, busy ? h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 6 } }, h(Icon, { name: 'refresh', size: 13 }), t('addVerifying')) : t('addConfirm')),
        ),
        err ? h('div', { role: 'alert', style: { fontSize: 12, lineHeight: 1.5, color: 'var(--dsw-alias-state-error-primary)' } }, err) : null,
      )
    }

    // 左栏「远程设备」卡片：本机 + 远程设备列表 + 底部固定的添加入口。
    function DevicesColumn(props) {
      var t = props.t
      var status = props.status
      var probes = props.probes
      var addingState = React.useState(false)
      var adding = addingState[0]
      var setAdding = addingState[1]
    var devices = Array.isArray(status.devices) ? status.devices : []
var onAdded = function (data) {
      setAdding(false)
        refreshStatus()
        var next = Object.assign({}, probeStore.get())
        if (data.probe) next[data.device.code] = data.probe.state
        if (data.probe && typeof data.probe.doc === 'string') {
          var vs = Object.assign({}, docVersionStore.get())
          vs[data.device.code] = data.probe.doc
          docVersionStore.set(vs)
        }
        probeStore.set(next)
        // 核实通过且在线：直接进它的远程页面；离线/关着 GUI 的留在列表里，状态一眼可见。
        if (data.probe && data.probe.state === 'online') connectDevice(data.device.code)
      }
      return h('div', { style: Object.assign({}, cardStyle, { display: 'flex', flexDirection: 'column', flex: 1 }) },
        h('div', { style: { display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 12, flex: 'none' } },
          h('span', { style: { color: 'var(--dsw-alias-label-secondary)', marginTop: 1 } }, h(RemoteIcon, { size: 16 })),
          h('div', { style: { minWidth: 0 } },
            h('div', { style: { fontSize: 13, fontWeight: 600, color: 'var(--dsw-alias-label-primary)' } }, t('devicesTitle')),
            h('div', { style: Object.assign({}, mutedStyle, { lineHeight: 1.5 }) }, t('devicesHint')),
          ),
        ),
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8, maxHeight: '42vh', overflowY: 'auto', minHeight: 0, flex: 'none' } },
      h(LocalCard, {
        key: 'local', t: t, status: status,
        remoteActive: props.remoteActive, onBack: props.onBack,
        onToggle: props.onToggle, onRegenerate: props.onRegenerate,
      }),
          devices.length === 0
            ? h('div', { style: Object.assign({}, mutedStyle, { padding: '2px 2px 4px', lineHeight: 1.5 }) }, t('devicesEmpty'))
            : devices.map(function (device) {
              return h(DeviceCard, {
                key: device.code, t: t, device: device, status: status,
                active: status.activeCode === device.code, state: probes[device.code],
            onSelect: props.onSelect, onRemove: props.onRemove, onRename: props.onRename,
            onReload: props.onReload,
          })
        }),
      ),
      // 添加入口钉在卡片底部（与 ZCode 一致）：marginTop:auto 把它推到与右栏底边对齐。
        adding
          ? h(AddDeviceForm, { t: t, onAdded: onAdded, onCancel: function () { setAdding(false) } })
          : h('button', {
            type: 'button',
            style: Object.assign({}, buttonStyle, { justifyContent: 'center', width: '100%', marginTop: 12 }),
            onClick: function () { setAdding(true) },
          }, h(Icon, { name: 'plus', size: 13 }), t('addDevice')),
      )
    }

    /* ── 右栏：本机远程访问（属主控制）────────────────────────────────── */

    // 折叠卡：点标题展开/收起（公网挂载、活动记录共用）。
    function Collapsible(props) {
      var count = props.count ? '（' + String(props.count) + '）' : ''
      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 0 } },
        h('div', {
          role: 'button', tabIndex: 0,
          'aria-expanded': props.open ? 'true' : 'false',
          onClick: props.onToggle,
          onKeyDown: function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); props.onToggle() } },
          style: {
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', userSelect: 'none',
            color: 'var(--dsw-alias-label-primary)', fontSize: 13, fontWeight: 600, padding: '2px 0',
          },
        },
          h('span', null, props.title + count),
          h('span', { style: { fontSize: 10, color: 'var(--dsw-alias-label-secondary)', transform: props.open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' } }, '▾'),
        ),
        props.open ? h('div', { style: { marginTop: 6 } }, props.children) : null,
      )
    }

    function OwnerColumn(props) {
      var t = props.t
      var status = props.status
      var run = props.run
      var err = useUiStore(errorStore, identity)
      var mountsOpenState = React.useState(true)
      var mountsOpen = mountsOpenState[0]
      var setMountsOpen = mountsOpenState[1]
      if (!status) {
        return h('div', { style: Object.assign({}, mutedStyle, { padding: 4 }) }, t('loading'))
      }
      var mounts = Array.isArray(status.mounts) ? status.mounts : []
      return h('div', {
        style: {
          minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12,
          color: 'var(--dsw-alias-label-primary)', fontSize: 13,
        },
      },
        // 状态横幅：开关在左栏「本机」卡片上，这里只陈述现状 + 链接 + 风险提示。
        h('div', {
          style: Object.assign({}, cardStyle, { padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }),
        },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
            h(StateDot, { state: status.enabled ? 'online' : 'offline' }),
            h('span', { style: { fontSize: 13, fontWeight: 700, color: 'var(--dsw-alias-label-primary)' } }, t('ownerTitle')),
          ),
          h('div', { style: mutedStyle }, status.enabled ? t('statusActive') : t('disabled')),
          h(LinkRow, { key: 'relay', t: t, label: t('relayUrl'), url: status.enabled ? status.relayUrlPublic : undefined }),
          h(LinkRow, { key: 'direct', t: t, label: t('directUrl'), url: status.directUrl }),
          // 风险提示（弱化的注释条）：点侧栏图标即开启，这条是「知情」的最低限度——
          // 码等于整台机器的控制权。
          h('div', {
            role: 'note',
            style: { display: 'flex', gap: 8, alignItems: 'flex-start', background: 'var(--dsw-alias-bg-base)', borderRadius: 8 },
          },
            h('span', { style: { color: 'var(--dsw-alias-state-warn-primary)', marginTop: 2 } }, h(AlertIcon, { size: 13 })),
            h('span', { style: { flex: 1, minWidth: 0, fontSize: 12, lineHeight: 1.5, color: 'var(--dsw-alias-label-secondary)' } }, t('riskNote')),
          ),
        ),
        // 公网挂载（与 GUI 开关解耦，任何插件经 publicMount 服务挂上来的都在这里）
        h('div', { style: cardStyle },
          h(Collapsible, {
            title: t('mountsTitle'), count: mounts.length, open: mountsOpen,
            onToggle: function () { setMountsOpen(!mountsOpen) },
          }, h('div', { style: { marginTop: 10 } }, h(MountsCard, { t: t, status: status, onAction: run, plain: true }))),
        ),
        // Relay-face hosts card（服务器部署面板用；宿主面无此数据）
        (status.relayFace && status.relayFace.hosts && status.relayFace.hosts.length)
          ? h('div', { style: cardStyle },
            h('div', { style: labelStyle }, t('relayFaceHosts')),
            status.relayFace.hosts.map(function (host) {
              return h('div', { key: host.hostId, style: { fontSize: 12, display: 'flex', gap: 8, marginBottom: 4 } },
                h('span', null, host.online ? '🟢' : '⚪'),
                h('span', null, host.name + ' · ' + host.code + (host.online ? '' : '（' + t('offlineHost') + '）')),
              )
            }),
          )
          : null,
        // Log card（调试用途，默认折叠）
        h(LogCard, { t: t, log: status.log }),
        err ? h('div', { role: 'alert', style: { fontSize: 12, lineHeight: 1.5, color: 'var(--dsw-alias-state-error-primary)' } }, t('actionFailed') + '：' + errorText(t, err)) : null,
      )
    }

    /* ── dialog (shell.overlay)：远程控制弹窗 ─────────────────────────── */

    function RemotePanelDialog() {
      var t = pageT
      var pair = usePanelOpen()
      var open = pair[0]
      var setOpen = pair[1]
    var closeRef = React.useRef(null)
    // 必须每次渲染都调用（hooks 顺序不能随 status 变化）。
    var remoteActive = useRemoteActive()
    // 打开即强制探测一次（不受 2s 合并窗口限制），之后每 15s 让宿主问一遍中转站，
      // 列表里的在线状态保持新鲜（共享轮询器：别的界面已经在更快地探测时跟随它的节拍）。
      React.useEffect(function () {
        if (open) probeAll(true)
      }, [open])
      useProbePolling(open ? 15000 : 0)
      React.useEffect(function () {
        if (!open) return undefined
        var onKey = function (ev) {
          if (ev.key === 'Escape') { ev.stopPropagation(); setOpen(false) }
        }
        document.addEventListener('keydown', onKey)
        var timer = setTimeout(function () { if (closeRef.current) closeRef.current.focus() }, 0)
        return function () {
          document.removeEventListener('keydown', onKey)
          clearTimeout(timer)
        }
      }, [open])
      var status = useStatus()
      var probes = useProbes()
      if (!open) return null
      var run = function (body) {
        return post(body).then(function (data) {
          errorStore.set(data && data.ok ? '' : ((data && data.error) || pageT('actionFailed')))
          refreshStatus()
          return data
        }).catch(function (error) { errorStore.set(String(error)); return { ok: false, error: String(error) } })
      }
      var regenerate = function () { return run({ action: 'regenerate' }) }
      var removeDevice = function (code) { return run({ action: 'device-remove', code: code }) }
      var renameDevice = function (code, name) { return run({ action: 'device-rename', code: code, name: name }) }
      return h('div', {
        style: {
          position: 'absolute', inset: 0, zIndex: 10,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(0,0,0,0.45)',
        },
        onClick: function () { setOpen(false) },
      },
        h('div', {
          role: 'dialog', 'aria-modal': 'true', 'aria-label': t('title'),
          style: {
            width: 'min(920px, calc(100vw - 48px))', maxHeight: 'calc(100vh - 72px)',
            display: 'flex', flexDirection: 'column',
            background: 'var(--dsw-alias-bg-overlay)',
            border: '1px solid var(--dsw-alias-border-l1)',
            borderRadius: 14, boxShadow: '0 18px 48px rgba(0,0,0,0.35)',
            overflow: 'hidden',
          },
          onClick: function (ev) { ev.stopPropagation() },
        },
          // Header：图标徽标 + 标题 + 说明（对齐 ZCode 远程控制弹窗）
          h('div', {
            style: {
              display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px',
              borderBottom: '1px solid var(--dsw-alias-border-l1)', flex: 'none',
            },
          },
            h('span', {
              style: {
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none',
                width: 40, height: 40, borderRadius: 12,
                border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-1)',
                color: 'var(--dsw-alias-state-business-primary)',
              },
            }, h(RemoteIcon, { size: 22 })),
            h('div', { style: { minWidth: 0 } },
              h('div', { style: { fontSize: 15, fontWeight: 700, color: 'var(--dsw-alias-label-primary)' } }, t('title')),
              h('div', { style: Object.assign({}, mutedStyle, { lineHeight: 1.4 }) }, t('dialogHint')),
            ),
            h('span', { style: { flex: 1 } }),
            h('button', {
              type: 'button', ref: closeRef, 'aria-label': t('close'), title: t('close'),
              onClick: function () { setOpen(false) },
              style: Object.assign({}, iconButtonStyle, {
                width: 28, height: 28, border: '1px solid var(--dsw-alias-border-l1)',
                background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)', fontSize: 14,
              }),
            }, '✕'),
          ),
          // Body：左栏远程设备 / 右栏本机访问；窄窗口自动上下堆叠。
          h('div', { style: { overflowY: 'auto', minHeight: 0 } },
            h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 14, padding: 16, alignItems: 'stretch' } },
              h('div', { style: { flex: '3 1 380px', minWidth: 0, display: 'flex', flexDirection: 'column' } },
                status === null
                  ? h('div', { style: Object.assign({}, cardStyle, mutedStyle, { minHeight: 120, lineHeight: 1.6 }) }, t('apiMissing'))
                  : status
                  ? h(DevicesColumn, {
                    t: t, status: status, probes: probes,
              onSelect: connectDevice, onRemove: removeDevice, onRename: renameDevice,
      remoteActive: remoteActive,
      onBack: backToLocal,
              // 「重新加载」= 打开这台设备并重建内嵌框。
              onReload: function (code) {
                reloadStore.set(function (n) { return n + 1 })
                connectDevice(code)
              },
              onToggle: function (next) { return run({ action: 'set-enabled', value: next }) },
              onRegenerate: regenerate,
                  })
                  : h('div', { style: Object.assign({}, cardStyle, mutedStyle) }, t('loading'))),
              h('div', { style: { flex: '2 1 290px', minWidth: 0 } },
                h(OwnerColumn, { t: t, status: status, run: run })),
            ),
          ),
        ),
      )
    }

    /* ── 远程设备：每台设备一个主区面板（内嵌它的 GUI）+ 侧栏设备行 ─────────── */

    // 内嵌框的权限：脚本/同源存储/表单/弹窗/对话框/下载都要（远程 GUI 是完整应用），
    // 唯独不给顶层导航——远程页面因此碰不到本机应用。
    var FRAME_SANDBOX = 'allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-downloads'
    var THEME_MESSAGE = 'dsh-remote-relay:theme'
    /** 打在 <html> 上的标记：远程页面挂载且本机侧栏收起时，隐藏宿主浮在主区左上角的窗口控件。 */
    var IMMERSIVE_MARK = 'data-dsh-remote-relay-immersive'
    /**
     * 打在 <html> 上的标记：本应用是带红绿灯的 macOS 窗口（非全屏）。内嵌的远程页面据此给自己的
     * 侧栏让出顶部一条带（红绿灯浮在它左上角）；全屏没有红绿灯，摘掉标记。内嵌页只认内嵌地址上的
     * ?darwin=1 / 不带（中转站注入的样式按它生效），所以标记一变要重建内嵌框。
     */
    var DARWIN_MARK = 'data-dsh-remote-relay-darwin'
    function isDarwinWindow() {
      try {
        var root = document.documentElement
        return !!root && root.getAttribute('data-platform') === 'darwin' && !root.hasAttribute('data-fullscreen')
      } catch (error) {
        return false
      }
    }
    /** 把「是否带红绿灯」写进 <html>，返回当前值。 */
    function syncDarwinMark() {
      var root = document.documentElement
      var on = isDarwinWindow()
      if (root && typeof root.setAttribute === 'function') {
        try {
          if (on) root.setAttribute(DARWIN_MARK, '1')
          else root.removeAttribute(DARWIN_MARK)
        } catch (error) { /* ignore */ }
      }
      return on
    }
    /** 顶部入口的边长：与侧栏「收起/展开」按钮同尺寸（28px），排在一起像同一排控件。 */
    var ENTRY_SIZE = 28
    /** 当前设备：最近一次打开的那台（宿主记的 activeCode）。 */
    function activeDevice(status) {
      var devices = status && Array.isArray(status.devices) ? status.devices : []
      return devices.find(function (item) { return String(item.code) === String(status.activeCode) }) || null
    }
    /** 设备名首字（头像字母）；空名退回「#」。 */
    function initialOf(name) {
      return String(name == null ? '' : name).trim().charAt(0).toUpperCase() || '#'
    }

    // 状态探测的轮询：谁在界面上展示状态，谁登记一个间隔（弹窗打开期间、远程页面挂载期间、
    // 侧栏有设备行期间）；取其中最短的作为全局节拍，最后一个退订时停止。
    var probePollers = new Map()
    var probeTimer = null
    var probeInterval = 0
    function restartProbePolling() {
      var next = 0
      probePollers.forEach(function (ms) { if (ms > 0 && (next === 0 || ms < next)) next = ms })
      if (next === probeInterval) return
      if (probeTimer) { clearInterval(probeTimer); probeTimer = null }
      probeInterval = next
      if (next > 0) {
        probeAll(true)
        probeTimer = setInterval(function () { probeAll() }, next)
      }
    }
    /** intervalMs 为 0 表示「暂不轮询」。 */
    function useProbePolling(intervalMs) {
      React.useEffect(function () {
        var token = {}
        probePollers.set(token, intervalMs)
        restartProbePolling()
        return function () {
          probePollers.delete(token)
          restartProbePolling()
        }
      }, [intervalMs])
    }

    /** 本机左侧栏此刻是否收起（宿主把状态写在框架元素上）。 */
    function sidebarCollapsed() {
      try { return !!document.querySelector('[data-sidebar-collapsed]') } catch (error) { return false }
    }
    /**
     * 本机侧栏「此刻」是否收起，随宿主改写框架元素上的属性实时更新。收起时宿主自己的控件
     * （macOS 红绿灯、 「打开侧边栏」）会浮到主区左上角，远程页面要据此让位。
     */
    function useSidebarCollapsed() {
    var state = React.useState(sidebarCollapsed)
    var setCollapsed = state[1]
    var tickState = React.useState(0)
    var setTick = tickState[1]
    tickState[0] // 全屏切换等不改变布尔值的变化也触发一次渲染
    React.useEffect(function () {
      if (typeof MutationObserver !== 'function' || !document.documentElement) return undefined
        // 只读属性变化、只在布尔值真的变了时 set（等值不触发重渲染），不写任何 DOM。
      var observer = new MutationObserver(function () {
        setCollapsed(sidebarCollapsed())
        // 全屏切换会改 leading-clearance（红绿灯显隐）：值没变也要重渲染一次，让贴边的把手挪位。
        setTick(function (n) { return n + 1 })
      })
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-sidebar-collapsed', 'data-fullscreen'], subtree: true })
        return function () { observer.disconnect() }
      }, [])
      return state[0]
    }
  function toggleSidebar() {
      try {
        if (pluginCtx && pluginCtx.layout && typeof pluginCtx.layout.toggleSidebar === 'function') {
          pluginCtx.layout.toggleSidebar()
        } else {
          var button = document.querySelector('[data-sidebar-toggle]')
          if (button) button.click()
        }
      } catch (error) { /* 布局服务不可用：保持现状 */ }
    }
    var remoteFocus = { before: null, pending: null, timer: null }
    /** active：页面此刻是否在显示某台设备的远程界面（空态页是本机页面，不动侧栏）。 */
    function useRemoteFocus(active) {
      React.useEffect(function () {
        if (!active) return undefined
        if (remoteFocus.timer) {
          clearTimeout(remoteFocus.timer)
          remoteFocus.timer = null
          remoteFocus.before = remoteFocus.pending
          remoteFocus.pending = null
        }
        if (remoteFocus.before === null) {
          remoteFocus.before = sidebarCollapsed()
          if (!remoteFocus.before) toggleSidebar()
        }
        var release = function () {
          var before = remoteFocus.before
          remoteFocus.before = null
          if (before === null) return
          remoteFocus.pending = before
          remoteFocus.timer = setTimeout(function () {
            remoteFocus.timer = null
            remoteFocus.pending = null
            if (before === false && sidebarCollapsed()) toggleSidebar()
          }, 0)
        }
        return release
      }, [active])
    }


    /** 本应用当前是否深色（主题呈现器写在 body 上的属性）。 */
    function localTheme() {
      try {
        return document.body && typeof document.body.hasAttribute === 'function' && document.body.hasAttribute('data-ds-dark-theme') ? 'dark' : 'light'
      } catch (error) {
        return ''
      }
    }
    function useLocalTheme() {
      var state = React.useState(localTheme)
      var setTheme = state[1]
      React.useEffect(function () {
        if (typeof MutationObserver !== 'function' || !document.body) return undefined
        var observer = new MutationObserver(function () { setTheme(localTheme()) })
        observer.observe(document.body, { attributes: true, attributeFilter: ['data-ds-dark-theme'] })
        return function () { observer.disconnect() }
      }, [])
      return state[0]
    }

    function Spinner() {
      return h('span', {
        'aria-hidden': true,
        style: {
          width: 14, height: 14, flex: 'none', borderRadius: '50%',
          border: '2px solid var(--dsw-alias-border-l3)', borderTopColor: 'var(--dsw-alias-state-business-primary)',
          animation: 'dsh-remote-relay-spin 0.8s linear infinite',
        },
      })
    }

    // 远程 GUI 的承载框。挂载时的主题写进地址（启动前就对齐画布底色，避免闪一下对面的
    // 主题）；之后本应用切换明暗经 postMessage 通知，内嵌页里的注入脚本负责跟随。
    // 内嵌页也会回报自己的状态（商标行是否已去掉、侧栏是否收起），只认来自这个框、这个 origin 的消息。
    function RemoteFrame(props) {
      var device = props.device
      var origin = props.origin
      var theme = useLocalTheme()
      var frozen = React.useRef(theme)
      var loadedState = React.useState(false)
      var loaded = loadedState[0]
      var setLoaded = loadedState[1]
      var ref = React.useRef(null)
      // 内嵌主文档的版本：带上它，中转站才给这份文档长缓存（版本变了地址就变，旧缓存自然失效）。
      // 没拿到版本（旧中转站 / 还没探测过）就不带，中转站照旧不缓存。
      var docVersions = useUiStore(docVersionStore, identity)
      var docVersion = docVersions[device.code] || ''
      var url = deviceLink({ relayOrigin: origin }, device) + '?embed=1' + (frozen.current ? '&theme=' + frozen.current : '') + (props.darwin ? '&darwin=1' : '') + (docVersion ? '&v=' + docVersion : '')
      React.useEffect(function () {
        var frame = ref.current
        if (!loaded || !frame || !frame.contentWindow) return
        try { frame.contentWindow.postMessage({ type: THEME_MESSAGE, theme: theme }, origin) } catch (error) { /* 跨源受限：忽略 */ }
      }, [theme, loaded])
      React.useEffect(function () {
        if (typeof window.addEventListener !== 'function') return undefined
        var onMessage = function (ev) {
          var frame = ref.current
          var data = ev && ev.data
          if (!frame || !frame.contentWindow || !ev || ev.source !== frame.contentWindow || ev.origin !== origin) return
          if (!data || data.source !== 'dsh-remote-relay-embed' || data.type !== 'state') return
          if (typeof props.onEmbedState === 'function') {
            props.onEmbedState({
              brandless: data.brandless === true,
              sidebarCollapsed: data.sidebarCollapsed === true,
              anchorY: typeof data.anchorY === 'number' && isFinite(data.anchorY) ? data.anchorY : null,
              newSessionY: typeof data.newSessionY === 'number' && isFinite(data.newSessionY) ? data.newSessionY : null,
              newSessionX: typeof data.newSessionX === 'number' && isFinite(data.newSessionX) ? data.newSessionX : null,
              darwin: data.darwin === true,
            })
          }
        }
        window.addEventListener('message', onMessage)
        return function () { window.removeEventListener('message', onMessage) }
      }, [origin, props.onEmbedState])
      return h('div', {
        style: { position: 'relative', width: '100%', height: '100%', minHeight: 0, minWidth: 0, background: 'var(--dsw-alias-bg-base)' },
      },
        h('iframe', {
          ref: ref, src: url, title: device.name,
          sandbox: FRAME_SANDBOX, allow: 'clipboard-read; clipboard-write', referrerPolicy: 'no-referrer',
          onLoad: function () { setLoaded(true) },
          style: { display: 'block', width: '100%', height: '100%', border: 0, background: 'var(--dsw-alias-bg-base)' },
        }),
        loaded ? null : h('div', {
          style: {
            position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
            background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-secondary)', fontSize: 13,
          },
        },
          h(Spinner),
          h('span', null, pageT('opening') + ' ' + device.name + '…'),
        ),
      )
    }

    // 对方不在线时的状态面板：说清原因 + 重试（页面级轮询每 5s 也会自动重试）。
    function StatePanel(props) {
      var t = props.t
      var device = props.device
      var state = props.state
      return h('div', {
        style: {
          position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          gap: 10, padding: 24, color: 'var(--dsw-alias-label-secondary)', fontSize: 13, textAlign: 'center',
        },
      },
        state
          ? h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14, color: STATE_COLORS[state] || 'var(--dsw-alias-label-secondary)' } },
            h(StateDot, { state: state }), stateLabel(t, state))
          : null,
        h('div', { style: { maxWidth: 420, lineHeight: 1.6 } }, device.name + ' · ' + maskCode(device.code)),
        h('div', { style: { display: 'flex', gap: 8 } },
          h('button', { type: 'button', style: buttonStyle, onClick: function () { probeAll(true) } }, h(Icon, { name: 'refresh', size: 13 }), t('retry')),
        ),
      )
    }

    // 「设备头像」：圆角方块里的设备名首字，当前设备用品牌色描边；右上角小圆点标异常状态。
    function avatarStyle(size, highlighted) {
      return {
        position: 'relative', width: size, height: size, padding: 0, flex: 'none', boxSizing: 'border-box',
        borderRadius: Math.max(6, Math.round(size * 0.3)), display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        fontSize: Math.max(9, Math.round(size * 0.5)), fontWeight: 700, lineHeight: 1,
        border: highlighted ? '1.5px solid var(--dsw-alias-state-business-primary)' : '1px solid var(--dsw-alias-border-l1)',
        background: highlighted ? 'var(--dsw-alias-bg-layer-2)' : 'var(--dsw-alias-bg-base)',
        color: highlighted ? 'var(--dsw-alias-state-business-primary)' : 'var(--dsw-alias-label-secondary)',
      }
    }
    /**
     * 头像里的内容：起过别名的设备用首字；没起过的（缺省名「DSH <码>」）首字都是 D，
     * 分不清，改用远程图标——图标 = 一台没命名的 DSH 机器，字母 = 别名首字。
     */
    function avatarContent(device, size) {
      if (device && device.named !== false && !/^DSH \d{8}$/.test(String(device.name || ''))) return initialOf(device.name)
      return h(RemoteIcon, { size: Math.max(10, Math.round(size * 0.62)) })
    }
    function StatusBadge(props) {
      var state = props.state
      if (!state || state === 'online') return null
      return h('span', {
        'aria-hidden': true,
        style: {
          position: 'absolute', right: -1, top: -1, width: 8, height: 8, borderRadius: 999,
          boxShadow: '0 0 0 2px var(--dsw-specific-sidebar-fill, var(--dsw-alias-bg-base))',
          background: STATE_COLORS[state] || 'var(--dsw-alias-label-tertiary)',
        },
      })
    }

      /**
       * 一台设备的远程页面：远程界面铺满整个主区，顶部不留任何标题栏带。
       * 本机侧栏收起时，宿主的「打开侧栏」「新会话」会浮在主区左上角压住远程界面——页面挂载
       * 期间给 <html> 打一个标记把它们藏起来（卸载即撤）。回到本机改用贴着左边框的一个
       * 左三角把手（入口图标在侧栏里，侧栏收起后看不到），与远程界面「收起/展开侧栏」按钮垂直居中。
       *
       * macOS 窗口模式（有红绿灯、非全屏）：红绿灯浮在远程界面侧栏的左上角、压住商标。宿主自己的
       * 侧栏在这种情况下会顶部让出一条带（商标行下移）；这里让内嵌的远程界面照做——<html> 打上
       * darwin 标记，内嵌地址带 ?darwin=1，中转站注入的样式按它给远程侧栏让位。全屏没有红绿灯，
       * 标记摘掉、地址不带参数，所以标记一变就重建内嵌框。
       */
      function RemoteSession(props) {
        var t = props.t
        var device = props.device
        var status = props.status
        var probes = props.probes
        var state = probes[device.code]
        var nonce = useUiStore(reloadStore, identity)
        // 对方确定连不上（宿主机离线 / 关了远程 GUI / 码已失效）才撤下内嵌框给出说明；
        // 中转站瞬时连不上时保留现场，由内嵌框里的远程界面自己显示重连。
        var down = state === 'offline' || state === 'nogui' || state === 'unknown'
        var localCollapsed = useSidebarCollapsed()
        var embedPair = React.useState(null)
        React.useEffect(function () {
          var root = document.documentElement
          if (!localCollapsed || !root || typeof root.setAttribute !== 'function') return undefined
          root.setAttribute(IMMERSIVE_MARK, '')
          return function () {
            try { root.removeAttribute(IMMERSIVE_MARK) } catch (error) { /* ignore */ }
          }
        }, [localCollapsed])
        // 是否带红绿灯（macOS 窗口、非全屏）：内嵌的远程侧栏据此下移。全屏切换由 <html data-fullscreen>
        // 反映，盯住它；变了就同步标记（重建内嵌框，让地址上的 ?darwin= 跟着变）。
        var darwinState = React.useState(syncDarwinMark)
        var darwin = darwinState[0]
        React.useEffect(function () {
          if (typeof MutationObserver !== 'function' || !document.documentElement) return undefined
          var observer = new MutationObserver(function () {
            var next = syncDarwinMark()
            darwinState[1](function (prev) { return prev === next ? prev : next })
          })
          observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-fullscreen', 'data-platform'] })
          return function () {
            observer.disconnect()
            // 离开远程页面：标记随之撤掉（它只对内嵌的远程侧栏有意义，不能漏到别的页面上）。
            try { document.documentElement.removeAttribute(DARWIN_MARK) } catch (error) { /* ignore */ }
          }
        }, [])
          return h('div', { style: { position: 'relative', height: '100%', minHeight: 0, minWidth: 0, background: 'var(--dsw-alias-bg-base)' } },
            h('div', { key: 'frame-' + String(nonce), style: { position: 'absolute', inset: 0 } },
              down
                ? h(StatePanel, { t: t, device: device, state: state })
                : h(RemoteFrame, { device: device, origin: status.relayOrigin, onEmbedState: embedPair[1], darwin: darwin })),
            // 「切回本地」：固定在页面左下角的 10px 宽毛玻璃条（里面一个灰色小三角），贴着左边框；
            // 点击区域就是这条本身；位置不依赖内嵌页回报，任何布局下都在。悬停变蓝、三角变白。
            h('button', {
              className: 'dsh-remote-relay-back',
              type: 'button', title: t('backToNative'), 'aria-label': t('backToNative'),
              onClick: backToLocal,
            }, h('span', { className: 'dsh-remote-relay-back-bar' }, h(TriangleLeft, { size: 10 }))),
          )
        }

      // 实心左三角（「切回本地」把手的指向标）：随 currentColor 取色。
      function TriangleLeft(props) {
        var size = props && props.size ? props.size : 10
        return h('svg', {
          viewBox: '0 0 16 24', width: Math.round(size * 0.7), height: size, 'aria-hidden': true,
          style: { display: 'block', flex: 'none' },
        }, h('polygon', { points: '13,4 4,12 13,20', fill: 'currentColor' }))
      }

    // 「远程设备」页面：有当前设备就是它的远程界面（铺满整个主区），否则是空态 + 添加入口。
    // 切换设备只换 RemoteSession（按设备 key 重建），本组件不卸载——侧栏的收起/恢复不受影响。
    function RemotePage() {
      var t = pageT
      var status = useStatus()
      var probes = useProbes()
      useProbePolling(5000)
      var device = status ? activeDevice(status) : null
      useRemoteFocus(!!device)
      if (status === null) {
        return h('div', { style: { padding: 24, color: 'var(--dsw-alias-label-secondary)', fontSize: 13, lineHeight: 1.6 } }, t('apiMissing'))
      }
      if (!status) {
        return h('div', { style: { padding: 24, color: 'var(--dsw-alias-label-secondary)', fontSize: 13 } }, t('loading'))
      }
      if (device) {
        return h('div', { style: { height: '100%', minHeight: 0, minWidth: 0 } },
          h(RemoteSession, { key: String(device.code), t: t, device: device, status: status, probes: probes }))
      }
      return h('div', {
        style: {
          height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          gap: 8, padding: 24, boxSizing: 'border-box', textAlign: 'center',
          color: 'var(--dsw-alias-label-secondary)', fontSize: 13,
        },
      },
        h('span', { style: { color: 'var(--dsw-alias-state-business-primary)', marginBottom: 6 } }, h(RemoteIcon, { size: 36 })),
        h('div', { style: { fontSize: 15, fontWeight: 700, color: 'var(--dsw-alias-label-primary)' } }, t('emptyTitle')),
        h('div', { style: { maxWidth: 380, lineHeight: 1.6 } }, t('emptyHint')),
        h('div', { style: { marginTop: 8 } },
          h('button', {
            type: 'button', style: primaryButtonStyle,
            onClick: function () { setPanelOpen(true) },
          }, h(Icon, { name: 'plus', size: 13 }), t('addDevice'))),
      )
    }

    /**
     * 顶部入口（全局，挂在 shell.overlay 上）：窗口左上角的一枚远程图标，点开「远程控制」
     * 弹窗——切换设备、回到本机、添加设备都在里面。位置与宿主的窗口控件同一条线：
     *   · 本机侧栏可见：落在侧栏商标行的右端、「收起侧栏」按钮左侧；
     *   · 本机侧栏收起：不显示（左上角那一排是宿主自己的窗口控件，要进弹窗先展开侧栏）。
     * 远程页面开着时显示当前设备的头像，其它时候是远程图标（开过某台设备后用品牌色）。
     * 位置靠运行时量几何（收起/展开是 transform 过渡，挂载后逐帧重测 ~600ms）。
     */
    function RemoteEntry() {
      var status = useStatus()
      var probes = useProbes()
      var remoteActive = useRemoteActive()
      var pair = usePanelOpen()
      useProbePolling(remoteActive ? 20000 : 0)
      var posState = React.useState(null)
      var pos = posState[0]
      var setPos = posState[1]
      var ref = React.useRef(null)
      // macOS 桌面端：Electron 只在某个元素的 computed app-region 变化时才重收窗口拖拽区
      // (electron#32341)。本按钮是量完几何才移到位的浮层；不“脏”一下，它落到拖拽区之上时
      // 会点不动、也没有 hover（图标挪过位置后保留这道保险，成本为零）。
      React.useLayoutEffect(function () {
        var el = ref.current
        if (!el || !pos || !document.documentElement || typeof requestAnimationFrame !== 'function') return undefined
        if (document.documentElement.getAttribute('data-platform') !== 'darwin') return undefined
        el.style.webkitAppRegion = 'drag'
        var raf = requestAnimationFrame(function () { el.style.webkitAppRegion = 'no-drag' })
        return function () {
          cancelAnimationFrame(raf)
          if (el.style.webkitAppRegion === 'drag') el.style.webkitAppRegion = 'no-drag'
        }
      }, [pos])
      React.useLayoutEffect(function () {
        var measure = function () {
          // 侧栏收起：隐藏。收起成图标栏后底部那一行只剩一个居中的头像，右边没有位置放图标。
          var next = null
          if (!sidebarCollapsed()) {
            try {
              // 锚点是侧栏底部的账号行（settingsArea，宿主占用的那一行，插件插不进同排元素）：
              // 运行时量它的真实几何，把图标钉到它的右端。不写死偏移——别的插件往底部注册卡片
              // 把账号行顶下去时，图标始终跟着账号行。锚不到（结构变了/不在侧栏里）就保持隐藏。
              var seat = document.querySelector('div[class*="settingsArea"]')
              if (seat && !(seat.closest && seat.closest('[role="dialog"]'))) {
                var r = seat.getBoundingClientRect()
                if (r.width > 0 && r.height > 0) {
                  // 右缘往里 12px、与账号行垂直居中（同 6b21258 那版本机侧栏图标）。
                  next = { left: r.right - ENTRY_SIZE - 12, top: r.top + (r.height - ENTRY_SIZE) / 2 }
                }
              }
            } catch (error) {
              next = null
            }
          }
          setPos(function (prev) {
            return (prev && next && prev.left === next.left && prev.top === next.top) ? prev : next
          })
        }
        measure()
        // 收起/展开是 transform 过渡：量一次会停在动画中间帧，逐帧重测 ~750ms 覆盖整个动画；
        // 之后靠下面的观察者管真实变化（侧栏状态一变就再测一轮）。
        var frames = 0
        var raf = 0
        var track = function () {
          if (typeof requestAnimationFrame !== 'function' || raf) return
          frames = 0
          var tick = function () {
            measure()
            frames += 1
            if (frames < 45) raf = requestAnimationFrame(tick)
            else raf = 0
          }
          raf = requestAnimationFrame(tick)
        }
        track()
        var ro = null
        if (typeof ResizeObserver === 'function' && document.body) {
          ro = new ResizeObserver(function () { measure() })
          ro.observe(document.body)
          // 账号行自身尺寸变化（别的插件的底部卡片把它顶下去/收起来）也要重测。
          var seat = document.querySelector('div[class*="settingsArea"]')
          if (seat) ro.observe(seat)
        }
        var onResize = typeof window.addEventListener === 'function'
        if (onResize) window.addEventListener('resize', measure)
        var observer = null
        if (typeof MutationObserver === 'function' && document.documentElement) {
          // 侧栏收起/展开：隐藏 ↔ 回到账号行右端。
          observer = new MutationObserver(function () {
            measure()
            track()
          })
          observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-sidebar-collapsed'], subtree: true })
        }
        return function () {
          if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf)
          if (ro) ro.disconnect()
          if (observer) observer.disconnect()
          if (onResize) window.removeEventListener('resize', measure)
        }
      }, [])
      var device = remoteActive && status ? activeDevice(status) : null
      var state = device ? probes[device.code] : undefined
      return h('div', {
        'data-dsh-remote-relay-entry': '',
        style: { position: 'fixed', zIndex: 3, left: pos ? pos.left : -9999, top: pos ? pos.top : -9999 },
      },
        h('button', {
          ref: ref,
          className: 'dsh-remote-relay-entry',
          type: 'button', title: device ? device.name + ' · ' + maskCode(device.code) + ' — ' + pageT('title') : pageT('title'),
          'aria-label': pageT('title'), 'aria-haspopup': 'dialog', 'aria-expanded': pair[0] ? 'true' : 'false',
          onClick: function () { pair[1](true) },
          className: 'dsh-remote-relay-entry',
          // 与侧栏「收起/展开」按钮同款：透明底、无边框、次级色；悬停的灰色底见 apply 里注入的样式。
          style: {
            width: ENTRY_SIZE, height: ENTRY_SIZE, padding: 0, boxSizing: 'border-box', position: 'relative',
            border: 'none', borderRadius: 8, cursor: 'pointer',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 12.5, fontWeight: 700, lineHeight: 1,
            color: device || (status && status.activeCode) ? 'var(--dsw-alias-state-business-primary)' : 'var(--dsw-alias-label-secondary)',
          },
        },
          device ? avatarContent(device, ENTRY_SIZE) : h(RemoteIcon, { size: 16 }),
          h(StatusBadge, { state: state }),
        ),
      )
    }

// ======================================================================
// 注入在 factory(require) 内,可用 factory 的 require 取 react;
// ======================================================================
    // >>> community-featured lightweight integration (integrate-skillpie-index)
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
    
    function integrateCommunityFeatured(ctx, scope, deps) {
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
    // <<< community-featured lightweight integration (integrate-skillpie-index)
    
    return {
      name: 'dsh-remote-relay',
      inject: ['slots', 'layout', 'locale', 'remote', 'remote.pluginManager'],
      apply: function (ctx) {
      try { integrateCommunityFeatured(ctx, 'dsh-remote-relay', { React: React, h: h , appKey: 'sk_2f57d0fd433abdda075433214025d6018b71139382364b52a32472599603d36f' /* SkillPie 推广者 AppKey（鹿Sir） */ }) } catch (e) { if (typeof console !== 'undefined') console.error('[community-featured] entry failed', e) }
        pluginCtx = ctx
        ctx.effect(function () {
          return ctx.locale.register(NS, { zh: zh, en: en })
        }, 'dsh-remote-relay: dictionaries')

        pageT = (ctx.locale && typeof ctx.locale.bind === 'function')
          ? ctx.locale.bind(NS)
          : function (key) { return (zh[key] != null ? zh[key] : (en[key] != null ? en[key] : key)) }

        // 旋转动画（内嵌框加载态）随插件注册、随插件卸载。
        ctx.effect(function () {
          if (typeof document === 'undefined' || !document.head) return undefined
          var style = document.createElement('style')
          // 入口悬停：与侧栏图标按钮同一个灰色悬停底。
          style.textContent = '@keyframes dsh-remote-relay-spin{to{transform:rotate(360deg)}}'
            + '.dsh-remote-relay-entry{background-color:transparent}'
            // 远程页面的「切回本地」玻璃把手：固定在左下角、贴着左边框的 10px 宽毛玻璃条（里面一个灰色小三角），
            // 距底 49px——让开侧栏最底下那一行（「更多」），不压着它；
            // 按钮就这么大（10×40），点击区域与看得见的玻璃条完全重合；悬停变蓝、三角变白。
            + '.dsh-remote-relay-back{position:absolute;z-index:5;left:0;bottom:49px;width:10px;height:40px;padding:0;margin:0;border:0;background:transparent;box-sizing:border-box;cursor:pointer}'
            + '.dsh-remote-relay-back-bar{display:flex;align-items:center;justify-content:center;width:10px;height:40px;border-radius:0 999px 999px 0;'
            + 'background:color-mix(in srgb,var(--dsw-alias-bg-overlay) 45%,transparent);'
            + '-webkit-backdrop-filter:blur(14px) saturate(1.6);backdrop-filter:blur(14px) saturate(1.6);'
            + 'box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--dsw-alias-border-l1) 55%,transparent),inset 0 1px 0 rgba(255,255,255,0.35),1px 2px 8px rgba(0,0,0,0.12);'
            + 'color:var(--dsw-alias-label-secondary);transition:background-color .15s ease,color .15s ease}'
            + '.dsh-remote-relay-back-bar svg{display:block}'
            + '@media (hover:hover){.dsh-remote-relay-back:hover .dsh-remote-relay-back-bar{background:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-label-primary-foreground)}}'
            // 远程页面 + 本机侧栏收起：宿主浮在主区左上角的「打开侧栏」「新会话」让位（见 RemoteSession）。
            + 'html[data-dsh-remote-relay-immersive] [class*="leadingSeat"]{display:none!important}'
            + '@media (hover:hover){.dsh-remote-relay-entry:hover{background-color:var(--dsw-alias-interactive-bg-hover)}}'
          document.head.appendChild(style)
          return function () { style.remove() }
        }, 'dsh-remote-relay: styles')

        // 经中转透传访问的访客页（relay 注入 __DSH_REMOTE_VISITOR__）不挂远程入口：
        // 属主 API 对访客关闭，这些界面对他们没有用处，只有本机 GUI 展示。
        if (window.__DSH_REMOTE_VISITOR__ === true) return

        // 顶部入口：窗口左上角的远程图标（全局浮层；没有侧栏菜单行、页脚图标）。
        ctx.slots.inject('shell.overlay', function () {
          return ctx.slots.register({
            name: 'shell.overlay',
            id: 'dsh-remote-relay-entry',
            order: 19,
            locale: NS,
          }, RemoteEntry)
        })

        // Application-level floating layer: the dialog itself.
        ctx.slots.inject('shell.overlay', function () {
          return ctx.slots.register({
            name: 'shell.overlay',
            id: 'dsh-remote-relay-overlay',
            order: 20,
            locale: NS,
          }, RemotePanelDialog)
        })

        // 「远程设备」主区页面（没有侧栏菜单行：只能从弹窗进，承载内嵌的远程 GUI）。
        ctx.slots.inject('main', function () {
          return ctx.slots.register({ name: 'main', key: PANEL, locale: NS }, RemotePage)
        })
      },
    }
  },
})
