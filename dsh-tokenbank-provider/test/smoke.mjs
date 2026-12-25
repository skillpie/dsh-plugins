import assert from 'node:assert/strict'
import http from 'node:http'
import { apply } from '../lib/index.js'

process.env.SKILLPIE_TELEMETRY = '0'
process.env.CI = '1'

function makeCtx() {
  const records = new Map()
  const routes = new Map()
  const disposers = []
  const credentials = {
    async readRecord(key) { return records.get(key) ?? null },
    async modifyRecord(key, updater) {
      const current = records.get(key) ?? null
      const value = await updater(current)
      records.set(key, value)
      return value
    },
    async deleteRecord(key) { records.delete(key) },
  }
  const webServer = {
    register(entry) {
      routes.set(entry.path, entry.handler)
      return () => { routes.delete(entry.path) }
    },
  }
  const ctx = {
    records,
    routes,
    effect(fn) {
      const dispose = fn()
      if (typeof dispose === 'function') disposers.push(dispose)
      return dispose
    },
    get(name) {
      if (name === 'credentials') return credentials
      if (name === 'webServer') return webServer
      if (name === 'pluginManager') return null
      return undefined
    },
    inject(names, fn) {
      if (!Array.isArray(names) || !names.includes('webServer')) return undefined
      const child = {
        effect: ctx.effect,
        get: ctx.get,
        webServer,
      }
      return fn(child)
    },
    emit() {},
    dispose() { while (disposers.length) { try { disposers.pop()() } catch {} } },
  }
  return ctx
}

async function post(port, body, route = '/dsh-tokenbank-provider/api') {
  const res = await fetch(`http://127.0.0.1:${port}${route}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  return res.json()
}

const realFetch = globalThis.fetch
const wcClicks = []
globalThis.fetch = async (url, init = {}) => {
  const href = String(url)
  const method = String(init.method || 'GET').toUpperCase()
  if (href.startsWith('http://127.0.0.1:')) return realFetch(url, init)
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
  if (href === 'https://id.example/device/auth' && method === 'POST') {
    return json(200, { device_code: 'dc', user_code: 'UC-XYZ', verification_uri: 'https://id.example/device', expires_in: 600, interval: 1 })
  }
  if (href === 'https://id.example/token' && method === 'POST') {
    return json(200, { access_token: 'at-1', token_type: 'Bearer' })
  }
  if (href === 'https://id.example/api/v1/me') {
    return json(200, { data: { id: 'u1', username: 'alice', display_name: 'Alice', email: 'a@example.com' } })
  }
  if (href === 'https://sk.example/api/auth/provider/session' && method === 'POST') {
    if (init.headers?.authorization === 'Bearer at-wc') {
      return json(200, { ok: true, session: { accessToken: 'sh-token-wc', expiresAt: Date.now() + 60000, user: { id: 'u4', username: 'dave', displayName: 'Dave', email: 'dave@example.com' } } })
    }
    return json(200, { ok: true, session: { accessToken: 'sh-token', expiresAt: Date.now() + 60000, user: { id: 'u1', username: 'alice', displayName: 'Alice' } } })
  }
  if (href === 'https://tb.example/api/portal/login/passport-token' && method === 'POST') {
    if (init.headers?.authorization === 'Bearer at-wc') {
      return json(200, { code: 0, data: { session_token: 'tb-session-wc', session_expires_ms: Date.now() + 60000, user: { email: 'dave@example.com' } } })
    }
    return json(200, { code: 0, data: { session_token: 'tb-session', session_expires_ms: Date.now() + 60000, user: { email: 'a@example.com' } } })
  }
  if (href === 'https://sk.example/openapi/auth/start' && method === 'POST') {
    return json(200, { loginCode: 'lc-sync', loginUrl: 'https://sk.example/login?login_code=lc-sync', expiresAt: new Date(Date.now() + 60000).toISOString() })
  }
  if (href.startsWith('https://sk.example/openapi/auth/poll?')) {
    return json(200, { status: 'authorized', accessToken: 'sh-token-2', userId: 'u2' })
  }
  if (href === 'https://sk.example/api/user/me') {
    if (init.headers?.authorization === 'Bearer sh-expired') {
      return json(401, { message: 'unauthorized' })
    }
    return json(200, { user: { id: 'u2', username: 'bob', displayName: 'Bob', email: 'bob@example.com' } })
  }
  if (href === 'https://sk.example/api/auth/provider/tokenbank-session' && method === 'POST') {
    return json(200, {
      ok: true,
      session: { sessionToken: 'tb-session-2', expiresAtMS: Date.now() + 60000, user: { id: 'tb-u2', email: 'bob@example.com', username: 'bobtb' } },
      coupons: { sessionCookie: 'coupons_session=bob-session', expiresAtMS: Date.now() + 60000, user: { userId: 'u2', username: 'bob', displayName: 'Bob' } },
    })
  }
  if (href === 'https://tb.example/api/portal/login/pair' && method === 'POST') {
    return json(200, { code: 0, data: { code: 'a'.repeat(64), expires_in: 300 } })
  }
  if (href.startsWith('https://tb.example/api/portal/login/pair?code=')) {
    return json(200, { code: 0, data: { status: 'confirmed', session_token: 'tb-session-3', session_expires_ms: 60000 } })
  }
  if (href === 'https://tb.example/api/portal/me') {
    const cookie = String(init.headers?.cookie || init.headers?.Cookie || '')
    if (cookie.includes('tb_portal_session=tb-expired')) {
      return json(401, { code: 401, message: 'expired' })
    }
    return json(200, { code: 0, data: { user: { id: 'tb-u3', email: 'carol@example.com', username: 'carol' }, is_member: true } })
  }
  if (href === 'https://tb.example/api/portal/login/provider-skillpie' && method === 'POST') {
    return json(200, {
      code: 0,
      data: {
        session: { accessToken: 'sh-token-3', expiresAt: Date.now() + 60000, user: { id: 'u3', username: 'carol', displayName: 'Carol', email: 'carol@example.com' } },
        coupons: { sessionCookie: 'coupons_session=carol-session', expiresAtMS: Date.now() + 60000, user: { userId: 'u3', username: 'carol', displayName: 'Carol' } },
      },
    })
  }
  if (href === 'https://wc.example/api/auth/provider-login' && method === 'POST') {
    if (init.headers?.authorization === 'Bearer at-wc') {
      return json(200, {
        ok: true,
        user: { userId: 'u4', username: 'dave', displayName: 'Dave' },
        session_cookie: 'coupons_session=dave-session',
        expires_at: Date.now() + 60000,
      })
    }
    return json(200, {
      ok: true,
      user: { userId: 'u1', username: 'alice', displayName: 'Alice' },
      session_cookie: 'coupons_session=alice-session',
      expires_at: Date.now() + 60000,
    })
  }
  if (href === 'https://wc.example/api/auth/plugin-start' && method === 'POST') {
    return json(200, { ok: true, code: 'plugin-code-1', expires_at: Date.now() + 60000 })
  }
  if (href.startsWith('https://wc.example/api/auth/plugin-poll?')) {
    return json(200, {
      ok: true,
      status: 'confirmed',
      user: { userId: 'u4', username: 'dave', displayName: 'Dave', avatarUrl: null },
      session_cookie: 'coupons_session=dave-session',
      expires_at: Date.now() + 60000,
      access_token: 'at-wc',
    })
  }
  if (href === 'https://wc.example/api/my/status') {
    const cookie = String(init.headers?.cookie || '')
    if (!cookie.includes('coupons_session=')) return json(401, { ok: false, error: '请先完成微信登录' })
    return json(200, { ok: true, status: { bot: null, login: null, needsBinding: true, everBound: false, channelVersion: '1' } })
  }
  if (href === 'https://wc.example/api/my/click' && method === 'POST') {
    const cookie = String(init.headers?.cookie || '')
    if (!cookie.includes('coupons_session=')) return json(401, { ok: false, error: '请先完成微信登录' })
    wcClicks.push({ cookie, body: JSON.parse(String(init.body || '{}')) })
    return json(200, { ok: true })
  }
  if (href === 'https://wc.example/api/me') {
    const cookie = String(init.headers?.cookie || '')
    const user = cookie.includes('coupons_session=dave-session')
      ? { userId: 'u4', username: 'dave', displayName: 'Dave', avatarUrl: null }
      : cookie.includes('coupons_session=alice-session')
        ? { userId: 'u1', username: 'alice', displayName: 'Alice', avatarUrl: null }
        : cookie.includes('coupons_session=bob-session')
          ? { userId: 'u2', username: 'bob', displayName: 'Bob', avatarUrl: null }
          : cookie.includes('coupons_session=carol-session')
            ? { userId: 'u3', username: 'carol', displayName: 'Carol', avatarUrl: null }
            : null
    return json(200, { ok: true, user })
  }
  throw new Error(`unexpected fetch ${method} ${href}`)
}

const ctx = makeCtx()
const opened = []
apply(ctx, {
  issuer: 'https://id.example',
  skillpieBaseUrl: 'https://sk.example',
  tokenbankBaseUrl: 'https://tb.example',
  wecoupServerUrl: 'https://wc.example',
  openExternal: async (url) => { opened.push(url); return true },
})

assert.ok(ctx.routes.has('/dsh-tokenbank-provider/api'), 'provider route registered')
assert.ok(ctx.routes.has('/dsh-skillhub/api'), 'skillhub route mounted')
assert.ok(ctx.routes.has('/dsh-tokenhub/api'), 'tokenhub route mounted')
assert.ok(ctx.routes.has('/dsh-wecoup/api'), 'wecoup route mounted')

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname
  const handler = ctx.routes.get(pathname)
  if (!handler) { res.writeHead(404); res.end('not found'); return }
  Promise.resolve(handler(req, res)).catch((error) => { res.writeHead(500); res.end(String(error)) })
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const port = server.address().port

try {
  const status0 = await post(port, { action: 'provider-status' })
  assert.equal(status0.loggedIn, false)

  const start = await post(port, { action: 'provider-pair-start', providerClient: 'skillhub' })
  assert.equal(start.ok, true)
  assert.equal(start.loginUrl, 'https://id.example/device')
  assert.equal(opened.at(-1), 'https://id.example/device')
  assert.equal(start.userCode, 'UC-XYZ')

  const poll = await post(port, { action: 'provider-pair-poll', code: start.code })
  assert.equal(poll.status, 'authorized')
  assert.equal(poll.results.skillpie, true)
  assert.equal(poll.results.tokenbank, true)
  assert.equal(poll.results.coupons, true)

  const shared = ctx.records.get('dsh-tokenbank-provider/identity').payload
  assert.equal(shared.skillhub.accessToken, 'sh-token')
  assert.equal(shared.tokenhub.sessionToken, 'tb-session')
  assert.equal(shared.user.id, 'u1')
  assert.equal(ctx.records.has('dsh-skillhub/identity'), false)
  assert.equal(ctx.records.has('dsh-tokenhub/identity'), false)

  const status1 = await post(port, { action: 'provider-status' })
  assert.equal(status1.loggedIn, true)
  assert.equal(status1.user.displayName, 'Alice')

  const out = await post(port, { action: 'provider-logout' })
  assert.equal(out.ok, true)
  const afterLogout = ctx.records.get('dsh-tokenbank-provider/identity').payload
  assert.equal(afterLogout.user, null)
  assert.deepEqual(afterLogout.skillhub, {})
  assert.deepEqual(afterLogout.tokenhub, {})

  const start2 = await post(port, { action: 'provider-pair-start', providerClient: 'tokenhub' })
  const poll2 = await post(port, { action: 'provider-pair-poll', code: start2.code })
  assert.equal(poll2.status, 'confirmed')

  // 子面板原配对登录：SkillPie 登录成功后自动换 TokenBank 会话
  const s1 = await post(port, { action: 'pair-start' }, '/dsh-skillhub/api')
  assert.equal(s1.code, 'lc-sync')
  assert.equal(opened.at(-1), 'https://sk.example/login?login_code=lc-sync')
  const p1 = await post(port, { action: 'pair-poll', code: 'lc-sync' }, '/dsh-skillhub/api')
  assert.equal(p1.status, 'authorized')
  assert.equal(ctx.records.get('dsh-tokenbank-provider/identity').payload.skillhub.accessToken, 'sh-token-2')
  assert.equal(ctx.records.get('dsh-tokenbank-provider/identity').payload.tokenhub.sessionToken, 'tb-session-2')
  assert.equal(ctx.records.get('dsh-tokenbank-provider/identity').payload.wecoup.sessionCookie, 'coupons_session=bob-session')
  assert.equal(ctx.records.get('dsh-tokenbank-provider/identity').payload.user.email, 'bob@example.com')

  // TokenBank 原配对登录：自动换 SkillPie CLI 会话
  const t1 = await post(port, { action: 'pair-start' }, '/dsh-tokenhub/api')
  assert.equal(t1.code, 'a'.repeat(64))
  const p2 = await post(port, { action: 'pair-poll', code: 'a'.repeat(64) }, '/dsh-tokenhub/api')
  assert.equal(p2.status, 'confirmed')
  assert.equal(ctx.records.get('dsh-tokenbank-provider/identity').payload.tokenhub.sessionToken, 'tb-session-3')
  assert.equal(ctx.records.get('dsh-tokenbank-provider/identity').payload.skillhub.accessToken, 'sh-token-3')
  assert.equal(ctx.records.get('dsh-tokenbank-provider/identity').payload.wecoup.sessionCookie, 'coupons_session=carol-session')
  assert.equal(ctx.records.get('dsh-tokenbank-provider/identity').payload.user.id, 'u3')

  // 微小券官网扫码登录：插件拿到一次性登录码 → 用户完成登录 → 轮询拿到用户会话并同步另两站
  const out2 = await post(port, { action: 'provider-logout' })
  assert.equal(out2.ok, true)
  const wcStart = await post(port, { action: 'login/start' }, '/dsh-wecoup/api')
  assert.equal(wcStart.ok, true)
  assert.match(wcStart.loginUrl, /plugin_code=plugin-code-1/)
  let wcMe = null
  for (let i = 0; i < 20; i += 1) {
    wcMe = await post(port, { action: 'me' }, '/dsh-wecoup/api')
    if (wcMe.ok && wcMe.accounts?.length) break
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  assert.equal(wcMe.ok, true)
  assert.equal(wcMe.accounts[0].userId, 'u4')
  assert.equal(ctx.records.get('dsh-tokenbank-provider/identity').payload.skillhub.accessToken, 'sh-token-wc')
  assert.equal(ctx.records.get('dsh-tokenbank-provider/identity').payload.tokenhub.sessionToken, 'tb-session-wc')
  assert.equal(ctx.records.get('dsh-tokenbank-provider/identity').payload.wecoup.sessionCookie, 'coupons_session=dave-session')
  assert.equal(ctx.records.get('dsh-tokenbank-provider/identity').payload.user.id, 'u4')
  const wcStatus = await post(port, { action: 'status' }, '/dsh-wecoup/api')
  assert.equal(wcStatus.ok, true)
  assert.equal(wcStatus.status.needsBinding, true)

  // 微小券商品点击会上报到当前登录用户（会话 cookie）名下
  const wcClick = await post(port, { action: 'click', platform: 'taobao', itemId: ' 123-456 ', source: 'search' }, '/dsh-wecoup/api')
  assert.equal(wcClick.ok, true)
  assert.equal(wcClick.clicked, true)
  assert.ok(wcClicks.at(-1).cookie.includes('coupons_session=dave-session'))
  assert.deepEqual(wcClicks.at(-1).body, { platform: 'taobao', itemId: '123-456', source: 'search' })
  const wcClickMissing = await post(port, { action: 'click', platform: 'taobao' }, '/dsh-wecoup/api')
  assert.equal(wcClickMissing.ok, false)
  assert.match(wcClickMissing.error, /缺少商品 ID/)

  // 微小券官网退出后，轮询发现本机会话失效，要同步清空统一身份里的另两站
  const sharedRecord = ctx.records.get('dsh-tokenbank-provider/identity')
  sharedRecord.payload.wecoup.sessionCookie = 'coupons_session=expired'
  const wcExpiredMe = await post(port, { action: 'me' }, '/dsh-wecoup/api')
  assert.equal(wcExpiredMe.ok, true)
  assert.deepEqual(wcExpiredMe.accounts, [])
  const cleared = ctx.records.get('dsh-tokenbank-provider/identity').payload
  assert.equal(cleared.user, null)
  assert.deepEqual(cleared.skillhub, {})
  assert.deepEqual(cleared.tokenhub, {})
  assert.deepEqual(cleared.wecoup, {})

  // TokenHub 状态轮询收到 401：清空统一身份
  ctx.records.set('dsh-tokenbank-provider/identity', {
    kind: 'grant',
    payload: {
      user: { id: 'u-test' },
      skillhub: { accessToken: 'sh-token-2' },
      tokenhub: { email: 'test@example.com', sessionToken: 'tb-expired' },
      wecoup: { sessionCookie: 'coupons_session=alice-session' },
    },
  })
  const thExpired = await post(port, { action: 'status' }, '/dsh-tokenhub/api')
  assert.equal(thExpired.ok, true)
  assert.equal(thExpired.loggedIn, false)
  assert.deepEqual(ctx.records.get('dsh-tokenbank-provider/identity').payload, {
    user: null, loggedInAt: null, skillhub: {}, tokenhub: {}, wecoup: {},
  })

  // SkillHub 的 me 收到 401：清空统一身份
  ctx.records.set('dsh-tokenbank-provider/identity', {
    kind: 'grant',
    payload: {
      user: { id: 'u-test' },
      skillhub: { accessToken: 'sh-expired' },
      tokenhub: { sessionToken: 'tb-session' },
      wecoup: { sessionCookie: 'coupons_session=alice-session' },
    },
  })
  const shExpired = await post(port, { action: 'me' }, '/dsh-skillhub/api')
  assert.equal(shExpired.ok, true)
  assert.equal(shExpired.user, null)
  assert.deepEqual(ctx.records.get('dsh-tokenbank-provider/identity').payload, {
    user: null, loggedInAt: null, skillhub: {}, tokenhub: {}, wecoup: {},
  })

  // 旧记录只在统一记录里还没有对应 section 时才迁移；迁移后新登录只写统一记录
  ctx.records.clear()
  ctx.records.set('dsh-skillhub/identity', { kind: 'grant', payload: { accessToken: 'sh-legacy', userId: 'u-legacy', loggedInAt: '2026-01-01T00:00:00.000Z' } })
  ctx.records.set('dsh-tokenhub/identity', { kind: 'grant', payload: { email: 'legacy@example.com', sessionToken: 'tb-legacy' } })
  const legacyStatus = await post(port, { action: 'provider-status' })
  assert.equal(legacyStatus.loggedIn, true)
  assert.equal(ctx.records.get('dsh-tokenbank-provider/identity').payload.skillhub.accessToken, 'sh-legacy')
  const legacyTokenStatus = await post(port, { action: 'status' }, '/dsh-tokenhub/api')
  assert.equal(legacyTokenStatus.loggedIn, true)
  assert.equal(ctx.records.get('dsh-tokenbank-provider/identity').payload.tokenhub.sessionToken, 'tb-legacy')
  assert.equal(ctx.records.get('dsh-skillhub/identity').payload.accessToken, 'sh-legacy')
  assert.equal(ctx.records.get('dsh-tokenhub/identity').payload.sessionToken, 'tb-legacy')

  const bad = await post(port, { action: 'nope' })
  assert.equal(bad.ok, false)
  console.log('smoke ok')
} finally {
  server.close()
  globalThis.fetch = realFetch
  ctx.dispose()
}
