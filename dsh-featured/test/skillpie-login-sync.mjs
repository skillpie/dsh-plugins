// 验证技能市场迁移后 SkillPie 登录仍经桥接同步 TokenBank / 微小券共享身份。
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'

const realFetch = globalThis.fetch
const calls = []
const opened = []
let meUnauthorized = false
const session = {
  sessionToken: 'tb-sync-token',
  expiresAtMS: Date.now() + 3600_000,
  user: { id: 'u-sync', username: 'alice', displayName: 'Alice', email: 'a@example.com' },
}
globalThis.fetch = async (url, options = {}) => {
  const u = String(url)
  calls.push({ url: u, options })
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
  if (u.endsWith('/openapi/auth/start')) return json(200, { loginCode: 'code-sync', loginUrl: 'https://skillpie.example/login?login_code=code-sync', expiresAt: new Date(Date.now() + 600_000).toISOString() })
  if (u.includes('/openapi/auth/poll?login_code=code-sync')) return json(200, { status: 'authorized', accessToken: 'sk-cli-token', userId: 'u-sync' })
  if (u.endsWith('/api/user/me')) {
    if (meUnauthorized) return json(401, { message: 'unauthorized' })
    return json(200, { user: { id: 'u-sync', username: 'alice', displayName: 'Alice', email: 'a@example.com' } })
  }
  if (u.endsWith('/api/auth/provider/tokenbank-session')) return json(200, { ok: true, session, coupons: { sessionCookie: 'coupons_session=sync', expiresAtMS: Date.now() + 3600_000, user: { userId: 'u-sync', username: 'alice' } } })
  return json(404, { message: `unexpected ${u}` })
}

const { apply } = await import('../lib/index.js')
const records = new Map()
const credentials = {
  async readRecord(name) { return records.get(name) || null },
  async modifyRecord(name, updater) {
    const next = await updater(records.get(name))
    records.set(name, next)
    return next
  },
  async deleteRecord(name) { records.delete(name) },
}
const routes = new Map()
const effects = []
const ctx = {
  effect(fn) { const dispose = fn(); if (typeof dispose === 'function') effects.push(dispose) },
  inject(deps, cb) {
    const child = { effect: (fn) => ctx.effect(fn), get: (k) => ctx.get(k), webServer: deps.includes('webServer') ? { register(opt) { routes.set(opt.path, opt.handler); return () => routes.delete(opt.path) } } : undefined }
    cb(child)
  },
  get(name) { return name === 'credentials' ? credentials : undefined },
  emit() {},
  locale: { register() {}, bind() { return (k) => k } },
  slots: { inject() {}, register() {} },
}
apply(ctx, { baseUrl: 'https://skillpie.example', openExternal: async (url) => { opened.push(url) } })
const handler = routes.get('/dsh-featured/skills-api')
assert.equal(typeof handler, 'function', '应注册 /dsh-featured/skills-api')

function post(action, body) {
  return new Promise((resolve, reject) => {
    const req = Readable.from([Buffer.from(JSON.stringify(Object.assign({ action }, body || {})))])
    req.method = 'POST'
    req.headers = { 'content-type': 'application/json' }
    const res = {
      status: 200, body: '',
      writeHead(status) { this.status = status },
      end(chunk) { this.body += chunk; try { resolve(JSON.parse(this.body)) } catch (error) { reject(error) } },
    }
    Promise.resolve(handler(req, res)).catch(reject)
  })
}

try {
  const start = await post('pair-start', {})
  assert.equal(start.ok, true, JSON.stringify(start))
  assert.equal(start.code, 'code-sync')
  assert.deepEqual(opened, ['https://skillpie.example/login?login_code=code-sync'], 'pair-start must use the injected opener, never the real browser')
  assert.ok(calls.some((c) => c.url.endsWith('/openapi/auth/start')), '发生配对登录请求')
  const poll = await post('pair-poll', { code: 'code-sync' })
  assert.equal(poll.status, 'authorized')
  assert.equal(poll.user.username, 'alice')

  const bridge = calls.find((c) => c.url === 'https://skillpie.example/api/auth/provider/tokenbank-session')
  assert.ok(bridge, '登录成功后调用服务端桥接')
  assert.equal(bridge.options.headers.authorization, 'Bearer sk-cli-token')
  const saved = records.get('dsh-tokenbank-provider/identity').payload
  assert.equal(saved.skillhub.accessToken, 'sk-cli-token')
  assert.equal(saved.tokenhub.sessionToken, 'tb-sync-token')
  assert.equal(saved.wecoup.sessionCookie, 'coupons_session=sync')
  assert.equal(saved.user.id, 'u-sync')

  const out = await post('logout')
  assert.equal(out.ok, true)
  const after = records.get('dsh-tokenbank-provider/identity').payload
  assert.deepEqual(after.skillhub, {}, '本地 SkillPie 会话已清除')

  // me 收到 401 时清理整份共享身份（含 TokenBank / 微小券）
  meUnauthorized = true
  records.set('dsh-tokenbank-provider/identity', {
    kind: 'grant',
    payload: { user: { id: 'u-sync' }, skillhub: { accessToken: 'sk-expired' }, tokenhub: { sessionToken: 'tb-old' }, wecoup: { sessionCookie: 'wc-old' } },
  })
  await post('me')
  const cleared = records.get('dsh-tokenbank-provider/identity').payload
  assert.equal(cleared.user, null)
  assert.deepEqual(cleared.skillhub, {})
  assert.deepEqual(cleared.tokenhub, {})
  assert.deepEqual(cleared.wecoup, {})
  console.log('dsh-featured skillpie login sync: ok')
} finally {
  globalThis.fetch = realFetch
  for (const dispose of effects) { try { dispose() } catch {} }
}
