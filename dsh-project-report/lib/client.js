/**
 * dsh-project-report — Web client half (module-loader bundle).
 *
 * Registers a "Daily report" tab on conversation.view (session scope):
 *   the tab binds to the current session's project directory (cwd),
 *   summarizes its git commits into an editable daily report, optionally
 *   submits Moka overtime, and exposes the built-in scheduler + history.
 * One report per project: every session of the same project shares it
 * (host keeps a per-project draft keyed by cwd).
 *
 * All visible text goes through the locale service; styles use --dsw-alias-*
 * theme tokens only.
 */
window.__ModuleLoader__.load({
  id: 'dsh-project-report',
  factory(require) {
    var React = require('react')
    var h = React.createElement
    var NS = 'dsh-project-report'

    var zh = {
      title: '项目汇报',
      tabLabel: '汇报',
      subtitle: '整理本项目的代码提交与会话记录,一键生成工作汇报(项目内所有会话共享同一份)',
      secReport: '汇报',
      secSched: '定时汇报',
      secMoka: 'Moka 账号',
      secHistory: '历史记录',
      project: '项目',
      noCwd: '当前会话没有关联的项目目录 — 请从项目里打开会话',
      mineOnly: '仅收集我的',
      collectLabel: '收集方式',
      collectCommits: '收集代码',
      collectSessions: '收集会话',
      date: '日期',
      quick1d: '昨天',
      quick2d: '近一天',
      quickWeek: '本周',
      quickMonth: '本月',
      generate: '生成汇报',
      generating: '生成中…',
      commits: '条提交',
      sessions: '条会话',
      noCommits: '该日期窗口(6:00 → 次日 6:00)内没有提交',
      reportPlaceholder: '点击「生成汇报」后,这里会出现可编辑的汇报内容',
      copy: '复制',
      copied: '已复制',
      submitOvertime: '提交加班申请',
      submitting: '提交中…',
      otSettings: '加班提交设置',
      otSettingsHint: '配置加班单提交渠道与账号;提交加班申请时使用',
      channel: '提交渠道',
      otSection: '加班申请',
      otHint: '手动提交:以当前汇报内容为加班事由,加班单日期=所选日期区间的最后一天(单日即该日)。定时自动提交:在「定时汇报」勾选「生成后自动申请加班」。',
      cutover: '割接偏移(小时)',
      cutoverHint: '汇报日 D 的统计窗口 = D + 偏移小时 → 次日 + 偏移小时,提交/会话按此归日。偏移 6(默认):凌晨 6 点前仍算前一汇报日——加班到次日凌晨都归到前一天,与 Moka 加班日界一致',
      prevDayReport: '汇报前一天',
      prevDayHint: '第二天到点自动生成前一天的汇报(窗口=前一天割接→当天割接)并提交前一天的加班单,适合跨零点加班次日补交',
      cancel: '取消',
      settings: '账号设置',
      mokaChannelDesc: 'Moka 审批流提交',
      mokaEmail: '邮箱',
      mokaPassword: '密码',
      mokaSave: '保存账号',
      mokaSaved: '已保存',
      mokaTest: '测试登录',
      mokaTesting: '登录中…',
      mokaConfigured: '已配置',
      mokaNotConfigured: '未配置',
      schedEnable: '每日收集',
      schedTime: '每日触发时间',
      schedAutoOvertime: '生成后自动申请加班',
      schedOn: '定时运行中',
      schedOff: '已停用',
      runNow: '立即运行',
      running: '运行中…',
      historyEmpty: '暂无历史记录',
      historyOvertimeOk: '加班已提交',
      historyOvertimeFail: '加班失败',
      historyNoOvertime: '未提交加班',
      historyView: '查看',
      historyDetail: '记录详情',
      'trigger.schedule': '定时',
      'trigger.manual': '手动',
      'trigger.manual-submit': '手动加班',
      otStart: '开始',
      otEnd: '结束',
      otDuration: '时长',
      otDayType: '类型',
      otApproval: '审批路径',
      otAttachment: '附件',
      otError: '失败原因',
      errGeneric: '操作失败',
      confirmSubmit: '确认向 Moka 提交该加班单?',
    }
    var en = {
      title: 'Project report',
      tabLabel: 'Daily report',
      subtitle: 'Summarize this project\'s git commits into a daily report (shared by all sessions of the project)',
      secReport: 'Report',
      secSched: 'Scheduled reports',
      secMoka: 'Moka account',
      secHistory: 'History',
      project: 'Project',
      noCwd: 'This session has no project directory — open the session from a project',
      mineOnly: 'Only mine',
      collectLabel: 'Collect',
      collectCommits: 'Collect code',
      collectSessions: 'Collect sessions',
      date: 'Date',
      quick1d: 'Yesterday',
      quick2d: 'Today',
      quickWeek: 'This week',
      quickMonth: 'This month',
      generate: 'Generate report',
      generating: 'Generating…',
      commits: ' commits',
      sessions: ' sessions',
      noCommits: 'No commits in this window (6:00 → next day 6:00)',
      reportPlaceholder: 'Click "Generate report" and the editable report will appear here',
      copy: 'Copy',
      copied: 'Copied',
      submitOvertime: 'Submit overtime',
      submitting: 'Submitting…',
      otSettings: 'Overtime submission settings',
      otSettingsHint: 'Configure the submission channel and account used when submitting overtime',
      channel: 'Channel',
      otSection: 'Overtime',
      otHint: 'Manual submit uses the current report as the reason; the sheet is dated the last day of the selected range. Or enable "auto-request after generate" in scheduled reports.',
      cutover: 'Cutover offset (hours)',
      cutoverHint: 'Report day D covers D + offset hours to next day + offset hours. Offset 6 (default): before 6 AM still counts as the previous report day — past-midnight work stays on the previous day, aligned with the Moka overtime boundary',
      prevDayReport: 'Report previous day',
      prevDayHint: 'Next day at the trigger time, generate the previous day report (window = previous day cutover to this day cutover) and submit its overtime sheet, for past-midnight work',
      cancel: 'Cancel',
      settings: 'Account settings',
      mokaChannelDesc: 'Submit via Moka approval flow',
      mokaEmail: 'Email',
      mokaPassword: 'Password',
      mokaSave: 'Save account',
      mokaSaved: 'Saved',
      mokaTest: 'Test login',
      mokaTesting: 'Signing in…',
      mokaConfigured: 'Configured',
      mokaNotConfigured: 'Not configured',
      schedEnable: 'Daily collect',
      schedTime: 'Daily trigger time',
      schedAutoOvertime: 'Auto-request overtime after generate',
      schedOn: 'Schedule running',
      schedOff: 'Disabled',
      runNow: 'Run now',
      running: 'Running…',
      historyEmpty: 'No history yet',
      historyOvertimeOk: 'Overtime submitted',
      historyOvertimeFail: 'Overtime failed',
      historyNoOvertime: 'No overtime submitted',
      historyView: 'View',
      historyDetail: 'Entry detail',
      'trigger.schedule': 'Scheduled',
      'trigger.manual': 'Manual',
      'trigger.manual-submit': 'Manual overtime',
      otStart: 'Start',
      otEnd: 'End',
      otDuration: 'Duration',
      otDayType: 'Type',
      otApproval: 'Approval path',
      otAttachment: 'Attachment',
      otError: 'Failure reason',
      errGeneric: 'Operation failed',
      confirmSubmit: 'Submit this overtime request to Moka?',
    }

    // ── api helper ──────────────────────────────────────────────────────
    function api(action, payload) {
      return fetch('/dsh-project-report/api', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(Object.assign({ action: action }, payload || {})),
      }).then(function (res) { return res.json() }).then(function (out) {
        if (!out || !out.ok) throw new Error((out && out.error) || 'request failed')
        return out.data
      })
    }

    function fmtDate(d) {
      var p = function (x) { return String(x).padStart(2, '0') }
      return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate())
    }

    function todayStr() { return fmtDate(new Date()) }
    // 割接偏移显示值:'06:00' → 6(非法回退 6)
    function cutoverHours(cut) {
      var m = /^(\d{1,2}):/.exec(String(cut || ''))
      var n = m ? Number(m[1]) : NaN
      return Number.isInteger(n) && n >= 0 && n <= 23 ? n : 6
    }

    function daysAgoStr(n) {
      var d = new Date()
      d.setDate(d.getDate() - n)
      return fmtDate(d)
    }

    // 本周周一日(周一起始)
    function weekStartStr() {
      var d = new Date()
      d.setDate(d.getDate() - (d.getDay() + 6) % 7)
      return fmtDate(d)
    }

    function monthStartStr() {
      return fmtDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1))
    }

    function baseName(p) {
      var s = String(p || '').replace(/\/+$/, '')
      var i = s.lastIndexOf('/')
      return i >= 0 ? s.slice(i + 1) : s
    }

    // ── tiny style presets ──────────────────────────────────────────────
    var S = {
      page: { height: '100%', minHeight: 0, boxSizing: 'border-box', overflowY: 'auto', background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)', padding: '16px 20px 40px' },
      inner: { maxWidth: 820, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 14 },
      card: { background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 10, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 },
      cardHead: { display: 'flex', alignItems: 'center', gap: 8 },
      cardTitle: { fontSize: 13, fontWeight: 600 },
      label: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' },
      input: { height: 28, padding: '0 8px', borderRadius: 7, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-2)', color: 'var(--dsw-alias-label-primary)', fontSize: 12, boxSizing: 'border-box' },
      btn: function (primary) {
        return {
          display: 'inline-flex', alignItems: 'center', gap: 6, height: 28, padding: '0 12px',
          borderRadius: 7, border: primary ? '1px solid transparent' : '1px solid var(--dsw-alias-border-l1)',
          cursor: 'pointer', fontSize: 12,
          background: primary ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-bg-layer-2)',
          color: primary ? '#ffffff' : 'var(--dsw-alias-label-primary)',
        }
      },
      chip: function () {
        return {
          display: 'inline-flex', alignItems: 'center', gap: 5, height: 22, padding: '0 9px',
          borderRadius: 999, fontSize: 11, border: '1px solid var(--dsw-alias-border-l1)',
          background: 'var(--dsw-alias-bg-layer-2)', color: 'var(--dsw-alias-label-secondary)',
        }
      },
      // 快捷区间按钮(active = 品牌色描边)
      quickBtn: function (active) {
        return {
          display: 'inline-flex', alignItems: 'center', height: 24, padding: '0 10px',
          borderRadius: 999, fontSize: 12, cursor: 'pointer',
          border: active ? '1px solid var(--dsw-alias-brand-primary)' : '1px solid var(--dsw-alias-border-l1)',
          background: active ? 'var(--dsw-alias-bg-layer-2)' : 'transparent',
          color: active ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-label-secondary)',
        }
      },
      dot: function (ok) {
        return { width: 7, height: 7, borderRadius: 999, background: ok ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-state-error-primary)', flex: 'none' }
      },
      note: function (err) {
        return { fontSize: 12, color: err ? 'var(--dsw-alias-state-error-primary)' : 'var(--dsw-alias-state-success-primary)', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }
      },
      textarea: { width: '100%', minHeight: 220, padding: 10, borderRadius: 8, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-2)', color: 'var(--dsw-alias-label-primary)', fontSize: 12.5, lineHeight: 1.6, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', boxSizing: 'border-box', resize: 'vertical' },
      row: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
      histRow: { display: 'flex', alignItems: 'center', gap: 8, padding: '7px 0', borderTop: '1px solid var(--dsw-alias-border-l1)', fontSize: 12 },
    }

    // 纯渲染辅助(无 hooks,按普通函数调用);inline = label 与组件同行
    function Field(props) {
      var title = props.title || undefined
      if (props.inline) {
        return h('label', { style: { display: 'flex', alignItems: 'center', gap: 6 }, title: title },
          h('span', { style: S.label }, props.label),
          props.children)
      }
      return h('label', { style: { display: 'flex', flexDirection: 'column', gap: 4 }, title: title },
        h('span', { style: S.label }, props.label),
        props.children)
    }

    function OtResult(props) {
      var t = props.t
      var ot = props.ot
      var kids = []
      kids.push(h('div', { style: S.row },
        h('span', { style: Object.assign({}, S.chip(), ot.ok ? { color: 'var(--dsw-alias-state-success-primary)' } : { color: 'var(--dsw-alias-state-error-primary)' }) },
          h('span', { style: S.dot(ot.ok) }),
          ot.ok ? t('historyOvertimeOk') : t('historyOvertimeFail'))))
      if (ot.ok) {
        var kv = []
        if (ot.dayType) kv.push([t('otDayType'), ot.dayType])
        if (ot.start) kv.push([t('otStart'), ot.start])
        if (ot.end) kv.push([t('otEnd'), ot.end])
        if (ot.durationText) kv.push([t('otDuration'), ot.durationText])
        kids.push(h('div', { style: Object.assign({}, S.row, { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' }) },
          kv.map(function (p, i) {
            return h('span', { key: i }, p[0] + ': ' + p[1])
          })))
        if (ot.approval && ot.approval.length) {
          kids.push(h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } },
            t('otApproval') + ': ' + ot.approval.map(function (n) {
              return n.name + (n.assignees && n.assignees.length ? '(' + n.assignees.join('/') + ')' : '')
            }).join(' → ')))
        }
      } else if (ot.error) {
        kids.push(h('div', { style: S.note(true) }, (ot.date ? t('otDate') + ' ' + ot.date + ' · ' : '') + t('otError') + ': ' + ot.error))
      }
      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } }, kids)
    }

    // 齿轮设置图标(lucide 风格,24 网格 stroke currentColor)
    function GearIcon() {
      return h('svg', {
        width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round',
      },
        h('circle', { cx: 12, cy: 12, r: 3 }),
        h('path', { d: 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z' }))
    }

    // ── conversation tab view (hooks component — must render via h()) ──
    // props: sessionId + useSessions(session 作用域标准 props,conversation.view 契约)
    function ReportTabView(props) {
      var t = pageT
      var sessionId = props.sessionId
      var useSessions = props.useSessions
      var summary = useSessions ? useSessions(function (s) { return s && s.byId ? s.byId[sessionId] : null }) : null
      var cwd = (summary && summary.cwd) ? String(summary.cwd).replace(/\/+$/, '') : ''

      var dateStartState = React.useState(daysAgoStr(1)) // 汇报日,默认:昨天 ~ 昨天(次日早上汇报前一天)
      var dateStart = dateStartState[0]; var setDateStart = dateStartState[1]
      var dateEndState = React.useState(daysAgoStr(1))
      var dateEnd = dateEndState[0]; var setDateEnd = dateEndState[1]
      var quickState = React.useState('q1d') // 当前命中的快捷区间(手动改日期后置空)
      var cutoverState = React.useState('06:00') // 每日割接时刻(全局设置;汇报日 D = D 割接 → 次日割接)
      var cutover = cutoverState[0]; var setCutover = cutoverState[1]
      var quickKey = quickState[0]; var setQuickKey = quickState[1]
      var mineState = React.useState(true) // 默认勾选「仅整理我的提交」
      var mineOnly = mineState[0]; var setMineOnly = mineState[1]
      var collectState = React.useState({ commits: true, sessions: true }) // 收集方式多选,默认全选
      var collect = collectState[0]; var setCollect = collectState[1]
      var dlgState = React.useState(false) // 加班提交设置弹窗
      var dlgOpen = dlgState[0]; var setDlgOpen = dlgState[1]
      var channelState = React.useState('moka') // 提交渠道(当前仅 Moka)
      var channel = channelState[0]; var setChannel = channelState[1]
      var genState = React.useState(null)
      var gen = genState[0]; var setGen = genState[1]
      var draftState = React.useState('')
      var draft = draftState[0]; var setDraft = draftState[1]
      var busyState = React.useState({})
      var busy = busyState[0]; var setBusy = busyState[1]
      var noteState = React.useState(null)
      var note = noteState[0]; var setNote = noteState[1]
      var mokaEmailState = React.useState('')
      var mokaEmail = mokaEmailState[0]; var setMokaEmail = mokaEmailState[1]
      var mokaPwState = React.useState('')
      var mokaPw = mokaPwState[0]; var setMokaPw = mokaPwState[1]
      var gsState = React.useState(null)
      var gs = gsState[0]; var setGs = gsState[1]
      var schedState = React.useState({ enabled: false, time: '21:30', autoOvertime: false })
      var sched = schedState[0]; var setSched = schedState[1]
      var histState = React.useState(null)
      var hist = histState[0]; var setHist = histState[1]
      var detailState = React.useState(null)
      var detail = detailState[0]; var setDetail = detailState[1]
      var otState = React.useState(null)
      var ot = otState[0]; var setOt = otState[1]

      var setBusyK = function (k, v) { setBusy(function (b) { var nb = Object.assign({}, b); nb[k] = v; return nb }) }
      var flash = function (err, text) { setNote({ err: !!err, text: text }) }
      var schedLoaded = React.useRef(false) // 自动保存闸:服务端值加载前不回写
      var cwdRef = React.useRef(cwd) // 自动保存时取当前项目路径(项目隔离:写到该项目自己的 schedule)
      cwdRef.current = cwd

      // 项目隔离:getState/setSettings 携带 cwd,读取/保存该项目自己的每日收集设置
      var refreshState = React.useCallback(function () {
        schedLoaded.current = false // 项目(或首次)加载开始,先关闸防止旧值回写
        api('getState', { cwd: cwdRef.current }).then(function (data) {
          setGs(data)
          setMokaEmail(data.mokaEmail || '')
          // 每项目 schedule:enabled 不做全局回退,默认关闭
          var sch = data.schedule || (data.settings && data.settings.schedule) || {}
          setSched({
            enabled: !!sch.enabled,
            time: sch.time || '21:30',
            autoOvertime: !!sch.autoOvertime,
            prevDay: !!sch.prevDay,
          })
          if (data.settings && data.settings.cutover) setCutover(data.settings.cutover)
          if (data.settings && data.settings.collect) {
            setCollect({ commits: data.settings.collect.commits !== false, sessions: !!data.settings.collect.sessions })
          }
          schedLoaded.current = true // 服务端值已就位,之后的 sched 变更才触发自动保存
        }).catch(function (err) { flash(true, (t('errGeneric') || 'error') + ': ' + err.message) })
      }, [])

      var refreshHistory = React.useCallback(function () {
        api('history', { cwd: cwdRef.current }).then(function (data) { setHist(data.entries || []) }).catch(function () { setHist([]) })
      }, [])

      // 项目唯一日报:进入 Tab 时取当前项目已保存的那份(所有会话共享)
      React.useEffect(function () {
        if (!cwd) return
        api('getReport', { cwd: cwd }).then(function (data) {
          var rep = data && data.report
          if (rep && rep.markdown) {
            setGen(rep)
            setDraft(rep.markdown)
            if (typeof rep.mineOnly === 'boolean') setMineOnly(rep.mineOnly)
            if (rep.date) {
              setDateStart(rep.date)
              setDateEnd(rep.dateEnd || rep.date)
              setQuickKey(inferQuick(rep.date, rep.dateEnd || rep.date))
            }
          }
        }).catch(function () { /* 无草稿,静默 */ })
      }, [cwd])

      React.useEffect(function () {
        refreshState(); refreshHistory()
      }, [refreshState, refreshHistory, cwd]) // cwd 变化(会话切换项目)时按新项目重新加载

      // 每日收集设置自动保存:勾选/时间变更即写服务端(服务端值加载完成前不回写;项目隔离:写到 cwdRef 当前项目)
      React.useEffect(function () {
        if (!schedLoaded.current) return
        api('setSettings', { cwd: cwdRef.current, schedule: sched }).catch(function (err) { flash(true, err.message) })
      }, [sched.enabled, sched.time, sched.autoOvertime, sched.prevDay])

      // 快捷区间推断:匹配当前汇报日区间命中哪个快捷键(不匹配返回 null)
      var inferQuick = function (st, ed) {
        if (st === daysAgoStr(1) && ed === daysAgoStr(1)) return 'q1d'
        if (st === todayStr() && ed === todayStr()) return 'q2d'
        if (st === weekStartStr() && ed === todayStr()) return 'qw'
        if (st === monthStartStr() && ed === todayStr()) return 'qm'
        return null
      }

      var applyQuick = function (key, start, end) {
        setQuickKey(key); setDateStart(start); setDateEnd(end < start ? start : end)
      }

      var doGenerate = function () {
        setBusyK('gen', true); setNote(null); setOt(null)
        api('generate', { cwd: cwd, date: dateStart, dateEnd: dateEnd, mineOnly: mineOnly, collect: collect }).then(function (data) {
          setGen(data); setDraft(data.report || '')
          if (!data.total) flash(false, t('noCommits'))
        }).catch(function (err) { flash(true, err.message) }).finally(function () { setBusyK('gen', false) })
      }

      var doSubmitOvertime = function () {
        if (!window.confirm(t('confirmSubmit'))) return
        setBusyK('ot', true); setNote(null); setOt(null)
        api('submitOvertime', {
          cwd: cwd,
          date: gen ? (gen.dateEnd || gen.date) : dateEnd,
          reportMarkdown: draft,
          projects: gen && gen.repos ? gen.repos.map(function (r) { return r.name }) : (gen && gen.stats && gen.stats.repos ? gen.stats.repos.map(function (r) { return r.name }) : []),
          commits: gen ? (gen.total || 0) : 0,
        }).then(function (data) {
          setOt(data && data.result ? Object.assign({ ok: true }, data.result) : { ok: true })
          flash(false, t('historyOvertimeOk') + (data && data.date ? ' (' + data.date + ')' : ''))
          refreshHistory()
        }).catch(function (err) {
          setOt({ ok: false, error: err.message, date: gen ? (gen.dateEnd || gen.date) : dateEnd })
        }).finally(function () { setBusyK('ot', false) })
      }

      var doCopy = function () {
        try {
          navigator.clipboard.writeText(draft).then(function () { flash(false, t('copied')) }, function () { flash(true, t('errGeneric')) })
        } catch (e) { flash(true, t('errGeneric')) }
      }

      var doSaveMoka = function (onDone) {
        setBusyK('mokaSave', true); setNote(null)
        api('saveMoka', { email: mokaEmail, password: mokaPw }).then(function () {
          flash(false, t('mokaSaved')); setMokaPw('')
          if (typeof onDone === 'function') onDone()
        }).catch(function (err) { flash(true, err.message) }).finally(function () { setBusyK('mokaSave', false) })
      }

      var doTestMoka = function () {
        setBusyK('mokaTest', true); setNote(null)
        api('mokaTest').then(function (data) {
          flash(false, t('mokaConfigured') + ' — ' + (data && data.message ? data.message : 'ok'))
        }).catch(function (err) { flash(true, err.message) }).finally(function () { setBusyK('mokaTest', false) })
      }

      var openDetail = function (id) {
        api('historyEntry', { id: id }).then(function (data) { setDetail(data.entry) }).catch(function (err) { flash(true, err.message) })
      }

      var mokaOk = !!(gs && gs.mokaConfigured)
      // 页头 chip 反映当前项目自己的每日收集开关(项目隔离)
      // 加载完成后优先用本地 sched 状态(勾选即保存,chip 立即跟随);未加载时回退 getState 结果
      var gsSchedOn = !!(gs && ((gs.schedule && gs.schedule.enabled) || (!gs.schedule && gs.settings && gs.settings.schedule && gs.settings.schedule.enabled)))
      var schedOn = schedLoaded.current ? !!sched.enabled : gsSchedOn

      var kids = []
      // header:项目名 + 调度状态
      kids.push(h('div', { style: Object.assign({}, S.cardHead, { gap: 10 }) },
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: 2 } },
          h('span', { style: { fontSize: 16, fontWeight: 600 } }, t('title') + (cwd ? ' · ' + baseName(cwd) : '')),
          h('span', { style: S.label }, t('subtitle'))),
        h('span', { style: { flex: 1 } }),
        h('span', { style: S.chip() }, h('span', { style: S.dot(schedOn) }), schedOn ? t('schedOn') : t('schedOff'))))
      if (note) kids.push(h('div', { style: S.note(note.err) }, note.text))
      if (!cwd) {
        kids.push(h('section', { style: S.card },
          h('div', { style: S.note(true) }, t('noCwd'))))
        return h('div', { style: S.page }, h('div', { style: S.inner }, kids))
      }

      // ── report card
      var reportKids = []
      var quickDefs = [
        { key: 'q1d', label: t('quick1d'), start: daysAgoStr(1), end: daysAgoStr(1) }, // 昨天单日(默认:次日早上汇报前一天)
        { key: 'q2d', label: t('quick2d'), start: todayStr(), end: todayStr() }, // 今天单日
        { key: 'qw', label: t('quickWeek'), start: weekStartStr(), end: todayStr() },
        { key: 'qm', label: t('quickMonth'), start: monthStartStr(), end: todayStr() },
      ]
      reportKids.push(h('div', { style: S.row },
        h('span', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
          quickDefs.map(function (qd) {
            return h('button', {
              key: qd.key, type: 'button', style: S.quickBtn(quickKey === qd.key),
              onClick: function () { applyQuick(qd.key, qd.start, qd.end) },
            }, qd.label)
          })),
        h(Field, { label: t('date'), inline: true },
          h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 6 } },
            h('input', { type: 'date', value: dateStart, max: dateEnd, onChange: function (e) { setQuickKey(null); setDateStart(e.target.value || dateStart) }, style: S.input }),
            h('span', { style: { color: 'var(--dsw-alias-label-secondary)', fontSize: 12 } }, '~'),
            h('input', { type: 'date', value: dateEnd, min: dateStart, onChange: function (e) { setQuickKey(null); setDateEnd(e.target.value || dateEnd) }, style: S.input }))),
        h(Field, { label: t('cutover'), inline: true, title: t('cutoverHint') },
          h('input', {
            type: 'number', min: 0, max: 23, step: 1, value: cutoverHours(cutover),
            onChange: function (e) {
              var n = Number(e.target.value)
              if (!Number.isInteger(n) || n < 0 || n > 23) return
              setCutover(String(n).padStart(2, '0') + ':00')
              api('setSettings', { cutover: n }).catch(function (err) { flash(true, err.message) })
            },
            style: Object.assign({}, S.input, { width: 64 }),
          })),
        h('span', { style: { flex: 1 } })))
      // meta(日期区间 · 提交/会话数 · 仓库分布)与收集方式同行,靠右
      var metaEl = null
      if (gen) {
        var repos = gen.repos || (gen.stats && gen.stats.repos) || []
        var dateLabel = gen.dateEnd && gen.dateEnd !== gen.date ? gen.date + ' ~ ' + gen.dateEnd : (gen.date || '')
        metaEl = h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } },
          dateLabel + ' · ' + (gen.total || 0) + t('commits')
          + (gen.sessionCount ? ' · ' + gen.sessionCount + t('sessions') : '')
          + ' · ' + repos.map(function (r) { return r.name + '(' + (r.total != null ? r.total : r.commits) + ')' }).join(', '))
      }
      reportKids.push(h('div', { style: S.row },
        h('label', { style: S.row },
          h('input', { type: 'checkbox', checked: collect.sessions, onChange: function (e) { setCollect(Object.assign({}, collect, { sessions: e.target.checked })) } }),
          h('span', { style: { fontSize: 12 } }, t('collectSessions'))),
        h('label', { style: S.row },
          h('input', { type: 'checkbox', checked: collect.commits, onChange: function (e) { setCollect(Object.assign({}, collect, { commits: e.target.checked })) } }),
          h('span', { style: { fontSize: 12 } }, t('collectCommits'))),
        h('label', { style: S.row },
          h('input', { type: 'checkbox', checked: mineOnly, onChange: function (e) { setMineOnly(e.target.checked) } }),
          h('span', { style: { fontSize: 12 } }, t('mineOnly'))),
        h('span', { style: { flex: 1 } }),
        metaEl))
      reportKids.push(h('textarea', {
        value: draft, onChange: function (e) { setDraft(e.target.value) },
        placeholder: t('reportPlaceholder'), style: S.textarea, spellCheck: false,
      }))
      // 底部行:左=每日收集(按项目隔离),右=复制/提交加班申请/账号设置
      reportKids.push(h('div', { style: S.row },
        h('label', { style: S.row },
          h('input', { type: 'checkbox', checked: sched.enabled, onChange: function (e) { setSched(function (s0) { return Object.assign({}, s0, { enabled: e.target.checked }) }) } }),
          h('span', { style: { fontSize: 12 } }, t('schedEnable'))),
        h('input', { type: 'time', value: sched.time, onChange: function (e) { setSched(function (s0) { return Object.assign({}, s0, { time: e.target.value }) }) }, style: S.input }),
        h('label', { style: S.row, title: t('prevDayHint') },
          h('input', { type: 'checkbox', checked: !!sched.prevDay, onChange: function (e) { setSched(function (s0) { return Object.assign({}, s0, { prevDay: e.target.checked }) }) } }),
          h('span', { style: { fontSize: 12 } }, t('prevDayReport'))),
        h('label', { style: S.row },
          h('input', { type: 'checkbox', checked: sched.autoOvertime, onChange: function (e) { setSched(function (s0) { return Object.assign({}, s0, { autoOvertime: e.target.checked }) }) } }),
          h('span', { style: { fontSize: 12 } }, t('schedAutoOvertime'))),
        h('span', { style: { flex: 1 } }),
        h('button', { type: 'button', style: S.btn(false), onClick: doCopy }, t('copy')),
        h('button', { type: 'button', style: S.btn(true), disabled: !draft || !!busy.ot, onClick: doSubmitOvertime }, busy.ot ? t('submitting') : t('submitOvertime')),
        h('button', {
          type: 'button', title: t('settings'),
          style: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, borderRadius: 8, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-secondary)', cursor: 'pointer' },
          onClick: function () { setDlgOpen(true) },
        }, h(GearIcon, null))))
      if (ot) reportKids.push(h(OtResult, { t: t, ot: ot }))
      kids.push(h('section', { style: S.card },
        h('div', { style: S.cardHead },
          h('span', { style: S.cardTitle }, t('secReport')),
          h('span', { style: { flex: 1 } }),
          h('button', { type: 'button', style: S.btn(true), disabled: !!busy.gen, onClick: doGenerate }, busy.gen ? t('generating') : t('generate'))),
        reportKids))

      // ── history card
      var histKids = []
      if (detail) {
        histKids.push(h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8, padding: 10, border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 8, background: 'var(--dsw-alias-bg-layer-2)' } },
          h('div', { style: S.row },
            h('span', { style: { fontSize: 12, fontWeight: 600 } }, t('historyDetail') + ' · ' + (detail.date || '')),
            h('span', { style: { flex: 1 } }),
            h('button', { type: 'button', style: S.btn(false), onClick: function () { setDetail(null) } }, '×')),
          h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } },
            (t('trigger.' + (detail.trigger || 'manual')) || detail.trigger || '') + ' · ' + (detail.at || '')),
          detail.overtime ? h(OtResult, { t: t, ot: detail.overtime }) : h('div', { style: S.label }, t('historyNoOvertime')),
          h('pre', { style: { margin: 0, fontSize: 12, lineHeight: 1.6, whiteSpace: 'pre-wrap', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', color: 'var(--dsw-alias-label-primary)' } }, detail.report || '')))
      }
      if (hist && hist.length) {
        for (var hi = 0; hi < hist.length; hi++) {
          ;(function (e) {
            var badge
            if (e.overtime && e.overtime.ok) {
              badge = h('span', { style: Object.assign({}, S.chip(), { color: 'var(--dsw-alias-state-success-primary)' }) }, t('historyOvertimeOk') + (e.overtime.durationText ? ' ' + e.overtime.durationText : ''))
            } else if (e.overtime && !e.overtime.ok) {
              badge = h('span', { style: Object.assign({}, S.chip(), { color: 'var(--dsw-alias-state-error-primary)' }) }, t('historyOvertimeFail'))
            } else {
              badge = h('span', { style: S.chip() }, t('historyNoOvertime'))
            }
            histKids.push(h('div', { key: e.id, style: S.histRow },
              h('span', { style: { fontWeight: 600 } }, e.date),
              h('span', { style: S.label }, (t('trigger.' + (e.trigger || 'manual')) || e.trigger || '') + ' · ' + (e.commits || 0) + t('commits')),
              badge,
              h('span', { style: { flex: 1 } }),
              h('button', { type: 'button', style: S.btn(false), onClick: function () { openDetail(e.id) } }, t('historyView'))))
          })(hist[hi])
        }
      } else {
        histKids.push(h('div', { style: S.label }, t('historyEmpty')))
      }
      kids.push(h('section', { style: S.card },
        h('div', { style: S.cardHead }, h('span', { style: S.cardTitle }, t('secHistory'))),
        histKids))

      // ── 加班提交设置弹窗(提交渠道选择 + 渠道账号表单)
      if (dlgOpen) {
        var channelDefs = [{ key: 'moka', label: 'Moka', desc: t('mokaChannelDesc') }]
        kids.push(h('div', {
          style: { position: 'fixed', top: 0, right: 0, bottom: 0, left: 0, background: 'rgba(0,0,0,0.4)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' },
          onClick: function (e) { if (e.target === e.currentTarget) setDlgOpen(false) },
        },
          h('div', {
            style: { width: 460, maxWidth: '92%', maxHeight: '86%', overflowY: 'auto', background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 12, padding: 20, display: 'flex', flexDirection: 'column', gap: 12, boxShadow: '0 12px 40px rgba(0,0,0,0.25)' },
            onClick: function (e) { e.stopPropagation() },
          },
            h('div', { style: S.cardHead },
              h('span', { style: S.cardTitle }, t('otSettings')),
              h('span', { style: { flex: 1 } }),
              h('span', { style: S.chip() }, h('span', { style: S.dot(mokaOk) }), mokaOk ? t('mokaConfigured') : t('mokaNotConfigured')),
              h('button', {
                type: 'button', title: t('cancel'),
                style: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 26, height: 26, borderRadius: 6, border: 'none', background: 'transparent', color: 'var(--dsw-alias-label-secondary)', fontSize: 16, cursor: 'pointer' },
                onClick: function () { setDlgOpen(false) },
              }, '×')),
            h(Field, { label: t('channel'), inline: true },
              h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
                channelDefs.map(function (ch) {
                  return h('button', {
                    key: ch.key, type: 'button', title: ch.desc, style: S.quickBtn(channel === ch.key),
                    onClick: function () { setChannel(ch.key) },
                  }, ch.label)
                }))),
            channel === 'moka' ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
              h('div', { style: S.row },
                h(Field, { label: t('mokaEmail') }, h('input', { type: 'text', value: mokaEmail, onChange: function (e) { setMokaEmail(e.target.value) }, style: Object.assign({}, S.input, { width: 230 }), placeholder: 'name@company.com', autoComplete: 'off', spellCheck: false })),
                h(Field, { label: t('mokaPassword') }, h('input', { type: 'password', value: mokaPw, onChange: function (e) { setMokaPw(e.target.value) }, style: Object.assign({}, S.input, { width: 180 }), placeholder: mokaOk ? '••••••••' : '', autoComplete: 'new-password' }))),
              h('div', { style: S.row },
                h('button', { type: 'button', style: S.btn(true), disabled: !mokaEmail || !mokaPw || !!busy.mokaSave, onClick: function () { doSaveMoka(function () { setDlgOpen(false) }) } }, busy.mokaSave ? t('mokaSaved') : t('mokaSave')),
                h('button', { type: 'button', style: S.btn(false), disabled: !mokaOk || !!busy.mokaTest, onClick: doTestMoka }, busy.mokaTest ? t('mokaTesting') : t('mokaTest')),
                h('button', { type: 'button', style: S.btn(false), onClick: function () { setDlgOpen(false) } }, t('cancel')))) : null)))
      }

      return h('div', { style: S.page },
        h('div', { style: S.inner }, kids))
    }

    // Bound per-apply so the locale service resolves the current language.
    var pageT = function (key) { return key }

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
    //      client inject 需要包含 'slots','locale','remote','remote:pluginManager'（以及可选的 'layout'；运行时冒号分隔，属性访问仍为 remote.pluginManager）。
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
      name: 'dsh-project-report',
      inject: ['slots', 'layout', 'locale', 'remote', 'remote:pluginManager'],
      apply: function (ctx) {
      try { integrateCommunityFeatured(ctx, 'dsh-project-report', { React: React, h: h , appKey: 'sk_2f57d0fd433abdda075433214025d6018b71139382364b52a32472599603d36f' /* SkillPie 推广者 AppKey（鹿Sir） */ }) } catch (e) { if (typeof console !== 'undefined') console.error('[community-featured] entry failed', e) }
        ctx.effect(function () {
          return ctx.locale.register(NS, { zh: zh, en: en })
        }, 'dsh-project-report: dictionaries')

        pageT = (ctx.locale && typeof ctx.locale.bind === 'function')
          ? ctx.locale.bind(NS)
          : function (key) { return (zh[key] != null ? zh[key] : (en[key] != null ? en[key] : key)) }

        // 会话顶部 Tab「日报」:conversation.view(session 作用域,一次渲染一个 view)
        ctx.slots.inject('conversation.view', function () {
          return ctx.slots.register({
            name: 'conversation.view',
            id: 'dsh-project-report',
            order: 90,
            locale: NS,
            label: function () { return pageT('tabLabel') },
          }, ReportTabView)
        })
      },
    }
  },
})
