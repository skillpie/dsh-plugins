/**
 * dsh-tokenbank smoke test — no DSH process required.
 *
 * 1. lib/tb.js against a stub token-bank portal: register returns
 *    Set-Cookie + access_key, session endpoints require the cookie,
 *    recharge pay returns HTML, /v1/models lists gateway models.
 * 2. lib/index.js dispatch with stub ctx: register captures the session
 *    token into the identity credential record, me/deposits ride it,
 *    low-balance action, config validation.
 * 3. HTTP route handler: same-origin guard + action envelope over a real
 *    http server.
 * 4. wordcoin leaderboard: dispatch passthrough against the stub portal,
 *    plus the client-side TradeLeaderboardPanel rendered in pure Node
 *    (stub React with a minimal hooks runtime — rows, highlight, pinned
 *    row, empty hint, tab switching, TradeSubModal footer slot).
 */
import { createServer } from 'node:http'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { __dispatchForTests, Config } from '../lib/index.js'
import * as tb from '../lib/tb.js'

const PORT = 18317 + (Number(process.env.SMOKE_PORT_OFFSET)||0)
const BASE = `http://127.0.0.1:${PORT}`

/* ── stub token-bank portal ──────────────────────────────────────────── */

const validSession = 'sess-token-abc123'
const buyRequests = [] // 收到的 /wordcoin/buy 请求体,用于断言线上字段
const feedbackBodies = [] // 收到的 /feedback 请求体
let feedbackRateLimited = false // 置 true 时桩返回 429(冷却中)
let portalCatalog = null // 非 null 时覆盖桩的 /api/portal/models 目录(会员标签用例)
let gatewayModelIds = null // 非 null 时覆盖桩的 /v1/models
const seenCookies = []
const pairState = { code: '', confirmed: false, consumed: false }
// 排行榜夹具(门户桩路由与 client 面板段共用):金额 nanoUSD,展示 2 位小数
const leaderboardQueries = []
const lbEntry = (rank, name, extra) => Object.assign({
  rank, name, avatar_url: '', avatar_color: rank % 8,
  volume_nano_usd: Math.round((61 - rank) * 1e9), buy_nano_usd: Math.round((61 - rank) * 0.6e9),
  sell_nano_usd: Math.round((61 - rank) * 0.4e9), trades: rank, is_me: false,
}, extra || {})
const lbBoard = (period, entries, me, extra) => Object.assign({
  period, enabled: true,
  generated_at_ms: Date.UTC(2026, 11, 3, 1, 30), period_start_ms: Date.UTC(2026, 10, 30, 16, 0),
  next_reset_ms: period === 'week' ? Date.UTC(2026, 11, 7, 16, 0) : null, // 周榜:下周一 00:00 北京时间
  total_qualified: entries.length, size: 50, entries, me,
}, extra || {})
const lbMe = (rank, volume, buy, sell, trades) => ({
  rank, qualified: true, on_board: false,
  volume_nano_usd: Math.round(volume * 1e9), buy_nano_usd: Math.round(buy * 1e9),
  sell_nano_usd: Math.round(sell * 1e9), trades,
})
// 周榜:60 人有成交、只下发前 50 行,「我」排 #73 在榜外;总榜:8 行,「我」在榜内第 2 名
const leaderboardFixtures = {
  week: lbBoard('week',
    Array.from({ length: 50 }, (_, i) => lbEntry(i + 1, `user-${i + 1}`, i === 0 ? { avatar_url: 'https://cdn.example/a.png' } : null)),
    lbMe(73, 1.23, 1.0, 0.23, 5), { total_qualified: 60 }),
  all: lbBoard('all',
    Array.from({ length: 8 }, (_, i) => lbEntry(i + 1, `user-${i + 1}`, i === 1 ? { name: 'me', is_me: true } : null)),
    Object.assign(lbMe(2, 9.5, 6, 3.5, 2), { on_board: true })),
}
const portal = createServer((req, res) => {
  const url = new URL(req.url, BASE)
  const respond = (code, data) => {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ code, message: code === 0 ? 'ok' : 'bad', data }))
  }
  const cookie = (req.headers.cookie ?? '').match(/tb_portal_session=([^;]+)/)?.[1] ?? ''

  if (req.method === 'POST' && url.pathname === '/api/portal/register') {
    let body = ''
    req.on('data', (c) => { body += c })
    req.on('end', () => {
      const parsed = JSON.parse(body)
      assert.equal(parsed.email, 'a@b.c')
      seenCookies.push('register')
      res.setHeader('Set-Cookie', `tb_portal_session=${validSession}; Path=/; HttpOnly`)
      respond(0, {
        user: { id: 1, email: parsed.email },
        access_key: 'sk-signup-key',
        session_expires_ms: 7 * 24 * 3600 * 1000,
      })
    })
    return
  }
  // 配对登录：申请配对码 → 轮询（首次 pending，服务端确认后 confirmed 且只下发一次）
  if (req.method === 'POST' && url.pathname === '/api/portal/login/pair') {
    pairState.code = 'a'.repeat(64)
    pairState.confirmed = false
    respond(0, { code: pairState.code, expires_in: 300 })
    return
  }
  if (req.method === 'GET' && url.pathname === '/api/portal/login/pair') {
    if (url.searchParams.get('code') !== pairState.code || pairState.consumed) { respond(0, { status: 'unknown' }); return }
    if (!pairState.confirmed) { respond(0, { status: 'pending' }); return }
    pairState.consumed = true
    respond(0, { status: 'confirmed', session_token: validSession, session_expires_ms: 3_600_000 })
    return
  }
  if (url.pathname === '/api/portal/me') {
    if (cookie !== validSession) { respond(401100, null); return }
    respond(0, {
      user: { id: 1, email: 'a@b.c' },
      account: { balance_nano_usd: 5_000_000_000, total_earned_nano_usd: 1_000_000_000, total_spent_nano_usd: 0 },
      deposit_count: 1, active_key_count: 2, deposit_rate_micros: 500_000,
    })
    return
  }
  if (url.pathname === '/api/portal/deposits' && req.method === 'GET') {
    if (cookie !== validSession) { respond(401100, null); return }
    // sk-configured-bigmodel 的掩码 = 'sk-c' + '…' + 'odel'
    respond(0, { deposits: [{ id: 10, masked_key: 'sk-c…odel', status: 'active' }] })
    return
  }
  if (url.pathname === '/api/portal/groups' && req.method === 'GET') {
    if (cookie !== validSession) { respond(401100, null); return }
    respond(0, { groups: [{ id: 'g1', name: 'BigModel' }, { id: 'g2', name: 'Other' }] })
    return
  }
  if (url.pathname === '/api/portal/promo/summary' && req.method === 'GET') {
    if (cookie !== validSession) { respond(401100, null); return }
    respond(0, { ref_code: 'vzau', reward_nano_usd: 2_000_000_000, total_referrals: 3, total_reward_nano_usd: 6_000_000_000 })
    return
  }
  if (url.pathname === '/api/portal/deposits' && req.method === 'POST') {
    if (cookie !== validSession) { respond(401100, null); return }
    let body = ''
    req.on('data', (c) => { body += c })
    req.on('end', () => respond(0, { accepted: JSON.parse(body).keys.length }))
    return
  }
  if (url.pathname === '/api/portal/deposits/validate' && req.method === 'POST') {
    if (cookie !== validSession) { respond(401100, null); return }
    let body = ''
    req.on('data', (c) => { body += c })
    req.on('end', () => {
      const parsed = JSON.parse(body)
      // 第一个 Key 探活失败,其余 passed
      respond(0, {
        group_id: parsed.group_id,
        model: 'probe-model',
        results: parsed.keys.map((k, i) => ({
          key_index: i + 1, masked_key: '***', outcome: k === 'k1' ? 'failed' : 'passed',
          model: 'probe-model', protocol: 'openai', latency_ms: 12,
          reason: k === 'k1' ? 'invalid_credential' : null,
        })),
      })
    })
    return
  }
  if (url.pathname === '/api/portal/recharge/orders' && req.method === 'POST') {
    let body = ''
    req.on('data', (c) => { body += c })
    req.on('end', () => {
      if (cookie !== validSession) { respond(401100, null); return }
      const parsed = JSON.parse(body)
      if (!parsed || parsed.cny_fen !== 10000) { respond(400100, null); return } // 服务端只收 {cny_fen}
      respond(0, { order_no: 'ORD-1', status: 'pending' })
    })
    return
  }
  if (url.pathname === '/api/portal/recharge/orders/ORD-1/pay') {
    res.writeHead(200, { 'Content-Type': 'text/html' })
    res.end('<form id="alipay"><input name="foo"></form>')
    return
  }
  if (url.pathname === '/api/portal/recharge/orders/ORD-1') {
    respond(0, { order_no: 'ORD-1', status: 'paid' })
    return
  }
  if (url.pathname === '/api/portal/models') {
    respond(0, portalCatalog || [
      { group_id: 1, group_name: 'BigModel', protocol: 'anthropic-messages', models: [
        { id: 'glm-5.3-flash', display_name: 'GLM-5.3-Flash', input: ['text','image'],
          reasoning_efforts: { off: null, low: 'low', high: 'high' }, context_window: 1000000, max_tokens: 131072 },
        { id: 'glm-5.3', display_name: 'GLM-5.3', input: ['text'],
          reasoning_efforts: { off: null, low: 'low', high: 'high' }, context_window: 204800, max_tokens: 131072 },
      ] },
    ])
    return
  }
  if (url.pathname === '/v1/models') {
    if (req.headers.authorization !== 'Bearer sk-signup-key') {
      res.writeHead(401).end('{}'); return
    }
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ data: (gatewayModelIds || ['glm-5.3-flash', 'glm-5.3', 'no-cred-model']).map((id) => ({ id })) }))
    return
  }
  if (url.pathname === '/api/portal/wordcoin/market') {
    if (cookie !== validSession) { respond(401100, null); return }
    respond(0, {
      quote_micros: 907842, price_nano_usd_per_wc: 1101681,
      bucket_start_ms: Date.now(), capped: false, reused_prev: false,
      next_bucket_start_ms: Date.now() + 60000, snapshot_interval_ms: 60000,
      price_today_open_quote_micros: 880500, price_today_high_quote_micros: 880000, price_today_low_quote_micros: 907000,
      price_formula_base_nano_usd: 0, price_formula_avg_nano_usd: 0,
      stats: { total_tokens: 0, total_cost_nano_usd: 0, priced_requests: 0 },
      trading: { enabled: true, calibrated: true, sample_ok: true, sample_gate_pass: true, par_mode: false, min_calib_tokens: 0, priced_required: 0, min_sell_quote_micros: 0, max_sell_quote_micros: 0 },
      history: [{ bucket_start_ms: Date.now() - 60000, quote_micros: 910000, price_nano_usd_per_wc: 1098901, reused_prev: false, capped: false }],
    })
    return
  }
  if (url.pathname === '/api/portal/wordcoin/account') {
    if (cookie !== validSession) { respond(401100, null); return }
    respond(0, {
      balance_nano_wc: 20_998_300_000_000, total_bought_nano_wc: 133_994_960_000_000,
      total_sold_nano_wc: 112_996_660_000_000, realized_pnl_nano_usd: 1_870_000_000,
      quote_micros: 907842, price_nano_usd_per_wc: 1101681,
      avg_buy_price_nano_usd_per_wc: 1_101_700, pnl_nano_wc: 24_060_000_000, pnl_percent_micros: 1100,
      pnl_nano_usd: 24_060_000, limits: { max_buy_nano_usd: 5_000_000_000, par_mode: false, trading_open: true },
    })
    return
  }
  if (url.pathname === '/api/portal/wordcoin/ledger') {
    if (cookie !== validSession) { respond(401100, null); return }
    respond(0, {
      entries: [{ id: 1, kind: 'wc_buy', amount_nano_wc: 1e12, balance_after_nano_wc: 21e12, quote_micros: 907842, price_nano_usd_per_wc: 1101681, usd_leg_nano_usd: 1_101_681_000, fee_micros: 0, note: '', created_at_ms: Date.now() }],
      total: 1, page: Number(url.searchParams.get('page')) || 1, page_size: Number(url.searchParams.get('page_size')) || 20,
    })
    return
  }
  if (url.pathname === '/api/portal/wordcoin/buy' && req.method === 'POST') {
    const buyBodies = buyRequests
    let body = ''
    req.on('data', (c) => { body += c })
    req.on('end', () => {
      if (cookie !== validSession) { respond(401100, null); return }
      const parsed = JSON.parse(body)
      buyBodies.push(parsed)
      respond(0, { debited_nano_usd: parsed.amount_nano_usd, credited_nano_wc: 1e12, quote_micros: 907842, price_nano_usd_per_wc: 1101681, usd_balance_after_nano_usd: 3_898_319_000, wc_balance_after_nano_wc: 21e12, request_id: 'r1' })
    })
    return
  }
  if (url.pathname === '/api/portal/feedback' && req.method === 'POST') {
    let body = ''
    req.on('data', (c) => { body += c })
    req.on('end', () => {
      if (cookie !== validSession) { respond(401100, null); return }
      const parsed = JSON.parse(body)
      feedbackBodies.push(parsed)
      if (feedbackRateLimited) { respond(429000, null); return }
      respond(0, { type: parsed.type, created_at_ms: Date.now() })
    })
    return
  }
  if (url.pathname === '/api/portal/wordcoin/sell' && req.method === 'POST') {
    let body = ''
    req.on('data', (c) => { body += c })
    req.on('end', () => {
      if (cookie !== validSession) { respond(401100, null); return }
      respond(0, { sold_nano_wc: 1e12, gross_nano_usd: 1_101_681_000, fee_nano_usd: 1_832_000, net_nano_usd: 1_101_681_000 - 1_832_000, fee_micros: 20000, quote_micros: 907842, price_nano_usd_per_wc: 1101681, par_mode_applied: false, usd_balance_after_nano_usd: 5e9, wc_balance_after_nano_wc: 20e12, request_id: 'r2' })
    })
    return
  }
  if (url.pathname === '/api/portal/wordcoin/leaderboard' && req.method === 'GET') {
    if (cookie !== validSession) { respond(401100, null); return }
    leaderboardQueries.push(url.search)
    respond(0, url.searchParams.get('period') === 'all' ? leaderboardFixtures.all : leaderboardFixtures.week)
    return
  }
  respond(404000, null)
})

/* ── stub DSH ctx ────────────────────────────────────────────────────── */

const identityStore = { payload: null }
const credentialValues = { BIGMODEL_API_KEY: 'sk-configured-bigmodel', DEAD_API_KEY: 'k1' }
const stubCtx = {
  // cordis 的 get 是同步的:credentials 返回桩服务,其余服务(如 featured-plugins
  // 注册表)按未提供返回 undefined;调用侧统一 await,同步返回兼容。
  get(name) {
    if (name !== 'credentials') return undefined
    return {
      async resolve(ref) {
        const value = credentialValues[ref]
        return value === undefined ? undefined : { value, source: 'file' }
      },
      async readRecord() { return identityStore.payload ? { payload: identityStore.payload } : null },
      async modifyRecord(_key, update) {
        identityStore.payload = update().payload
        return { kind: 'grant', payload: identityStore.payload }
      },
    }
  },
}

async function dispatch(body) {
  return __dispatchForTests(stubCtx, { lowBalanceEvent: { at: 1, message: '余额不足' } }, { baseUrl: BASE }, body)
}

/* ── run ─────────────────────────────────────────────────────────────── */

// cordis 会在插件卸载时执行 effect 返回的清理函数;桩环境里统一收集、结束时执行,
// 否则 integrate-market 的重试定时器链(~90s)会拖住进程不退出。
const routeDisposers = []
const collectEffect = (fn) => {
  const dispose = fn ? fn() : () => {}
  if (typeof dispose === 'function') routeDisposers.push(dispose)
  return dispose
}

await new Promise((resolve) => portal.listen(PORT, '127.0.0.1', resolve))
try {
  // config validation
  assert.deepEqual(Config['~standard'].validate(undefined).value, {})
  assert.ok(Config['~standard'].validate({ baseUrl: 'not a url' }).issues.length > 0)
  assert.equal(Config['~standard'].validate({ baseUrl: `${BASE}/` }).value.baseUrl, BASE)

  // tb.js: register captures the Set-Cookie session token
  const reg = await tb.registerWithSession(BASE, { email: 'a@b.c', code: '42', password: 'pw' })
  assert.equal(reg.accessKey, 'sk-signup-key')
  assert.equal(reg.sessionToken, validSession)
  assert.equal(reg.sessionExpiresMS > 0, true)

  // dispatch: register stores identity incl. session + accessKey
  const registered = await dispatch({
    action: 'register', email: 'a@b.c', code: '42', password: 'pw', savePassword: true,
  })
  assert.equal(registered.ok, true)
  assert.equal(identityStore.payload.sessionToken, validSession)
  assert.equal(identityStore.payload.accessKey, 'sk-signup-key')
  assert.equal(identityStore.payload.password, 'pw')

  // 配对登录（微信扫码走系统浏览器）：pair-start 拿配对码；pending 时不动本机会话；
  // confirmed 后把会话令牌写入身份记录；重复轮询不再下发
  const pairStarted = await dispatch({ action: 'pair-start' })
  assert.equal(pairStarted.code, 'a'.repeat(64))
  assert.equal(pairStarted.expiresIn, 300)
  const pairInvalid = await dispatch({ action: 'pair-poll', code: 'nope' })
    .then(() => null, (error) => error.message)
  assert.match(pairInvalid, /invalid pair code/)
  assert.equal((await dispatch({ action: 'pair-poll', code: pairStarted.code })).status, 'pending')
  pairState.confirmed = true
  const pairDone = await dispatch({ action: 'pair-poll', code: pairStarted.code })
  assert.equal(pairDone.status, 'confirmed')
  assert.equal(identityStore.payload.sessionToken, validSession)
  assert.equal(identityStore.payload.expiresAtMS > Date.now(), true)
  assert.equal((await dispatch({ action: 'pair-poll', code: pairStarted.code })).status, 'unknown')

  // status rides the stored session
  const status = await dispatch({ action: 'status' })
  assert.equal(status.loggedIn, true)
  assert.equal(status.account.balance_nano_usd, 5_000_000_000)
  assert.equal(status.accessKey, 'sk-signup-key')

  // promo-summary:「推广赚$」弹窗数据源(tb.promoSummary → /api/portal/promo/summary)
  const promo = await dispatch({ action: 'promo-summary' })
  assert.equal(promo.ok, true)
  assert.equal(promo.summary.ref_code, 'vzau')
  assert.equal(promo.summary.reward_nano_usd, 2_000_000_000)
  assert.equal(promo.summary.total_referrals, 3)

  // deposits + recharge pay html + gateway models
  const deposited = await dispatch({ action: 'deposits-add', groupId: 'g1', keys: ['k1', 'k2'] })
  // k1 探活 failed 被剔除,只有 k2 入库
  assert.equal(deposited.result.accepted, 1)
  assert.equal(deposited.probe.rejected, 1)
  // deposit-configured reads a configured credential and deposits its literal
  const depCfg = await dispatch({ action: 'deposit-configured', ref: 'BIGMODEL_API_KEY', groupId: 'g1' })
  assert.equal(depCfg.ok, true)
  assert.equal(depCfg.deposited, true)
  assert.equal(depCfg.probe.outcome, 'passed')
  assert.equal(depCfg.result.accepted, 1)
  // 探活 failed → ok:false,不落库
  // 无 groupId:服务端应逐分组探活并自动选第一个通过分组(桩里仅 g1 可探活通过)
  const depCfgAuto = await dispatch({ action: 'deposit-configured', ref: 'BIGMODEL_API_KEY' })
  assert.equal(depCfgAuto.ok, true)
  assert.equal(depCfgAuto.deposited, true)
  assert.ok(depCfgAuto.probe.groupId != null, 'auto mode should record chosen groupId')
  const depCfgDead = await dispatch({ action: 'deposit-configured', ref: 'DEAD_API_KEY', groupId: 'g1' })
  assert.equal(depCfgDead.ok, true)
  assert.equal(depCfgDead.deposited, false)
  assert.equal(depCfgDead.probe.reason, 'invalid_credential')
  await assert.rejects(
    dispatch({ action: 'deposit-configured', ref: 'MISSING_API_KEY', groupId: 'g1' }),
    /not configured/,
  )
  await assert.rejects(
    dispatch({ action: 'deposit-configured', ref: 'bad ref!', groupId: 'g1' }),
    /bad credential ref/,
  )
  // deposit-state:掩码(前4+…+后4)命中已托管条目 → deposited=true + depositId=10
  const depState = await dispatch({ action: 'deposit-state', ref: 'BIGMODEL_API_KEY' })
  assert.equal(depState.ok, true)
  assert.equal(depState.deposited, true)
  assert.equal(depState.depositId, 10)
  assert.equal(depState.status, 'active')
  const order = await dispatch({ action: 'recharge-create', body: { cny_fen: 10000 } })
  assert.equal(order.order.order_no, 'ORD-1', 'recharge-create passes body through')
  const pay = await dispatch({ action: 'recharge-pay', orderNo: 'ORD-1' })
  assert.match(pay.html, /alipay/)
  const models = await dispatch({ action: 'gateway-models' })
  // portal /models 目录优先:带能力元数据;身份记录里的 signup key 仍在
  assert.deepEqual(models.models.map((m) => m.id), ['glm-5.3-flash', 'glm-5.3'])
  assert.equal(models.models[0].input.join(','), 'text,image')
  assert.equal(models.models[0].contextWindow, 1000000)
  assert.equal(models.protocol, 'anthropic-messages')
  assert.equal(models.accessKey, 'sk-signup-key')
  const fallback = await dispatch({ action: 'gateway-models', noPortal: true })
  assert.deepEqual(fallback.models.map((m) => m.id), ['glm-5.3-flash', 'glm-5.3', 'no-cred-model'])
  assert.ok(fallback.models.every((m) => !('memberOnly' in m)), '回落纯 id 列表的条目不带 memberOnly')

  // 会员标签:host 半只给「会员专享分组里独有」的模型打 memberOnly(客户端据此在模型名后加标签)。
  // ① 非会员视角(服务端下发 member_only);同一模型还配在普通分组 → 不算会员专属
  portalCatalog = [
    { group_id: 1, group_name: 'BigModel', protocol: 'anthropic-messages', models: [{ id: 'glm-5.3-flash' }, { id: 'glm-shared' }] },
    { group_id: 2, group_name: 'TokenBank', protocol: 'anthropic-messages', member_only: true, models: [{ id: 'glm-vip' }, { id: 'glm-shared' }] },
  ]
  gatewayModelIds = ['glm-5.3-flash', 'glm-shared', 'glm-vip']
  const flagged = await dispatch({ action: 'gateway-models' })
  assert.deepEqual(flagged.models.map((m) => [m.id, m.memberOnly === true]), [
    ['glm-5.3-flash', false], ['glm-shared', false], ['glm-vip', true],
  ], '只有会员专享分组独有的模型带 memberOnly')
  assert.equal(flagged.protocol, 'anthropic-messages')
  // ② 会员视角:服务端不下发 member_only,按保留分组名兜底;后出现的普通分组会摘掉标签
  portalCatalog = [
    { group_id: 2, group_name: 'TokenBank', models: [{ id: 'glm-vip' }, { id: 'glm-shared' }] },
    { group_id: 3, group_name: 'BigModel Pro', member_only: false, models: [{ id: 'glm-pro' }, { id: 'glm-shared' }] },
  ]
  gatewayModelIds = ['glm-vip', 'glm-shared', 'glm-pro']
  const memberView = await dispatch({ action: 'gateway-models' })
  assert.deepEqual(memberView.models.map((m) => [m.id, m.memberOnly === true]), [
    ['glm-vip', true], ['glm-shared', false], ['glm-pro', false],
  ], '会员视角按保留分组名识别会员模型,普通分组里的同款模型不带标签')
  assert.ok(memberView.models.every((m) => !('memberOnly' in m) || m.memberOnly === true), '非会员模型不带 memberOnly 字段')
  // ③ 网关 /v1/models 没列出的会员模型照旧被过滤(标签依赖服务端把会员模型放出来)
  portalCatalog = [{ group_id: 2, group_name: 'TokenBank', member_only: true, models: [{ id: 'glm-vip' }, { id: 'glm-vip-no-cred' }] }]
  gatewayModelIds = ['glm-vip']
  const noCred = await dispatch({ action: 'gateway-models' })
  assert.deepEqual(noCred.models.map((m) => m.id), ['glm-vip'], '网关不可调的会员模型仍被过滤')
  portalCatalog = null
  gatewayModelIds = null
  const low = await dispatch({ action: 'low-balance' })
  assert.equal(low.event.message, '余额不足')

  // wordcoin trading actions (行情/账户/流水/买卖)
  const mkt = await dispatch({ action: 'wordcoin-market', buckets: 720 })
  assert.equal(mkt.ok, true)
  assert.equal(mkt.market.trading.sample_gate_pass, true)
  assert.equal(mkt.market.history.length, 1)
  const acct = await dispatch({ action: 'wordcoin-account' })
  assert.equal(acct.account.balance_nano_wc, 20_998_300_000_000)
  assert.equal(acct.account.limits.trading_open, true)
  const ledger = await dispatch({ action: 'wordcoin-ledger', page: 1, pageSize: 20 })
  assert.equal(ledger.ledger.entries.length, 1)
  assert.equal(ledger.ledger.entries[0].kind, 'wc_buy')
  // 买入：插件按美元金额传 amount_nano_usd(回归:host 曾只读 lots → 'lots must be positive');
  // 插件已无手数概念,lots 不再被接受;卖出按任意词元数量
  const bought = await dispatch({ action: 'wordcoin-buy', amount_nano_usd: 1.5e9 })
  assert.equal(bought.result.credited_nano_wc, 1e12)
  assert.deepEqual({ ...buyRequests.at(-1) }, { amount_nano_usd: 1_500_000_000 }, '买入只发 amount_nano_usd')
  const sold = await dispatch({ action: 'wordcoin-sell', amountNanoWC: 1e12 })
  assert.equal(sold.result.sold_nano_wc, 1e12)
  assert.ok(sold.result.net_nano_usd > 0)
  await assert.rejects(dispatch({ action: 'wordcoin-buy', amount_nano_usd: 0 }), /amount must be positive/)
  await assert.rejects(dispatch({ action: 'wordcoin-buy', lots: 1 }), /amount must be positive/)
  await assert.rejects(dispatch({ action: 'wordcoin-sell', amountNanoWC: -5 }), /amount must be positive/)

  // wordcoin leaderboard: period 透传,缺省 / 非法值归一为 week
  const lbAll = await dispatch({ action: 'wordcoin-leaderboard', period: 'all' })
  assert.equal(lbAll.ok, true)
  assert.equal(lbAll.leaderboard.period, 'all')
  assert.equal(lbAll.leaderboard.me.on_board, true)
  const lbWeek = await dispatch({ action: 'wordcoin-leaderboard' })
  assert.equal(lbWeek.leaderboard.period, 'week')
  assert.equal(lbWeek.leaderboard.entries.length, 50)
  assert.equal(lbWeek.leaderboard.total_qualified, 60)
  assert.equal(lbWeek.leaderboard.me.rank, 73)
  await dispatch({ action: 'wordcoin-leaderboard', period: 'bogus' })
  assert.deepEqual(leaderboardQueries, ['?period=all', '?period=week', '?period=week'])

  // 用户反馈(消息弹窗「反馈」入口):类型 + 描述透传到 /feedback,描述去首尾空白;
  // 空描述 / 超长描述在 host 侧拦截;门户限流时数值错误码(429xxx)透传给客户端用于专门文案
  const feedback = await dispatch({ action: 'feedback-submit', type: 'bug', content: '  买入按钮没反应  ' })
  assert.equal(feedback.feedback.type, 'bug')
  assert.deepEqual({ ...feedbackBodies.at(-1) }, { type: 'bug', content: '买入按钮没反应' })
  await assert.rejects(dispatch({ action: 'feedback-submit', type: 'bug', content: '   ' }), /content is required/)
  await assert.rejects(dispatch({ action: 'feedback-submit', type: 'bug', content: 'x'.repeat(2001) }), /content is too long/)
  feedbackRateLimited = true
  try {
    await assert.rejects(dispatch({ action: 'feedback-submit', type: 'other', content: '赞' }), (err) => err.code === 429000)
  } finally {
    feedbackRateLimited = false
  }

  // HTTP carrier: same-origin guard + envelope, against a real server
  const seen = []
  const fakeWebServer = {
    register(entry) { seen.push(entry) },
  }
  const routeCtx = {
    get: stubCtx.get,
    // cordis 的 effect 会同步执行回调:让 provide 真正运行(此处无 provide
    // 方法而抛错),integrateFeaturedPlugins 才能正确落入「非宿主」分支,
    // 只登记插件自身的路由。清理函数收集到 routeDisposers,结束时统一执行。
    effect: collectEffect,
    inject(services, fn) {
      const child = { effect: collectEffect }
      fn(Object.assign(Object.create(null), Object.fromEntries(services.map((s) => [s, s === 'webServer' ? fakeWebServer : {}])), { effect: child.effect }))
    },
  }
  const mod = await import('../lib/index.js')
  mod.default.apply(routeCtx, { baseUrl: BASE })
  assert.equal(seen.length, 1)
  assert.equal(seen[0].path, '/dsh-tokenbank/api')

  const handler = seen[0].handler
  const makeReq = (headers) => ({ method: 'POST', headers })
  const makeRes = () => {
    const chunks = []
    return {
      res: {
        writeHead(status, _headers) { chunks.push({ status }) },
        end(text) { chunks.push({ text }) },
      },
      payload() {
        const textChunk = chunks.find((c) => c.text)
        return JSON.parse(textChunk ? textChunk.text : '{}')
      },
    }
  }
  // cross-origin refused
  {
    const { res, payload } = makeRes()
    await handler(makeReq({ origin: 'https://evil.example', host: '127.0.0.1' }), res)
    assert.equal(payload().ok, false)
  }
  // same-origin ok
  {
    const { res, payload } = makeRes()
    await handler({
      method: 'POST',
      headers: { origin: `${BASE}`, host: `127.0.0.1:${PORT}` },
      on(ev, cb) {
        if (ev === 'data') setImmediate(() => cb(Buffer.from(JSON.stringify({ action: 'status' }))))
        if (ev === 'end') setImmediate(cb)
      },
    }, res)
    const body = payload()
    assert.equal(body.ok, true)
    assert.equal(body.loggedIn, true)
  }
  // same-origin leaderboard rides the same envelope (stub portal → dispatch → client)
  {
    const { res, payload } = makeRes()
    await handler({
      method: 'POST',
      headers: { origin: `${BASE}`, host: `127.0.0.1:${PORT}` },
      on(ev, cb) {
        if (ev === 'data') setImmediate(() => cb(Buffer.from(JSON.stringify({ action: 'wordcoin-leaderboard', period: 'all' }))))
        if (ev === 'end') setImmediate(cb)
      },
    }, res)
    const body = payload()
    assert.equal(body.ok, true)
    assert.equal(body.leaderboard.period, 'all')
    assert.equal(leaderboardQueries.pop(), '?period=all')
  }

  /* ── 4. client 排行榜栏:纯 Node,桩 React 带最小 hooks 运行时(不依赖浏览器) ──
   *  排行榜内嵌在交易弹窗右栏(不再是按钮 + 子弹窗):打开交易弹窗即挂载。
   *  useState 按组件实例记忆;useEffect 收集到 pending,由 flush(组件) 显式执行——
   *  只驱动 TradeLeaderboardPanel,TradePanel 自身的轮询 effect 不执行(否则定时器拖住进程)。 */
  const clientCode = fs.readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
  const hookState = new Map() // 组件函数 → { cells: [], pending: [] }
  let rendering = null
  let cursor = 0
  const React = new Proxy({}, { get: (t, k) => {
    if (k === 'createElement') return (type, props, ...ch) => ({ type, props: props || {}, children: ch })
    if (k === 'useState') return (init) => {
      const i = cursor++
      const st = rendering
      if (!(i in st.cells)) st.cells[i] = { value: typeof init === 'function' ? init() : init }
      // setter 可能在渲染之外(effect / 回调里)被调用,故闭包绑定实例而非当前 rendering
      return [st.cells[i].value, (next) => { st.cells[i] = { value: typeof next === 'function' ? next(st.cells[i].value) : next } }]
    }
    if (k === 'useEffect') return (fn, deps) => {
      const i = cursor++
      const prev = rendering.cells[i]
      const changed = !prev || !deps || !prev.deps || deps.some((d, j) => !Object.is(d, prev.deps[j]))
      if (!changed) return
      if (prev && typeof prev.cleanup === 'function') prev.cleanup()
      rendering.cells[i] = { deps, cleanup: null }
      rendering.pending.set(i, fn) // 同一 hook 只保留最新一次的 effect,等 flush 执行
    }
    if (k === 'useRef') return (init) => ({ current: init })
    if (k === 'useCallback' || k === 'useMemo') return (fn) => fn
    return () => null
  } })
  const render = (Comp, props) => {
    let st = hookState.get(Comp)
    if (!st) { st = { cells: [], pending: new Map() }; hookState.set(Comp, st) }
    rendering = st
    cursor = 0
    const out = Comp(props)
    rendering = null
    return out
  }
  const flush = (Comp) => {
    const st = hookState.get(Comp)
    const pending = [...st.pending.entries()].sort((a, b) => a[0] - b[0])
    st.pending.clear()
    for (const [i, fn] of pending) {
      const cleanup = fn()
      st.cells[i].cleanup = typeof cleanup === 'function' ? cleanup : null
    }
  }
  const findAll = (node, pred, out = []) => {
    if (node == null || typeof node !== 'object') return out
    if (Array.isArray(node)) { for (const c of node) findAll(c, pred, out); return out }
    // 榜单行是无 hooks 的函数组件,直接展开(其余组件由 render 驱动)
    if (typeof node.type === 'function' && node.type.name === 'TradeLeaderboardRow') return findAll(node.type(node.props), pred, out)
    if (pred(node)) out.push(node)
    return findAll(node.children, pred, out)
  }
  const text = (node) => node == null || typeof node !== 'object' ? String(node ?? '') : Array.isArray(node) ? node.map(text).join('') : text(node.children)
  const has = (key, value) => (n) => n.props != null && n.props[key] === value
  const tick = () => new Promise((resolve) => setImmediate(resolve))
  const clientCalls = []
  let lbReply = (body) => leaderboardFixtures[body.period] // 按场景替换
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body)
    clientCalls.push(body.action + ':' + (body.period || ''))
    if (body.action === 'wordcoin-leaderboard') {
      const reply = lbReply(body)
      return { json: async () => (reply instanceof Error ? { ok: false, error: 'request failed' } : { ok: true, leaderboard: reply }) }
    }
    return { json: async () => ({ ok: true, market: { trading: { enabled: true } }, account: {}, loggedIn: true }) }
  }
  const lbRequests = () => clientCalls.filter((c) => c.startsWith('wordcoin-leaderboard:'))
  let dict = null
  const comps = {}
  let client
  globalThis.window = { __ModuleLoader__: { load(m) { client = m.factory((n) => ({ react: React, 'react-dom': { createPortal: () => null } })[n] || {}) } } }
  eval(clientCode)
  client.apply({
    locale: { register(_ns, d) { dict = d }, bind: () => (k) => (dict && dict.zh && dict.zh[k]) || k },
    slots: { inject(_name, fn) { fn() }, register(desc, Comp) { comps[desc.id] = Comp } },
    remote: {},
    effect(fn) { fn() },
  })
  const store = window.__TB__.store
  const OverlayComp = comps['dsh-tokenbank-trading']
  // 重渲染交易弹窗:每次丢掉旧实例状态,让 useTbStore 重新读 store(订阅 effect 不执行)
  const renderTrade = () => {
    hookState.delete(OverlayComp)
    const el = render(OverlayComp, {})
    assert.equal(el.type.name, 'TradePanel')
    hookState.delete(el.type)
    return render(el.type, el.props)
  }
  const cardButtons = () => findAll(renderTrade(), (n) => n.type === 'button').map(text)
  const isPanel = (n) => typeof n.type === 'function' && n.type.name === 'TradeLeaderboardPanel'
  const gridOf = (t) => findAll(t, (n) => n.props.className === 'tb-trade-body')[0]
  const panelOf = (t) => findAll(t, isPanel)[0]
  store.set({ tradingOpen: true, tradeView: null, leaderboardEnabled: null })
  assert.equal(cardButtons().includes('排行榜'), false, '持仓卡按钮组不再有「排行榜」(改内嵌右栏)')
  const tradeTree = renderTrade() // TradingOverlay → TradePanel(不 flush 其 effect)
  assert.equal(gridOf(tradeTree).props.style.gridTemplateColumns, 'minmax(0, 1fr) 260px', '交易弹窗主体:左栏 + 260px 排行榜栏')
  const gridChildren = gridOf(tradeTree).children
  assert.ok(isPanel(findAll(gridChildren[1], isPanel)[0]), '排行榜挂在右栏')
  assert.equal(String(gridChildren[1].props.className), 'tb-trade-col tb-trade-lb')
  assert.equal(gridChildren[1].props.style.overflow, 'hidden', '右栏自身不滚动,交给列表区')
  assert.ok(gridChildren[0].props.className === 'tb-trade-col tb-trade-main' && gridChildren[0].props.style.overflowY === 'auto', '左栏内容超高时自身滚动')
  assert.equal(gridChildren[0].props.style.display, 'flex', '左栏是纵向 flex:上排两卡 + 下面的行情卡')
  const tradeSheet = findAll(tradeTree, (n) => n.props && String(n.props.className || '').split(' ').includes('tb-trade-sheet'))[0]
  assert.deepEqual([tradeSheet.props.style.height, tradeSheet.props.style.maxHeight], ['auto', 'min(88vh, 760px)'], '弹窗高度由内容决定(排行榜最多 8 行),小屏由 maxHeight 封顶')
  assert.equal(tradeSheet.props.style.width, 980, '弹窗整体收窄:按钮挪到标题行后左栏两卡基准 296px')
  const topRow = gridChildren[0].children[0]
  assert.equal(String(topRow.props.className), 'tb-trade-top')
  assert.deepEqual(topRow.children.map((n) => n.props.style.flex), ['1 1 0', '1 1 0'], '价格 / 持仓恒定左右并排、各占一半(窄屏由 ≤760px 规则叠成上下)')
  assert.equal(topRow.props.style.flexWrap, undefined, '上排不自动换行:窗口再窄也不改成上下布局')
  assert.match(clientCode, /\.tb-trade-top\{flex-wrap:wrap\}\.tb-trade-top>div\{flex:1 1 100%!important\}/, '只有窄屏规则才把两卡叠成上下')
  assert.ok(topRow.children.every((n) => n.props.style.marginTop == null), '左栏卡片间距交给 gap')
  // 持仓卡:「交易记录」挪到标题行最右,按钮行只剩买入 / 卖出,给右侧统计块让出宽度(统计块最小宽取自身内容,不写死)
  const positionCard = topRow.children[1]
  const titleRow = positionCard.children[0]
  assert.deepEqual([titleRow.props.style.display, titleRow.props.style.justifyContent], ['flex', 'space-between'], '持仓标题行左右分布')
  assert.deepEqual(titleRow.children.map(text), ['当前持仓', '交易记录'], '交易记录按钮在持仓标题行最右侧')
  const positionRow = positionCard.children[1]
  assert.equal(positionRow.props.style.flexWrap, undefined, '余额 / 按钮与统计块保持并排(不换行)')
  assert.equal(positionRow.children[0].props.style.flex, 1, '左块占满统计块以外的宽度')
  assert.equal(positionRow.props.style.alignItems, 'flex-end', '右侧三行累计值贴卡片底部,与左侧最后一行对齐')
  assert.equal(positionRow.children[1].props.className, 'tb-trade-stats')
  assert.equal(positionRow.children[1].props.style.minWidth, undefined, '统计块最小宽度取自身内容')
  assert.deepEqual(findAll(positionRow.children[0], (n) => n.type === 'button'), [], '持仓卡下部不再有按钮行(买入 / 卖出挪到价格卡标题行)')
  assert.match(text(positionRow.children[0].children[2]), /^买入均价 ([\d.]+|—) MT\/\$/, '买入均价紧跟在盈亏下方')
  assert.deepEqual(positionRow.children[1].children.map((n) => text(n.children[0])), ['累计买入', '累计卖出', '累计盈亏'], '右侧统计块只剩三行累计值')
  // 价格卡:标题行最右放买入 / 卖出
  const priceTitleRow = topRow.children[0].children[0]
  assert.deepEqual([priceTitleRow.props.style.display, priceTitleRow.props.style.justifyContent], ['flex', 'space-between'], '价格标题行左右分布')
  assert.deepEqual(priceTitleRow.children.map(text), ['当前价格', '买入卖出'], '价格标题行:左侧标题,右侧按钮组')
  assert.deepEqual(priceTitleRow.children[1].children.map(text), ['买入', '卖出'], '买入 / 卖出在价格卡标题行最右侧')
  const priceCard = topRow.children[0]
  assert.equal(priceCard.children.length, 3, '价格卡只有 标题行 / 价格行 / 三列统计(较均价不再单独占一行)')
  const priceRow = priceCard.children[1]
  assert.deepEqual(priceRow.children.slice(0, 2).map((n) => n.props.style.fontSize), [30, 12], '价格行:大号现价 + 单位')
  assert.match(clientCode, /var span = \(hi - lo\) \* 0\.03/, '走势上下只留 3% 余量,用足图表高度(不靠拉高弹窗)')
  assert.match(clientCode, /padT = 6, padB = 22/, '图表上下内边距收紧')
  assert.equal((clientCode.match(/'font-size': 1[57], fill:/g) || []).length, 5, '图表 5 处文字统一 17 / 15 号(用户要求字号 +2)')
  assert.equal(priceRow.children[2].props.style.flex, 1, '中间弹性占位,把较均价推到最右')
  assert.match(text(priceRow.children[3]), /^(较均价 (——|[+−-]?\d.*)|—)$/, '「较均价 ±x%」在价格行最右侧(无窗口数据时为 —)')
  const chartCard = gridChildren[0].children[1]
  assert.ok(chartCard.props.style.flex === '1 1 auto' && chartCard.props.style.minHeight === 0, '实时行情卡占满左栏剩余高度')
  // 夹具没有 K 线时 TradeChart 返回 null,图表容器与 svg 的撑满属性用源码断言
  assert.equal(findAll(chartCard, (n) => n.type === 'div' && n.props.style && n.props.style.flex === '1 1 auto' && n.props.style.minHeight === 0 && n.props.style.position === 'relative' && n.props.style.aspectRatio === '4 / 1' && !n.props.style.flexDirection).length, 1, '行情卡里有且只有一个撑满剩余区域的图表容器')
  assert.match(clientCode, /h\('div', \{ style: \{ position: 'relative', flex: '1 1 auto', minHeight: 0, aspectRatio: '4 \/ 1' \} \}, h\(TradeChart,/, '图表容器:相对定位 + 4:1 固有比例(不撑高弹窗),被拉伸时由绝对定位的 svg 铺满')
  assert.match(clientCode, /preserveAspectRatio: 'xMidYMid meet', style: \{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' \}/, '图表 svg 撑满容器(等比,不变形)')
  const panelEl = panelOf(tradeTree)
  assert.ok(panelEl, '打开交易弹窗即挂载排行榜面板(无需点击)')
  const Panel = panelEl.type
  const panelProps = panelEl.props
  const mount = () => render(Panel, panelProps)
  const tabs = (t) => findAll(t, (n) => n.props['data-lb-tab'] != null)

  // 打开:先加载态(合规声明常驻)→ 只请求一次 week;50 行、无高亮、省略号 + 贴底「我」
  let tree = mount()
  assert.equal(findAll(tree, has('data-lb-loading', '1')).length, 1, '打开后先显示加载中')
  assert.equal(findAll(tree, has('data-lb-compliance', '1')).length, 0, '没有合规声明')
  assert.equal(findAll(tree, has('data-lb-subtitle', 'week')).length, 0, '加载中不显示副标题')
  flush(Panel)
  assert.deepEqual(lbRequests(), ['wordcoin-leaderboard:week'], '打开只请求一次 week')
  await tick()
  tree = mount()
  assert.equal(tree.type, 'div')
  assert.equal(tree.props.className, 'tb-trade-lb-body')
  assert.equal(tree.props.style.display, 'flex', '面板纵向 flex')
  assert.equal(tree.props.style.flexDirection, 'column')
  assert.equal(tree.props.style.flex, '1 1 auto')
  assert.equal(tree.props.style.minHeight, 0)
  assert.equal(tree.children.length, 3, '头部 / 列表滚动区 / 底栏 三段')
  const sheet = tree
  assert.equal(sheet.children[0].props.style.flex, 'none', '头部固定')
  assert.equal(sheet.children[0].props['data-lb-head'], '1')
  assert.deepEqual([sheet.children[1].props.style.flex, sheet.children[1].props.style.overflowY], ['0 1 auto', 'auto'], '列表在滚动区内(不随弹窗拉伸)')
  assert.equal(sheet.children[1].props.style.height, 376, '列表区固定 8 行 × 46px + 上下内边距 8px(各态等高,切 Tab 不跳)')
  assert.equal(sheet.children[2].props.style.minHeight, 68, '底栏固定高:上下内边距 + 一行 46px')
  assert.equal(findAll(sheet.children[0], has('data-lb-columns', '1')).length, 1, '头部有列名行')
  assert.equal(sheet.children[1].props['data-lb-scroll'], '1')
  assert.equal(sheet.children[2].props.style.flex, 'none', '底栏固定')
  assert.equal(sheet.children[2].props.style.borderTop, '1px solid var(--dsw-alias-border-l1)')
  assert.equal(sheet.children[2].props['data-lb-foot'], '1')
  // 只数滚动区里的榜内行(底栏贴底的「我」也是同一个行组件,不计入 50 行上限)
  const rows = findAll(sheet.children[1], has('data-lb-row', '1'))
  assert.equal(rows.length, 50, '列表最多 50 行')
  assert.equal(findAll(sheet.children[0], has('role', 'list')).length, 0, '列表不在头部')
  assert.ok(findAll(sheet.children[1], has('role', 'list')).length === 1, '列表整体在滚动区内')
  const colsRow = sheet.children[0].children[sheet.children[0].children.length - 1]
  assert.equal(findAll(colsRow, (n) => n.type === 'span').length, 2, '列名(名次 / 成交额)在头部,不随列表滚动')
  assert.equal(colsRow.props.style.justifyContent, 'space-between')
  assert.equal(findAll(sheet.children[1], has('data-lb-me', '1')).length, 0, '我在榜外:滚动区无高亮行')
  const ellipsis = findAll(sheet, has('data-lb-ellipsis', '1'))
  assert.equal(ellipsis.length, 1, '我在 50 名外:列表底部省略号分隔')
  assert.equal(text(ellipsis[0]), '···')
  const pinned = findAll(sheet, has('data-lb-pinned', '1'))
  assert.equal(pinned.length, 1, '贴底固定「我」的名次与数据')
  assert.ok(findAll(sheet.children[2], has('data-lb-pinned', '1')).length === 1, '贴底行在 footer 里')
  // 贴底行与榜内各行左缘对齐:底栏左右内边距 = 列表滚动区左右内边距,贴底行外层容器不再加内边距
  assert.equal(sheet.children[2].props.style.padding.split(' ')[1], sheet.children[1].props.style.padding.split(' ')[1], '底栏与列表滚动区左右内边距一致')
  assert.equal(pinned[0].props.style.padding, 0, '贴底行外层容器不加内边距')
  // 贴底「我」与列表行同一组件:名次 / 头像 / 昵称 + 「我」标签 + 右侧成交额 / 第二行「买 $x · 卖 $y」,底色高亮
  const pinnedRows = findAll(pinned[0], has('data-lb-row', '1'))
  assert.equal(pinnedRows.length, 1, '贴底「我」复用列表行组件(与列表样式一致)')
  const pinnedRow = pinnedRows[0]
  assert.equal(pinnedRow.props['data-lb-me'], '1', '贴底「我」行按「我」高亮')
  assert.equal(pinnedRow.props.style.height, 46, '贴底「我」行与列表行同高')
  assert.equal(pinnedRow.props.style.background, 'rgba(59,130,246,0.12)', '贴底「我」行底色与榜内「我」行一致')
  assert.equal(text(findAll(pinnedRow, has('data-lb-volume', '1'))[0]), '$1.23', '贴底行成交额在昵称行右侧')
  assert.equal(findAll(pinnedRow, has('data-lb-tag', 'me')).length, 0, '贴底行不带「我」标签(用户要求去掉),只保留底色高亮')
  assert.ok(text(pinnedRow).includes('73') && text(pinnedRow).includes('买 $1.00 · 卖 $0.23'), text(pinnedRow))
  // 头像回落链:接口 me 不带 avatar_url(旧后端)→ 账号面板从 /me 带过来的头像 → 都没有则昵称首字占位圆
  assert.equal(findAll(pinnedRow, has('data-lb-avatar', 'initial')).length, 1, '接口与账号面板都没有头像:昵称首字占位圆')
  window.__TB__.store.set({ meAvatar: 'https://cdn.example.test/me.png' })
  tree = mount()
  const withAvatar = findAll(findAll(tree, has('data-lb-pinned', '1'))[0], has('data-lb-avatar', 'image'))
  assert.equal(withAvatar.length, 1, '旧后端不下发 me.avatar_url 时用 /me 的头像')
  assert.equal(findAll(withAvatar[0], (n) => n.type === 'img')[0].props.src, 'https://cdn.example.test/me.png')
  window.__TB__.store.set({ meAvatar: '' })
  tree = mount()
  assert.equal(findAll(sheet, has('data-lb-row', '1'))[0].props.style.height, 46, '榜单行固定高')
  assert.equal(findAll(sheet, has('data-lb-compliance', '1')).length, 0, '底栏不再放合规声明(用户要求去掉)')
  assert.equal(findAll(sheet, has('data-lb-hint', 'not-qualified')).length, 0, '已上榜不提示')
  assert.equal(findAll(sheet, has('data-lb-subtitle', 'week')).length, 0, '不显示「更新于 / 每周一重置」副标题(用户要求去掉)')
  assert.deepEqual(tabs(tree).map((n) => [text(n), n.props['aria-pressed']]), [['本周', true], ['总榜', false]])
  // 行内容:名次徽标 / 头像(有地址用图,否则昵称首字占位圆 + avatar_color 底色) / 昵称 / 第二行买卖明细 / 右侧成交额
  assert.ok(text(rows[0]).includes('user-1') && text(rows[0]).includes('买 $36.00 · 卖 $24.00') && text(rows[0]).includes('$60.00'), text(rows[0]))
  assert.equal(findAll(rows[0], has('data-lb-volume', '1')).length, 1, '成交额并进第一行(紧凑行,栏更窄也不截断第二行)')
  const classHas = (cls) => (n) => typeof n.type === 'string' && String(n.props.className || '').split(' ').includes(cls)
  assert.equal(findAll(rows[0], classHas('tb-lb-rank-1')).length, 1, '第 1 名金色徽标')
  assert.equal(findAll(rows[1], classHas('tb-lb-rank-2')).length, 1, '第 2 名银色徽标')
  assert.equal(findAll(rows[2], classHas('tb-lb-rank-3')).length, 1, '第 3 名铜色徽标')
  assert.equal(findAll(rows[3], classHas('tb-lb-rank-4')).length, 0, '第 4 名起无彩标')
  assert.equal(findAll(rows[0], has('data-lb-avatar', 'image')).length, 1, '有 avatar_url 用图')
  assert.equal(findAll(findAll(rows[0], has('data-lb-avatar', 'image'))[0], (n) => n.type === 'img').length, 1)
  assert.equal(findAll(rows[0], has('data-lb-avatar', 'initial')).length, 0)
  const avatar1 = findAll(rows[1], has('data-lb-avatar', 'initial'))[0]
  assert.equal(text(avatar1), 'u', '无头像:昵称首字占位圆')
  assert.equal(String(avatar1.props.className).split(' ').includes('tb-lb-avatar-2'), true, '底色按 avatar_color 取色')
  assert.equal(findAll(rows[1], has('data-lb-avatar', 'image')).length, 0)
  // 不轮询:无状态变化时再渲染、再 flush,不产生新请求
  render(Panel, panelProps); flush(Panel); await tick()
  assert.equal(lbRequests().length, 1, '不轮询')

  // 切 Tab:各请求一次;切换中先进入加载态(旧榜不挂在 新 Tab 下);总榜我在榜内 → 高亮 + 「我」标签、不再贴底
  tabs(tree)[1].props.onClick()
  tree = mount() // 状态已变:先重渲染(effect deps 在渲染时求值),再执行 effect
  flush(Panel)
  assert.deepEqual(lbRequests(), ['wordcoin-leaderboard:week', 'wordcoin-leaderboard:all'], '切到总榜请求一次 all')
  assert.equal(findAll(tree, has('data-lb-loading', '1')).length, 1, '切换中先显示加载态')
  // 加载态与已加载态三段等高:列名行、固定高列表区、底栏都在,弹窗高度不变
  assert.equal(findAll(tree.children[0], has('data-lb-columns', '1')).length, 1, '加载中列名行仍在')
  assert.equal(tree.children[1].props.style.height, 376, '加载中列表区仍占 8 行高')
  assert.equal(tree.children.length, 3, '加载中底栏仍在')
  assert.equal(tree.children[2].props.style.minHeight, 68)
  assert.equal(findAll(tree.children[2], has('data-lb-pinned', '1')).length, 0, '加载中不显示贴底行')
  assert.equal(findAll(tree, has('data-lb-row', '1')).length, 0, '旧榜不挂在 新 Tab 下')
  assert.deepEqual(tabs(tree).map((n) => n.props['aria-pressed']), [false, true])
  await tick()
  tree = mount()
  const allSheet = tree
  const meRows = findAll(allSheet.children[1], has('data-lb-me', '1')) // 滚动区内的我;底栏贴底行另算
  assert.equal(findAll(allSheet.children[1], has('data-lb-row', '1')).length, 8, '总榜滚动区 8 行(底栏贴底行不计)')
  assert.equal(meRows.length, 1, '我在榜内:所在行高亮')
  assert.equal(meRows[0].props.style.background, 'rgba(59,130,246,0.12)')
  assert.equal(text(findAll(meRows[0], has('data-lb-tag', 'me'))[0]), '我')
  assert.equal(text(meRows[0]).includes('me'), true)
  assert.equal(findAll(allSheet, has('data-lb-ellipsis', '1')).length, 0, '榜内无省略号')
  // 榜内也贴底同一行(列表滚动时始终能看到自己):贴底行标记 on-board,名次与榜内高亮行一致
  const pinnedAll = findAll(allSheet, has('data-lb-pinned', '1'))
  assert.equal(pinnedAll.length, 1, '榜内同样贴底「我」行(底栏等高)')
  assert.equal(pinnedAll[0].props['data-lb-pinned-on-board'], '1')
  const pinnedAllRow = findAll(pinnedAll[0], has('data-lb-row', '1'))[0]
  assert.equal(text(findAll(pinnedAllRow, (n) => n.props && n.props.className === 'tb-lb-rank')[0]), text(findAll(meRows[0], (n) => n.props && n.props.className === 'tb-lb-rank')[0]), '贴底行名次 = 榜内高亮行名次')
  assert.equal(allSheet.children[1].props.style.height, 376, '总榜列表区同样 8 行高')
  assert.equal(allSheet.children[2].props.style.minHeight, 68, '总榜底栏同样高')
  assert.equal(findAll(allSheet, has('data-lb-hint', 'not-qualified')).length, 0)
  assert.equal(findAll(allSheet, has('data-lb-subtitle', 'all')).length, 0, '总榜同样没有副标题')
  tabs(tree)[0].props.onClick()
  tree = mount(); flush(Panel)
  assert.deepEqual(lbRequests(), ['wordcoin-leaderboard:week', 'wordcoin-leaderboard:all', 'wordcoin-leaderboard:week'], '切回本周再请求一次')
  await tick()

  // 本周期无成交:空榜 + 贴底提示(总榜文案相应调整),不贴底、合规声明仍在
  hookState.delete(Panel)
  const nobody = { rank: null, qualified: false, on_board: false, volume_nano_usd: 0, buy_nano_usd: 0, sell_nano_usd: 0, trades: 0 }
  lbReply = (body) => lbBoard(body.period, [], nobody)
  tree = mount(); flush(Panel); await tick(); tree = mount()
  assert.equal(lbRequests().length, 4)
  assert.equal(text(findAll(tree, has('data-lb-empty', '1'))[0]), '本周还没有人上榜')
  assert.equal(text(findAll(tree, has('data-lb-hint', 'not-qualified'))[0]), '本周还没有交易，买入或卖出一笔即可上榜')
  assert.equal(findAll(tree, has('data-lb-pinned', '1')).length, 0, '未上榜不贴底')
  assert.equal(tree.children[1].props.style.height, 376, '空榜列表区仍占 8 行高')
  assert.equal(tree.children[2].props.style.minHeight, 68, '未上榜底栏同样高(显示提示)')
  assert.equal(findAll(tree, has('data-lb-compliance', '1')).length, 0)
  tabs(tree)[1].props.onClick(); tree = mount(); flush(Panel); await tick(); tree = mount()
  assert.equal(text(findAll(tree, has('data-lb-empty', '1'))[0]), '还没有人上榜')
  assert.equal(text(findAll(tree, has('data-lb-hint', 'not-qualified'))[0]), '还没有交易，买入或卖出一笔即可上榜')

  // 接口 enabled:false:提示已关闭、无行、合规声明仍在,并收起整个排行榜栏(左栏占满)
  hookState.delete(Panel)
  lbReply = () => lbBoard('week', [], nobody, { enabled: false })
  tree = mount(); flush(Panel); await tick(); tree = mount()
  assert.equal(lbRequests().length, 6)
  assert.equal(text(findAll(tree, has('data-lb-closed', '1'))[0]), '排行榜暂未开放')
  assert.equal(findAll(tree, has('data-lb-row', '1')).length, 0)
  assert.equal(findAll(tree, has('data-lb-compliance', '1')).length, 0)
  assert.equal(store.get().leaderboardEnabled, false, '记下「已关闭」')
  const closedTree = renderTrade()
  assert.equal(panelOf(closedTree), undefined, '收起整个排行榜栏')
  assert.equal(gridOf(closedTree).props.style.gridTemplateColumns, 'minmax(0, 1fr)', '排行榜关闭后左栏占满')
  assert.equal(gridOf(closedTree).children.filter(Boolean).length, 1, '主体只剩左栏(null 子节点不算)')
  assert.deepEqual(cardButtons().filter((t) => t !== '✕'), ['买入', '卖出', '交易记录'], '持仓卡三个按钮:价格卡标题行 买入 / 卖出,持仓卡标题行 交易记录')

  // 请求失败:错误态 + 重试;重试成功后恢复榜单
  hookState.delete(Panel)
  lbReply = () => new Error('boom')
  tree = mount(); flush(Panel); await tick(); tree = mount()
  const errBox = findAll(tree, has('data-lb-error', '1'))[0]
  assert.ok(errBox, '失败显示错误态')
  assert.equal(text(errBox), '排行榜加载失败：request failed重试')
  assert.equal(findAll(tree, has('data-lb-compliance', '1')).length, 0)
  lbReply = (body) => leaderboardFixtures[body.period]
  findAll(errBox, (n) => n.type === 'button')[0].props.onClick()
  tree = mount(); flush(Panel)
  assert.equal(lbRequests().length, 8, '重试再请求一次')
  await tick()
  tree = mount()
  assert.equal(findAll(findAll(tree, has('data-lb-scroll', '1'))[0], has('data-lb-row', '1')).length, 50, '重试后恢复榜单')
  assert.equal(findAll(tree, has('data-lb-pinned', '1')).length, 1, '恢复后榜外的「我」仍贴底')
  assert.equal(findAll(tree, has('data-lb-error', '1')).length, 0)

  // 排行榜不再开子弹窗:全文件没有「排行榜」按钮 / leaderboard 视图,TradeSubModal 也没有 footer 槽
  const codeNoComments = clientCode.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
  assert.doesNotMatch(codeNoComments, /tradeView: 'leaderboard'|props\.footer|hasFooter|\bfooter:/, '无排行榜子弹窗与 footer 槽')
  assert.match(codeNoComments, /className: 'tb-trade-body'/, '交易弹窗主体为两栏 grid')
  assert.match(codeNoComments, /@media \(max-width:760px\)\{\.tb-trade-sheet\{height:auto!important/, '窄屏:弹窗恢复整页滚动,排行榜栏限高自滚')
  console.log('dsh-tokenbank smoke: all assertions passed')
} finally {
  for (const dispose of routeDisposers.splice(0)) dispose()
  portal.close()
  if (typeof portal.closeAllConnections === 'function') portal.closeAllConnections()
}
