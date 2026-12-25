/**
 * dsh-tokenbank-provider — 合并插件宿主半。
 *
 * 一个包里集成三个子面板（TokenBank、SkillHub / WeCoupon），沿用三站原有登录方式；
 * 任一站在插件内登录成功后，通过服务端桥接自动同步另两站会话，统一写入
 * dsh-tokenbank-provider/identity 凭据记录，三个子面板共享登录状态。
 */
import { execFile } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import skillhub from './skillhub/index.js'
import tokenhub from './tokenhub/index.js'
import wecoup from './wecoup/index.js'
import { createRemoteClient } from './wecoup/remote.js'
import {
  clearAllIdentity,
  readIdentity,
  readIdentitySection,
  updateIdentity,
  writeIdentitySection,
} from './identity.js'
import { integrateMarketIndex } from './integrate-market.js'

export const ROUTE = '/dsh-tokenbank-provider/api'
const DEFAULT_ISSUER = 'https://id.skillpie.cn'
const DEFAULT_SKILLPIE = 'https://skillpie.cn'
const DEFAULT_TOKENBANK = 'https://bank.skillpie.cn'
const DEFAULT_WECOUP = 'https://wecoup.skillpie.cn'
const DEVICE_CLIENT_ID = 'skillpie-cli'
const DEVICE_SCOPE = 'openid profile email offline_access'
const MAX_BODY = 256 * 1024

const issue = (message, ...path) => ({ message, path: path.length ? path : undefined })
const trim = (v) => String(v || '').trim().replace(/\/+$/, '')
const isHttp = (v) => { try { const u = new URL(v); return u.protocol === 'http:' || u.protocol === 'https:' } catch { return false } }

export const Config = {
  '~standard': {
    version: 1,
    vendor: 'dsh-tokenbank-provider',
    validate(input) {
      if (input == null) return { value: {} }
      if (typeof input !== 'object' || Array.isArray(input)) return { issues: [issue('config must be an object')] }
      const issues = []
      const value = {}
      for (const key of ['issuer', 'skillpieBaseUrl', 'tokenbankBaseUrl', 'wecoupServerUrl', 'skillRoot', 'deviceClientId']) {
        if (input[key] === undefined) continue
        if (typeof input[key] !== 'string') { issues.push(issue('expected a string', key)); continue }
        value[key] = input[key].trim()
      }
      for (const key of ['issuer', 'skillpieBaseUrl', 'tokenbankBaseUrl', 'wecoupServerUrl']) {
        if (value[key] && !isHttp(value[key])) issues.push(issue('expected absolute http(s) URL', key))
      }
      return issues.length ? { issues } : { value }
    },
  },
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', (chunk) => {
      data += chunk
      if (data.length > MAX_BODY) { req.destroy(); reject(new Error('request body too large')) }
    })
    req.on('end', () => {
      if (!data.trim()) return resolve({})
      try { resolve(JSON.parse(data)) } catch { reject(new Error('invalid JSON body')) }
    })
    req.on('error', reject)
  })
}

function openExternal(url) {
  const command = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open'
  const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url]
  return new Promise((resolve) => {
    execFile(command, args, (error) => resolve(!error))
  })
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(15_000) })
  let body = null
  try { body = await res.json() } catch {}
  return { status: res.status, ok: res.ok, body }
}

async function creds(ctx) {
  try { return await ctx.get('credentials') } catch { return null }
}
async function providerUser(ctx) {
  const c = await creds(ctx)
  const shared = await readIdentity(c)
  if (shared?.user && typeof shared.user === 'object') return shared.user
  // 兼容升级前的登录（各站旧记录）：从旧键迁移到统一记录后再展示。
  const sh = await readIdentitySection(c, 'skillhub')
  if (sh && typeof sh.accessToken === 'string' && sh.accessToken) {
    return { id: sh.userId || null, displayName: sh.email || '已登录', email: sh.email || null, source: 'legacy' }
  }
  const th = await readIdentitySection(c, 'tokenhub')
  if (th && typeof th.sessionToken === 'string' && th.sessionToken) {
    return { id: th.userId || null, displayName: th.email || '已登录', email: th.email || null, source: 'legacy' }
  }
  return null
}

export function apply(ctx, rawConfig = null) {
  integrateMarketIndex(ctx, 'dsh-tokenbank-provider')

  const cfg = {
    issuer: trim(rawConfig?.issuer || DEFAULT_ISSUER),
    skillpieBaseUrl: trim(rawConfig?.skillpieBaseUrl || DEFAULT_SKILLPIE),
    tokenbankBaseUrl: trim(rawConfig?.tokenbankBaseUrl || DEFAULT_TOKENBANK),
    wecoupServerUrl: trim(rawConfig?.wecoupServerUrl || DEFAULT_WECOUP),
    skillRoot: rawConfig?.skillRoot || undefined,
    deviceClientId: rawConfig?.deviceClientId || DEVICE_CLIENT_ID,
  }
  const opener = typeof rawConfig?.openExternal === 'function' ? rawConfig.openExternal : openExternal

  async function rememberProviderUser(user) {
    if (!user || typeof user !== 'object') return
    const c = await creds(ctx)
    await updateIdentity(c, (current) => ({
      ...current,
      user: {
        id: user.id || null,
        username: user.username || '',
        displayName: user.displayName || user.display_name || user.username || '',
        email: user.email || null,
        avatarUrl: user.avatarUrl || user.avatar_url || null,
      },
      loggedInAt: Date.now(),
    }))
  }

  /** 任一模块发现自己的会话已在官网失效时，清理整份共享身份，避免三个入口仍显示登录态。 */
  async function clearSharedOnLogout(section) {
    try {
      const c = await creds(ctx)
      if (!c) return
      const shared = await readIdentity(c)
      const own = shared && shared[section]
      if (!own || typeof own !== 'object' || Object.keys(own).length === 0) return
      await clearAllIdentity(c)
    } catch { /* 清理失败不影响触发模块自己的退出 */ }
  }

  /** 把服务端用账号中心凭据换回的微小券会话写进共享身份。 */
  async function applyWecoupBridge(c, coupons, fallbackUser) {
    if (!coupons || typeof coupons.sessionCookie !== 'string' || !coupons.sessionCookie) return false
    await writeIdentitySection(c, 'wecoup', {
      sessionCookie: coupons.sessionCookie,
      expiresAtMS: typeof coupons.expiresAtMS === 'number' ? coupons.expiresAtMS : Date.now() + 7 * 24 * 3600_000,
      userId: coupons.user?.userId || fallbackUser?.id || null,
      username: coupons.user?.username || fallbackUser?.username || '',
      displayName: coupons.user?.displayName || fallbackUser?.displayName || fallbackUser?.username || '',
      avatarUrl: coupons.user?.avatarUrl || fallbackUser?.avatarUrl || null,
    })
    return true
  }

  /** SkillPie 登录后：用其 CLI 会话经服务端桥接换取 TokenBank 与微小券会话并写回统一凭据。 */
  async function syncFromSkillhub() {
    const c = await creds(ctx)
    const sh = await readIdentitySection(c, 'skillhub')
    if (!sh?.accessToken) return
    const r = await fetchJson(`${cfg.skillpieBaseUrl}/api/auth/provider/tokenbank-session`, {
      method: 'POST',
      headers: { authorization: `Bearer ${sh.accessToken}`, 'content-type': 'application/json' },
      body: '{}',
    })
    const session = r.body?.session
    if (!r.ok || !r.body?.ok || !session?.sessionToken) {
      throw new Error(r.body?.message || `skillpie bridge ${r.status}`)
    }
    const prev = await readIdentitySection(c, 'tokenhub')
    await writeIdentitySection(c, 'tokenhub', {
      email: session.user?.email || prev?.email || sh.email || '',
      sessionToken: session.sessionToken,
      expiresAtMS: typeof session.expiresAtMS === 'number' ? session.expiresAtMS : Date.now() + 7 * 24 * 3600_000,
      accessKey: prev?.accessKey || '',
    })
    const user = session.user || { id: sh.userId, username: '', displayName: sh.email || '已登录', email: sh.email || null }
    await applyWecoupBridge(c, r.body?.coupons, {
      id: user.id || sh.userId || null,
      username: user.username || '',
      displayName: user.displayName || user.username || sh.displayName || sh.email || '已登录',
      avatarUrl: user.avatarUrl || null,
    })
    if (r.body?.couponsError) console.error(`[dsh-tokenbank-provider] 微小券跨站登录失败: ${r.body.couponsError}`)
    await rememberProviderUser(user)
  }

  /** TokenBank 登录后：用其门户会话经服务端桥接换取 SkillPie 与微小券会话并写回统一凭据。 */
  async function syncFromTokenhub() {
    const c = await creds(ctx)
    const th = await readIdentitySection(c, 'tokenhub')
    if (!th?.sessionToken) return
    const r = await fetchJson(`${cfg.tokenbankBaseUrl}/api/portal/login/provider-skillpie`, {
      method: 'POST',
      headers: { cookie: `tb_portal_session=${th.sessionToken}`, 'content-type': 'application/json' },
      body: '{}',
    })
    const data = r.body?.data && typeof r.body.data === 'object' ? r.body.data : r.body
    const session = data?.session
    if (!r.ok || !session?.accessToken) {
      throw new Error(r.body?.message || r.body?.error || `tokenbank bridge ${r.status}`)
    }
    await writeIdentitySection(c, 'skillhub', {
      accessToken: session.accessToken,
      userId: session.user?.id || null,
      expiresAt: typeof session.expiresAt === 'number' ? session.expiresAt : undefined,
      loggedInAt: new Date().toISOString(),
    })
    const user = session.user || { id: th.userId, username: '', displayName: th.email || '已登录', email: th.email || null }
    await applyWecoupBridge(c, data?.coupons, {
      id: user.id || th.userId || null,
      username: user.username || '',
      displayName: user.displayName || user.username || th.displayName || th.email || '已登录',
      avatarUrl: user.avatarUrl || null,
    })
    await rememberProviderUser(user)
  }

  let disposed = false
  let wecoupBackfillAt = 0
  const wecoupAnon = createRemoteClient({ baseUrl: cfg.wecoupServerUrl })

  async function pollWecoupLogin(code, expiresAt) {
    while (!disposed && (!expiresAt || Date.now() < expiresAt)) {
      const res = await wecoupAnon.pluginPoll(code).catch(() => null)
      if (res?.status === 'confirmed' && res.session_cookie) {
        await writeIdentitySection(await creds(ctx), 'wecoup', {
          sessionCookie: res.session_cookie,
          expiresAtMS: Number(res.expires_at) || Date.now() + 7 * 24 * 3600_000,
          userId: res.user?.userId || null,
          username: res.user?.username || '',
          displayName: res.user?.displayName || res.user?.username || '',
          avatarUrl: res.user?.avatarUrl || null,
        })
        if (typeof res.access_token === 'string' && res.access_token) {
          await completeLogin(ctx, res.access_token, {
            id: res.user?.userId || null,
            username: res.user?.username || '',
            display_name: res.user?.displayName || res.user?.username || '',
            avatar_url: res.user?.avatarUrl || null,
          })
        }
        return
      }
      if (res?.status === 'expired') return
      await new Promise((resolve) => setTimeout(resolve, 1500))
    }
  }

  /** 生成微小券登录链接，并在后台等待用户在账号中心完成微信扫码。 */
  async function startWecoupLogin() {
    const started = await wecoupAnon.pluginStart()
    if (!started?.code) throw new Error('微小券服务端未返回登录码')
    void pollWecoupLogin(started.code, Number(started.expires_at) || Date.now() + 10 * 60_000)
      .catch((error) => console.error(`[dsh-tokenbank-provider] 微小券登录轮询失败: ${error?.message || error}`))
    return { loginUrl: wecoupAnon.loginUrl(started.code), expiresAt: Number(started.expires_at) || null }
  }

  // 三个子模块：宿主侧路由、凭据读写、技能安装等能力全部保留。
  try { skillhub.apply(ctx, { baseUrl: cfg.skillpieBaseUrl, skillRoot: cfg.skillRoot, onLogin: syncFromSkillhub, onLogout: () => clearSharedOnLogout('skillhub'), openExternal: opener }) } catch (error) { console.error(`[dsh-tokenbank-provider] skillhub apply failed: ${error?.message || error}`) }
  try { tokenhub.apply(ctx, { baseUrl: cfg.tokenbankBaseUrl, onLogin: syncFromTokenhub, onLogout: () => clearSharedOnLogout('tokenhub') }) } catch (error) { console.error(`[dsh-tokenbank-provider] tokenhub apply failed: ${error?.message || error}`) }
  try {
    wecoup.apply(ctx, {
      serverUrl: cfg.wecoupServerUrl,
      getSession: async () => {
        const c = await creds(ctx)
        let wc = await readIdentitySection(c, 'wecoup')
        // 兼容旧版本只保存了 SkillPie / TokenBank 登录态、没写 wecoup section 的情况：
        // 首次访问微小券时，用已有的另一站会话自动补齐微小券会话（避免要求用户重新登录）。
        if (!wc?.sessionCookie && c && Date.now() - wecoupBackfillAt > 15_000) {
          wecoupBackfillAt = Date.now()
          const shared = await readIdentity(c)
          if (shared?.tokenhub?.sessionToken) {
            await syncFromTokenhub().catch((error) => console.error(`[dsh-tokenbank-provider] 微小券自动补全失败: ${error?.message || error}`))
          } else if (shared?.skillhub?.accessToken) {
            await syncFromSkillhub().catch((error) => console.error(`[dsh-tokenbank-provider] 微小券自动补全失败: ${error?.message || error}`))
          }
          wc = await readIdentitySection(c, 'wecoup')
        }
        if (!wc?.sessionCookie) return null
        if (wc.expiresAtMS && wc.expiresAtMS <= Date.now()) return null
        return { cookie: wc.sessionCookie }
      },
      startLogin: startWecoupLogin,
      onLogout: () => clearSharedOnLogout('wecoup'),
    })
  } catch (error) { console.error(`[dsh-tokenbank-provider] wecoup apply failed: ${error?.message || error}`) }

  const flows = new Map()

  function sweepFlows() {
    const now = Date.now()
    for (const [key, flow] of flows) {
      if (flow.expiresAt <= now) flows.delete(key)
    }
  }

  async function completeLogin(ctx, accessToken, user) {
    const results = {}

    // SkillPie：账号中心 access token → 本站 CLI 会话
    try {
      const r = await fetchJson(`${cfg.skillpieBaseUrl}/api/auth/provider/session`, {
        method: 'POST',
        headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
        body: '{}',
      })
      const session = r.body?.session
      if (!r.ok || !r.body?.ok || !session?.accessToken) throw new Error(r.body?.message || `skillpie ${r.status}`)
      await writeIdentitySection(await creds(ctx), 'skillhub', {
        accessToken: session.accessToken,
        userId: session.user?.id || user?.id || null,
        expiresAt: typeof session.expiresAt === 'number' ? session.expiresAt : undefined,
        loggedInAt: Date.now(),
      })
      results.skillpie = true
    } catch (error) {
      results.skillpie = false
      results.skillpieError = error?.message || String(error)
    }

    // TokenBank：账号中心 access token → 门户会话
    try {
      const r = await fetchJson(`${cfg.tokenbankBaseUrl}/api/portal/login/passport-token`, {
        method: 'POST',
        headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
        body: JSON.stringify({ access_token: accessToken }),
      })
      const data = r.body?.data && typeof r.body.data === 'object' ? r.body.data : r.body
      if (!r.ok || !data?.session_token) throw new Error(r.body?.message || `tokenbank ${r.status}`)
      const bu = data.user || {}
      await writeIdentitySection(await creds(ctx), 'tokenhub', {
        email: bu.email || user?.email || '',
        sessionToken: data.session_token,
        expiresAtMS: typeof data.session_expires_ms === 'number' ? data.session_expires_ms : Date.now() + 7 * 24 * 3600_000,
        accessKey: '',
      })
      results.tokenbank = true
    } catch (error) {
      results.tokenbank = false
      results.tokenbankError = error?.message || String(error)
    }

    // Coupons：换取并保存本站用户会话 cookie（面板后续所有动作都用当前用户身份）
    try {
      const r = await fetchJson(`${cfg.wecoupServerUrl}/api/auth/provider-login`, {
        method: 'POST',
        headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
        body: '{}',
      })
      if (!r.ok || !r.body?.ok || typeof r.body?.session_cookie !== 'string' || !r.body.session_cookie) {
        throw new Error(r.body?.error || `coupons ${r.status}`)
      }
      await writeIdentitySection(await creds(ctx), 'wecoup', {
        sessionCookie: r.body.session_cookie,
        expiresAtMS: typeof r.body.expires_at === 'number' ? r.body.expires_at : Date.now() + 7 * 24 * 3600_000,
        userId: r.body.user?.userId || user?.id || null,
        username: r.body.user?.username || user?.username || '',
        displayName: r.body.user?.displayName || user?.display_name || user?.username || '',
        avatarUrl: r.body.user?.avatarUrl || user?.avatar_url || null,
      })
      results.coupons = true
    } catch (error) {
      results.coupons = false
      results.couponsError = error?.message || String(error)
    }

    await rememberProviderUser(user)
    return results
  }

  async function dispatch(ctx, body) {
    const action = typeof body?.action === 'string' ? body.action : ''
    switch (action) {
      case 'provider-status':
      case 'status': {
        const user = await providerUser(ctx)
        return { ok: true, loggedIn: Boolean(user), user: user || null }
      }
      case 'provider-login-start':
      case 'provider-pair-start': {
        const form = new URLSearchParams({ client_id: cfg.deviceClientId, scope: DEVICE_SCOPE })
        const r = await fetchJson(`${cfg.issuer}/device/auth`, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: form,
        })
        const d = r.body || {}
        if (!r.ok || !d.device_code) throw new Error(d.error_description || d.error || `账号中心 device/auth 失败 (${r.status})`)
        sweepFlows()
        const handle = randomBytes(24).toString('hex')
        const expiresAt = Date.now() + (Number(d.expires_in) || 600) * 1000
        const loginUrl = d.verification_uri_complete || d.verification_uri
        flows.set(handle, {
          deviceCode: d.device_code,
          userCode: d.user_code || '',
          loginUrl: loginUrl || '',
          expiresAt,
          interval: Number(d.interval) || 2,
          providerClient: body?.providerClient || 'provider',
        })
        const shouldOpen = body?.providerClient !== 'tokenhub'
        const opened = loginUrl && shouldOpen ? await opener(loginUrl) : false
        return {
          ok: true,
          code: handle,
          userCode: d.user_code || '',
          loginUrl: loginUrl || '',
          expiresAt,
          expiresIn: Number(d.expires_in) || 600,
          interval: Number(d.interval) || 2,
          opened,
        }
      }
      case 'provider-pair-poll':
      case 'provider-login-poll': {
        sweepFlows()
        const handle = String(body?.code || '')
        const flow = flows.get(handle)
        if (!flow) return { ok: true, status: 'unknown' }
        if (flow.expiresAt <= Date.now()) { flows.delete(handle); return { ok: true, status: 'expired' } }
        const form = new URLSearchParams({
          grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
          device_code: flow.deviceCode,
          client_id: cfg.deviceClientId,
        })
        const r = await fetchJson(`${cfg.issuer}/token`, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: form,
        })
        const d = r.body || {}
        if (!r.ok || d.access_token === undefined) {
          const error = String(d.error || '')
          if (error === 'authorization_pending' || error === 'slow_down') return { ok: true, status: 'pending', interval: error === 'slow_down' ? 5 : flow.interval }
          if (error === 'expired_token' || error === 'access_denied') { flows.delete(handle); return { ok: true, status: 'expired', error: d.error_description || error } }
          if (r.status === 400) return { ok: true, status: 'pending', interval: flow.interval }
          throw new Error(d.error_description || d.error || `账号中心 /token 失败 (${r.status})`)
        }
        const accessToken = String(d.access_token)
        const me = await fetchJson(`${cfg.issuer}/api/v1/me`, { headers: { authorization: `Bearer ${accessToken}` } })
        const identity = me.body?.data && typeof me.body.data === 'object' ? me.body.data : (me.body || {})
        if (!me.ok || (!identity.id && !identity.sub)) throw new Error('账号中心用户信息获取失败')
        const user = { id: identity.id || identity.sub, username: identity.username || '', display_name: identity.display_name || identity.username || '', email: identity.email || null, avatar_url: identity.avatar_url || null }
        let results
        try { results = await completeLogin(ctx, accessToken, user) } catch (error) { results = { error: error?.message || String(error) } }
        flows.delete(handle)
        return {
          ok: true,
          status: flow.providerClient === 'tokenhub' ? 'confirmed' : 'authorized',
          user,
          results,
        }
      }
      case 'provider-logout':
      case 'logout': {
        await clearAllIdentity(await creds(ctx))
        return { ok: true }
      }
      default:
        throw new Error(`未知操作: ${action || '(空)'}`)
    }
  }

  ctx.effect(() => () => { disposed = true; flows.clear() }, 'dsh-tokenbank-provider: flows')

  ctx.inject(['webServer'], (child) => {
    child.effect(() => child.webServer.register({
      kind: 'exact',
      path: ROUTE,
      handler: async (req, res) => {
        const send = (status, payload) => {
          try {
            res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
            res.end(JSON.stringify(payload))
          } catch {}
        }
        const origin = req.headers?.origin
        if (typeof origin === 'string' && origin !== '') {
          let sameOrigin = false
          try { sameOrigin = new URL(origin).host === req.headers.host } catch {}
          if (!sameOrigin) { send(403, { ok: false, error: 'cross-origin request refused' }); return }
        }
        if (req.method !== 'POST') { send(200, { ok: true, service: 'dsh-tokenbank-provider', route: ROUTE }); return }
        let body
        try { body = await readBody(req) } catch (error) { send(200, { ok: false, error: error?.message || String(error) }); return }
        try { send(200, await dispatch(ctx, body)) }
        catch (error) { send(200, { ok: false, error: error?.message || String(error) }) }
      },
    }), 'dsh-tokenbank-provider: http api')
  })
}

export default { name: 'dsh-tokenbank-provider', Config, inject: [], apply }
