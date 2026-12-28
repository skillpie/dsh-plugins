# TokenBank · DSH 一站式插件

DSH免费模型、查券助手，SkillPie 旗下TokenBank、微小券一键装机。技能市场已迁移至「社区精选」插件的「精选技能」Tab。

TokenBank 与微小券共用同一个 SkillPie 账号，登录一次，两处通用；如同时安装「社区精选」（dsh-featured），也沿用同一登录态。

## 它能帮你做什么

### TokenBank · 共享模型与账户中心

- 对话输入框旁直接看余额、充值和接入共享模型。
- 一键接入 TokenBank 共享模型，模型列表自动同步。
- 闲置 API Key 可以共享生息，临时额度自动转为永久额度。
- 账户通知、站内消息、低余额提醒，一眼掌握使用情况。
- 官网：<https://bank.skillpie.cn>

| 账户与充值 | 共享凭证 |
|:---:|:---:|
| ![TokenBank 账户](docs/screenshots/tokenbank-account.png) | ![共享凭证](docs/screenshots/tokenbank-share.png) |
| 输入框旁查看余额、充值和共享入口 | 共享闲置 API Key，临时额度转永久额度 |

| 模型列表 | 百万词元交易 |
|:---:|:---:|
| ![TokenBank 模型列表](docs/screenshots/tokenbank-models.png) | ![TokenBank 交易](docs/screenshots/tokenbank-trade.png) |
| 模型列表自动同步，会员/共享模型一目了然 | 百万词元实时行情、持仓和交易榜 |

### 技能市场（已迁移）

技能市场板块已迁至 `dsh-featured`（「社区精选」）的「精选技能」Tab，本插件不再注册「技能市场」侧栏入口与 `/dsh-skillhub/api` 路由（原技能市场技能已由该 Tab 提供，宿主路由 `/dsh-featured/skills-api`）。

### 微小券 · 微信里的查券助手

- 在左侧栏管理你的查券助手：好物推荐、积分、订单和快捷指令。
- 在官网绑定微信 ClawBot 后，在微信里直接发商品链接或口令即可查优惠。
- 机器人全天候在线，关掉 DSH 也能照常收发消息、查优惠。
- 官网：<https://wecoup.skillpie.cn>

| 好物推荐与积分 | 全网搜索优惠 |
|:---:|:---:|
| ![微小券首页](docs/screenshots/wecoup-home.png) | ![微小券搜索结果](docs/screenshots/wecoup-search.png) |
| 好物推荐、我的积分、快捷指令和我的订单 | 输入商品名、链接或淘口令，一站搜索淘宝/京东优惠 |

| 积分与订单 | 登录引导 |
|:---:|:---:|
| ![微小券积分与订单](docs/screenshots/wecoup-orders.png) | ![微小券登录页](docs/screenshots/wecoup-landing.jpg) |
| 订单自动同步，积分记录清晰可查 | 未登录也能先逛好物推荐，微信登录后开始查券 |

## 登录一次，两处可用

在 TokenBank 或微小券任一入口点「登录」，用微信扫码或邮箱登录 SkillPie 账号即可。两个入口会自动保持同样的登录状态，不用反复登录。

如果同时安装了「社区精选」（dsh-featured），其「精选技能」也使用同一个 SkillPie 账号的登录态：TokenBank、微小券、精选技能三处会一起登录或退出。

想退出时，在任意一处退出登录，共享的登录状态会一起清除。

## 安装

在 DSH 插件市场搜索 **TokenBank**（包名 `dsh-tokenbank-provider`），点击安装后刷新页面：

- 左侧栏会出现「查券助手」入口
- 对话输入框旁会出现 TokenBank 入口

## 快速上手

1. 点击任一入口的登录按钮，用微信或邮箱登录 SkillPie 账号。
2. 在 TokenBank 看余额、充值或接入共享模型；在查券助手看好物推荐、积分和订单。
3. 想逛技能市场，请安装 `dsh-featured`（社区精选）并在其「精选技能」Tab 使用；技能装好后，新开会话输入 `/技能名` 就能使用。微小券在官网扫码绑定 ClawBot 后即可开始查券。

## License

MIT
