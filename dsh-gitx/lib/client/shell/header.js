import { Spinner } from '../ui/spinner.js'
import { navigate } from '../core/navigation.js'
import { operationReviewText } from '../features/conflicts/operation-review.js'
import { canSkipOperation } from '../../shared/operation.js'
import { ConflictEditor } from '../features/conflicts/view.js'
import { externalEditorItem } from '../core/external.js'
import { Fragment, React, ReactDOM, h } from '../core/runtime.js'
import { FileContextMenu, useDialogFocus } from '../ui/controls.js'
import { explainFailure, firstMeaningfulLine } from '../core/errors.js'
import { openNestedRepository } from '../features/changes/nested-repositories.js'
import { callRpc, withExplicitSession, withWorkspace } from '../core/rpc.js'
import { useChangelists } from '../features/changes/model.js'
import { getWindowState, openGitWindow, setWindowState } from '../core/state.js'
import { cachedRepositorySummary, readRepositorySnapshot, stableRepositoryStatus, useRepositoryUpdates } from '../core/repository.js'
import { watchOperation } from '../core/operations.js'
import { readWorkbenchStorage, withCommitPrefs, writeWorkbenchStorage } from '../core/preferences.js'
import { branchPushTarget, workbenchUpstream } from '../features/branches/model.js'
import { workbenchBranchItems } from '../features/branches/actions.js'
import { isStaged } from '../core/files.js'
import { IconBranch, IconBranchSync, IconFetch, IconRefresh, IconUndo } from '../ui/icons.js'
import { BranchPicker } from '../features/branches/picker.js'
import { popoverPosition } from '../ui/popover-position.js'

// 悬停键提示：逐条对齐原生 Tooltip.module.css + ShortcutKeys.module.css（tooltip 变体）。
function tipNode(label, keys) {
  return h('span', { className: 'dshgit-tip', role: 'tooltip' },
    h('span', { className: 'dshgit-tip-label' }, label),
    Array.isArray(keys) && keys.length > 0
      ? h('span', { className: 'dshgit-tip-keys' }, keys.map(function (key, index) { return h('kbd', { className: 'dshgit-tip-key', key: index }, key) }))
      : null)
}
import { requestCommitMessage } from '../features/changes/ai.js'
import { acquireCommitMessage, isCommitMessageBusy, useCommitMessageBusy } from '../core/ai-commit.js'
import { ChangelistCommitPanel, CommitPanel } from '../features/changes/commit.js'
import { ChoiceDialog, ConfirmBar, OperationPanel, PromptDialog, RemoteConfigDialog } from '../ui/dialogs.js'
import { MergeReviewDialog } from '../features/branches/merge.js'
import { FileViewer } from '../preview/viewer.js'
import { ChipNotice, OperationProgress, Toast } from '../ui/notifications.js'
import { WorkbenchDialog } from '../features/branches/dialogs.js'

/* ------------------------------------------------------------------ *
 * ⌘⇧S 快捷键桥
 *
 * 标题栏同步按钮把「当下的动作」登记到这个模块级注册表上；client 入口的
 * ctx.shortcuts.register 在 resolve 里读取并触发（默认 ⌘⇧S，平台设置里可重绑）。
 *
 * 不能用单一模块级桥：桌面 GUI 同时挂多个会话窗口的 chips（后台窗口只是
 * display:none，并不卸载），任何一份重渲染都会覆盖单桥——⌘⇧S 就会打到
 * 看不见的那份上（弹窗在隐藏子树里打开，表现就是「按了没反应」，例如在
 * 会话界面点击后后台实例恰好最后渲染）。因此每次渲染登记一个带戳记的
 * 持有者，并把同款戳记写到主芯片按钮的 data 属性上；按下时分派器扫描
 * DOM，只把动作交给「可见」的那一份（聚焦窗口优先，其次第一个可见者）。
 * ------------------------------------------------------------------ */
var syncCommandHolders = new Map()
var syncCommandStampSeq = 0
// 无 DOM 环境（校验沙盒等）的分派回退：最后一次渲染登记的动作。
var syncCommandLast = null

/** 注册表修剪：戳记已不在 DOM 里的持有者是旧渲染或已卸载实例，直接丢弃。 */
function pruneSyncHolders() {
  var live
  try { live = document.querySelectorAll('[data-dshgit-chips]') } catch { return }
  if (!live || live.length === 0) return
  // 真浏览器按属性选择器查到的节点必带非空戳记；沙盒/异构文档（返回无关
  // 节点或残缺对象）在这里暴露——此时跳过修剪，绝不在渲染体里抛错。
  var stamps = []
  for (var i = 0; i < live.length; i++) {
    var value = typeof live[i].getAttribute === 'function' ? live[i].getAttribute('data-dshgit-chips') : null
    if (typeof value !== 'string' || value.length === 0) return
    stamps.push(value)
  }
  syncCommandHolders.forEach(function (holder, stamp) {
    if (stamps.indexOf(stamp) < 0) syncCommandHolders.delete(stamp)
  })
}

/** 挑选可见的持有者：聚焦窗口里的优先，否则取 DOM 顺序第一个可见者。 */
function findVisibleSyncHolder() {
  var nodes = document.querySelectorAll('[data-dshgit-chips]')
  var first = null
  var fallback = null
  for (var i = 0; i < nodes.length; i++) {
    var node = nodes[i]
    if (typeof node.getAttribute !== 'function') continue
    var holder = syncCommandHolders.get(node.getAttribute('data-dshgit-chips'))
    if (!holder || holder.run === null) continue
    if (first === null) first = holder
    var visible = node.offsetParent !== null || node.getClientRects().length > 0
    if (!visible) continue
    if (fallback === null) fallback = holder
    var drag = node.closest('[data-window-drag]')
    if (drag && drag.contains(document.activeElement)) return holder
  }
  // 全都不可见（如所有窗口都被最小化）或环境没有布局信息时，退回第一个
  // 登记者——比「按了没反应」好，且不会比旧行为更差。
  return fallback || first
}

/** 快捷键入口：返回 false 表示当下无可执行动作（无仓库/忙碌/冲突未解决）。 */
export function runRegisteredSync() {
  var run = null
  if (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
    try {
      var holder = findVisibleSyncHolder()
      if (holder) run = holder.run
    } catch { /* 异构沙盒文档：走最后一次登记的回退 */ }
  }
  if (run === null) run = syncCommandLast
  if (!run) return false
  try { return run() !== false } catch { return false }
}

// 键帽目录：client 入口存入 ctx.shortcuts.catalog，tooltip 据此显示当前绑定。
var shortcutCatalog = null
export function setShortcutCatalog(catalog) { shortcutCatalog = catalog }

function syncShortcutKeys() {
  try {
    var rows = shortcutCatalog && shortcutCatalog.getSnapshot()
    if (Array.isArray(rows)) {
      for (var i = 0; i < rows.length; i++) {
        var row = rows[i]
        if (row && row.id === 'dsh-gitx.sync' && Array.isArray(row.keys) && row.keys.length) return row.keys
      }
    }
  } catch { /* 目录未就绪 */ }
  return ['⌘', '⇧', 'S']
}

/* ------------------------------------------------------------------ *
 * The header chips, the workbench window, and the launcher
 * ------------------------------------------------------------------ */

/**
 * One header chip that opens a popover.
 *
 * The popover is portaled to `document.body` rather than positioned inside
 * the chip: the session header is a flex row inside a clipping, scrolling
 * shell, and an absolutely positioned panel inside it gets cut off or
 * scrolls away. The portal is the same mechanism the file browser already
 * uses, and it is what lets the panel be wider than the chip.
 *
 * @param props - `{ label, title, tone, active, anchor, onOpen, onClose, children, t }`.
 */
function ChipPopover(props) {
  var panelRef = React.useRef(null)
  var sizeState = React.useState(0)
  var setSize = sizeState[1]
  useDialogFocus(panelRef, props.onClose, { opener: props.opener })
  React.useEffect(function () {
    var resize = function (event) {
      if (event?.type === 'scroll' && panelRef.current?.contains?.(event.target)) return
      setSize(function (n) { return n + 1 })
    }
    window.addEventListener?.('resize', resize)
    window.addEventListener?.('scroll', resize, true)
    return function () {
      window.removeEventListener?.('resize', resize)
      window.removeEventListener?.('scroll', resize, true)
    }
  }, [])
  var anchor = props.opener?.isConnected !== false && props.opener?.getBoundingClientRect
    ? props.opener.getBoundingClientRect() : props.anchor
  if (anchor === null || anchor === undefined) return null
  var width = props.width === undefined ? 380 : props.width
  var viewportWidth = typeof window !== 'undefined' && window.innerWidth ? window.innerWidth : 1440
  var viewportHeight = typeof window !== 'undefined' && window.innerHeight ? window.innerHeight : 900
  var placement = popoverPosition(anchor, { width: width, align: props.align, maxHeight: props.maxHeight }, { width: viewportWidth, height: viewportHeight })
  return ReactDOM.createPortal(
    h(Fragment, null, [
      // A full-viewport catcher, so a click anywhere outside closes the
      // popover without a document-level listener racing React's own events.
      h('div', {
        key: 'scrim',
        className: 'dshgit-scrim',
        onClick: props.onClose,
        onContextMenu: function (event) { event.preventDefault(); props.onClose() },
      }),
      h('div', {
        key: 'panel',
        ref: panelRef,
        tabIndex: -1,
        className: 'dshgit-popover',
        role: 'dialog',
        'aria-label': props.title,
        'data-popover': props.kind,
        style: Object.assign({}, placement, { boxSizing: 'border-box', overflow: 'hidden' }),
      }, props.children),
    ]),
    document.body,
  )
}


/**
 * The session-header Git status chips.
 *
 * Everyday actions in a stable order: branch, changes, merge, remote action,
 * and a small menu for alternate pull/push forms.
 *
 * This is a session-scoped slot, so it is also the only place that knows
 * `sessionId` — which is why the whole cluster lives here and publishes the
 * id into the window store for the root-scoped overlay.
 *
 * @param props - `{ connection, sessionId, t }`.
 */
function GitStatusChips(props) {
  var syncActionRef = React.useRef(null)
  var t = props.t
  var connection = props.connection

  var repoState = React.useState(null)
  var repo = repoState[0]
  var setRepo = repoState[1]
  var openWindow = function (options) {
    openGitWindow({ sessionId: props.sessionId, directory: props.directory || repo?.root || '', workspace: repo?.root || props.directory || '' }, options)
  }
  var publishWorkspace = function (directory) {
    var state = getWindowState()
    if (state.sessionId === (props.sessionId || '') && state.directory === (props.directory || '')) setWindowState({ workspace: directory })
  }
  var statusState = React.useState(null)
  var status = statusState[0]
  var setStatus = statusState[1]
  var refsState = React.useState(null)
  var refs = refsState[0]
  var setRefs = refsState[1]
  var detailState = React.useState(false), detailsRequested = React.useRef(false), referencesRequested = React.useRef(false)
  var requestDetails = function (references) {
    detailsRequested.current = true
    if (references) referencesRequested.current = true
    detailState[1](true)
  }
  var trackingState = React.useState(null)
  var tracking = trackingState[0]
  var setTracking = trackingState[1]
  var readyState = React.useState(false)
  var ready = readyState[0]
  var setReady = readyState[1]
  var readErrorState = React.useState(null)
  var readError = readErrorState[0]
  var setReadError = readErrorState[1]
  var refreshingState = React.useState(false)
  var refreshing = refreshingState[0]
  var setRefreshing = refreshingState[1]
  var missingState = React.useState(false)
  var gitMissing = missingState[0]
  var setGitMissing = missingState[1]
  var canInitState = React.useState(false)
  var canInit = canInitState[0]
  var setCanInit = canInitState[1]
  var busyState = React.useState(false)
  var busy = useCommitMessageBusy(repo?.root) || busyState[0]
  var setBusy = busyState[1]
  var busyMethodState = React.useState(null)
  var busyMethod = busyMethodState[0]
  var setBusyMethod = busyMethodState[1]
  var headerJob = React.useState(null)
  var writeRef = React.useRef(false)
  var contextKey = String(props.sessionId || '') + ':' + (props.directory || '')
  var contextRef = React.useRef(contextKey)
  var contextEpochRef = React.useRef(0)
  if (contextRef.current !== contextKey) contextEpochRef.current++
  contextRef.current = contextKey
  var operationReviewContextRef = React.useRef({ root: repo?.root, generation: 0, request: 0, mounted: true })
  if (operationReviewContextRef.current.root !== repo?.root) {
    operationReviewContextRef.current.root = repo?.root
    operationReviewContextRef.current.generation++
  }
  React.useEffect(function () {
    operationReviewContextRef.current.mounted = true
    return function () { operationReviewContextRef.current.mounted = false; operationReviewContextRef.current.request++; contextEpochRef.current++ }
  }, [])
  var refreshRef = React.useRef(null)
  var refreshQueuedRef = React.useRef(false)
  var refreshLatestRef = React.useRef(null)
  /**
   * The last action's outcome, or null.
   *
   * `{ id, tone, summary, hint, detail, action }`. `id` is a sequence number
   * so the auto-dismiss effect restarts on every new outcome instead of
   * inheriting the previous one's timer.
   */
  var noticeState = React.useState(null)
  var notice = noticeState[0]
  var setNotice = noticeState[1]
  // Whether the raw git text is expanded in the banner.
  var noticeOpenState = React.useState(false)
  var noticeOpen = noticeOpenState[0]
  var setNoticeOpen = noticeOpenState[1]

  /** Show a successful outcome: one line, auto-dismissed. */
  var succeed = React.useCallback(function (summary, detail) {
    setNotice({ id: Date.now(), tone: 'success', summary: summary, hint: null, detail: detail || null, action: null })
    setNoticeOpen(false)
  }, [])

  /**
   * Show a failure: a plain-language line, the fix when it is knowable, and
   * git's own words kept behind a disclosure.
   *
   * The SUMMARY is the plugin's own explanation when it recognises the
   * failure, and git's most useful line otherwise. It must never be both —
   * showing `error: failed to push some refs` above "the remote has commits
   * you have not fetched" says the same thing twice in two vocabularies and
   * buries the actionable half.
   */
  var fail = React.useCallback(function (message, method) {
    var explained = explainFailure(message, method, t)
    var fallback = firstMeaningfulLine(explained.text)
    setNotice({
      id: Date.now(),
      tone: 'error',
      summary: explained.hint === null ? fallback : explained.hint,
      hint: null,
      detail: explained.text,
      action: explained.action,
    })
    setNoticeOpen(/^discard/.test(method || ''))
  }, [t])

  /**
   * Auto-dismiss a SUCCESS, but never an error.
   *
   * A success is confirmation of something the user just watched happen, so
   * it can fade. An error is information they have not acted on yet, and a
   * failure that vanishes unread is one they will simply hit again — so an
   * error stays until dismissed. Keyed on `notice.id` so each new outcome
   * gets its own timer rather than inheriting the previous one's.
   */
  React.useEffect(
    function () {
      if (notice === null || notice.tone !== 'success') return undefined
      var timer = setTimeout(function () { setNotice(null) }, 4200)
      return function () { clearTimeout(timer) }
    },
    [notice === null ? null : notice.id],
  )
  // Which popover is open, and the chip's measured box to anchor it to.
  var popoverState = React.useState(null)
  var popover = popoverState[0]
  var setPopover = popoverState[1]
  var anchorState = React.useState(null)
  var anchor = anchorState[0]
  var setAnchor = anchorState[1]
  var openerRef = React.useRef(null)
  // Whether the in-progress-operation panel is expanded. It is not a popover
  // because it must stay visible while the user reads the conflicted files,
  // and an outside click must not dismiss the way out of a stuck state.
  var opOpenState = React.useState(false)
  var opOpen = opOpenState[0]
  var setOpOpen = opOpenState[1]
  // The merge-vs-rebase question, shown only when a fast-forward pull refused.
  var pullChoiceState = React.useState(false)
  var pullChoice = pullChoiceState[0]
  var setPullChoice = pullChoiceState[1]
  // The commit box's own state, so it survives a popover close/reopen.
  var messageState = React.useState('')
  var message = messageState[0]
  var setMessage = messageState[1]
  var messageLatestRef = React.useRef(message)
  messageLatestRef.current = message
  var aiBusyState = React.useState(false)
  var aiBusy = aiBusyState[0]
  var setAiBusy = aiBusyState[1]
  var aiRequestRef = React.useRef(0)
  var aiRunningRef = React.useRef(false)
  var aiController = React.useRef(null), aiLockRelease = React.useRef(null)
  var aiJobRef = React.useRef(null)
  // 重开窗口的完结提醒去重(每个 job 只报一次)。
  var autoNotifiedRef = React.useRef(new Set())
  var cancelAi = function () {
    aiRequestRef.current++; aiController.current?.abort(); aiController.current = null
    // 只中止页内生成并放锁；宿主 job 是分离任务(关窗/关弹窗都要继续跑)，
    // 这里绝不取消它——显式取消走 cancelAutoGeneration。
    aiLockRelease.current?.(); aiLockRelease.current = null
    aiRunningRef.current = false; setAiBusy(false)
  }
  // ai.commitAuto 完成提示文案(按 mode 选键)。
  var autoModeLabel = function (value) {
    return t(value?.mode === 'sync' ? 'ai.auto.sync' : value?.mode === 'push' ? 'ai.auto.push' : 'ai.auto.commit')
  }
  // 用户显式取消(弹窗里点 ✨)才连宿主 job 一起取消。
  var cancelAutoGeneration = function () {
    var job = aiJobRef.current
    aiJobRef.current = null
    if (job && job.id && job.state === 'running' && repo?.root) call('operationCancel', { root: repo.root, id: job.id }, { silent: true, silentError: true }).catch(function () {})
    cancelAi()
  }
  React.useEffect(function () {
    cancelAi()
    return function () {
      // 卸载/换仓库不取消宿主 job(分离任务继续跑完并回报结果)。
      aiController.current?.abort()
      aiLockRelease.current?.(); aiLockRelease.current = null; aiRequestRef.current++; aiRunningRef.current = false
    }
  }, [repo?.root, props.sessionId])
  var aiState = React.useState(null)
  var aiNotice = aiState[0]
  var setAiNotice = aiState[1]
  var pickerQueryState = React.useState('')
  var pickerQuery = pickerQueryState[0]
  var setPickerQuery = pickerQueryState[1]
  var confirmState = React.useState(null)
  var confirmRequest = confirmState[0]
  var setConfirmRequest = confirmState[1]
  var promptState = React.useState(null)
  var promptRequest = promptState[0]
  var setPromptRequest = promptState[1]
  // The right-click menu for a file row. The commit popover lists files, and a
  // list whose rows can only be opened is a dead end for everything else a
  // file needs — discard, stash, ignore, history. These are the same items the
  // full window offers, so a file exposes the same verbs wherever it is listed.
  var fileMenuState = React.useState(null)
  var fileMenuRequest = fileMenuState[0]
  var setFileMenuRequest = fileMenuState[1]
  var headerWorkbenchState = React.useState(null)
  var remoteRequest = React.useState(null)
  React.useEffect(function () { remoteRequest[1](null) }, [repo?.root, props.sessionId])
  // The file viewer: which path is open, or null when it is closed. It is
  // deliberately OUTSIDE the popover that launched it — reading a file means
  // the popover may close behind it, and the viewer must survive that.
  var viewerState = React.useState(null)
  var viewerPath = viewerState[0]
  var setViewerPath = React.useCallback(function (next) { navigate(function () { viewerState[1](next) }) }, [])
  var mergeSourceState = React.useState(null)
  var mergeSource = mergeSourceState[0]
  var setMergeSource = mergeSourceState[1]
  var mergePreviewState = React.useState(null)
  var mergePreview = mergePreviewState[0]
  var setMergePreview = mergePreviewState[1]
  var mergeErrorState = React.useState(null)
  var mergeError = mergeErrorState[0]
  var setMergeError = mergeErrorState[1]
  var mergeTargetState = React.useState(null), mergeTarget = mergeTargetState[0]
  var mergeFetchState = React.useState(false), mergeRetryState = React.useState(0)
  var setMergeFetchState = mergeFetchState[1]
  var mergeReviewRequestRef = React.useRef(0)

  /** One RPC call, unwrapped, with errors surfaced in the popover. */
  var call = React.useCallback(function (method, payload, options) {
    // The chips know the session they were rendered for as a PROP, so they
    // state it instead of letting `callRpc` read the window store. The store
    // is published by the parent cluster from an effect, and React runs this
    // component's effects first — reading it here would target the session
    // the user just left.
    return callRpc(connection, method, withWorkspace(payload, props.sessionId, props.directory, method), options?.signal)
  }, [connection, props.sessionId, props.directory])

  var headerChangelists = useChangelists(repo, (popover === 'commit' || viewerPath !== null) && !status?.summary ? status : null, call)

  React.useEffect(function () {
    if (mergeSource === null || repo === null) return
    var active = true
    var request = ++mergeReviewRequestRef.current
    setMergePreview(null)
    setMergeError(null)
    var target = mergeTarget || mergeSource
    setMergeFetchState(false)
    // 打开合并预览时默认先拉取被合并分支，省去每次手动先拉代码：
    // 远程 ref 直接 fetch；本地分支尝试快进其上游（updateLocal），
    // 让预览基于最新代码计算。拉取失败不阻塞预览，按当前引用降级。
    var isRemote = /^refs\/remotes\//.test(target)
    var pullFirst = null
    if (!writeRef.current && (isRemote || target.startsWith('refs/heads/'))) {
      var payload = isRemote
        ? (function () {
            var record = (refs?.remotes || []).find(function (branch) { return branch.ref === target })
            var remoteName = record?.remoteName || target.slice(13).split('/')[0]
            return { remote: remoteName, branch: target.slice(14 + remoteName.length) }
          })()
        : { name: target.slice(11), updateLocal: true }
      setMergeFetchState(true)
      pullFirst = write('fetch', payload, { silent: true }).catch(function () {
        // 无上游、工作树占用、网络失败等都降级为不拉取，直接预览现状。
      }).finally(function () {
        if (active && request === mergeReviewRequestRef.current) setMergeFetchState(false)
      })
    }
    Promise.resolve(pullFirst).then(function () {
      if (!active || request !== mergeReviewRequestRef.current) return null
      return Promise.all([
        call('commits', { root: repo.root, ref: 'HEAD..' + target, limit: 20 }),
        call('commits', { root: repo.root, ref: target + '..HEAD', limit: 20 }),
      ]).then(function (values) {
        if (!active || request !== mergeReviewRequestRef.current) return
        setMergePreview({ incoming: values[0].commits || [], outgoing: values[1].commits || [] })
      })
    }).catch(function (failure) {
      if (active && request === mergeReviewRequestRef.current) setMergeError(failure.message)
    })
    return function () { active = false; mergeReviewRequestRef.current++ }
  }, [call, repo === null ? null : repo.root, mergeSource, mergeTarget, mergeRetryState[0]])

  /**
   * Load discovery, status, refs and tracking.
   *
   * @param options - `{ force }` bypasses the Host's caches; `session`
   *   re-resolves from the session instead of naming the current repository,
   *   which is what makes a conversation switch actually switch.
   */
  var refresh = React.useCallback(function (options) {
    var opts = options || {}
    var epoch = contextEpochRef.current
    if (refreshRef.current !== null && refreshRef.current.epoch === epoch) {
      if (opts.force && !opts.background) refreshQueuedRef.current = true
      return refreshRef.current.promise
    }
    var active = function () { return contextEpochRef.current === epoch }
    var request = { epoch: epoch, promise: null }
    refreshRef.current = request
    if (!opts.background) setRefreshing(true)
    request.promise = (opts.background && repo !== null && opts.session !== true ? Promise.resolve({ repos: [repo] }) : call('repos', Object.assign({}, repo !== null && opts.session !== true ? { path: repo.root } : {}, { force: opts.force === true })))
      .then(function (result) {
        if (!active()) return null
        setGitMissing(false)
        setReady(true)
        var list = result.repos || []
        if (!opts.background) setCanInit(result.canInitialize === true)
        if (list.length === 0) {
          setReadError(null)
          setRepo(null)
          setStatus(null)
          setRefs(null)
          setTracking(null)
          publishWorkspace(result.directory || '')
          return null
        }
        var next = list[0]
        if (repo !== null && opts.session !== true) {
          for (var i = 0; i < list.length; i++) if (list[i].root === repo.root) next = list[i]
        }
        setRepo(next)
        publishWorkspace(next.root)
        if (!detailsRequested.current) {
          var cached = cachedRepositorySummary(next.root)
          if (cached) setStatus(cached)
        }
        return readRepositorySnapshot(next.root, call, { force: opts.force === true, summary: !detailsRequested.current, metadata: referencesRequested.current })
          .then(function (snapshot) {
            if (!active()) return
            setStatus(snapshot.status); setReadError(null)
            if (snapshot.refs) setRefs(function (previous) { return JSON.stringify(previous) === JSON.stringify(snapshot.refs) ? previous : snapshot.refs })
            setTracking(snapshot.tracking)
          }).catch(function (failure) {
            if (active()) { if (!opts.background) setStatus(null); setReadError({ scope: 'status', message: failure.message }) }
          })
      })
      .catch(function (failure) {
        if (!active()) return
        setGitMissing(failure.code === 'git/not-found' || failure.code === 'git/invalid-path' || failure.code === 'git/git-not-found')
        setReadError({ scope: 'repos', message: failure.message, code: failure.code })
        setReady(true)
        setRepo(null)
        setStatus(null)
        setRefs(null)
        setTracking(null)
      })
      .finally(function () {
        if (refreshRef.current !== request) return
        refreshRef.current = null
        if (refreshQueuedRef.current && active()) {
          refreshQueuedRef.current = false
          return refreshLatestRef.current({ force: true })
        }
        if (active()) setRefreshing(false)
      })
    return request.promise
  }, [call, repo])
  refreshLatestRef.current = refresh
  var autoFetchStatus = useRepositoryUpdates(repo?.root, props.active !== false, call, busy || refreshing, function (snapshot) {
    if (snapshot.status.summary && detailsRequested.current) return
    setStatus(function (previous) { return stableRepositoryStatus(previous, snapshot.status) })
    setReadError(null)
    if (referencesRequested.current && snapshot.refs) setRefs(function (previous) { return JSON.stringify(previous) === JSON.stringify(snapshot.refs) ? previous : snapshot.refs })
    setTracking(snapshot.tracking || null)
  }, undefined, { summary: !detailState[0], metadata: referencesRequested.current })
  var lastRefreshToken = React.useRef(props.refreshToken)
  React.useEffect(function () {
    if (props.refreshToken === lastRefreshToken.current) return
    lastRefreshToken.current = props.refreshToken
    refresh({ force: true })
  }, [props.refreshToken])

  React.useEffect(function () {
    if (typeof window.requestIdleCallback !== 'function') { refresh(); return }
    var id = window.requestIdleCallback(function () { refresh() }, { timeout: 500 })
    return function () { window.cancelIdleCallback(id) }
  }, [])

  /**
   * Whether a failed write is really "your branch diverged".
   *
   * Deliberately NOT a match on git's wording. The plugin already knows the
   * divergence from `status` (`ahead > 0 && behind > 0`), which is the same
   * fact git is reporting — reading it from state is stable across locales
   * and git versions, while `fatal: Not possible to fast-forward` is not.
   *
   * `--ff-only` is the only call that passes `onReject`, and it can only fail
   * this way when the branch has both local and remote commits.
   *
   * @param failure - the rejected error.
   * @returns whether to ask the merge-or-rebase question.
   */
  var looksDiverged = function (failure) {
    if (failure === null || failure === undefined) return false
    if (ahead > 0 && behind > 0) return true
    // Fallback for a state that changed between the status read and the pull
    // (another window committed): the phrase is stable because the exec layer
    // forces `LC_ALL=C`.
    return /not possible to fast-forward/i.test(String(failure.message || ''))
  }

  /**
   * React to a legitimate refusal.
   * @param kind - the follow-up to run.
   */
  var handleReject = function (kind) {
    if (kind === 'diverged') setPullChoice(true)
  }

  /**
   * Run a write, asking for confirmation when the Host demands one.
   *
   * @param method - the write method (without the `write.` prefix).
   * @param payload - its payload.
   * @param options - `{ confirm, after, onReject }`. `onReject` names a
   *   follow-up to run instead of showing an error, for the cases where a
   *   refusal is a legitimate answer rather than a failure — a refused
   *   fast-forward means the branch diverged, which is a question to ask, not
   *   an error to report.
   */
  var write = function (method, payload, options) {
    var opts = options || {}
    if (writeRef.current || isCommitMessageBusy(repo?.root)) return Promise.resolve(null)
    var body = Object.assign({}, payload)
    if (repo !== null) body.root = repo.root
    var epoch = contextEpochRef.current
    var active = function () { return contextEpochRef.current === epoch }
    var actionOpener = document.activeElement
    if (method === 'push' && !body.remote && !body.tags && body.forceWithLease !== true && !status?.branch?.upstream) body.setUpstream = true
    if (method === 'push' && body.setUpstream === true && !body.remote) {
      writeRef.current = true
      setBusy(true)
      setBusyMethod('push')
      return call('remotes', { root: body.root }).then(function (value) {
        if (!active()) return null
        writeRef.current = false
        setBusy(false)
        setBusyMethod(null)
        var remotes = Array.isArray(value) ? value : (value.remotes || [])
        if (remotes.length === 0) { closePopover(); remoteRequest[1]({ id: Date.now(), push: true, branch: body.sourceBranch || body.branch || status?.branch?.head }); return null }
        var publish = function (remote) {
          return write(method, Object.assign({}, body, { remote: remote, branch: status?.branch?.head }), opts)
        }
        if (remotes.length === 1) return publish(remotes[0].name)
        setPromptRequest({
          title: t('publish.remote'),
          fields: [{ key: 'remote', label: t('label.remote'), options: remotes.map(function (remote) { return { value: remote.name, label: remote.name } }) }],
          submit: function (values) { if (values.remote) publish(values.remote) },
        })
        return null
      }).catch(function (failure) {
        if (active()) { writeRef.current = false; setBusy(false); setBusyMethod(null); fail(failure.message, 'push') }
        return null
      })
    }
    if (opts.confirm === true) body.confirm = true
    writeRef.current = true
    setBusyMethod(method)
    setBusy(true)
    if (['commit', 'commitPaths'].includes(method)) setNotice(null)
    // A write usually names its `root`, in which case the session id is
    // irrelevant. When it does not — an init in a directory with no
    // repository yet — the explicit id still has to beat the stale store.
    var execute = function () {
      if (!['fetch', 'push', 'pull', 'lfsTransfer', 'commit', 'commitPaths'].includes(method)) return callRpc(connection, 'write.' + method, withExplicitSession(body, props.sessionId), undefined)
      return call('operationStart', { root: body.root, method: 'write.' + method, parameters: withExplicitSession(body, props.sessionId) }).then(function (job) {
        return watchOperation(call, job, { alive: active, onUpdate: function (value) { if (active()) headerJob[1](value) }, message: function (state) { return t('lfs.' + state) } })
      })
    }
    return execute()
      .then(function (value) {
        if (!active()) return null
        // A success is a success: it gets the success tone, not the error red
        // the old single-purpose span painted everything with. Background
        // writes (silent) still refresh, they just don't toast.
        if (opts.silent !== true) succeed(value.message || t('action.ok'), value.stderr || null)
        if (value.recovery && repo && (value.recovery.backup || value.recovery.stash)) {
          writeWorkbenchStorage('recovery:' + repo.root, [Object.assign({ at: Date.now() }, value.recovery)].concat(readWorkbenchStorage('recovery:' + repo.root, [])).slice(0, 20))
          setWindowState({ refreshToken: getWindowState().refreshToken + 1 })
        }
        if (method === 'fetch' && repo) writeWorkbenchStorage('fetch:' + repo.root, Date.now())
        if (opts.after !== undefined) {
          writeRef.current = false
          setBusy(false)
          setBusyMethod(null)
          opts.after()
        } else return refresh({ force: true }).then(function () {
          if (active()) { writeRef.current = false; setBusy(false); setBusyMethod(null) }
          return value
        })
        return value
      })
      .catch(function (failure) {
        if (!active()) return null
        writeRef.current = false
        setBusy(false)
        setBusyMethod(null)
        if (failure.code === 'git/needs-confirmation') {
          setConfirmRequest({
            message: failure.message,
            opener: actionOpener,
            label: method === 'push' ? t('action.pushForceLease') : method === 'checkout' ? t('action.switch') : t('action.apply'),
            onConfirm: function () {
              setConfirmRequest(null)
              write(method, payload, Object.assign({}, opts, { confirm: true }))
            },
          })
          return null
        }
        // A refused fast-forward is git answering a question, not failing:
        // the branch diverged, so ask which way to reconcile instead of
        // showing "Not possible to fast-forward" as an error.
        if (opts.onReject !== undefined && looksDiverged(failure)) {
          refresh({ force: true })
          handleReject(opts.onReject)
          return null
        }
        if (method === 'commit' || method === 'commitPaths') refresh({ force: true })
        if (opts.silent !== true && !opts.propagate) fail(failure.message, method)
        if (opts.onError) opts.onError(failure)
        if (failure.details?.recovery && repo) {
          writeWorkbenchStorage('recovery:' + repo.root, [Object.assign({ at: Date.now() }, failure.details.recovery)].concat(readWorkbenchStorage('recovery:' + repo.root, [])).slice(0, 20))
          setWindowState({ refreshToken: getWindowState().refreshToken + 1 })
        }
        if (method === 'merge') {
          setOpOpen(true)
          refresh({ force: true })
        }
        if (opts.propagate) { refresh({ force: true }); throw failure }
        return null
      })
  }

  /**
   * Open a popover, measuring the chip so the panel can anchor to it.
   *
   * @param kind - `'branch'` or `'commit'`.
   * @param event - the click event, whose target is the chip.
   */
  var openPopover = function (kind, event) {
    var node = event && event.currentTarget
    openerRef.current = node || document.activeElement
    var rect = node && typeof node.getBoundingClientRect === 'function'
      ? node.getBoundingClientRect()
      : { right: 420, bottom: 40 }
    setAnchor({ right: rect.right, bottom: rect.bottom })
    var opening = popover !== kind
    setPopover(opening ? kind : null)
    if (notice?.tone === 'success') setNotice(null)
    setPickerQuery('')
    if (opening) {
      if (kind !== 'sync') requestDetails(kind === 'branch')
      refresh({ force: true })
    }
  }

  var closePopover = function () {
    if (aiRunningRef.current) cancelAi()
    setPopover(null)
    setConfirmRequest(null)
    // Deliberately NOT clearing the notice here. A write started from inside
    // a popover (a failed commit) must stay readable after that popover
    // closes; wiping it on close would hide the failure the user just hit.
  }

  /**
   * The right-click menu for one file row.
   *
   * The commit popover lists changed files, and a row that can only be opened
   * is a dead end: everything else a file needs — discard, stash, ignore, its
   * history — had no entry point there, while the full window offered all of
   * them. The items therefore match the full window's, minus the ones that
   * assume it (opening a HEAD revision in the editor).
   *
   * `section` decides which half of a partially-staged file is being acted on,
   * exactly as in the full window: discarding from the staged list is refused,
   * because that would silently throw away what the user just staged.
   *
   * @param event - the context-menu event.
   * @param file - the status entry.
   * @param section - `'staged'` or `'unstaged'`.
   */
  var openFileMenu = function (event, file, section, extraItems) {
    event.preventDefault()
    event.stopPropagation?.()
    var staged = section === 'staged'
    var items = [
      ...(file.nestedRepository ? [{ id: 'open-nested-repository', label: t('nested.open'), disabled: busy,
        run: function () { openNestedRepository(file, props.sessionId, function () { closePopover(); setViewerPath(null) }) } }] : []),
      { id: 'changes', label: t('action.openChanges'), command: 'diff',
        run: function () { closePopover(); setViewerPath(file.path) } },
      { id: 'history', label: t('action.fileHistory'), command: 'log', disabled: file.kind === 'untracked',
        run: function () {
          closePopover()
          // The history module reads its path filter from the window state, so
          // switching to it has to carry the path or it would open unfiltered.
          openWindow({ tab: 'history', historyPath: file.path })
        } },
      { separator: true },
      { id: 'stage', label: t(staged ? 'action.unstage' : 'action.stage'), command: staged ? 'reset' : 'add',
        disabled: busy,
        run: function () { write(staged ? 'unstage' : 'stage', { paths: [file.path] }) } },
      // Discarding the INDEX would destroy a staged change with no way back,
      // so it is offered only for the working-tree half.
      { id: 'discard', label: t('action.discard'), command: file.kind === 'untracked' ? 'clean' : 'restore',
        danger: true, disabled: busy || staged,
        hint: staged ? t('file.discardStagedHint') : undefined,
        run: function () {
          var message = t('confirm.discard', { path: file.path })
          if (file.kind === 'untracked') message += t('confirm.discardUntrackedSuffix')
          setConfirmRequest({ message: message, opener: document.activeElement, label: t('action.discard'),
            onConfirm: function () {
              setConfirmRequest(null)
              write('discardPath', { path: file.path, untracked: file.kind === 'untracked' }, { confirm: true })
            } })
        } },
      { id: 'stash', label: t('action.stashFile'), command: 'stash push', disabled: busy,
        run: function () { write('stashPush', { paths: [file.path], includeUntracked: file.kind === 'untracked' }) } },
      externalEditorItem(repo.root, file, t, event, call, fail),
      { id: 'ignore-local', label: t('action.ignoreLocal'), disabled: busy || file.kind !== 'untracked', run: function () { write('ignoreLocalPath', { path: file.path }) } },
      { id: 'ignore', label: t('action.ignoreFile'), disabled: busy || file.kind !== 'untracked',
        run: function () { write('ignorePath', { path: file.path }) } },
      { separator: true },
      { id: 'copy-path', label: t('action.copyPath'),
        run: function () { navigator.clipboard.writeText(file.path).catch(function () {}) } },
    ]
    if (extraItems?.length) items = extraItems.concat([{ separator: true }], items)
    setFileMenuRequest({ x: event.clientX || 0, y: event.clientY || 0, items: items })
  }

  var openHeaderWorkbench = function (action, subject) {
    if (action === 'checkout' && /^refs\/tags\//.test(subject?.ref || '')) action = 'createBranch'
    closePopover()
    headerWorkbenchState[1]({ action: action, subject: subject, id: Date.now() })
  }
  /** Ask before switching; cancellation leaves the repository untouched. */
  var switchBranch = function (name) {
    closePopover()
    if (name === status?.branch?.head || writeRef.current) return
    var checkoutEpoch = contextEpochRef.current
    setConfirmRequest({ title: t('action.switchBranch'), message: t('confirm.switchBranch', { name: name }),
      label: t('action.switchBranch'), danger: false, opener: openerRef.current,
      onConfirm: function () {
        if (contextEpochRef.current !== checkoutEpoch || writeRef.current) return
        write('checkout', { ref: 'refs/heads/' + name, localBranch: true }, { confirm: true, after: function () {
          refresh({ force: true })
          var token = getWindowState().refreshToken + 1
          lastRefreshToken.current = token
          setWindowState({ refreshToken: token })
        } })
      },
    })
  }
  var chooseRemoteBranch = function (name) {
    var branch = (refs?.remotes || []).find(function (item) { return item.name === name })
    openHeaderWorkbench('checkout', branch || { name: name, ref: 'refs/remotes/' + name })
  }
  var openNewBranchDialog = function (from) {
    openHeaderWorkbench('createBranch', from && from !== 'HEAD' ? { ref: from } : null)
  }
  var headerBranchWorkflow = function (action, branch, extras) {
    if (action === 'checkout' && branch.ref.startsWith('refs/heads/')) { switchBranch(branch.name); return }
    if (action === 'push' && branch.ref.startsWith('refs/heads/') && /^refs\/remotes\//.test(workbenchUpstream(branch))) {
      if (writeRef.current || isCommitMessageBusy(repo?.root)) return
      var pushEpoch = contextEpochRef.current
      writeRef.current = true; setBusy(true); setBusyMethod('push')
      call('remotes').then(function (remotes) {
        if (contextEpochRef.current !== pushEpoch) return
        writeRef.current = false; setBusy(false); setBusyMethod(null)
        var target = branchPushTarget(branch, remotes)
        if (!target) { openHeaderWorkbench(action, branch); return }
        closePopover()
        return write('push', target)
      }).catch(function (failure) {
        if (contextEpochRef.current !== pushEpoch) return
        writeRef.current = false; setBusy(false); setBusyMethod(null); fail(failure.message, 'push')
      })
      return
    }
    if (action === 'fetch' || action === 'pull') {
      var parameters
      if (branch.ref.startsWith('refs/heads/')) {
        var upstream = workbenchUpstream(branch)
        if (!/^refs\/remotes\//.test(upstream)) return
        parameters = { name: branch.ref.slice(11), upstream: upstream, ffOnly: action === 'pull' }
      } else {
        var remoteName = branch.remoteName || branch.ref.slice(13).split('/')[0]
        parameters = { remote: remoteName, prune: extras?.prune === true }
        if (!parameters.prune) parameters.branch = branch.ref.slice(14 + remoteName.length)
      }
      write(action, parameters)
      return
    }
    openHeaderWorkbench(action, branch)
  }
  var headerBranchItems = function (branch) {
    return workbenchBranchItems(branch, {
      t: t, busy: busy || !!status?.operation, current: status?.branch?.head,
      workflow: headerBranchWorkflow,
      compare: function (target) { closePopover(); openWindow({ tab: 'compare', compareWith: target.ref }) },
      copy: function (text) { navigator.clipboard.writeText(text).catch(function () { fail(t('diff.copyFailed')) }) },
    }).filter(function (item) { return !['history', 'incoming', 'outgoing', 'favorite'].includes(item.id) })
  }
  var openHeaderBranchMenu = function (event, branch) {
    event.preventDefault(); event.stopPropagation()
    setFileMenuRequest({ x: event.clientX || 0, y: event.clientY || 0, items: headerBranchItems(branch) })
  }

  /** Ask the model for a commit message for the current staged changes. */
  var generateMessage = function (onDone) {
    if (aiRunningRef.current || writeRef.current) return
    var release = acquireCommitMessage(repo.root)
    if (!release) return
    aiLockRelease.current = release
    aiRunningRef.current = true
    var controller = new AbortController(); aiController.current = controller
    setAiBusy(true)
    var requestId = ++aiRequestRef.current
    var draft = messageLatestRef.current
    setAiNotice(null)
    // 结束本次生成:先释放 isCommitMessageBusy 锁再继续。宿主 write 管线在锁持有期
    // 拒绝一切写入 (app.js performWrite 首行守卫),「留空自动生成」的后续提交必须在
    // 解锁后才会被放行。settle 幂等,finally 二次调用是无害的空操作。
    var settle = function () {
      if (requestId !== aiRequestRef.current) return
      aiRunningRef.current = false; aiController.current = null
      var pending = aiLockRelease.current
      aiLockRelease.current = null
      if (pending) pending()
      setAiBusy(false)
    }
    requestCommitMessage(call, { root: repo.root }, { signal: controller.signal })
      .then(function (value) {
        if (requestId !== aiRequestRef.current) return
        if (value.available === false) { setAiNotice(value.message); return }
        if (value.empty === true) { setAiNotice(value.reason || t('commit.nothing')); return }
        if (typeof value.message !== 'string' || !value.message.trim()) { setAiNotice(t('ai.emptyResult')); return }
        if (messageLatestRef.current === draft) {
          setMessage(value.message); setAiNotice(null)
          settle()
          // 「留空将自动生成」链路:生成成功后回调携带成稿,宿主据此继续提交。
          if (typeof onDone === 'function') onDone(value.message)
        } else setAiNotice(t('ai.draftChanged'))
      })
      .catch(function (failure) { if (requestId === aiRequestRef.current && !controller.signal.aborted) setAiNotice(failure.message) })
      .finally(settle)
  }

  /**
   * Continue an optional remote action only after the commit succeeds.
   *
   * The popover closes HERE, not when the button was pressed: the commit can
   * still fail (a pre-commit hook, a rejected sign-off, an empty tree), and
   * closing on the click would hide the error along with the panel that
   * reported it. Reaching this callback means the commit really landed, and
   * the change list it was built from is now empty — leaving it open would
   * show a stale list of files that are already committed.
   *
   * The follow-up push/pull keeps running after the close and reports
   * through the outcome banner, which lives outside the popover.
   */
  var afterCommit = function (mode) {
    cancelAi()
    setMessage('')
    closePopover()
    refresh({ force: true })
    setWindowState({ refreshToken: getWindowState().refreshToken + 1 })
    if (mode === 'push') {
      write('push', status?.branch?.upstream ? {} : { setUpstream: true })
    } else if (mode === 'sync') {
      write('pull', { ffOnly: true }, { after: function () { write('push', {}) } })
    }
  }

  /** Respect the user's staged selection; stage all only when none is staged. */
  var commit = function (mode, overrideMessage) {
    // These are pre-flight refusals the plugin itself decided, not git
    // failures: no raw output to disclose, no remote fix to offer.
    var refuse = function (summary) {
      setNotice({ id: Date.now(), tone: 'error', summary: summary, hint: null, detail: null, action: null })
      setNoticeOpen(false)
    }
    // 「留空将自动生成」路径带着刚生成的成稿进来;常规路径读输入框现值。
    var text = typeof overrideMessage === 'string' ? overrideMessage : message
    if (text.trim() === '') { refuse(t('commit.requiredMessage')); return }
    if (status === null) return
    var changed = status.files || []
    if (changed.some(function (file) { return file.kind === 'unmerged' })) { refuse(t('conflict.resolveRemaining')); return }
    if (changed.length === 0) { refuse(t('commit.nothing')); return }
    if (changed.some(isStaged)) {
      write('commit', withCommitPrefs({ message: text }), { after: function () { afterCommit(mode) } })
    } else stageAllAndCommit(mode, text)
  }

  /**
   * Stage everything, then commit the visible change list.
   *
   * Sequenced through the `after` callback rather than Promise chaining: the
   * write helper already owns busy state, notices and refresh, and the commit
   * must only run if the stage actually succeeded. Committing a partially
   * staged tree after a failed stage-all would record the wrong subset.
   */
  var stageAllAndCommit = function (mode, overrideMessage) {
    var text = typeof overrideMessage === 'string' ? overrideMessage : message
    if (text.trim() === '') return
    write('stage', {}, {
      after: function () {
        write('commit', withCommitPrefs({ message: text }), {
          after: function () { afterCommit(mode) },
        })
      },
    })
  }

  /**
   * 提交入口:提交信息留空时先让 AI 生成,再把「提交→(拉取/)推送」整段移交宿主
   * 后台任务执行。生成段留在页内是为了提前暴露「模型不可用/空作用域」并把
   * contextId 交给宿主;之后的 git 写入全部发生在宿主分离任务里——关掉窗口
   * 只是停掉进度轮询,生成结果已就绪、提交与推送会继续跑完。
   */
  var commitAuto = function (mode) {
    if (message.trim() !== '') { commit(mode); return }
    if (aiRunningRef.current || writeRef.current) return
    var release = acquireCommitMessage(repo.root)
    if (!release) return
    aiLockRelease.current = release
    aiRunningRef.current = true
    var controller = new AbortController(); aiController.current = controller
    setAiBusy(true)
    var requestId = ++aiRequestRef.current
    setAiNotice(null)
    var settle = function () {
      if (requestId !== aiRequestRef.current) return
      aiRunningRef.current = false; aiController.current = null
      var pending = aiLockRelease.current
      aiLockRelease.current = null
      if (pending) pending()
      setAiBusy(false)
    }
    call('ai.prepareCommitMessage', { root: repo.root }, { silent: true, silentError: true, signal: controller.signal })
      .then(function (context) {
        if (requestId !== aiRequestRef.current) return null
        if (!context || context.available === false) { setAiNotice(context?.message || t('ai.unavailable')); return null }
        if (context.empty === true) { setAiNotice(context.reason || t('commit.nothing')); return null }
        aiJobRef.current = { root: repo.root, state: 'running' }
        return autoCommitRequest({ mode: mode, contextId: context.id, sessionId: props.sessionId }, {
          after: function () {
            if (requestId !== aiRequestRef.current) return
            cancelAi(); setMessage(''); closePopover()
            refresh({ force: true })
            setWindowState({ refreshToken: getWindowState().refreshToken + 1 })
          },
          onError: function (failure) { setAiNotice(failure.message) },
          onJob: function (job) { if (aiJobRef.current) aiJobRef.current = job },
        })
      })
      .catch(function (failure) { if (requestId === aiRequestRef.current && !controller.signal.aborted) setAiNotice(failure.message) })
      .finally(settle)
  }

  /**
   * 启动宿主 ai.commitAuto 分离任务并跟随进度。页面开着时轮询 operationStatus
   * 更新横幅;关窗后轮询停,宿主任务不受影响。也作为 CommitComposer 的
   * onAutoCommit 提供给改动列表面板。
   */
  var autoCommitRequest = function (parameters, options) {
    var opts = options || {}
    setAiNotice(null)
    var epoch = contextEpochRef.current
    var active = function () { return contextEpochRef.current === epoch }
    return call('operationStart', { root: repo.root, method: 'ai.commitAuto', parameters: withExplicitSession(parameters, props.sessionId) })
      .then(function (job) {
        if (typeof opts.onJob === 'function') opts.onJob(job)
        if (active()) headerJob[1](job)
        return watchOperation(call, job, {
          alive: active,
          onUpdate: function (value) { if (typeof opts.onJob === 'function') opts.onJob(value); if (active()) headerJob[1](value) },
          message: function (state) { return t('lfs.' + state) },
        })
      })
      .then(function (value) {
        if (!active()) return value
        if (value?.empty === true) { setAiNotice(value.reason || t('commit.nothing')) }
        else if (value?.error || value?.cancelled) fail(value?.error?.message || t('ai.auto.partial'), 'ai.commitAuto')
        else succeed(autoModeLabel(value), value?.message || null)
        if (typeof opts.after === 'function') opts.after()
        return value
      })
      .catch(function (failure) {
        if (active()) fail(failure.message, 'ai.commitAuto')
        if (typeof opts.onError === 'function') opts.onError(failure)
        return null
      })
  }

  // 重开窗口提醒:上一个窗口发起的 ai.commitAuto 宿主任务可能已经完成或失败。
  React.useEffect(function () {
    if (repo === null) return
    var epoch = contextEpochRef.current
    call('operationStatus', { root: repo.root }, { silent: true, silentError: true }).then(function (job) {
      if (contextEpochRef.current !== epoch) return
      if (job?.method !== 'ai.commitAuto' || job.state === 'running') return
      if (!job.endedAt || Date.now() - job.endedAt > 10 * 60_000) return
      var key = job.root + '#' + job.id
      if (autoNotifiedRef.current.has(key)) return
      autoNotifiedRef.current.add(key)
      var value = job.state === 'complete' ? job.result?.value : null
      if (value?.empty === true) return
      if (job.state === 'complete' && job.result?.ok === true) {
        if (value?.error) fail(value.error.message)
        else succeed(autoModeLabel(value), value?.message || null)
      } else fail(job.result?.error?.message || t('ai.auto.failed'))
    }).catch(function () {})
  }, [repo?.root, props.sessionId])

  // --- chip values -----------------------------------------------------

  var files = status === null ? [] : (status.files || [])
  var changeCount = status?.total ?? files.length
  var branchName = status !== null && status.branch !== null ? status.branch.head : null
  var ahead = tracking !== null && tracking !== undefined ? tracking.ahead : (status?.branch?.ahead || 0)
  var behind = tracking !== null && tracking !== undefined ? tracking.behind : (status?.branch?.behind || 0)
  var upstream = status !== null && status.branch !== null ? status.branch.upstream : null
  var operation = status !== null && status.operation !== undefined ? status.operation : null
  var reviewOperation = function (skip) {
    if (writeRef.current) return
    var epoch = contextEpochRef.current, generation = operationReviewContextRef.current.generation
    var request = ++operationReviewContextRef.current.request
    var active = function () {
      var current = operationReviewContextRef.current
      return current.mounted && contextEpochRef.current === epoch && current.generation === generation && current.request === request
    }
    call('operationReview', { root: repo.root }).then(function (review) {
      if (!active()) return
      if (review.operation?.kind !== operation.kind) throw new Error(t('conflict.operationChanged'))
      if (skip && !canSkipOperation(review.operation)) throw new Error(t('conflict.operationChanged'))
      if (review.conflicts && !skip) throw new Error(t('conflict.resolveRemaining'))
      setConfirmRequest({
        title: skip ? t('pick.skip') : t('conflict.continue', { kind: t('op.' + operation.kind) }),
        danger: skip,
        message: skip ? t('pick.confirmSkip') : operationReviewText(t, review),
        label: skip ? t('pick.skip') : t('conflict.confirmContinue'),
        onConfirm: function () {
          if (!active()) return
          setConfirmRequest(null)
          write('continueOperation', Object.assign({ kind: operation.kind, reviewHash: review.hash }, skip ? { skip: true } : {}), skip ? { confirm: true } : undefined)
        },
      })
    }).catch(function (failure) { if (active()) setNotice({ id: Date.now(), tone: 'error', summary: failure.message }) })
  }
  var detached = status !== null && status.branch !== null && status.branch.detached === true
  var headTag = detached && status?.branch?.oid ? (refs?.tags || []).find(function (tag) {
    return (tag.commitSha || tag.sha) === status.branch.oid
  }) : null
  var branchLabel = detached ? t('wb.detachedState', { name: headTag ? headTag.name : (status?.branch?.oid || 'HEAD').slice(0, 8) }) : branchName || 'HEAD'

  // Git missing entirely: the chips would be meaningless, so say so once.
  if (gitMissing) {
    return h('button', { type: 'button', className: 'dshgit-chip dshgit-chipaction', title: (readError?.message || t('state.noGit')) + '\n' + t('action.retryRead'), disabled: refreshing, onClick: function () { refresh({ force: true }) } },
      t(readError?.code === 'git/invalid-path' ? 'settings.gitInvalid' : 'settings.gitMissing'))
  }
  if (!ready) {
    return h('span', { className: 'dshgit-chip dshgit-chipmuted' }, t('state.loading'))
  }
  if (repo === null) {
    if (readError !== null && !gitMissing) return h('button', {
      type: 'button', className: 'dshgit-chip dshgit-chipaction dshgit-next-warn',
      title: readError.message + '\n' + t('action.retryRead'),
      'aria-label': t('action.retryRead'), 'aria-busy': refreshing,
      disabled: refreshing,
      onClick: function () { refresh({ force: true }) },
    }, [t('state.readFailed'), refreshing ? h(Spinner, { key: 'busy', className: 'dshgit-spinner', 'aria-hidden': true }) : null])
    return canInit
      ? h('button', {
          type: 'button',
          className: 'dshgit-chip dshgit-chipaction',
          'data-chip': 'init',
          title: t('chips.notRepo'),
          onClick: function () {
            if (writeRef.current) return
            var epoch = contextEpochRef.current
            writeRef.current = true
            setBusy(true)
            call('initRepository', {})
              .then(function () { if (epoch === contextEpochRef.current) { writeRef.current = false; setBusy(false); refresh({ force: true }) } })
              .catch(function (failure) { if (epoch === contextEpochRef.current) { writeRef.current = false; setBusy(false); fail(failure.message, 'initRepository') } })
          },
          disabled: busy,
        }, t('chips.init'))
      : h('span', { className: 'dshgit-chip dshgit-chipmuted', title: t('chips.notRepo') },
          t('chips.notRepo'))
  }

  /**
   * What to do about SYNC, derived from the repository's real state.
   *
   * The changes chip owns the commit flow, so this action always describes
   * the remote even while the working tree has edits.
   *
   * So this answers one question — "what does the remote need?" — and it
   * carries the counts itself rather than leaving them to a separate chip. The
   * arrows ARE the state and the label IS the verb, so splitting them across
   * two controls printed the same number twice within 40px.
   *
   * Precedence is deliberate. An unfinished merge outranks everything (nothing
   * else can proceed); publishing outranks a plain push because a plain push
   * cannot succeed without an upstream.
   *
   * @returns `{ id, label, counts, hint, tone, disabled }`.
   */
  var nextAction = (function () {
    if (readError !== null) return { id: 'retry', label: t('state.readFailed'), counts: '', hint: readError.message + '\n' + t('action.retryRead'), tone: 'warn', disabled: false }
    if (status === null) return { id: 'unavailable', label: t('state.loading'), counts: '', hint: t('window.open'), tone: 'clean', disabled: true }
    if (operation !== null) {
      var kindKey = operation.kind === 'cherry-pick' ? 'op.cherry-pick' : 'op.' + operation.kind
      return {
        id: 'resolve',
        label: t('next.resolve'),
        counts: '',
        hint: t('next.hint.resolve', { kind: t(kindKey) }),
        tone: 'warn',
        disabled: false,
      }
    }
    // No upstream: a plain push cannot work, so offer the one that can.
    // A detached HEAD has no branch to publish, so it falls through to the
    // sync state rather than offering an action that must fail.
    if (upstream === null && !detached) {
      return {
        id: 'publish',
        label: t('next.publish'),
        counts: '',
        hint: t('next.hint.publish'),
        tone: 'ahead',
        disabled: branchName === null,
      }
    }
    // Both counts, because when a branch has diverged BOTH numbers are the
    // reason the pull needs a decision.
    if (ahead > 0 && behind > 0) {
      return {
        id: 'diverged',
        label: t('next.diverged'),
        counts: '↑' + ahead + ' ↓' + behind,
        hint: t('next.hint.diverged'),
        tone: 'warn',
        disabled: false,
      }
    }
    if (behind > 0) {
      return { id: 'pull', label: t('action.pull'), counts: '↓' + behind, hint: t('next.hint.pull', { count: behind }), tone: 'behind', disabled: false }
    }
    if (ahead > 0) {
      return { id: 'push', label: t('action.push'), counts: '↑' + ahead, hint: t('next.hint.push', { count: ahead }), tone: 'ahead', disabled: false }
    }
    // 干净树的一键同步：直接 pull 快进（runNext 的 fetch 分支实现）。
    return { id: 'fetch', label: t('action.fetch'), counts: '', hint: t('sync.quickSync'), tone: 'clean', disabled: false }
  })()
  if ((syncBusy || retryBusy) && syncActionRef.current) nextAction = syncActionRef.current
  else syncActionRef.current = nextAction

  /**
   * Run the primary action.
   *
   * Pull is `--ff-only` by default: it is the only form that cannot surprise
   * the user with a merge commit they did not ask for. When it cannot
   * fast-forward the branch has diverged, and the choice between merging and
   * rebasing is a real decision — so it is asked rather than guessed.
   */
  var runNext = function (event) {
    if (event?.currentTarget) openerRef.current = event.currentTarget
    if (nextAction.id === 'retry') { refresh({ force: true }); return }
    if (nextAction.id === 'resolve') { setOpOpen(true); return }
    if (nextAction.id === 'publish') {
      write('push', { setUpstream: true })
      return
    }
    if (nextAction.id === 'pull') {
      write('pull', { ffOnly: true }, {
        // A refused fast-forward is not an error to shout about; it is the
        // signal to ask which way the user wants to reconcile.
        onReject: 'diverged',
      })
      return
    }
    if (nextAction.id === 'push') { write('push', {}); return }
    if (nextAction.id === 'diverged') { setPullChoice(true) }
    if (nextAction.id === 'fetch') {
      // 快速同步：干净工作树直接 pull（pull 自带抓取），一步到位；真 diverged
      // 时走 onReject 弹出合并/变基选择。fetch 保留在分支面板里按需使用。
      write('pull', { ffOnly: true }, { onReject: 'diverged' })
    }
  }

  var syncBusy = busy && (busyMethod === 'push' || busyMethod === 'pull' || busyMethod === 'fetch')
  var retryBusy = refreshing && nextAction.id === 'retry'

  // 同步按钮：恒定一个同步字形（ZCodeOnline 式）——按钮在不同场景执行不同操作，
  // 图标不随状态切换；忙碌时图标自旋（dshgit-spin），状态差异走徽标/底色/tooltip。
  var nextIcon = h(IconRefresh, {
    key: 'i', size: 16,
    className: syncBusy || retryBusy ? 'dshgit-spin' : undefined,
    'aria-hidden': true,
  })

  // 合并优先级（用户指定）：有改动 → 改动评审优先于一切同步动作；无改动 → 同步状态机。
  // 必须先于使用处初始化——var 只提升声明，放后面会读到 undefined。
  var changesFirst = changeCount > 0

  // ⌘⇧S 与按钮点击行为保持一致：有改动时同样打开改动评审。
  var syncAction = changesFirst
    ? function () { openPopover('commit') }
    : ((syncBusy || retryBusy || nextAction.disabled || operation !== null) ? null : runNext)
  // 渲染体普通登记（非 useEffect），hook 数与上游严格一致。戳记同时写到
  // 下方主芯片按钮的 data 属性上，分派器据此找到「可见」的这份。
  var syncStamp = String(++syncCommandStampSeq)
  syncCommandHolders.set(syncStamp, { run: syncAction })
  syncCommandLast = syncAction
  if (syncCommandHolders.size > 8) pruneSyncHolders()
  // 备选同步命令改为分支选择器「新建分支」行右侧的图标按钮（下拉入口已去掉）。
  var syncActions = [
    { id: 'fetch', label: t('sync.fetch'), icon: function () { return h(IconFetch, { size: 14 }) },
      disabled: busy || retryBusy || operation !== null, run: function () { closePopover(); write('fetch', { prune: true }) } },
    { id: 'pull-merge', label: t('sync.pullMerge'), icon: function () { return h(IconBranchSync, { size: 14 }) },
      disabled: busy || retryBusy || operation !== null, run: function () { closePopover(); write('pull', {}) } },
    { id: 'pull-rebase', label: t('sync.pullRebase'), icon: function () { return h(IconUndo, { size: 14 }) },
      disabled: busy || retryBusy || operation !== null, run: function () { closePopover(); write('pull', { rebase: true }) } },
    { id: 'push-lease', label: t('sync.pushLease'), icon: function () { return h(IconBranchSync, { size: 14, kind: 'push' }) },
      disabled: busy || retryBusy || operation !== null, run: function () { closePopover(); write('push', { forceWithLease: true }) } },
  ]

  return h(Fragment, null, [
    aiNotice ? h(Toast, { key: 'ai-notice', seq: aiNotice, text: aiNotice, tone: 'warning', onDone: function () { setAiNotice(null) } }) : null,

    // Keep recovery visible while a Git operation is unfinished.
    operation !== null ? h('button', {
      key: 'resolve', type: 'button', className: 'dshgit-chip dshgit-chipaction dshgit-next-warn',
      'data-chip': 'operation', title: t('next.resolve'), disabled: busy,
      onClick: function () { requestDetails(false); setOpOpen(true); refresh({ force: true }) },
    }, t('next.resolve')) : null,

    // Branch chip → branch picker.  (入口保持在外，不收进 chevron 菜单。)
    h('button', {
      key: 'branch',
      type: 'button',
      className: 'dshgit-chip dshgit-chipaction',
      'data-chip': 'branch',
      'data-push-pending': ahead > 0,
      'aria-haspopup': 'dialog',
      'aria-expanded': popover === 'branch',
      onClick: function (event) {
        // 打开分支弹窗时顺手后台 fetch 一次：ahead/behind 与远端分支保持新鲜。
        // 静默模式——成功不弹提示（刷新已足够），失败（离线/无远端）也不打扰，
        // 且绝不挡住弹窗打开；writeRef 忙时 write 自行拒接，天然防重叠。
        if (repo) write('fetch', { prune: true }, { silent: true })
        openPopover('branch', event)
      },
    }, [
      busy && (busyMethod === 'checkout' || busyMethod === 'createBranch') ? h(Spinner, { key: 'i', className: 'dshgit-spinner', 'aria-hidden': true, style: { width: '12px', height: '12px', boxSizing: 'border-box', flex: 'none' } }) : h(IconBranch, { key: 'i', size: 12 }),
      h('span', { key: 'n', className: 'dshgit-chipname', style: changeCount > 0 ? { fontWeight: 600 } : undefined }, branchLabel + (changeCount > 0 ? '*' : '')),
      tipNode(repo.root + '\n' + branchLabel + (changeCount > 0 ? '*' : '') + (ahead > 0 ? '\n' + t('state.readyPush', { count: ahead }) : ''), null),
    ]),

    // 合并入口（ZCodeOnline 式单图标按钮）：有改动 → 分支名加粗加 * 并打开改动评审；
    // 无改动 → 按跟踪状态 fetch/pull/publish/push/diverged/retry 自适应。
    // 备选命令仍在右侧 chevron 菜单。
    h('button', {
      key: 'next', type: 'button',
      className: 'dshgit-chip dshgit-chipaction dshgit-chipnext' + (changesFirst ? '' : ' dshgit-next-' + nextAction.tone),
      'data-chip': 'next',
      'data-dshgit-chips': syncStamp,
      'data-next': changesFirst ? 'changes' : nextAction.id,
      'data-changes': String(changeCount),
      'data-push-pending': !changesFirst && nextAction.id === 'push' && ahead > 0,
      'aria-keyshortcuts': changesFirst ? undefined : 'Meta+Shift+S',
      style: !changesFirst && nextAction.id === 'fetch' && autoFetchStatus?.error ? { color: 'var(--dshgit-warning-text)' } : undefined,
      'aria-busy': changesFirst
        ? busy && !syncBusy && busyMethod !== 'checkout' && busyMethod !== 'createBranch' && busyMethod !== 'merge' && popover !== 'commit'
        : syncBusy || retryBusy,
      'aria-haspopup': changesFirst ? 'dialog' : undefined,
      'aria-expanded': changesFirst ? popover === 'commit' : undefined,
      'aria-label': changesFirst
        ? t('chips.changes', { count: changeCount })
        : (syncBusy ? t(busyMethod === 'push' ? 'sync.pushing' : busyMethod === 'pull' ? 'sync.pulling' : 'sync.fetching') : nextAction.label) + (nextAction.counts ? ' ' + nextAction.counts : ''),
      disabled: changesFirst ? undefined : (busy || retryBusy || nextAction.disabled || operation !== null),
      onClick: changesFirst
        ? function (event) { openPopover('commit', event) }
        : runNext,
    }, [
      changesFirst
        ? h(IconRefresh, {
            key: 'i', size: 16,
            className: busy && !syncBusy && busyMethod !== 'checkout' && busyMethod !== 'createBranch' && busyMethod !== 'merge' && popover !== 'commit' ? 'dshgit-spin' : undefined,
            'aria-hidden': true,
          })
        : nextIcon,
      !changesFirst && nextAction.counts ? h('span', { key: 'c', className: 'dshgit-chipcounts', title: nextAction.counts }, nextAction.counts) : null,
      changesFirst
        ? tipNode(branchLabel + '*' + '\n' + t('chips.changes', { count: changeCount }) + '\n' + t('chips.openReview'), null)
        : tipNode(branchLabel + '\n' + nextAction.hint + (upstream ? '\n' + t('sync.target', { target: upstream }) : '') + (autoFetchStatus?.error ? '\n' + t('sync.autoFetchFailed', { message: autoFetchStatus.error }) : ''), syncShortcutKeys()),
    ]),
    popover === 'branch'
      ? h(ChipPopover, {
          key: 'branchpop',
          opener: openerRef.current,
          kind: 'branch',
          title: t('action.switchBranch'),
          anchor: anchor,
          width: 460,
          align: 'end',
          maxHeight: 400,
          onClose: closePopover,
        }, h(BranchPicker, {
          onOpenGit: undefined,
          t: t,
          busy: busy,
          refs: refs,
          current: branchName,
          query: pickerQuery,
          setQuery: setPickerQuery,
          onSwitch: switchBranch, detached: detached,
          onRemote: chooseRemoteBranch,
          onTag: function (tag) { openHeaderWorkbench('createBranch', tag) },
          onNew: openNewBranchDialog,
          syncActions: syncActions,
          onMerge: function (source, ref) { closePopover(); setMergePreview(null); setMergeError(null); mergeTargetState[1](ref || source); setMergeSource(source) },
          mergeDisabled: operation !== null || branchName === null || detached,
          branchItems: headerBranchItems,
          onBranchMenu: openHeaderBranchMenu,
          onFetch: function () { write('fetch', {}, { after: function () { refresh({ force: true }) } }) },
        }))
      : null,

    popover === 'commit'
      ? h(ChipPopover, {
          key: 'commitpop',
          opener: openerRef.current,
          kind: 'commit',
          title: t('commit.title'),
          anchor: anchor,
          width: 460,
          onClose: closePopover,
        }, status?.summary ? h('div', { className: 'dshgit-empty', role: 'status' }, t('state.loading')) : h(headerChangelists.mode === 'lists' ? ChangelistCommitPanel : CommitPanel, {
          changelists: headerChangelists, run: call, tracking: tracking, setAiNotice: setAiNotice,
          afterWrite: function () { refresh({ force: true }) },
          t: t,
          repo: repo,
          status: status,
          message: headerChangelists.mode === 'lists' ? headerChangelists.message : message,
          setMessage: headerChangelists.mode === 'lists' ? headerChangelists.setMessage : function (value) { messageLatestRef.current = value; setMessage(value) },
          busy: busy,
          aiBusy: aiBusy, onCancelGenerate: cancelAutoGeneration,
          busyMethod: busyMethod,
          aiNotice: aiNotice,
          onGenerate: generateMessage,
          onAutoCommit: autoCommitRequest,
          onCommit: function () { commitAuto('commit') },
          onCommitPush: function () { commitAuto('push') },
          onCommitSync: function () { commitAuto('sync') },
          syncAction: files.length === 0 && (nextAction.id === 'push' || nextAction.id === 'publish')
            ? { label: nextAction.id === 'push' ? t('action.sync') : nextAction.label, run: runNext }
            : null,
          onWrite: write,
          onOpenFull: function () {
            closePopover()
            openWindow({ tab: 'changes' })
          },
          requestConfirm: function (message, onConfirm, label) { if (!writeRef.current) setConfirmRequest({ message: message, onConfirm: onConfirm, label: label, opener: document.activeElement }) },
          onOpenFile: function (next) { closePopover(); setViewerPath(next) },
          onFileMenu: openFileMenu,
          onOpenNestedRepository: function (file) { openNestedRepository(file, props.sessionId, function () { closePopover(); setViewerPath(null) }) },
          prompt: function (spec) { setPromptRequest({ title: spec.title, fields: spec.fields, compact: spec.compact, submit: spec.onSubmit, awaitSubmit: true }) },
        }))
      : null,

    // The in-progress operation, with its way out. This is a panel rather than
    // a popover on purpose: a popover closes on the first outside click, and
    // the way out of a conflicted merge must not vanish while the user reads
    // the conflicted files.
    operation !== null && opOpen
      ? h(OperationPanel, {
          key: 'oppanel',
          t: t,
          operation: operation,
          busy: busy,
          onContinue: function () { reviewOperation(false) },
          onSkip: function () { reviewOperation(true) },
          onAbort: function () {
            var label = t(operation.kind === 'cherry-pick' ? 'op.cherry-pick' : 'op.' + operation.kind)
            setConfirmRequest({
              message: t('confirm.abortOp', { kind: label }),
              label: t('action.abortOp'),
              onConfirm: function () {
                setConfirmRequest(null)
                setOpOpen(false)
                write('abortOperation', { kind: operation.kind }, { confirm: true })
              },
            })
          },
          onClose: function () { setOpOpen(false) },
        })
      : null,

    // The merge-or-rebase question, asked only when a fast-forward pull
    // refused. Guessing here is what creates surprise merge commits.
    pullChoice
      ? h(ChoiceDialog, {
          key: 'pullchoice',
          opener: openerRef.current,
          title: t('confirm.pullDiverged'),
          t: t,
          choices: [
            {
              label: t('action.pullMerge'),
              // The hints must say what each choice DOES to history: that is
              // the entire reason the question is being asked. Repeating the
              // dialog title here would waste the one place that can explain
              // the difference.
              hint: t('choice.mergeHint'),
              run: function () { setPullChoice(false); write('pull', {}) },
            },
            {
              label: t('action.pullRebase'),
              hint: t('choice.rebaseHint'),
              run: function () { setPullChoice(false); write('pull', { rebase: true }) },
            },
          ],
          onClose: function () { setPullChoice(false) },
        })
      : null,
    mergeSource !== null && branchName !== null
      ? h(MergeReviewDialog, {
          key: 'merge-review', t: t,
          opener: openerRef.current,
          source: mergeSource, target: branchName,
          preview: mergePreview, error: mergeError,
          fetching: mergeFetchState[0], remote: /^refs\/remotes\//.test(mergeTarget || ''),
          onFetch: function () {
            if (writeRef.current || mergeFetchState[0] || !/^refs\/remotes\//.test(mergeTarget || '')) return
            var target = mergeTarget, request = ++mergeReviewRequestRef.current, epoch = contextEpochRef.current
            var active = function () { return request === mergeReviewRequestRef.current && epoch === contextEpochRef.current }
            var record = (refs?.remotes || []).find(function (branch) { return branch.ref === target })
            var remoteName = record?.remoteName || target.slice(13).split('/')[0]
            setMergeFetchState(true); setMergePreview(null); setMergeError(null)
            write('fetch', { remote: remoteName, branch: target.slice(14 + remoteName.length) }, { propagate: true }).then(function (result) {
              if (!active()) return
              if (!result || result.ok === false) throw new Error(result?.message || t('action.failed'))
              mergeRetryState[1](function (value) { return value + 1 })
            }).catch(function (failure) { if (active()) setMergeError(failure.message) })
              .finally(function () { if (active()) setMergeFetchState(false) })
          },
          onRetry: function () { mergeRetryState[1](function (value) { return value + 1 }) },
          dirty: files.length, busy: busy,
          onClose: function () { setMergeSource(null) },
          onChanges: function () {
            setMergeSource(null)
            closePopover()
            openWindow({ tab: 'changes' })
          },
          onStash: function () { write('stashPush', { includeUntracked: true }) },
          onMerge: function () {
            if (files.length > 0 || mergePreview === null || mergePreview.incoming.length === 0) return
            var source = mergeTarget || mergeSource
            setMergeSource(null)
            write('merge', { ref: source })
          },
        })
      : null,
    // The file viewer. Portalled to the body so it escapes the header's own
    // stacking/clipping context, and rendered OUTSIDE the popover so it
    // survives the popover closing.
    viewerPath !== null && repo !== null
      ? h(FileViewer, {
          key: 'viewer',
          renderConflict: function (path) { return h(ConflictEditor, { key: repo.root + ':' + path, repo: repo, path: path, t: t, run: call, onChanged: function () { refresh({ force: true }) }, onOpenConflict: function (file) { setViewerPath(file.path) } }) },
          connection: props.connection,
          repo: repo,
          path: viewerPath,
          onChanged: function () { refresh({ force: true }) },
          // The viewer needs the file's kind to pick a sensible first view:
          // an untracked file has no patch, so it opens as its contents.
          kind: (function () {
            for (var vi = 0; vi < files.length; vi++) if (files[vi].path === viewerPath) return files[vi].kind
            return null
          })(),
          staged: (function () {
            for (var si = 0; si < files.length; si++) if (files[si].path === viewerPath) return files[si].staged === true
            return false
          })(),
          files: files.map(function (file) { return file.path }),
          // The viewer's footer stages the open file, and a write started while
          // another one runs is refused in silence — so the viewer has to know.
          busy: busy,
          revision: status, blockedByDialog: confirmRequest !== null || remoteRequest[0] !== null || promptRequest !== null,
          sidebar: h(headerChangelists.mode === 'lists' ? ChangelistCommitPanel : CommitPanel, {
            changelists: headerChangelists, run: call, tracking: tracking, setAiNotice: setAiNotice,
            afterWrite: function () { refresh({ force: true }) }, t: t, repo: repo, status: status,
            selectedPath: viewerPath,
            message: headerChangelists.mode === 'lists' ? headerChangelists.message : message,
            setMessage: headerChangelists.mode === 'lists' ? headerChangelists.setMessage : function (value) { messageLatestRef.current = value; setMessage(value) },
            busy: busy, aiBusy: aiBusy, onCancelGenerate: cancelAutoGeneration, busyMethod: busyMethod, aiNotice: aiNotice, onGenerate: generateMessage,
            onAutoCommit: autoCommitRequest,
            onCommit: function () { commitAuto('commit') }, onCommitPush: function () { commitAuto('push') },
            onCommitSync: function () { commitAuto('sync') }, syncAction: null, onWrite: write,
            onOpenFile: function (next) { setViewerPath(next) },
            onOpenFull: function () { setViewerPath(null); openWindow({ tab: 'changes' }) },
            requestConfirm: function (text, confirm, label) { if (!writeRef.current) setConfirmRequest({ message: text, onConfirm: confirm, label: label, opener: document.activeElement }) },
            onFileMenu: openFileMenu,
            onOpenNestedRepository: function (file) { openNestedRepository(file, props.sessionId, function () { closePopover(); setViewerPath(null) }) },
            prompt: function (spec) { setPromptRequest({ title: spec.title, fields: spec.fields, compact: spec.compact, submit: spec.onSubmit, awaitSubmit: true }) },
          }),
          t: t,
          onNavigate: function (next) { setViewerPath(next) },
          onClose: function () { setViewerPath(null) },
          onStage: function (target) { write('stage', { paths: [target] }) },
        })
      : null,

    headerJob[0]?.state === 'running' && notice === null ? h(OperationProgress, { key: 'progress', job: headerJob[0], t: t, onCancel: function () { call('operationCancel', { root: headerJob[0].root, id: headerJob[0].id }).catch(function (failure) { fail(failure.message) }) } }) : null,

    notice !== null
      ? h(ChipNotice, {
          key: 'notice',
          outcome: notice,
          detailsOpen: noticeOpen,
          t: t,
          onDismiss: function () { setNotice(null); setNoticeOpen(false) },
          onDetails: function () { setNoticeOpen(!noticeOpen) },
          // The banner's own fix button. `pull`/`publish`/`reconcile` are the
          // three the classifier can offer, and each maps to something the
          // chips already know how to do.
          onAction: function (action) {
            setNotice(null)
            setNoticeOpen(false)
            if (action.id === 'pull') { write('pull', { ffOnly: true }, { onReject: 'diverged' }); return }
            if (action.id === 'publish') { write('push', { setUpstream: true }); return }
            if (action.id === 'auth') { closePopover(); openWindow({ tab: 'settings' }); return }
            if (action.id === 'reconcile') { setPullChoice(true) }
          },
        })
      : null,

    confirmRequest !== null
      ? h(ConfirmBar, {
          key: 'confirm', centered: true,
          opener: confirmRequest.opener || openerRef.current,
          t: t,
          request: Object.assign({}, confirmRequest, { onConfirm: function (option) { var action = confirmRequest.onConfirm; setConfirmRequest(null); action(option) } }),
          onCancel: function () { setConfirmRequest(null) },
        })
      : null,

    promptRequest !== null
      ? h(PromptDialog, {
          key: 'prompt',
          zIndex: 1600,
          opener: openerRef.current,
          spec: promptRequest,
          t: t,
          onClose: function () { setPromptRequest(null) },
        })
      : null,
    // Rendered outside the popover so the menu survives the popover it was
    // opened from: choosing "view changes" closes the popover AND opens the
    // viewer, and a menu owned by the popover would vanish mid-choice.
    h(FileContextMenu, { key: 'filemenu', menu: fileMenuRequest, onClose: function () { setFileMenuRequest(null) } }),
    headerWorkbenchState[0] && repo ? h(WorkbenchDialog, {
      key: headerWorkbenchState[0].id, request: headerWorkbenchState[0], repo: repo, status: status, refs: refs, run: call, t: t,
      execute: function (payload) { return write('workbenchAction', payload, { confirm: true, propagate: true }) },
      onClose: function () { if (!writeRef.current) headerWorkbenchState[1](null) },
    }) : null,
    remoteRequest[0] && repo ? h(RemoteConfigDialog, {
      key: repo.root + ':' + remoteRequest[0].id, repo: repo, run: call, t: t, initialPush: remoteRequest[0].push, branch: remoteRequest[0].branch,
      onWrite: function (method, payload) { return write(method, payload, { propagate: true }) },
      onSaved: function () { refresh({ force: true }); setWindowState({ refreshToken: getWindowState().refreshToken + 1 }) },
      onClose: function () { remoteRequest[1](null) },
    }) : null,
  ])
}

export { GitStatusChips }
