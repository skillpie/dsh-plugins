/**
 * dsh-wecoup 插件入口（宿主半）。
 * 面板是远端查券服务端（wecoup.skillpie.cn）的用户客户端：所有动作转发给服务端，
 * 插件只持当前登录用户的会话 cookie，不携带服务端管理员凭据，也不轮询 iLink。
 * 机器人本体 24/7 跑在服务器上，桌面关机不影响。
 * 多租户：绑定（skillpie 微信登录 + ClawBot 扫码）在网页端 serverUrl/ 完成，
 * 面板展示并可管理当前用户自己的 bot。
 */
import { API_ROUTE, createApiHandler } from './api.js'
import { createRemoteClient } from './remote.js'

export const name = 'dsh-wecoup'
export { API_ROUTE }

const issue = (message, ...path) => ({ message, path: path.length ? path : undefined })

export const DEFAULT_SERVER_URL = 'https://wecoup.skillpie.cn'

/** 配置：服务端地址。登录态由合并插件的共享身份记录中的用户会话 cookie 提供。 */
export const Config = {
  '~standard': {
    version: 1,
    vendor: 'dsh-wecoup',
    validate(input) {
      const value = { serverUrl: DEFAULT_SERVER_URL }
      const issues = []
      if (input == null) return { value }
      if (typeof input !== 'object' || Array.isArray(input)) return { issues: [issue('配置必须是对象')] }
      if (input.serverUrl !== undefined) {
        if (typeof input.serverUrl !== 'string' || !/^https?:\/\/[^\s/]+$/.test(input.serverUrl)) {
          issues.push(issue('serverUrl 必须是 http(s) 地址，如 https://wecoup.skillpie.cn', 'serverUrl'))
        } else {
          value.serverUrl = input.serverUrl.replace(/\/+$/, '')
        }
      }
      return issues.length ? { issues } : { value }
    },
  },
}

export function apply(ctx, rawConfig = null) {
  const cfg = rawConfig ?? {}
  const trace = (text) => console.error(`[dsh-wecoup] ${text}`)
  const remote = createRemoteClient({
    baseUrl: cfg.serverUrl || DEFAULT_SERVER_URL,
    getSession: typeof cfg.getSession === 'function' ? cfg.getSession : undefined,
  })
  remote
    .ping()
    .then(() => trace(`已连接服务端 ${cfg.serverUrl || DEFAULT_SERVER_URL}`))
    .catch((error) => trace(`连接服务端失败（请在插件配置里检查 serverUrl）：${error?.message ?? error}`))
  ctx.inject(['webServer'], (child) => {
    child.effect(
      () => child.get('webServer').register({
        kind: 'exact',
        path: API_ROUTE,
        handler: createApiHandler(remote, {
          startLogin: typeof cfg.startLogin === 'function' ? cfg.startLogin : undefined,
          onLogin: typeof cfg.onLogin === 'function' ? cfg.onLogin : undefined,
          onLogout: typeof cfg.onLogout === 'function' ? cfg.onLogout : undefined,
        }),
      }),
      'dsh-wecoup: http api',
    )
  })
}

export default { name, Config, inject: [], apply }
