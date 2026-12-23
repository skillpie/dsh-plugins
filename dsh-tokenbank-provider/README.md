# TokenBank · DSH 一站式插件

TokenBank 共享模型、技能派SKILL市场的创作/发现/安装/发布平台，以及装进微信 ClawBot 的查券助手微小券，SkillPie 旗下产品一键装齐，后续将推出更多实用板块。

同一个 SkillPie 账号，登录一次，三处通用。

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

| 模型列表 | 消息通知 |
|:---:|:---:|
| ![TokenBank 模型列表](docs/screenshots/tokenbank-models.png) | ![TokenBank 消息列表](docs/screenshots/tokenbank-messages.png) |
| 模型列表自动同步，会员/共享模型一目了然 | 账户通知、站内消息一眼掌握 |

### 技能市场 · 发现并安装好用的技能

- 在左侧栏逛技能市场，按分类、热度、免费/付费快速筛选。
- 在对话框输入 `/` 就能搜索技能，看详情后直接安装、更新或解锁。
- 付费技能可用积分解锁，会员覆盖的技能直接安装。
- 也能发布自己的技能，管理已经安装的技能。
- 官网：<https://skillpie.cn>

| 发现技能 | 查看详情 |
|:---:|:---:|
| ![技能市场首页](docs/screenshots/skill-home.png) | ![技能详情](docs/screenshots/skill-detail.png) |
| 按分类、热度、免费/付费快速筛选 | 查看技能介绍并直接安装或解锁 |

| 管理已安装技能 | 发布自己的技能 |
|:---:|:---:|
| ![已安装技能](docs/screenshots/skill-installed.png) | ![发布技能](docs/screenshots/skill-publish.png) |
| 管理已安装的技能，随时卸载或更新 | 把本地技能一键发布到市场 |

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

## 登录一次，三处可用

在插件任一入口点「登录」，用微信扫码或邮箱登录 SkillPie 账号即可。三个入口和三个官网会自动保持同样的登录状态，不用反复登录。

想退出时，在任意一个官网退出登录，三个官网和插件内的登录状态会一起退出。

## 安装

在 DSH 插件市场搜索 **TokenBank**（包名 `dsh-tokenbank-provider`），点击安装后刷新页面：

- 左侧栏会出现「技能市场」「查券助手」入口
- 对话输入框旁会出现 TokenBank 入口

## 快速上手

1. 点击任一入口的登录按钮，用微信或邮箱登录 SkillPie 账号。
2. 在 TokenBank 看余额、充值或接入共享模型；在技能市场挑技能；在查券助手看好物推荐、积分和订单。
3. 技能装好后，新开会话输入 `/技能名` 就能使用。微小券在官网扫码绑定 ClawBot 后即可开始查券。

## License

MIT
