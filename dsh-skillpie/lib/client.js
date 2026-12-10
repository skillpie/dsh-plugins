/**
 * dsh-skillpie — Web client half (module-loader bundle).
 *
 * Registers:
 *   - sidebar.panellist icon "skillpie-market" (opens the main view),
 *   - the "Skill marketplace" main view: the SkillPie site itself, embedded
 *     like an in-app browser page (ZCode's skill-market main view), with a
 *     thin toolbar for reload / open-in-browser.
 *
 * The host half's JSON API (/dsh-skillpie/api) stays available for
 * programmatic search/install, e.g. future agent tools.
 *
 * 登录说明:见 EmbeddedMarket 的注释(桌面端走 webview guest,纯 Web GUI 退回 iframe)。
 *
 * Follows the host UI conventions: theme tokens only, locale service for all
 * visible text, no host primitives imported, no DOM writes outside the React
 * tree. The factory returns the module object (template contract) so the web
 * boot graph can activate it.
 */
window.__ModuleLoader__.load({
  id: 'dsh-skillpie',
  factory(require) {
    var React = require('react')
    var h = React.createElement
    var NS = 'dsh-skillpie'
    var MARKET_URL = 'https://skillpie.cn/skills'

    var zh = {
      title: '技能市场',
      reload: '刷新',
      openInBrowser: '在浏览器中打开',
      loadFailed: '页面加载失败，请点「刷新」重试。',
      guestTimeout: '面板内浏览器没能启动，已退回内嵌页；登录请点「在浏览器中打开」。',
      loading: '正在加载技能市场…',
      loadHint: '如果长时间空白，可能是网络或站点限制；也可以「在浏览器中打开」。',
    }
    var en = {
      title: 'Skill marketplace',
      reload: 'Reload',
      openInBrowser: 'Open in browser',
      loadFailed: 'The page failed to load. Use “Reload” to retry.',
      guestTimeout: 'The in-panel browser did not start; fell back to the embedded page. Use “Open in browser” to sign in.',
      loading: 'Loading the SkillPie marketplace…',
      loadHint: 'If this stays blank, check the network or open it in a browser instead.',
    }

    // ── icons (currentColor, theme-aware) ────────────────────────────────
    // ZCodeOnline 同款技能市场图标（lucide Sparkles，24 网格 stroke 风格）。
    function PieIcon(props) {
      var size = props && props.size ? props.size : 16
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7,
        'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        style: { display: 'block', flex: 'none' },
      },
        h('path', { d: 'M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z' }),
        h('path', { d: 'M20 2v4' }),
        h('path', { d: 'M22 4h-4' }),
        h('circle', { cx: 4, cy: 20, r: 2 }),
      )
    }

    function ReloadIcon() {
      return h('svg', {
        viewBox: '0 0 24 24', width: 14, height: 14, 'aria-hidden': true,
        style: { display: 'block', flex: 'none' },
      }, h('path', {
        d: 'M12 4a8 8 0 0 1 7.75 6h-2.1A6 6 0 0 0 6.6 12H4.25A8 8 0 0 1 12 4zm-7.75 8h2.1a6 6 0 0 0 11.05 2H19.75A8 8 0 0 1 4.25 12zM12 20a8 8 0 0 1-7.75-6h2.1A6 6 0 0 0 17.4 12h2.35A8 8 0 0 1 12 20z',
        fill: 'currentColor',
      }))
    }

    // Bound per-apply so the locale service resolves the current language.
    var pageT = function (key) { return key }
    var GUEST_WORKSPACE = 'skillpie:dsh-skillpie-market'

    /** 桌面端宿主的内置浏览器桥(可选,纯 Web GUI 下为空)。 */
    function desktopBridge() {
      var carrier = globalThis.dshDesktop
      var bridge = carrier && carrier.protocolVersion === 1 ? carrier.browser : null
      return bridge && typeof bridge.acquire === 'function' ? bridge : null
    }

    function ToolbarButton(props) {
      return h('button', {
        type: 'button', onClick: props.onClick, title: props.title, 'aria-label': props.title,
        style: {
          display: 'inline-flex', alignItems: 'center', gap: 6, height: 26, padding: '0 10px',
          borderRadius: 7, cursor: 'pointer', fontSize: 12,
          border: '1px solid ' + (props.primary ? 'var(--dsw-alias-state-business-primary)' : 'var(--dsw-alias-border-l1)'),
          background: props.primary ? 'var(--dsw-alias-state-business-primary)' : 'var(--dsw-alias-bg-layer-1)',
          color: props.primary ? 'var(--dsw-alias-label-primary-foreground)' : 'var(--dsw-alias-label-primary)',
          fontWeight: props.primary ? 600 : 400,
        },
      }, props.children)
    }

    /**
     * Full-bleed embedded marketplace page, sidebar stays visible.
     *
     * 两种载体:
     *  - 桌面端:宿主内置浏览器的 webview guest(独立存储分区)。站点的「微信扫码登录」
     *    在内嵌里是 target=_blank,主窗口会把弹窗交给系统浏览器(cookie 不回流);guest
     *    内的弹窗经 browserOpenRequested 回到我们手里,改在同一个 guest 里导航,整条
     *    登录链路(含 id.skillpie.cn 的跳转)都在同一分区的顶层页面里走完,登录态自然
     *    留在这个分区。分区随宿主进程存活,重启 DSH 后需要重新登录。
     *  - 纯 Web GUI:退回 iframe(新窗口在同一浏览器里打开,能否同步取决于三方 cookie 策略)。
     */
    function EmbeddedMarket() {
      var t = pageT
      var bridge = desktopBridge()
      var tickState = React.useState(0)
      var tick = tickState[0]
      var setTick = tickState[1]
      var loadedState = React.useState(false)
      var loaded = loadedState[0]
      var setLoaded = loadedState[1]
      var noticeState = React.useState('')
      var notice = noticeState[0]
      var setNotice = noticeState[1]
      var guestState = React.useState(bridge ? null : false) // null=接入中 false=不用 guest {lease,partition}=已接入
      var guest = guestState[0]
      var setGuest = guestState[1]
      var viewRef = React.useRef(null) // iframe 或 webview 元素
      var hostRef = React.useRef(null) // webview 的容器
      var targetRef = React.useRef(MARKET_URL)

      var reload = React.useCallback(function () {
        setNotice('')
        var view = viewRef.current
        if (guest) {
          // webview 的租约只能挂一次,不能靠重建元素来刷新。
          if (view && typeof view.reload === 'function') { try { view.reload() } catch (error) { /* 忽略 */ } }
        } else {
          setLoaded(false)
          setTick(function (value) { return value + 1 })
        }
      }, [guest])

      // 接入/释放 guest:租约必须由主窗口的 webContents 申请,卸载时归还。
      React.useEffect(function () {
        if (!bridge) return undefined
        var cancelled = false
        var lease = null
        var unsubscribe = null
        bridge.acquire(GUEST_WORKSPACE).then(function (reservation) {
          if (cancelled) { bridge.release(reservation.lease).catch(function () {}); return }
          lease = reservation.lease
          unsubscribe = bridge.onOpenRequested(reservation.lease, function (url) {
            // 站内新窗口(微信登录等):留在同一个 guest 里打开,登录态才在同一分区。
            var view = viewRef.current
            if (view && typeof view.loadURL === 'function') {
              try { view.loadURL(url) } catch (error) { /* 元素尚未就绪 */ }
            }
          })
          setGuest(reservation)
        }).catch(function () { if (!cancelled) setGuest(false) })
        return function () {
          cancelled = true
          if (unsubscribe) { try { unsubscribe() } catch (error) { /* 忽略 */ } }
          if (lease) bridge.release(lease).catch(function () {})
        }
      }, [bridge])

      // 命令式挂载 webview:属性必须在插入文档前设好(宿主在 will-attach-webview 里校验)。
      React.useEffect(function () {
        if (!guest || !bridge) return undefined
        var host = hostRef.current
        if (!host) return undefined
        var element = document.createElement('webview')
        element.setAttribute('name', guest.lease)
        element.setAttribute('partition', guest.partition)
        element.setAttribute('allowpopups', '')
        element.setAttribute('src', 'about:blank#' + guest.lease)
        element.setAttribute('data-dsh-skillpie-guest', 'webview')
        element.setAttribute('aria-label', pageT('title'))
        // 尺寸按容器的实际盒子写死像素,并用 ResizeObserver 跟随。
        // 不要碰 display:Electron 给 <webview> 的 shadow root 是 `:host{display:flex}`
        // 加一个只设了 width 的内层 iframe,改成 block 后内层 iframe 失去拉伸,
        // 退回 iframe 默认的 150px 高(页面只显示一条、下面空白就是这么来的)。
        element.style.cssText = 'border:none'
        var fit = function () {
          var width = Math.max(0, Math.floor(host.clientWidth))
          var height = Math.max(0, Math.floor(host.clientHeight))
          if (width && height && (element.__dshW !== width || element.__dshH !== height)) {
            element.__dshW = width
            element.__dshH = height
            element.style.width = width + 'px'
            element.style.height = height + 'px'
          }
        }
        fit()
        if (typeof ResizeObserver === 'function') { var observer = new ResizeObserver(fit); observer.observe(host) }
        // 挂载后的最初几帧布局才稳定,逐帧重量一次。
        var frames = 0
        var raf = function () { fit(); if (++frames < 90) requestAnimationFrame(raf) }
        requestAnimationFrame(raf)
        var disposed = false

        var onDomReady = function () {
          if (disposed) return
          setLoaded(true)
          // 只有引导页(about:blank#lease)才主动导航;真实页面的 dom-ready 不打扰。
          var current = ''
          try { current = typeof element.getURL === 'function' ? element.getURL() : '' } catch (error) { /* 忽略 */ }
          if (current.indexOf('about:blank') === 0 && typeof element.loadURL === 'function') {
            try { element.loadURL(targetRef.current) } catch (error) { /* 忽略 */ }
          }
          else clearTimeout(watchdog) // 第一个真实页面就绪,取消兜底
        }
        var onFail = function (event) {
          var detail = event && event.detail
          if (detail && detail.isMainFrame && !disposed) setNotice(t('loadFailed'))
        }
        element.addEventListener('dom-ready', onDomReady)
        element.addEventListener('did-fail-load', onFail)
        host.appendChild(element)
        viewRef.current = element
        setLoaded(false)

        // 兜底:宿主拒绝挂载或 guest 一直没就绪时,退回 iframe,别让用户干等。
        var watchdog = setTimeout(function () {
          if (disposed) return
          disposed = true
          element.removeEventListener('dom-ready', onDomReady)
          element.removeEventListener('did-fail-load', onFail)
          if (element.parentNode) element.parentNode.removeChild(element)
          viewRef.current = null
          setNotice(t('guestTimeout'))
          setGuest(false)
        }, 12000)

        return function () {
          clearTimeout(watchdog)
          if (disposed) return
          disposed = true
          element.removeEventListener('dom-ready', onDomReady)
          element.removeEventListener('did-fail-load', onFail)
          if (element.parentNode) element.parentNode.removeChild(element)
          if (viewRef.current === element) viewRef.current = null
          if (typeof ResizeObserver === 'function') observer.disconnect()
        }
      }, [guest, bridge])

      var toolbar = [
        h('span', { style: { flex: 1 } }),
        h(ToolbarButton, { onClick: reload, title: t('reload') }, h(ReloadIcon), t('reload')),
        h('a', {
          href: MARKET_URL, target: '_blank', rel: 'noopener noreferrer',
          style: {
            display: 'inline-flex', alignItems: 'center', height: 26, padding: '0 10px',
            borderRadius: 7, border: '1px solid var(--dsw-alias-border-l1)',
            background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)',
            fontSize: 12, textDecoration: 'none',
          },
        }, t('openInBrowser')),
      ]

      var frameBoxStyle = { width: '100%', height: '100%', border: 'none', display: 'block' }
      var view = null
      if (guest) {
        // webview 由下面的 effect 命令式创建:React 的 onDomReady 走根节点事件委托,
        // 而 webview 的 dom-ready 等事件不冒泡,经 React 永远收不到(加载遮罩会一直挂着)。
        view = h('div', {
          ref: hostRef,
          // 内容区不是 flex 容器,用绝对定位铺满;webview 自身再按像素同步尺寸。
          style: { position: 'absolute', inset: 0 },
        })
            } else if (guest === false) {
        view = h('iframe', {
          key: 'market-frame-' + tick,
          ref: viewRef,
          src: MARKET_URL,
          title: t('title'),
          // 授权内嵌页使用剪贴板(分享/安装复制);桌面 GUI 走 http 时
          // 站点自身还有 execCommand 降级,这里对安全上下文生效。
          allow: 'clipboard-write; clipboard-read',
          onLoad: function () { setLoaded(true) },
          style: frameBoxStyle,
        })
      }

      return h('div', {
        style: {
          height: '100%', minHeight: 0, boxSizing: 'border-box',
          background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)',
          display: 'flex', flexDirection: 'column',
        },
      },
        h('div', {
          style: {
            display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px',
            borderBottom: '1px solid var(--dsw-alias-border-l1)',
          },
        },
          h(PieIcon, { size: 16 }),
          h('span', { style: { fontSize: 13, fontWeight: 600 } }, t('title')),
          toolbar),
        notice ? h('div', {
          role: 'status',
          style: {
            padding: '6px 16px', fontSize: 12, lineHeight: '18px',
            color: 'var(--dsw-alias-label-secondary)', background: 'var(--dsw-alias-bg-layer-1)',
            borderBottom: '1px solid var(--dsw-alias-border-l1)',
          },
        }, notice) : null,
        h('div', {
          style: { position: 'relative', flex: 1, minHeight: 0, background: '#ffffff' },
        },
          view,
          !loaded ? h('div', {
            key: 'loading-mask',
            style: {
              position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexDirection: 'column', gap: 6, padding: 24, textAlign: 'center',
              color: 'var(--dsw-alias-label-secondary)', fontSize: 13,
              background: 'var(--dsw-alias-bg-base)',
            },
          },
            h('div', null, t('loading')),
            h('div', { style: { fontSize: 12 } }, t('loadHint')),
          ) : null,
        ),
      )
    }


// ======================================================================
// 注入在 factory(require) 内,可用 factory 的 require 取 react;
// ======================================================================
    return {
      name: 'dsh-skillpie',
      inject: ['slots', 'layout', 'locale'],
      apply: function (ctx) {
        ctx.effect(function () {
          return ctx.locale.register(NS, { zh: zh, en: en })
        }, 'dsh-skillpie: dictionaries')

        pageT = (ctx.locale && typeof ctx.locale.bind === 'function')
          ? ctx.locale.bind(NS)
          : function (key) { return (zh[key] != null ? zh[key] : (en[key] != null ? en[key] : key)) }

        // Sidebar panel icon → main view, mirroring ZCode's sidebar entry.
        ctx.slots.inject('sidebar.panellist', function () {
          return ctx.slots.register({
            name: 'sidebar.panellist',
            id: 'dsh-skillpie',
            order: 25,
            locale: NS,
            label: function () { return pageT('title') },
          }, PieIcon)
        })

        // Full-page embedded marketplace view (sidebar stays visible).
        ctx.slots.inject('main', function () {
          return ctx.slots.register({
            name: 'main',
            key: 'dsh-skillpie',
            locale: NS,
          }, EmbeddedMarket)
        })
      },
    }
  },
})
