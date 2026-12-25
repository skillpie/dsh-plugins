/**
 * 远端服务端客户端：面板动作全部转发到独立部署的查券服务端
 * （/Users/jensen/Projects/coupons，https://wecoup.skillpie.cn）。
 * 服务端是多租户形态：租户 = skillpie 账号，bot 凭证按 botId 存；
 * 插件只持当前用户自己的 `coupons_session` cookie，不再携带服务端管理员令牌。
 */
export function createRemoteClient({ baseUrl, getSession = null, fetchImpl = globalThis.fetch } = {}) {
  if (!baseUrl) throw new Error('缺少服务端地址 serverUrl')
  const base = String(baseUrl).replace(/\/+$/, '')

  async function readSessionCookie() {
    if (typeof getSession !== 'function') return ''
    const session = await getSession()
    if (!session) return ''
    if (typeof session === 'string') {
      return /(^|;\s*)coupons_session=/.test(session) ? session : `coupons_session=${session}`
    }
    if (typeof session.cookie === 'string' && session.cookie) return session.cookie
    if (typeof session.sessionCookie === 'string' && session.sessionCookie) {
      return /(^|;\s*)coupons_session=/.test(session.sessionCookie)
        ? session.sessionCookie
        : `coupons_session=${session.sessionCookie}`
    }
    return ''
  }

  async function call(path, { method = 'GET', body, anonymous = false } = {}) {
    const headers = {}
    if (!anonymous) {
      const cookie = await readSessionCookie()
      if (!cookie) throw new Error('请先登录微小券')
      headers.cookie = cookie
    }
    if (body !== undefined) headers['content-type'] = 'application/json'
    let res
    try {
      res = await fetchImpl(base + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    } catch (error) {
      throw new Error(`连不上服务端 ${base}：${String(error?.cause?.message ?? error?.message ?? error)}`)
    }
    const data = await res.json().catch(() => ({}))
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || `服务端返回 HTTP ${res.status}`)
    }
    return data
  }

  function normalizeStatus(status) {
    const source = status && typeof status === 'object' ? status : {}
    const out = { bots: [], logins: [] }
    if (source.bot) out.bots = [source.bot]
    if (source.login) out.logins = [source.login]
    for (const key of ['channelVersion', 'needsBinding', 'everBound', 'account']) {
      if (source[key] !== undefined) out[key] = source[key]
    }
    return out
  }

  async function readStatus() {
    const data = await call('/api/my/status').catch((error) => {
      if (/请先.*登录/.test(String(error?.message || ''))) return null
      throw error
    })
    return data ? normalizeStatus(data.status) : { bots: [], logins: [] }
  }

  async function readMe() {
    const data = await call('/api/me').catch((error) => {
      if (/请先.*登录/.test(String(error?.message || ''))) return null
      throw error
    })
    if (!data) return []
    return data.user ? [data.user] : []
  }

  return {
    /** 连通性探测：成功返回 { ok: true }，失败抛错。 */
    async ping() {
      await call('/api/me', { anonymous: true })
      return { ok: true }
    },
    /** 绑定页地址（网页端完成 skillpie 登录 + 扫码绑定）。 */
    bindUrl() {
      return base + '/'
    },
    async pluginStart() {
      return call('/api/auth/plugin-start', { method: 'POST', body: {}, anonymous: true })
    },
    async pluginPoll(code) {
      return call(`/api/auth/plugin-poll?code=${encodeURIComponent(code)}`, { anonymous: true })
    },
    loginUrl(code) {
      return `${base}/api/auth/login?plugin_code=${encodeURIComponent(code)}`
    },
    status: readStatus,
    me: readMe,
    logout() {
      return call('/api/auth/logout', { method: 'POST', body: {} }).then(() => true)
    },
    async logs() {
      return []
    },
    async overview() {
      const [orders, redeem] = await Promise.all([
        call('/api/my/orders'),
        call('/api/my/redeem'),
      ])
      return { summary: redeem.summary || null, orders: orders.orders || [] }
    },
    redeemInfo() {
      return call('/api/my/redeem').then((data) => ({ wxAuth: data.wxAuth || null }))
    },
    recommend({ board = '', keyword = '' } = {}) {
      const params = new URLSearchParams()
      if (board) params.set('board', board)
      if (keyword) params.set('keyword', keyword)
      const suffix = params.toString() ? `?${params.toString()}` : ''
      return call(`/api/my/recommend${suffix}`).then((data) => data.items ?? [])
    },
    search({ keyword } = {}) {
      return call('/api/my/search', { method: 'POST', body: { keyword } }).then((data) => data.items ?? [])
    },
    click({ platform = '', itemId = '', source = '' } = {}) {
      return call('/api/my/click', { method: 'POST', body: { platform, itemId, source } }).then(() => true)
    },
    redeem(body) {
      return call('/api/my/redeem', { method: 'POST', body: { points: body?.points } })
    },
    async unbind() {
      await call('/api/bot/unbind', { method: 'POST', body: {} })
      return readStatus()
    },
    resendWelcome() {
      return call('/api/bot/welcome/resend', { method: 'POST', body: {} }).then((data) => data.result ?? { ok: true })
    },
    async updateSettings(_botId, body) {
      await call('/api/bot/settings', { method: 'POST', body })
      return readStatus()
    },
  }
}
