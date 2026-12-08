# dsh-remote-relay

DeepSeek Harness(DSH)插件:像 ZCodeOnline 远程协助一样,用 **8 位远程码** 在浏览器里访问任意一台装有本插件的 DSH 宿主机 —— 打开 `https://dsh.skillpie.cn/12345678/` 即得到**该宿主机完整的真实 Web GUI**(会话、工具渲染、交付物、终端、设置无一裁剪),而不是另做一套简化前端。

纯插件形态:只装在 profile 里,**不改任何 DSH 源码**,官方 DSH 升级后直接可用。

## 工作模型

```
宿主机(你自己的 DSH + dsh-remote-relay)              中转站(dsh.skillpie.cn 的 DSH + relay.enabled)
   │ 出站 wss /dsh-remote/host ───────────────────▶ /<code>/ 与 /<code>/api/remote.mux 随注册挂载；/<code>/<看板名>/ 与 /s/<挂载 token>/ 随挂载表挂载
  │  (无需公网 IP/端口)                        │
  └──────── 字节级桥接 ◀─────────────────────┴── 访客浏览器 https://dsh.skillpie.cn/12345678/
```

- **GUI 透传**:中转面把 `/<code>/…` 的 HTTP 请求剥掉前缀后经控制通道转发给宿主机;宿主机侧的 GUI 桥用进程内 launch token 自动铸造 owner 会话 cookie,对自己的 loopback web 服务完成请求;响应(含流式内容)原样回传。GUI 唯一的多路 WebSocket `/api/remote.mux` 按帧拼接(JSON 文本帧与二进制帧双向透传)。
- **身份与会话**:远程码/宿主 ID/token/开关状态持久化在凭据记录 `dsh-remote-relay/identity`(重启不漂移);DSH 重启后自动恢复上次的开启/关闭状态;远程码只随属主面板「重新生成远程码」变更,凭据读取失败等异常只会让本次会话用临时身份,绝不覆盖已存记录;token 只在中转站存哈希,重连凭 token 顶替旧路由,fail-closed 自愈。
- **多宿主机隔离**:同一中转域名下,每台宿主机挂在自己的 `/<code>/` 前缀;owner cookie 由宿主机侧持有并逐请求注入,**不落到访客浏览器**,访客之间也互不可见。
- **入口**：GUI 左侧栏底部（账号区上方）的「远程控制」按钮，点击弹窗进入属主面板；侧栏菜单不再有独立入口。侧栏收起时按钮自动变为纯图标。
- **直连模式(`direct`,默认关)**:同一套桥接同时挂在本机 web 服务上,`http://<host>:<port>/<code>/` 可用——局域网使用与本地联调都走它。

## 安装

本机(宿主面):安装后**默认不连接**;第一次点 GUI 左侧栏底部「远程控制」图标时自动开启并打开属主面板,面板内有带断开图标的「停止」按钮可随时断开(停止后再点图标不会自动重开,需在面板手动开启)。开关状态会持久化:**DSH 重启后自动恢复上次的开启/关闭状态**,远程码不变。无需其他配置。

```text
在 DSH 的插件管理器安装本目录即可,无需配置。
```

服务器(dsh.skillpie.cn 等,官方 npm 形态 DSH):安装同一包,并在该 profile 补丁层覆盖:

```yaml
- id: dsh-remote-relay
  name: dsh-remote-relay
  config:
    enabled: false          # 服务器自身不必外连别的中转站
    direct: false
    relay:
      enabled: true
      maxVisitorsPerHost: 16
```

中转面复用 DSH 自带的 web 服务(nginx 只需透传 Host 与 WebSocket 升级),根路径 `/<code>/` 就绪,无需额外部署单元。

## 配置

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `enabled` | `false` | 宿主面总开关(外连中转站);默认关闭,须在属主面板确认开启。配置为 `true` 表示「强制开启」钉子(每次启动都连);否则以属主面板持久化的运行时开关状态为准 |
| `relayUrl` | `wss://dsh.skillpie.cn` | 中转站 origin |
| `direct` | `false` | 本机 web 服务挂 `/<code>/` 直连路由(默认关,需显式开启) |
| `code` | 自动生成 | 8 位远程码(1-9 开头),可手动指定 |
| `hostId` / `token` | 自动 | 运行身份,自动持久化,勿手改 |
| `name` | 主机名 | 设备名(属主面板/中转面显示) |
| `relay.enabled` | `false` | **服务器侧**启用中转面 |
| `relay.maxVisitorsPerHost` | `8` | 单宿主机并发访客/拼接上限 |

## 地址栏隐私（远程码不落 URL）

打开 `https://dsh.skillpie.cn/12345678/` 后,页面脚本会把远程码存入浏览器(localStorage + sessionStorage)、立刻用 `history.replaceState` 把地址栏改写为 `https://dsh.skillpie.cn/`,并把 `<base>` 钉到隧道前缀保证资源继续加载。同时注册一个 origin 级 Service Worker(`/dsh-remote-relay-sw.js`):之后直接访问裸域名也会自动恢复到对应宿主机的隧道,**全程不需要把码拼回 URL**。

- 转发/收藏裸域名即可再次进入(同一浏览器);`?gui` 参数可跳过恢复(例如访客想看中转站自己的 GUI 或排除故障)。
- 携带中转站属主会话 cookie(`dsh-auth-*`)的浏览器不受 SW 影响,裸域名始终是中转站自己的 GUI。
- 宿主机离线时,SW 回源得到的是离线占位页,不会渲染任何宿主内容。
- 清除站点数据(或换浏览器)后裸域名不再自动恢复,需要原始带码链接重新进入。
- 码以明文存在访客浏览器 localStorage 中——这是为「无需重复输入」做的权衡;公用电脑请勿勾选记住,或用后清除站点数据。

## 未知远程码 → 输码弹窗

访问一个不存在(或已失效)的远程码(如 `https://dsh.skillpie.cn/99999999/`)不再看到裸 404,而是深色卡片输码弹窗:标红提示该码无效,输入正确的 8 位码即可直接进入对应宿主机——和第一次打开链接一样。地址栏保持在原路径。

三层机制,层层独立:

1. **输码页路由** `/dsh-remote-relay-enter`(插件自带,gui 模式注册;`?code=<码>` 时显示该码无效的提示)。
2. **Service Worker 探测**(覆盖所有已装 SW 的浏览器,任何部署形态都生效):SW 拦截 `/〈8 位码〉` 形状的导航,HEAD 探测一次,后端 404 就改呈现输码页;裸域名恢复时回源到失效码同样转输码页,并清掉失效的缓存码。活码探测一次 200 后正常放行,隧道不受影响。
3. **nginx 兜底**(公网部署,覆盖首次访问、还没装 SW 的陌生访客):裸码路径 `location ~ "^/[1-9][0-9]{7}/?$"` + `proxy_intercept_errors on` + `error_page 404 = @dsh_remote_enter` 内部改写到 `/dsh-remote-relay-enter?code=〈码〉`。配置见 `deploy/nginx-dsh.skillpie.cn.conf`。

已知限制:局域网直连宿主机端口、且浏览器从未装过 SW 的首次访问仍会看到 404(SW 只能在页面加载过一次之后安装)。

## 访客文件下载

远程访问时,文件预览页的打开方式菜单(LibreOffice/WorkBuddy/… 那个)会在**最前面**多出一项「下载文件」:点击后把宿主机磁盘上的该文件经隧道流回访客浏览器,由浏览器弹出保存框存到本地——GUI 本身的菜单只能把路径交给宿主机桌面,远程访客原本无从取回生成的文件(xlsx/pdf/任意类型均可)。

- 菜单项按原生菜单行**整行克隆**渲染(图标/字号/对齐与 LibreOffice 等原生项完全一致),始终位于菜单第一位。
- 路径按优先级取三处:聊天文件卡的预览按钮 `title`(含完整绝对路径)→ 文档预览页头的完整路径显示 → 最近一次通过 mux 请求过的文件路径(兜底);都拿不到会提示「无法定位文件」。
- 下载路由 `/dsh-remote-relay-file` 挂在宿主机自己的 web 服务上,仅接受 GET/HEAD,经隧道访问时由宿主会话 cookie 保护;另外校验一个由宿主 hostId 派生的密钥(`x-dsh-remote-relay-key`,自动注入),防止本机回环的其他进程任意读文件。只允许下载普通文件,单文件上限 512MB。
- 仅访客态注入该菜单项,宿主机本地 GUI 不受影响;React 重渲染摘除插入行时会自动重新补插。
- 点击反馈:下载中显示「下载中…」;失败按原因区分——404(聊天卡片还在、磁盘文件已被清理)提示「文件已不存在(可能已被清理)」,其余失败提示「下载失败,请重试」;浏览器默认直接保存到「下载」文件夹,想要每次弹保存框请在浏览器设置开启「保存每个文件前询问保存位置」。

## 公网挂载：只公开某个路径前缀（`publicMount` 服务）

远程码链接给出去的是**整台宿主机的 GUI**。如果只想让别人看某几个页面（例如数据看板插件分享出来的单张看板），不要发远程码——用「公网挂载」：它把宿主机 web 服务上的**一个路径前缀**公开成一条好记的链接 `https://dsh.skillpie.cn/<远程码>/<看板名>/`（例如 `https://dsh.skillpie.cn/12345678/销售看板/`），并且只放行这个前缀下的 GET / HEAD / POST。没有填名称的挂载，地址是一串随机字符 `https://dsh.skillpie.cn/s/<挂载 token>/`。

别的插件通过 Cordis 服务 `publicMount` 使用它，**与本插件零耦合**（不 import、不进 inject 依赖；没装本插件时对方拿不到服务，自行降级）：

```js
// 任何宿主侧插件：惰性取服务，同步调用
const gw = ctx.get('publicMount')            // 没装 dsh-remote-relay 时为 undefined
const mount = gw.mount({                     // 同一个 key 重复调用 = 幂等更新（内容没变则什么都不做）
  key: 'dsh-vibeboard:share:<id>',           // 你的插件内的稳定标识
  prefix: '/dsh-vibeboard/share/<token>',    // 要公开的本机路径前缀（不含域名）
  label: '销售看板',                          // 面板里的备注；缺省也是链接里的「看板名」
  // slug: 'sales',                          // 可选：显式指定链接里的名字；不传则跟着 label 走
})                                           // → { key, prefix, label, slug, token, url, tokenUrl, localUrl, state, reason }
gw.status(key)                               // 同上；undefined = 没有这条挂载
gw.unmount(key)                              // 立即失效 → true
gw.list()                                    // 全部挂载
gw.onChange(cb)                              // 挂载表或链路状态变化时回调；返回退订函数
```

- `url` 是当前最可用的访问地址：有看板名就是 `/<远程码>/<看板名>/`，否则是 `/s/<token>/`；`tokenUrl` 是 `/s/<token>/` 固定地址（看板改名后它仍然有效）。`state` ∈ `online`（中转站已确认）| `offline`（链路在重连或等确认）| `unsupported`（中转站版本过旧，需要升级服务端）| `disabled`（没有任何链路）| `error`（被中转站拒绝，原因在 `reason`）。`localUrl` 仅在开了 `direct` 时有值。
- **看板名（`slug`）**：缺省由 `label` 清洗而来——空白折成 `-`、URL 里不便出现的字符换成 `-`、中文原样保留、最长 64 个字符；同一宿主机内重名自动加 `-2`、`-3`。看板改名，链接跟着改（旧的 `/s/<token>/` 不受影响）；显式传了 `slug` 就固定住、不再跟随 `label`。`label` 为空的挂载没有看板名，只有 `/s/<token>/`。
- 挂载表由本插件持久化（凭据记录 `dsh-remote-relay/mounts`），DSH 重启后自动并回并随下一次注册重发，消费方不必自己记 token。
- **挂载通道与 GUI 开关解耦**：只要有挂载存在，控制通道就会连上中转站（哪怕远程 GUI 是关着的），此时 hello 里带 `gui: false`，中转站在 `/<code>/` 下只认挂载的看板名、其余路径一律 404——别人拿着远程码也进不来，只有挂载的页面可达。属主面板的「公网挂载」卡片会提示这一点，也可以在那里手动挂载任意本机路径前缀（`mount-create` / `mount-remove`）。
- **链接里带着远程码，这是有意为之的取舍**：好记的地址 `/<远程码>/<看板名>/` 让拿到链接的人同时知道远程码。远程 GUI 关着时这不会多暴露任何东西（非挂载路径 404，同一 IP 每分钟未命中超过 60 次会被限速）；但远程 GUI **开着**时，拿到链接的人可以打开 `/<远程码>/` 进入完整 GUI。只分享看板时请把远程 GUI 关掉。

**这条通道比 GUI 隧道窄得多，这是它的安全模型：**

| | GUI 隧道 `/<code>/…` | 公网挂载 `/<code>/<看板名>/…` 与 `/s/<token>/…` |
| --- | --- | --- |
| 可达路径 | 宿主机上的任意路径 | 只有登记的前缀之下（中转站拼好完整路径，宿主侧再校验一次前缀） |
| 方法 | 任意 | GET / HEAD / POST |
| WebSocket | 有（GUI mux） | 无 |
| 身份 | 宿主侧注入属主会话 cookie | **不带任何 cookie**，只透传 `accept` / `content-type` |
| 访客带来的 cookie / authorization | 剥掉后由宿主侧换成属主 cookie | 全部丢弃 |
| 响应 | 原样（set-cookie 改写、注入 GUI 脚本） | 只透传内容类响应头，丢弃 `set-cookie`，补 `nosniff` / `no-referrer` / `X-Frame-Options: DENY` |
| 猜路径 | — | 看板名拼错、路径乱试都是 404；GUI 关着时同一 IP 每分钟未命中超过 60 次 → 429 |
| 限额 | 64 个在途、64 MiB 请求体 | 每挂载 16 个在途、每宿主 32 个、256 KiB 请求体、每挂载 300 次 / 10 秒 |

被挂载的路由本身要按「公网可达」来写（只读、按 token 限定资源、不回内部信息）——宿主的 web 服务**不给插件路由做会话鉴权**，挂载只是把门开得更小，不是替你锁门。前缀不能是 `/api`、`/dsh-remote`、`/dsh-remote-relay` 这些中转/控制面自己的路径。

**协议**：线上帧版本不变（`v: 1`），新增字段对旧中转站向后兼容——hello 带 `gui` / `mounts`，宿主用 `{ t: 'mounts', list }` 全量同步挂载表，受限请求的 `hreq` 帧带 `s: <token>` 且 id 以 `s` 开头；中转站确认时带 `features: ['mounts']`。**中转服务端要先升级到本版本**，否则挂载状态显示 `unsupported`（`/<code>/` 的 GUI 透传不受影响）。nginx 不用改：`/s/…` 走原有的 `location /` 透传。

## 安全（重要）

- **默认关闭**:装完不会向中转站连接、也不挂直连路由;第一次点侧栏「远程控制」图标时自动开启(该点击即用户主动开启),面板内「停止」按钮随时断开;停止后的图标恢复灰色,再点不再自动重开。启动中侧栏图标为橙色高亮。

- **访客拥有与属主等价的完整 GUI 权限**(可见所有会话、可操作界面、含设置页)。远程码就是分享授权:**只把链接给你信任的人**;不再需要时用属主面板「重新生成远程码」立即作废旧链接(浏览器缓存的旧码会失效,SW 恢复到离线占位页)。属主面板远程码板块下方常驻一行风险提示:远程码等同于本机完整控制权限,请妥善保管。
- 远程码/宿主 token:token 只存哈希;owner 会话 cookie 只在宿主机进程内持有并逐请求注入,不进入访客浏览器。
- 每台宿主机限制并发访客;请求体、帧大小、空闲时间均有上限;帧处理器带异常边界,任何桥接错误只断开对应连接,不会影响宿主进程。
- 局限:中转域名是多宿主共享入口,属主面板看不到单个访客(流量整条隧道透传,中转面仅统计拼接连接数);首次加载资源走隧道一次(之后浏览器缓存生效)。Service Worker 需要安全上下文(https 或 localhost),LAN 明文 http 下仅地址栏摘除生效,无自动恢复。

## 验证（本仓库）

- `node test/gui-smoke.mjs` — GUI 透传(302 挂载、cookie 仅宿主侧、POST 透传、资源代理、WS 拼接多帧 echo、离线页)
- `node test/scope-smoke.mjs` — 公网挂载全链路(中转面受限代理 / 宿主侧受限桥接 / 挂载注册表 / 真实 index.js 端到端 / 旧中转面兼容)
- `node test/client-smoke.mjs` — 属主面板「公网挂载」卡片(列表、撤销、手动添加)
- `node test/persist-smoke.mjs`、`node test/file-route-runtime.mjs` — 身份持久化、访客文件下载
- `node test/live-check.mjs [origin] [code]` — 对真实宿主进程的只读冒烟(页面壳/shim/属主 API 可达性)

## License

MIT
