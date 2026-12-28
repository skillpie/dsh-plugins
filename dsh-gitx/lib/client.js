import { installStyles } from './client/styles.js'
import { NS, h } from './client/core/runtime.js'
import { integrateCommunityFeatured } from './community-featured-client.js'
import { React as CommunityReact } from './client/core/runtime.js'
import { en, zh } from './client/locales.js'
import { GitWindow } from './client/shell/window.js'
import { SettingsTab } from './client/features/settings/view.js'
import { callRpc } from './client/core/rpc.js'
import { registerCloneWorkspace } from './client/features/clone/integration.js'
import { WorkspaceGitAction, WorkspaceBlankBridge } from './client/core/workspace.js'
import { observeWorkspaceNavigation } from './client/core/workspace-navigation.js'
import { installSidebarWorkspaceGit } from './client/core/sidebar-workspaces.js'
import { openGitWindow } from './client/core/state.js'
import { runRegisteredSync, setShortcutCatalog } from './client/shell/header.js'

/* ------------------------------------------------------------------ *
 * Registration
 * ------------------------------------------------------------------ */

// ======================================================================
// 注入在 factory(require) 内,可用 factory 的 require 取 react;
// ======================================================================
function apply(ctx) {
  try { integrateCommunityFeatured(ctx, 'dsh-gitx', { React: CommunityReact, h: h, appKey: 'sk_2f57d0fd433abdda075433214025d6018b71139382364b52a32472599603d36f' /* SkillPie 推广者 AppKey（鹿Sir） */ }) } catch (e) { console.error('[community-featured] entry failed', e) }
  ctx.effect(function () {
    return installStyles()
  }, 'git: styles')

  ctx.effect(function () {
    return ctx.locale.register(NS, { zh: zh, en: en })
  }, 'git: dictionaries')

  // ⌘⇧S：与标题栏同步按钮同一动作（按跟踪状态合并 fetch / pull / push）。
  // 运行期软注入：不进工厂 inject 依赖——服务缺失（如桌面壳不带 shortcuts 行）
  // 时只有这个子作用域 pending，标题栏 chips 照常渲染；服务存在时立即注册，
  // 并进入平台快捷键设置目录（可重绑）。
  ctx.inject(['shortcuts'], function (shortcutScope) {
    try {
      setShortcutCatalog(shortcutScope.shortcuts.catalog)
      var shortcutT = ctx.locale.bind(NS)
      shortcutScope.effect(function () {
        return shortcutScope.shortcuts.register({
          id: 'dsh-gitx.sync',
          label: function () { return shortcutT('shortcut.sync') },
          aliases: ['git', 'sync', 'fetch', 'pull', 'push', '同步', '拉取', '推送'],
          defaults: {
            // Web 侧白名单仅放行 ⌘⇧* 双修饰组合（与 termbar ⌘⇧K 同款约束）。
            'desktop:macos': { code: 'KeyS', modifiers: ['primary', 'shift'] },
            'web:macos': { code: 'KeyS', modifiers: ['primary', 'shift'] },
          },
          regions: ['page', 'editable', 'terminal'],
          modals: [],
          resolve: function () { return { status: 'handled', run: runRegisteredSync } },
        })
      }, 'git: sync shortcut')
    } catch (error) { console.warn('[dsh-gitx] 快捷键注册跳过/失败（不影响面板）:', error && error.message || error) }
  })

  // Soft injection: a profile without `connection` simply does not render
  // this window, instead of failing client activation.
  ctx.inject(['slots', 'connection'], function (scope) {
    var connection = scope.connection
    var t = scope.locale ? scope.locale.bind(NS) : function (key) { return key }
    registerCloneWorkspace(scope, connection, t)
    scope.inject(['workspaces'], function (workspaceScope) {
      workspaceScope.effect(function () {
        return installSidebarWorkspaceGit(workspaceScope.workspaces.list, function () { return t('window.open') }, function (directory) {
          openGitWindow({ directory: directory })
        })
      }, 'git: sidebar workspace actions')
    })
    scope.inject(['uiWorkspace'], function (navigationScope) {
      navigationScope.effect(function () { return observeWorkspaceNavigation(navigationScope.uiWorkspace) }, 'git: workspace navigation')
    })

    // The top-right corner of the session header. `utilities` is the
    // right-aligned cluster there, so the button sits with the session's own
    // controls instead of at the sidebar foot.
    //
    // Soft registration supports profiles without the session-header seat.
    // The Hero hides that header; the blank composer entry below stays visible.
    scope.slots.inject('conversation.session.header.utilities', function () {
      return scope.slots.register(
        {
          name: 'conversation.session.header.utilities',
          id: 'git',
          order: 40,
          label: function () { return t('panel.title') },
          locale: NS,
        },
        function HeaderGitAction(actionProps) {
          return h(WorkspaceGitAction, {
            ...actionProps,
            // The session this cluster belongs to. `conversation.session.header.*`
            // is a session-scoped slot, so the renderer injects `sessionId` from
            // the built-in session source; the window needs it because it lives
            // in a root-scoped slot with no session binding of its own.
            sessionId: actionProps.sessionId,
            connection: connection,
            t: actionProps.t || t,
          })
        },
      )
    })

    // Composer-surface bridge: settles resolved workspace switches (the ack)
    // and, on the blank New Session page — whose header hides the utilities
    // row — draws the chips in the header corner so every session shows them
    // top-right. Real sessions render nothing here beyond the ack.
    scope.slots.inject('conversation.input.left', function () {
      return scope.slots.register(
        { name: 'conversation.input.left', id: 'git-header-bridge', order: 40, locale: NS },
        function (seatProps) {
          return h(WorkspaceBlankBridge, { ...seatProps, connection: connection, t: seatProps.t || t })
        },
      )
    })

    scope.slots.inject('shell.overlay', function () {
      return scope.slots.register(
        {
          name: 'shell.overlay',
          id: 'git-window',
          order: 40,
          locale: NS,
        },
        function OverlayWindow(overlayProps) {
          return h(GitWindow, {
            connection: connection,
            t: overlayProps.t || t,
          })
        },
      )
    })

    scope.slots.inject('settings.section', function () {
      return scope.slots.register(
        {
          name: 'settings.section',
          id: 'git-plugin',
          order: 60,
          label: function () { return t('panel.title') },
          locale: NS,
          inject: function () { return { connection: connection } },
        },
        function SettingsSection(sectionProps) {
          return h(SettingsTab, {
            run: function (method, payload) {
              return callRpc(connection, method, payload, undefined)
            },
            gitPath: null,
            repo: null,
            onChanged: function () {},
            onToast: function () {},
            t: sectionProps.t || t,
          })
        },
      )
    })
  })
}

export const name = 'dsh-gitx'
export const inject = ['slots', 'layout', 'locale', 'remote', 'remote:pluginManager']

export { apply }
