(function () {
  var __defs = [];
  var __origLoad = window.__ModuleLoader__.load;
  window.__ModuleLoader__.load = function (def) { __defs.push(def); };
/**
 * dsh-skillhub — client half.
 *
 * 左侧栏「技能市场」面板(sidebar.panellist + main keyed 槽;不再占用「插件」页的 tab):
 * - 市场:搜索 / 分类 / 排序 / 免费·付费筛选,卡片行与「发现」同观感;点标题看详情
 * - 登录走配对:宿主 openapi/auth/start 并打开系统浏览器到官网登录页,面板轮询 poll,
 *   令牌落宿主凭据(进程重启不丢);面板只拿到用户信息,拿不到令牌
 * - 账户区:头像昵称左边是「会员」「积分」两个入口(照官网头部),都在插件内打开充值/开通会员弹窗
 * - 付费技能:点「N积分」→(未登录先配对登录)→ 面板弹解锁确认 → 宿主 purchase 扣积分并安装;
 *   积分不足可就地充值/开通会员。登录前点的技能记进 sessionStorage 的流程,登录后接着弹
 *   (插件页只挂载当前 tab)
 * - 已安装:DSH 技能目录($DSH_AGENTS_HOME/skills 与 $DSH_HOME/skills)里的技能,可看 SKILL.md、更新(本插件装的)
 *
 * 样式只用 --dsw-alias-* 主题 token;可见文字走 ctx.locale。
 */
window.__ModuleLoader__.load({
  id: 'dsh-skillhub',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useLayoutEffect, useRef } = React
    const NS = 'dsh-skillhub'
    const ROUTE = '/dsh-skillhub/api'
    const PANEL_KEY = 'skillpie'
    const GITHUB_URL = 'https://github.com/skillpie/dsh-plugins'
    const PANEL_ORDER = 21 // 侧栏 panellist 按 order 升序排(与 dsh-vibeboard 同档)
    const OVERLAY_SLOT = 'shell.overlay'
    const PAGE_SIZE = 24
    const PLUGIN_PAGE_SIZE = 24
    /** 「最近收录」一页的张数(一屏三张 → 四屏)。 */
    const LATEST_PAGE = 9 // 「最近收录」固定 3 屏(每屏 3 张),不再滚动加载
    const LATEST_FETCH = LATEST_PAGE + 6 // 多取几张:剔掉已安装的之后还能铺满 3 屏
    const RAIL_TICK_MS = 5000 // 自动翻页间隔
    const PAIR_TICK_MS = 2000
    const PAY_TICK_MS = 5000 // 照官网充值弹窗的轮询节奏
    const FLOW_TTL_MS = 15 * 60 * 1000
    // 会员档位的兜底表(宿主镜像,与 lib/market.js MEMBERSHIP_TIERS 同值):站点 /api/membership 没回来时用它展示
    const MEMBERSHIP_TIERS_FALLBACK = {
      GOLD: { label: '黄金会员', price: 49, originalPrice: 99, maxPrice: 100, cloneQuota: 20, downloadQuota: 20, agentGrant: false },
      PLATINUM: { label: '白金会员', price: 99, originalPrice: 199, maxPrice: 300, cloneQuota: 99, downloadQuota: 99, agentGrant: true },
      DIAMOND: { label: '钻石会员', price: 199, originalPrice: 399, maxPrice: null, cloneQuota: null, downloadQuota: null, agentGrant: true },
    }
    const NOTICE_TTL_MS = 6000
    const STORAGE_FLOW = 'dsh-skillhub.flow'
    // Star 引导只自动弹一次(手动点入口仍可随时打开):已有技能的用户在下次新装时也能看到
    const STORAGE_STAR_SEEN = 'dsh-skillhub.star-prompted'
    try {
      if (typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_STAR_SEEN) == null && localStorage.getItem('dsh-skillpie.star-prompted') === '1') {
        localStorage.setItem(STORAGE_STAR_SEEN, '1')
      }
    } catch { /* 兼容旧键失败不影响引导 */ }
    // 登录态/积分首屏缓存(sessionStorage):挂载即显,后台 api('me') 回来再校准
    const STORAGE_ME = 'dsh-skillhub.me'
    const ME_CACHE_TTL = 7 * 24 * 60 * 60 * 1000 // 超过 7 天的旧登录态不再顶上,避免长期离线后显错
    // 市场首屏缓存(sessionStorage):键带版本,按「天」判定新鲜度(同一天内直接用,跨天后台静默刷新)。
    // 只在「无条件浏览」时写入/命中——搜索、分类等走网络
    const STORAGE_MARKET = 'dsh-skillhub.market'
    // 「最近收录」客户端缓存:1 小时。exclude(已安装列表)变了的仍要重取,不然卸掉的技能还挂在栏里
    const STORAGE_LATEST = 'dsh-skillhub.latest'
    const LATEST_TTL = 60 * 60 * 1000
    const marketDayKey = () => {
      const d = new Date()
      return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
    }
    // 会员弹窗的限时优惠倒计时:照官网的 3 天滚动周期 + 固定锚点(所有用户周期一致,归零自动重置)
    const LIMITED_PERIOD_MS = 3 * 24 * 3600 * 1000
    const LIMITED_ANCHOR = Date.UTC(2026, 0, 1)
    const limitedCountdownText = (ms) => {
      const total = Math.max(0, Math.floor(ms / 1000))
      const pad = (n) => n.toString().padStart(2, '0')
      return `${Math.floor(total / 86400)}天 ${pad(Math.floor((total % 86400) / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`
    }
    const SORTS = ['comprehensive', 'latest', 'downloads', 'likes', 'updated']
    const FILTERS = ['all', 'free', 'paid']

    const zh = {
      tabTitle: '技能市场',
      pageTitle: '技能派',
      pageSubtitle: '探索技能 · 轻松集成 · 一键发布 · 创作变现',
      searchPlaceholder: '搜索技能',
      searchLabel: '搜索技能',
      modeSkill: '技能',
      modePlugin: '插件',
      modeSwitchLabel: '内容类型',
      searchPlaceholderPlugin: '搜索插件',
      searchLabelPlugin: '搜索插件',
      pluginCount: '已加载 {n} 个插件',
      pluginEmptyTitle: '没有匹配的插件',
      pluginEmptyHint: '换个关键词或分类试试',
      pluginEmptyAll: '目录里还没有配置插件',
      pluginPackage: '包名',
      pluginLocal: '本机安装',
      pluginInstalledCount: '已安装 {n} 个插件',
      pluginOpenHomepage: '打开插件主页',
      pluginScreenshots: '截图',
      pluginNoReadme: '暂无详细说明',
      pluginLoadFailed: '插件详情加载失败',
      pluginPublish: '发布插件',
      pluginInstallDone: '已安装「{title}」',
      pluginInstallRestart: '「{title}」已安装，重启宿主后生效',
      pluginInstallFailed: '插件安装失败:{error}',
      pluginInstallUnavailable: '当前环境不支持插件管理',
      pluginUpdate: '更新',
      pluginUpdating: '更新中…',
      pluginUpdateTo: '更新到 v{version}',
      pluginUpdateDone: '已更新「{title}」',
      pluginUpdateRestart: '「{title}」已更新，重启宿主后生效',
      pluginUpdateFailed: '插件更新失败:{error}',
      pluginUninstall: '卸载',
      pluginUninstallConfirm: '确认卸载',
      pluginUninstallCancel: '取消',
      pluginUninstalling: '卸载中…',
      pluginUninstallDone: '已卸载「{title}」',
      pluginUninstallRestart: '「{title}」已卸载，重启宿主后彻底移除',
      pluginUninstallFailed: '插件卸载失败:{error}',
      pluginPublishDialogTitle: '发布插件',
      pluginPublishStepForm: '填写插件信息',
      pluginPublishStepDone: '发布完成',
      pluginPublishIntro: '只需填包名和标题，其余信息（版本 / 一句话亮点 / GitHub 地址 / 图标 / README / 下载量 / Star）会在提交后由服务端自动从 npm / GitHub 拉取，并每 5 分钟同步一次。',
      pluginPublishAdvanced: '高级（可选，留空自动同步）',
      pluginPublishName: '插件包名',
      pluginPublishNameHint: 'npm 包名，不能带 @scope（例如 dsh-my-plugin）',
      pluginPublishTitleLabel: '标题',
      pluginPublishCategory: '分类',
      pluginPublishUncategorized: '未分类',
      pluginPublishDetail: '一句话亮点',
      pluginPublishDetailPlaceholder: '一句话说明解决什么问题',
      pluginPublishDescription: '详细描述',
      pluginPublishVersion: '推荐版本',
      pluginPublishVersionPlaceholder: '留空=最新版',
      pluginPublishHomepage: 'GitHub 项目地址',
      pluginPublishIcon: '图标 URL',
      pluginPublishTags: '标签（逗号分隔，最多 8 个）',
      pluginPublishScreenshots: '截图 URL（每行一个，最多 5 张）',
      pluginPublishReadme: 'README（Markdown，详情弹窗展示）',
      pluginPublishSubmit: '提交收录',
      pluginPublishSubmitting: '提交中…',
      pluginPublishDoneText: '插件「{name}」已提交收录。',
      pluginPublishDoneHint: '服务端会自动从 npm / GitHub 同步图标、版本与 README，可稍后刷新列表查看。',
      pluginPublishNameRequired: '请填写插件包名',
      pluginPublishNameInvalid: '包名只能包含字母、数字、点、横线、下划线，且不能带 @scope',
      pluginPublishTitleRequired: '请填写插件标题',
      pluginPublishFailed: '插件发布失败',
      pluginPublishNeedLogin: '登录状态已失效，请重新登录后再发布。',
      pairWaitingForPluginPublish: '请先在浏览器里完成登录，登录后会自动打开发布窗口',
      pluginMine: '我的发布',
      pluginMineHint: '只看自己发布的插件',
      pluginMineOnHint: '正在只看自己的插件发布,再点一次恢复全部',
      pluginMineEmptyTitle: '还没有发布过插件',
      pluginMineEmptyHint: '用「发布插件」提交插件包名,提交后会出现在这里',
      pluginMineNeedLogin: '登录后可以查看自己的插件发布',
      pairWaitingForPluginMine: '请先在浏览器里完成登录,登录后会自动打开插件「我的发布」',
      pluginInstalledEmpty: '本机没有已安装的插件',
      pluginInstalledEmptyHint: '取消「已安装」筛选，到插件目录里安装一个吧',
      categoryLabel: '分类',
      allCategories: '全部',
      categoryCount: '{name}({n})',
      latestTitle: '最近收录',
      featuredTitle: '精选技能',
      featuredRefresh: '刷新精选技能',
      featuredPluginTitle: '精选插件',
      featuredPluginRefresh: '刷新精选插件',
      railPrev: '向左翻',
      railNext: '向右翻',
      invokeHint: '在对话里输入 {cmd} 调用这个技能',
      sortLabel: '排序',
      sortComprehensive: '综合排序',
      sortLatest: '最新上架',
      sortDownloads: '最多下载',
      sortLikes: '最多点赞',
      sortUpdated: '最近更新',
      filterLabel: '价格筛选',
      filterAll: '全部',
      filterFree: '免费',
      filterPaid: '付费',
      paid: '付费',
      purchased: '已购买',
      featured: '精选',
      installedTag: '已安装',
      login: '登录 SkillPie',
      logout: '退出登录',
      enterSite: '进入官网',
      walletLabel: '会员与积分',
      member: '会员',
      memberTitle: '高级会员',
      points: '积分',
      pointsTitle: '积分充值',
      checkIn: '签到领积分',
      checkInDoneTitle: '已签到',
      star: 'Star',
      starCtaTitle: '去 GitHub 点 Star',
      starTitle: '给技能派点个 Star',
      starLead: '喜欢技能派？去 GitHub 给我们点个 Star，支持项目持续更新。',
      starStep1: '打开 GitHub 仓库页面',
      starStep2: '点击右上角的 Star 按钮',
      starNote: 'Star 后可以随时取消，不会影响你的账号与数据。',
      starGo: '去 GitHub 点 Star',
      starLater: '稍后再说',
      checkInAlready: '今天已经签到过了',
      checkInSuccess: '签到成功!获得{points}积分',
      checkInFailed: '签到失败,请稍后重试',
      loggedIn: '{name}',
      loading: '加载中…',
      loadMore: '加载更多',
      endOfList: '没有更多了',
      retry: '重试',
      refresh: '刷新',
      resultCount: '共 {n} 个技能',
      emptyTitle: '没有匹配的技能',
      emptyHint: '换个关键词或分类试试',
      install: '安装',
      installing: '安装中…',
      installed: '已安装',
      update: '更新',
      updating: '更新中…',
      unlockInstall: '{price}积分',
      unlockInstallAria: '用{price}积分解锁',
      openSite: '在官网打开',
      pairStarting: '正在发起登录…',
      pairWaiting: '已打开浏览器,请在官网完成登录;完成后这里会自动继续',
      pairWaitingWithNext: '请先在浏览器里完成登录,登录后会自动打开「{title}」的解锁确认',
      pairNotOpened: '浏览器没有自动打开?点这里',
      pairOpen: '没有自动打开?点这里',
      cancel: '取消',
      pairExpired: '登录等待超时,请重新登录',
      pairFailed: '登录失败:{error}',
      loginAgain: '重新登录',
      loginDone: '登录成功',
      logoutDone: '已退出登录',
      noticeInstalled: '已安装「{title}」到 {path}',
      noticeUpdated: '已更新「{title}」',
      buyTitle: '解锁技能',
      buySkillLabel: '技能名称',
      buyCostLabel: '消耗',
      buyPointsUnit: '积分',
      buyBalanceLabel: '当前余额',
      buyAfterLabel: '购后余额',
      buyRecharge: '去充值',
      buyMemberHint: '{tier}可免费下载此技能',
      buyMemberGo: '去开通',
      buyMemberPrimary: '开通{tier} ¥{price}/年免费下载',
      buyUsePoints: '仍用 {price} 积分解锁',
      buyConfirm: '确认解锁',
      buyConfirming: '解锁中…',
      buyDone: '已解锁并安装「{title}」到 {path}',
      buyShortBy: '积分不足,还差 {n} 积分',
      buyFailed: '解锁失败:{error}',
      noticeLimit: '今日免费下载次数已用完，开通黄金会员 ¥49/年可继续下载',
      errorNetwork: '连不上 skillpie.cn,请检查网络后重试',
      errorGeneric: '出错了:{error}',
      downloads: '{n} 次下载',
      likes: '{n} 个赞',
      versionStat: '版本 {version}',
      updatedAt: '更新于 {date}',
      version: '版本 {version}',
      size: '大小 {size}',
      installedTitle: '已安装',
      installedEmpty: '还没有安装技能',
      installedEmptyHint: '回到技能派挑一个试试',
      managed: '技能派安装',
      unmanaged: '手动安装',
      installedVersion: '已装 v{version}',
      updateTo: '更新到 v{version}',
      upToDate: '已是最新版本',
      viewFile: '查看 SKILL.md',
      uninstall: '卸载',
      uninstallConfirm: '确认卸载',
      uninstalling: '卸载中…',
      uninstallHint: '再点一次确认:删除本机技能目录',
      noticeUninstalled: '已卸载 {title}',
      pathLabel: '位置',
      back: '返回技能派',
      backList: '返回已安装',
      descriptionTitle: '技能介绍',
      usageTitle: '使用说明',
      documentTitle: 'SKILL.md',
      paidHint: '付费技能,购买后可查看完整 SKILL.md',
      authorLabel: '作者',
      categoryField: '分类',
      dismiss: '关闭',
      unknownAuthor: '未知',
      // 充值 / 开通会员(微信支付,站内完成)
      payRechargeTitle: '积分充值',
      payMemberTitle: '开通会员',
      payPointsUnit: '积分',
      payBonus: '赠送 {n} 积分',
      payPerYear: '/年',
      payBenefits: '每日免费下载 {download},智能克隆 {clone}',
      payRechargeTitleLead: '积分',
      payRechargeTitleTail: '充值',
      payRechargeBalanceLabel: '当前积分:',
      payRechargeDue: '应付金额',
      payRechargeGain: '获得 {points} 积分',
      payRechargeBonusNote: '含赠送 {bonus} 积分',
      payRechargePayNow: '立即支付',
      payRechargePaying: '正在支付...',
      payRechargeAuto: '微信支付 · 支付完成后自动到账',
      payRechargeSafe: '安全支付',
      payRechargeInstant: '即时到账',
      payRechargeNeverExpire: '永不过期',
      payRechargeBonusTag: '赠{bonus}',
      payMemberTitleLead: '高级',
      payMemberTitleTail: '会员',
      payMemberSubtitle: '一次开通，全年无忧',
      payLimitReason: '今日免费下载次数已用完，开通会员后即可继续下载',
      payUsage: '今日免费下载已用 {used}/{quota} 次',
      payUsageUnlimited: '今日免费下载不限次',
      payNormalMember: '普通会员',
      payFreeQuota: '每日免费下载 5 次',
      payCurrentTierBadge: '当前档位',
      payTierCurrent: '当前',
      payFreePrice: '免费',
      payBenefitDownload: '每日免费下载 {quota}',
      payBenefitMaxPrice: '任意 {price} 积分以内的技能免费下载',
      payBenefitAllPrice: '任意价格的技能免费下载',
      payOriginalPrefix: '原价：',
      payExpiredTag: '(已过期)',
      payValidUntil: '有效期至 {date}',
      payBenefitAgent: '自动开通推广代理，享推广分佣',
      payUnlimited: '不限次',
      payTimes: '{n} 次',
      payActionOpen: '开通 ¥{price}{perYear}',
      payActionUpgrade: '升级 ¥{price}{perYear}',
      payActionRenew: '续费 ¥{price}{perYear}',
      payActionLower: '当前等级更高',
      payActionTopup: '微信支付 ¥{price}',
      payCurrent: '当前:{label},有效期至 {date}',
      payCurrentExpired: '当前:{label},已到期',
      payLimitedBadge: '限时',
      payLimitedCountdown: '限时优惠倒计时：{time}',
      payScanTitle: '微信扫一扫付款',
      payScanHint: '请使用微信扫一扫,扫描二维码完成支付',
      payScanDone: '打开微信「扫一扫」完成支付',
      payLater: '暂不支付',
      payScanAmount: '应付金额',
      payScanGain: '到账 {points} 积分',
      payScanGainBonus: '到账 {points} 积分(含赠送 {bonus})',
      payScanGainMember: '开通 {label}',
      payQrBroken: '二维码加载不出来',
      payOpenBrowser: '在浏览器中打开支付页',
      payExpiresIn: '二维码 {time} 后失效',
      payExpired: '订单已过期,请重新下单',
      payCancel: '取消订单',
      paySuccessPoints: '充值成功,积分已到账',
      paySuccessMember: '会员开通成功',
      payWaiting: '等待付款…',
      payCheckNow: '我已付款',
      payCreating: '正在下单…',
      payLoading: '正在加载…',
      payKeepWaiting: '稍后再付(保留订单)',
      payStripWaiting: '{title}:订单待付款',
      payResume: '继续付款',
      rechargeHint: '1 元 = 10 积分,到账后可用于解锁付费技能',
      publish: '发布技能',
      mine: '我的发布',
      mineHint: '只看自己发布的技能',
      mineOnHint: '正在只看自己的发布,再点一次恢复全部',
      mineEmptyTitle: '还没有发布过技能',
      mineEmptyHint: '用「发布技能」把本地技能发上来,发过的都会出现在这里',
      mineNeedLogin: '登录后可以查看自己的发布',
      hiddenInstalledHint: '已安装的技能不再显示,可以在「已安装」里查看',
      pairWaitingForMine: '请先在浏览器里完成登录,登录后会自动打开「我的发布」',
      publishTitle: '发布技能',
      publishUpdateTitle: '更新技能',
      publishStepSelect: '选择本地技能',
      publishStepForm: '确认信息',
      publishStepDone: '发布完成',
      publishUpdateStepDone: '更新完成',
      publishSearch: '搜索本地技能',
      publishSearchLabel: '搜索本地技能',
      publishEmpty: '本地技能库里没有匹配的技能',
      publishAllExists: '本地技能都已发布到技能派',
      publishNoSkills: '本地技能库是空的,先安装或创建一个技能',
      publishCheckingAll: '正在检查本地技能…',
      publishReady: '可发布',
      publishExists: '技能派已存在',
      publishUpdatable: '可更新',
      publishUpdateVersion: '当前 v{version},更新将发布新版本',
      publishExistsBy: '{name} 发布的 v{version}',
      publishOthersExists: '其他作者发布的 v{version},不能更新',
      publishPricingUnchanged: '更新保留原有定价,如需调整请到技能派后台',
      publishNoSkillMd: '缺少 SKILL.md',
      publishBroken: '无法打包',
      publishUnchecked: '未检查',
      publishFiles: '{n} 个文件 · {size}',
      publishExcluded: '已排除 {n} 个无关文件(.env、node_modules、软链等)',
      publishName: '技能名称',
      publishSlug: '技能标识 /{slug}',
      publishCategory: '分类',
      publishDescription: '简介',
      publishDescriptionHint: '默认取 SKILL.md 的 description',
      publishUsage: '使用说明',
      publishUsageHint: '可选;展示在详情页,告诉用户什么时候、怎么用',
      publishFree: '发布后是免费技能;要改成付费请到技能派后台',
      publishPricing: '定价',
      publishFreeHint: '任何人都能免费安装',
      publishPricingFree: '免费',
      publishTabFree: '免费技能',
      publishTabPaid: '付费技能',
      publishPrice: '价格',
      publishPriceUnit: '积分',
      publishPriceHint: '1 元 = 10 积分,用户付费后可下载',
      publishPriceInvalid: '付费技能的价格须是 1 ~ 9999 的整数积分',
      publishPaidSummary: '{price} 积分',
      publishSubmit: '发布',
      publishUpdateSubmit: '更新技能',
      publishSubmitting: '打包并发布中…',
      publishUpdating: '打包并更新中…',
      publishBack: '返回',
      publishCancel: '取消',
      publishClose: '关闭',
      publishView: '查看',
      publishDoneText: '「{name}」已发布到技能派(v{version}),刷新列表即可看到。',
      publishUpdateDoneText: '「{name}」已更新到技能派(v{version}),刷新列表即可看到。',
      publishNeedLogin: '登录状态已失效,请重新登录后再发布。',
      publishUpdateNeedLogin: '登录状态已失效,请重新登录后再更新。',
      publishNotUpdated: '更新失败,请到技能派确认后再试。',
      publishFailed: '发布失败',
      pairWaitingForPublish: '请先在浏览器里完成登录,登录后会自动打开发布窗口',
      pairWaitingForUpdate: '请先在浏览器里完成登录,登录后会自动打开更新窗口',
      // 斜杠菜单与快捷详情弹窗
      slashGroup: '技能市场',
      quickNeedLogin: '请先在「插件 → 技能派」页登录技能派',
      quickPayInTab: '积分不足:请到「插件 → 技能派」页充值或开通会员后再解锁',
      quickInstalledDone: '安装成功,可在「插件 → 技能派 → 已安装」查看',
    }
    const en = {
      tabTitle: 'SkillPie',
      pageTitle: 'SkillPie',
      pageSubtitle: 'Explore · Integrate · Publish · Monetize',
      searchPlaceholder: 'Search skills',
      searchLabel: 'Search skills',
      modeSkill: 'Skills',
      modePlugin: 'Plugins',
      modeSwitchLabel: 'Content type',
      searchPlaceholderPlugin: 'Search plugins',
      searchLabelPlugin: 'Search plugins',
      pluginCount: '{n} plugins loaded',
      pluginEmptyTitle: 'No matching plugins',
      pluginEmptyHint: 'Try another keyword or category',
      pluginEmptyAll: 'No plugins are configured in the directory yet',
      pluginPackage: 'Package',
      pluginLocal: 'Local',
      pluginInstalledCount: '{n} installed plugins',
      pluginOpenHomepage: 'Open plugin homepage',
      pluginScreenshots: 'Screenshots',
      pluginNoReadme: 'No details yet',
      pluginLoadFailed: 'Failed to load plugin details',
      pluginPublish: 'Publish plugin',
      pluginInstallDone: 'Installed "{title}"',
      pluginInstallRestart: '"{title}" installed; restart the host to activate it',
      pluginInstallFailed: 'Plugin install failed: {error}',
      pluginInstallUnavailable: 'Plugin management is unavailable in this environment',
      pluginUpdate: 'Update',
      pluginUpdating: 'Updating…',
      pluginUpdateTo: 'Update to v{version}',
      pluginUpdateDone: 'Updated "{title}"',
      pluginUpdateRestart: '"{title}" updated; restart the host to activate it',
      pluginUpdateFailed: 'Plugin update failed: {error}',
      pluginUninstall: 'Remove',
      pluginUninstallConfirm: 'Confirm remove',
      pluginUninstallCancel: 'Cancel',
      pluginUninstalling: 'Removing…',
      pluginUninstallDone: 'Removed "{title}"',
      pluginUninstallRestart: '"{title}" removed; restart the host to finish',
      pluginUninstallFailed: 'Plugin removal failed: {error}',
      pluginPublishDialogTitle: 'Publish plugin',
      pluginPublishStepForm: 'Plugin details',
      pluginPublishStepDone: 'Submitted',
      pluginPublishIntro: 'Only the package name and title are required; the server pulls version, highlight, GitHub URL, icon, README, downloads and stars from npm / GitHub after submission, then syncs them every 5 minutes.',
      pluginPublishAdvanced: 'Advanced (optional; leave blank to auto-sync)',
      pluginPublishName: 'Package name',
      pluginPublishNameHint: 'npm package name without @scope (e.g. dsh-my-plugin)',
      pluginPublishTitleLabel: 'Title',
      pluginPublishCategory: 'Category',
      pluginPublishUncategorized: 'Uncategorized',
      pluginPublishDetail: 'One-line highlight',
      pluginPublishDetailPlaceholder: 'A sentence describing what it solves',
      pluginPublishDescription: 'Description',
      pluginPublishVersion: 'Pinned version',
      pluginPublishVersionPlaceholder: 'Empty = latest',
      pluginPublishHomepage: 'GitHub project URL',
      pluginPublishIcon: 'Icon URL',
      pluginPublishTags: 'Tags (comma separated, up to 8)',
      pluginPublishScreenshots: 'Screenshot URLs (one per line, up to 5)',
      pluginPublishReadme: 'README (Markdown, shown in details)',
      pluginPublishSubmit: 'Submit',
      pluginPublishSubmitting: 'Submitting…',
      pluginPublishDoneText: 'Plugin "{name}" has been submitted.',
      pluginPublishDoneHint: 'The server syncs icon, version and README from npm / GitHub; refresh the list shortly.',
      pluginPublishNameRequired: 'Enter the plugin package name',
      pluginPublishNameInvalid: 'Package names may only use letters, digits, dots, dashes and underscores, without @scope',
      pluginPublishTitleRequired: 'Enter the plugin title',
      pluginPublishFailed: 'Plugin publish failed',
      pluginPublishNeedLogin: 'Your sign-in has expired. Sign in again before publishing.',
      pairWaitingForPluginPublish: 'Sign in within the browser first; the plugin publish dialog opens afterwards',
      pluginMine: 'My plugins',
      pluginMineHint: 'Show only plugins you published',
      pluginMineOnHint: 'Showing only your plugins; click again to show all',
      pluginMineEmptyTitle: 'No published plugins yet',
      pluginMineEmptyHint: 'Submit a package with "Publish plugin" and it shows up here',
      pluginMineNeedLogin: 'Sign in to see your published plugins',
      pairWaitingForPluginMine: 'Sign in within the browser first; your published plugins open afterwards',
      pluginInstalledEmpty: 'No plugins installed locally',
      pluginInstalledEmptyHint: 'Turn off "Installed" and browse the plugin directory to install one',
      categoryLabel: 'Category',
      allCategories: 'All',
      categoryCount: '{name}({n})',
      latestTitle: 'Recently added',
      featuredTitle: 'Featured',
      featuredRefresh: 'Refresh featured skills',
      featuredPluginTitle: 'Featured plugins',
      featuredPluginRefresh: 'Refresh featured plugins',
      railPrev: 'Scroll left',
      railNext: 'Scroll right',
      invokeHint: 'Type {cmd} in a conversation to use this skill',
      sortLabel: 'Sort',
      sortComprehensive: 'Recommended',
      sortLatest: 'Newest',
      sortDownloads: 'Most downloaded',
      sortLikes: 'Most liked',
      sortUpdated: 'Recently updated',
      filterLabel: 'Price filter',
      filterAll: 'All',
      filterFree: 'Free',
      filterPaid: 'Paid',
      paid: 'Paid',
      purchased: 'Purchased',
      featured: 'Featured',
      installedTag: 'Installed',
      login: 'Sign in to SkillPie',
      logout: 'Sign out',
      enterSite: 'Open skillpie.cn',
      walletLabel: 'Membership and points',
      member: 'Membership',
      memberTitle: 'Premium membership',
      points: 'Points',
      pointsTitle: 'Top up points',
      checkIn: 'Earn points',
      checkInDoneTitle: 'Checked in',
      star: 'Star',
      starCtaTitle: 'Star on GitHub',
      starTitle: 'Star SkillPie on GitHub',
      starLead: 'Like SkillPie? Give us a Star on GitHub to support ongoing updates.',
      starStep1: 'Open the GitHub repository page',
      starStep2: 'Click the Star button in the top-right corner',
      starNote: 'You can unstar at any time. It will not affect your account or data.',
      starGo: 'Star on GitHub',
      starLater: 'Maybe later',
      checkInAlready: 'Already checked in today',
      checkInSuccess: 'Checked in! Got {points} points',
      checkInFailed: 'Check-in failed. Please try again later',
      loggedIn: '{name}',
      loading: 'Loading…',
      loadMore: 'Load more',
      endOfList: 'End of list',
      retry: 'Retry',
      refresh: 'Refresh',
      resultCount: '{n} skills',
      emptyTitle: 'No matching skills',
      emptyHint: 'Try another keyword or category',
      install: 'Install',
      installing: 'Installing…',
      installed: 'Installed',
      update: 'Update',
      updating: 'Updating…',
      unlockInstall: '{price} pts',
      unlockInstallAria: 'Unlock with {price} pts',
      openSite: 'Open on skillpie.cn',
      pairStarting: 'Starting sign-in…',
      pairWaiting: 'Finish signing in within the browser; this continues automatically',
      pairWaitingWithNext: 'Sign in within the browser first; the unlock confirmation for "{title}" opens afterwards',
      pairNotOpened: 'Browser did not open? Click here',
      pairOpen: 'Did not open? Click here',
      cancel: 'Cancel',
      pairExpired: 'Sign-in timed out, please try again',
      pairFailed: 'Sign-in failed: {error}',
      loginAgain: 'Sign in again',
      loginDone: 'Signed in',
      logoutDone: 'Signed out',
      noticeInstalled: 'Installed "{title}" to {path}',
      noticeUpdated: 'Updated "{title}"',
      buyTitle: 'Unlock skill',
      buySkillLabel: 'Skill',
      buyCostLabel: 'Cost',
      buyPointsUnit: 'points',
      buyBalanceLabel: 'Balance',
      buyAfterLabel: 'After purchase',
      buyRecharge: 'Top up',
      buyMemberHint: '{tier} downloads this skill for free',
      buyMemberGo: 'Join',
      buyMemberPrimary: 'Join {tier} ¥{price}/yr and download free',
      buyUsePoints: 'Use {price} pts instead',
      buyConfirm: 'Confirm unlock',
      buyConfirming: 'Unlocking…',
      buyDone: 'Unlocked and installed "{title}" to {path}',
      buyShortBy: 'Not enough points, {n} more needed',
      buyFailed: 'Unlock failed: {error}',
      noticeLimit: 'Daily free downloads used up; join Gold membership for ¥49/yr to continue',
      errorNetwork: 'Cannot reach skillpie.cn; check the network and retry',
      errorGeneric: 'Something went wrong: {error}',
      downloads: '{n} downloads',
      likes: '{n} likes',
      versionStat: 'Version {version}',
      updatedAt: 'Updated {date}',
      version: 'Version {version}',
      size: 'Size {size}',
      installedTitle: 'Installed',
      installedEmpty: 'No skills installed yet',
      installedEmptyHint: 'Pick one from the SkillPie tab',
      managed: 'Installed by SkillPie',
      unmanaged: 'Installed manually',
      installedVersion: 'Installed v{version}',
      updateTo: 'Update to v{version}',
      upToDate: 'Up to date',
      viewFile: 'View SKILL.md',
      uninstall: 'Uninstall',
      uninstallConfirm: 'Confirm uninstall',
      uninstalling: 'Uninstalling…',
      uninstallHint: 'Click again to confirm: deletes the skill folder on this machine',
      noticeUninstalled: 'Uninstalled {title}',
      pathLabel: 'Location',
      back: 'Back to SkillPie',
      backList: 'Back to installed',
      descriptionTitle: 'About',
      usageTitle: 'Usage',
      documentTitle: 'SKILL.md',
      paidHint: 'Paid skill; the full SKILL.md is available after purchase',
      authorLabel: 'Author',
      categoryField: 'Category',
      dismiss: 'Dismiss',
      unknownAuthor: 'Unknown',
      payRechargeTitle: 'Top up points',
      payMemberTitle: 'Membership',
      payPointsUnit: 'pts',
      payBonus: '+{n} bonus',
      payPerYear: '/yr',
      payBenefits: '{download} free downloads/day, {clone} clones',
      payRechargeTitleLead: 'Top up ',
      payRechargeTitleTail: 'Points',
      payRechargeBalanceLabel: 'Balance:',
      payRechargeDue: 'Amount due',
      payRechargeGain: 'Get {points} pts',
      payRechargeBonusNote: 'Includes {bonus} bonus pts',
      payRechargePayNow: 'Pay now',
      payRechargePaying: 'Paying...',
      payRechargeAuto: 'WeChat Pay · Credited automatically after payment',
      payRechargeSafe: 'Secure payment',
      payRechargeInstant: 'Instant credit',
      payRechargeNeverExpire: 'Never expires',
      payRechargeBonusTag: '+{bonus} bonus',
      payMemberTitleLead: 'Premium ',
      payMemberTitleTail: 'Membership',
      payMemberSubtitle: 'One membership, worry-free all year',
      payLimitReason: 'Daily free downloads used up. Join membership to keep downloading.',
      payUsage: '{used}/{quota} free downloads used today',
      payUsageUnlimited: 'Unlimited free downloads today',
      payNormalMember: 'Free member',
      payFreeQuota: '5 free downloads per day',
      payCurrentTierBadge: 'Current plan',
      payTierCurrent: 'Current',
      payFreePrice: 'Free',
      payBenefitDownload: '{quota} free downloads per day',
      payBenefitMaxPrice: 'Free download of skills up to {price} pts',
      payBenefitAllPrice: 'Free download of any priced skill',
      payOriginalPrefix: 'Original: ',
      payExpiredTag: '(expired)',
      payValidUntil: 'Valid until {date}',
      payBenefitAgent: 'Auto-enroll as affiliate and earn commission',
      payUnlimited: 'Unlimited',
      payTimes: '{n}',
      payActionOpen: 'Subscribe ¥{price}{perYear}',
      payActionUpgrade: 'Upgrade ¥{price}{perYear}',
      payActionRenew: 'Renew ¥{price}{perYear}',
      payActionLower: 'Higher tier active',
      payActionTopup: 'Pay ¥{price} with WeChat',
      payCurrent: 'Current: {label}, valid until {date}',
      payCurrentExpired: 'Current: {label}, expired',
      payLimitedBadge: 'Limited',
      payLimitedCountdown: 'Limited-time offer ends in {time}',
      payScanTitle: 'Scan with WeChat to pay',
      payScanHint: 'Open WeChat and scan the QR code to pay',
      payScanDone: 'Open WeChat "Scan" to pay',
      payLater: 'Not now',
      payScanAmount: 'Amount due',
      payScanGain: '{points} pts will be credited',
      payScanGainBonus: '{points} pts will be credited (+{bonus} bonus)',
      payScanGainMember: 'Activates {label}',
      payQrBroken: 'QR code failed to load',
      payOpenBrowser: 'Open payment page in browser',
      payExpiresIn: 'QR code expires in {time}',
      payExpired: 'Order expired. Please place a new one.',
      payCancel: 'Cancel order',
      paySuccessPoints: 'Top-up successful, points credited',
      paySuccessMember: 'Membership activated',
      payWaiting: 'Waiting for payment…',
      payCheckNow: 'I have paid',
      payCreating: 'Placing order…',
      payLoading: 'Loading…',
      payKeepWaiting: 'Pay later (keep order)',
      payStripWaiting: '{title}: order awaiting payment',
      payResume: 'Resume payment',
      rechargeHint: '¥1 = 10 pts, usable to unlock paid skills',
      publish: 'Publish',
      mine: 'My skills',
      mineHint: 'Show only skills you published',
      mineOnHint: 'Showing only your skills; click again to show all',
      mineEmptyTitle: 'No published skills yet',
      mineEmptyHint: 'Publish a local skill with "Publish" and it shows up here',
      mineNeedLogin: 'Sign in to see your published skills',
      hiddenInstalledHint: 'Installed skills are hidden here; find them under "Installed"',
      pairWaitingForMine: 'Sign in within the browser first; your published skills open afterwards',
      publishTitle: 'Publish a skill',
      publishUpdateTitle: 'Update a skill',
      publishStepSelect: 'Choose a local skill',
      publishStepForm: 'Confirm details',
      publishStepDone: 'Published',
      publishUpdateStepDone: 'Updated',
      publishSearch: 'Search local skills',
      publishSearchLabel: 'Search local skills',
      publishEmpty: 'No local skill matches',
      publishAllExists: 'Every local skill is already on SkillPie',
      publishNoSkills: 'Your local skill library is empty. Install or create a skill first.',
      publishCheckingAll: 'Checking local skills…',
      publishReady: 'Ready',
      publishExists: 'Already on SkillPie',
      publishUpdatable: 'Update available',
      publishUpdateVersion: 'Currently v{version}; updating publishes a new version',
      publishExistsBy: 'v{version} by {name}',
      publishOthersExists: 'v{version} by another author; cannot update',
      publishPricingUnchanged: 'Pricing is kept on update; change it on skillpie.cn if needed',
      publishNoSkillMd: 'Missing SKILL.md',
      publishBroken: 'Cannot package',
      publishUnchecked: 'Not checked',
      publishFiles: '{n} files · {size}',
      publishExcluded: '{n} irrelevant files (.env, node_modules, symlinks…) were left out',
      publishName: 'Skill name',
      publishSlug: 'Skill id /{slug}',
      publishCategory: 'Category',
      publishDescription: 'Description',
      publishDescriptionHint: 'Defaults to the description in SKILL.md',
      publishUsage: 'Usage instructions',
      publishUsageHint: 'Optional; shown on the detail page',
      publishFree: 'Published skills are free; set a price on skillpie.cn afterwards if needed',
      publishPricing: 'Price setting',
      publishFreeHint: 'Anyone can install it for free',
      publishPricingFree: 'Free',
      publishTabFree: 'Free',
      publishTabPaid: 'Paid',
      publishPrice: 'Price',
      publishPriceUnit: 'points',
      publishPriceHint: '1 CNY = 10 points; users pay before they can download',
      publishPriceInvalid: 'A paid skill needs an integer price between 1 and 9999 points',
      publishPaidSummary: '{price} points',
      publishSubmit: 'Publish',
      publishUpdateSubmit: 'Update skill',
      publishSubmitting: 'Packaging and publishing…',
      publishUpdating: 'Packaging and updating…',
      publishBack: 'Back',
      publishCancel: 'Cancel',
      publishClose: 'Close',
      publishView: 'View',
      publishDoneText: '"{name}" is now on SkillPie (v{version}). Refresh the list to see it.',
      publishUpdateDoneText: '"{name}" was updated on SkillPie (v{version}). Refresh the list to see it.',
      publishNeedLogin: 'Your sign-in has expired. Sign in again before publishing.',
      publishUpdateNeedLogin: 'Your sign-in has expired. Sign in again before updating.',
      publishNotUpdated: 'Update failed. Check skillpie.cn and try again.',
      publishFailed: 'Publish failed',
      pairWaitingForPublish: 'Sign in within the browser first; the publish dialog opens afterwards',
      pairWaitingForUpdate: 'Sign in within the browser first; the update dialog opens afterwards',
      slashGroup: 'SkillPie market',
      quickNeedLogin: 'Sign in on the "Plugins → SkillPie" tab first',
      quickPayInTab: 'Not enough points: top up or upgrade membership on the "Plugins → SkillPie" tab, then unlock',
      quickInstalledDone: 'Installed. Find it under "Plugins → SkillPie → Installed"',
    }

    /** 宿主 locale 的 bind(NS):按当前语言取模板并插值 {name}。apply 时绑定。 */
    let T = (key, params) => (params ? `${key} ${JSON.stringify(params)}` : key)

    // ── 小工具 ─────────────────────────────────────────────────────────────
    const cap = (value) => value.charAt(0).toUpperCase() + value.slice(1)
    // 价格 = 积分数(站点 price 字段本身就是积分,官网也直接按积分显示;1 元 = 10 积分)
    const PRICE = (points) => (Number(points) > 0 ? String(Math.trunc(Number(points))) : '')
    // 下载量、结果数按千分位显示(技能市场里的量级都不大,「1,234 次」比「1.2K 次」直观)
    const count = (() => {
      try { return new Intl.NumberFormat(undefined).format } catch { return (v) => String(v) }
    })()
    const DATE = (ms) => {
      const value = Number(ms)
      if (!Number.isFinite(value) || value <= 0) return ''
      try { return new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) } catch { return '' }
    }
    const SIZE = (bytes) => {
      const value = Number(bytes)
      if (!Number.isFinite(value) || value <= 0) return ''
      if (value < 1024) return `${value} B`
      if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
      return `${(value / 1024 / 1024).toFixed(1)} MB`
    }
    const authorOf = (skill) => skill?.ownerDisplayName || skill?.author || ''
    const strOf = (value) => (value == null ? '' : String(value))
    /** 分类计数:1000 以上写成 16.6k 这种形式,1000 以下原样;没有计数返回空串。 */
    const kCount = (value) => {
      const n = Number(value)
      if (!Number.isFinite(n) || n <= 0) return ''
      if (n >= 1e6) return compactStat(n)
      return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n)
    }
    /** 翻页追加:同一技能可能出现在相邻两页(排序按热度时会有移动),按 normalizedName 去重。 */
    function appendUnique(items, incoming) {
      const seen = new Set(items.map((item) => item.normalizedName))
      return [...items, ...(Array.isArray(incoming) ? incoming : []).filter((item) => item && !seen.has(item.normalizedName) && seen.add(item.normalizedName))]
    }
    /** 卡片上的下载/点赞数:9.4k、4.2M 这种紧凑写法(一位小数,.0 省略),1000 以下原样。 */
    function compactStat(value) {
      const n = Math.max(0, Math.trunc(Number(value) || 0))
      const trim = (x) => x.toFixed(1).replace(/\.0$/, '')
      if (n < 1000) return String(n)
      if (n < 1e6) return `${trim(n / 1000)}k`
      if (n < 1e9) return `${trim(n / 1e6)}M`
      return `${trim(n / 1e9)}B`
    }

    function readFlow() {
      try {
        const raw = sessionStorage.getItem(STORAGE_FLOW)
        const value = raw ? JSON.parse(raw) : null
        if (!value || typeof value !== 'object') return null
        if (value.type === 'pair' && typeof value.code === 'string') return value
        if (value.type === 'pay' && typeof value.orderNo === 'string' && typeof value.mode === 'string') return value
      } catch { /* 隐私模式等情况 */ }
      return null
    }
    function writeFlow(value) {
      try {
        if (value) sessionStorage.setItem(STORAGE_FLOW, JSON.stringify(value))
        else sessionStorage.removeItem(STORAGE_FLOW)
      } catch { /* 存不了就不持久,本次挂载内照常工作 */ }
    }

    /** 已安装名单的 60s 缓存:斜杠候选要剔除已安装技能(它们已经在宿主「技能」组里)。 */
    let installedNamesPromise = null
    let installedNamesAt = 0
    function installedNames() {
      if (!installedNamesPromise || Date.now() - installedNamesAt > 60_000) {
        installedNamesAt = Date.now()
        installedNamesPromise = api('installed')
          .then((data) => (Array.isArray(data.skills) ? data.skills : []).map((skill) => skill.normalizedName).filter(Boolean))
          .catch(() => [])
      }
      return installedNamesPromise
    }

    /* ── 斜杠菜单 → 全局详情弹窗(shell.overlay)────────────────────────────
       菜单在对话页,插件 tab 的界面不在挂载状态,弹窗必须挂全局槽。
       目标技能放工厂闭包(overlayTarget),弹窗组件只订阅;同一时刻最多一个。 */
    let overlayTarget = null
    let starGuideOpen = false
    let starPromptSeenMemory = false
    let starGuideTimer = null
    const overlayListeners = new Set()
    const notifyOverlay = () => { for (const listener of [...overlayListeners]) { try { listener() } catch { /* 一个坏了不拖累别人 */ } } }
    const openSkillOverlay = (skill) => { overlayTarget = skill; notifyOverlay() }
    const closeSkillOverlay = () => { overlayTarget = null; notifyOverlay() }
    // Star 引导也走全局浮层:主面板和斜杠快捷弹窗里的安装都能弹出来
    const starPromptSeen = () => {
      if (starPromptSeenMemory) return true
      try { return localStorage.getItem(STORAGE_STAR_SEEN) === '1' } catch { return false }
    }
    const openStarGuide = () => {
      if (starGuideTimer) { clearTimeout(starGuideTimer); starGuideTimer = null }
      starPromptSeenMemory = true
      try { localStorage.setItem(STORAGE_STAR_SEEN, '1') } catch { /* 存不了就只记本次页面 */ }
      starGuideOpen = true
      notifyOverlay()
    }
    const closeStarGuide = () => { starGuideOpen = false; notifyOverlay() }
    // 安装前已有至少 1 个技能(不是首次安装)且没自动弹过 → 延迟 2 秒弹一次 Star 引导(先让用户看到安装成功)
    const STAR_GUIDE_DELAY_MS = 2000
    const maybeAutoOpenStarGuide = (result, installedCountBefore) => {
      if (result?.status !== 'installed' || installedCountBefore < 1 || starPromptSeen()) return
      if (starGuideTimer) clearTimeout(starGuideTimer)
      starGuideTimer = setTimeout(() => {
        starGuideTimer = null
        if (starPromptSeen() || starGuideOpen) return
        openStarGuide()
      }, STAR_GUIDE_DELAY_MS)
    }

    /** 调宿主 API:失败统一抛带 code 的 Error(NETWORK / UNAUTHORIZED / NEED_PURCHASE / DOWNLOAD_LIMITED …)。 */
    async function api(action, payload = {}, signal) {
      let response
      try {
        response = await fetch(ROUTE, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            action,
            ...payload,
          }),
          signal,
        })
      } catch (error) {
        if (error?.name === 'AbortError') throw error
        const failure = new Error('network')
        failure.code = 'NETWORK'
        throw failure
      }
      let data = null
      try { data = await response.json() } catch { data = null }
      if (!response.ok || !data || typeof data !== 'object') {
        const failure = new Error(data?.error || `HTTP ${response.status}`)
        failure.code = data?.code || 'NETWORK'
        throw failure
      }
      if (!data.ok) {
        const failure = new Error(data.error || 'request failed')
        failure.code = data.code || 'INTERNAL'
        if (typeof data.balance === 'number') failure.balance = data.balance
        throw failure
      }
      return data
    }

    // ── 样式(只用主题 token)────────────────────────────────────────────────
    const STYLES = `
/* 面板外壳:页头(标题 + 账户区)固定一行,正文自己滚动(main 槽给的是整块内容区,宿主不代滚) */
.dsh-skillhub-page{height:100%;min-height:0;display:flex;flex-direction:column;box-sizing:border-box}
.dsh-skillhub-head{display:flex;align-items:center;gap:10px;padding:14px 20px 12px;border-bottom:1px solid var(--dsw-alias-border-l1);flex:0 0 auto}
[data-sidebar-drawer] .dsh-skillhub-head{padding-inline-start:max(20px, var(--dsh-frame-leading-clearance, 0px))}
.dsh-skillhub-head-mark{display:inline-flex;flex:none;color:var(--dsw-alias-state-business-primary)}
.dsh-skillhub-head-title{font-size:15px;line-height:20px;font-weight:600;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-skillhub-head-subtitle{font-size:12px;line-height:20px;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.dsh-skillhub-body{flex:1 1 auto;min-height:0;overflow:auto;padding:16px 20px 20px;display:flex;flex-direction:column}
.dsh-skillhub-body--fill{overflow:hidden}
.dsh-skillhub--fill{flex:1 1 auto;min-height:0;height:100%;display:flex;flex-direction:column}
.dsh-skillhub--fill>.dsh-skillhub-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;display:flex;flex-direction:column}
.dsh-skillhub{display:flex;flex-direction:column;gap:16px;min-width:0;container-type:inline-size}
.dsh-skillhub-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.dsh-skillhub-searchbox{position:relative;flex:1 1 220px;min-width:0;display:flex;align-items:center}
.dsh-skillhub-searchbox>svg{position:absolute;left:10px;pointer-events:none;color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-search{flex:1;min-width:0;height:32px;box-sizing:border-box;padding:0 12px 0 32px;border-radius:var(--dsw-radius-sm);border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;outline:none}
.dsh-skillhub-search::placeholder{color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-search:focus{border-color:var(--dsw-alias-state-business-primary)}
.dsh-skillhub-selectbox{position:relative;display:inline-flex;align-items:center;flex:none;max-width:100%}
.dsh-skillhub-selectbox>.dsh-skillhub-select-chevron{position:absolute;right:9px;pointer-events:none;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-select{height:28px;max-width:100%;box-sizing:border-box;padding:0 28px 0 10px;border-radius:var(--dsw-radius-sm);border:1px solid transparent;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;outline:none;cursor:pointer;appearance:none;-webkit-appearance:none}
.dsh-skillhub-select:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dsh-skillhub-select:focus-visible{border-color:var(--dsw-alias-state-business-primary)}
.dsh-skillhub-segment{display:inline-flex;padding:2px;border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-interactive-bg-hover)}
.dsh-skillhub-pill{height:24px;padding:0 10px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:24px;cursor:pointer}
.dsh-skillhub-pill:hover{color:var(--dsw-alias-label-primary)}
.dsh-skillhub-pill[aria-pressed="true"]{background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary)}
/* 表单里的分段标签(定价「免费技能 / 付费技能」):两段等宽、文字居中,选中段浮起;宽度随文字,放进行里靠左 */
.dsh-skillhub-segtabs{display:flex;padding:2px;border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-interactive-bg-hover)}
.dsh-skillhub-segtab{flex:1 0 auto;height:28px;padding:0 14px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;line-height:28px;text-align:center;white-space:nowrap;cursor:pointer}
.dsh-skillhub-segtab:hover{color:var(--dsw-alias-label-primary)}
.dsh-skillhub-segtab[aria-selected="true"]{background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);font-weight:500}
.dsh-skillhub-segtab:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}
/* 分类平铺在工具条下一行:照宿主 Pill 的观感(圆角胶囊,选中态描边) */
.dsh-skillhub-categories{display:flex;align-items:center;gap:0;margin-top:-8px;min-width:0}
.dsh-skillhub-chip-all{flex:none}
.dsh-skillhub-chip-count{font-family:-apple-system,BlinkMacSystemFont,"Helvetica Neue",Helvetica,Arial,sans-serif}
/* 其余分类的横向滚动条:不换行,宽度不够时滑动;两侧留一点内边距,选中态的描边/悬停底色不被裁掉 */
.dsh-skillhub-category-scroll{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:0;overflow-x:auto;overflow-y:hidden;padding:2px;margin:-2px;scrollbar-width:none;overscroll-behavior-x:contain}
.dsh-skillhub-category-scroll::-webkit-scrollbar{display:none}
.dsh-skillhub-categories-end{margin-left:auto;display:flex;align-items:center;flex:none}
.dsh-skillhub-chip{display:inline-flex;align-items:center;gap:4px;flex:none;height:24px;padding:0 8px;white-space:nowrap;border:0;border-radius:999px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:18px;cursor:pointer}
.dsh-skillhub-chip:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dsh-skillhub-chip[aria-pressed="true"]{background:var(--dsw-alias-button-ghost-active-fill,var(--dsw-alias-interactive-bg-hover));color:var(--dsw-alias-label-primary);box-shadow:inset 0 0 0 1px var(--dsw-alias-button-ghost-active-border,transparent)}
.dsh-skillhub-button{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:30px;padding:0 12px;border-radius:var(--dsw-radius-sm);border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;cursor:pointer;white-space:nowrap}
.dsh-skillhub-button:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dsh-skillhub-button:disabled{opacity:.55;cursor:default}
.dsh-skillhub-button-primary{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary-foreground)}
.dsh-skillhub-button-primary:hover{background:var(--dsw-alias-brand-primary);opacity:.9}
.dsh-skillhub-button-sm{height:26px;padding:0 10px;font-size:12px}
.dsh-skillhub-button-icon{width:30px;padding:0}
.dsh-skillhub-button-icon.dsh-skillhub-button-sm{width:26px}
/* 「我的发布」是开关按钮:打开时品牌色描边 + 文字,与右边实心的「发布技能」区分开 */
.dsh-skillhub-button[aria-pressed="true"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);font-weight:500}
.dsh-skillhub-spacer{flex:1 1 auto}
/* 账户区(「会员」「积分」「头像昵称」)放面板页头的右端(页头是 flex 行,margin-left:auto 靠右) */
.dsh-skillhub-account-bar{display:flex;align-items:center;gap:8px;min-width:0;margin-left:auto}
/* 账户区是两个各自带框的胶囊(「会员」「积分」一个框,头像昵称一个框),外层只是个不带框的行内容器 */
.dsh-skillhub-account{position:relative;display:inline-flex;align-items:center;gap:8px;max-width:100%}
.dsh-skillhub-account-trigger{display:inline-flex;align-items:center;gap:8px;max-width:100%;height:28px;padding:0 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:transparent;color:var(--dsw-alias-label-primary);font-size:12px;cursor:pointer}
.dsh-skillhub-account-trigger:hover,.dsh-skillhub-account-trigger[aria-expanded="true"]{background:var(--dsw-alias-interactive-bg-hover)}
.dsh-skillhub-avatar{width:20px;height:20px;flex:none;border-radius:50%;object-fit:cover}
.dsh-skillhub-account-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-skillhub-account-chevron{flex:none;color:var(--dsw-alias-label-secondary);transition:transform .12s}
.dsh-skillhub-account-trigger[aria-expanded="true"] .dsh-skillhub-account-chevron{transform:rotate(180deg)}
/* 「会员」「积分」入口:照官网头部的两个胶囊(会员 = 琥珀色,积分 = 数字加粗)。琥珀取主题的 warn 系(浅色主题下
   是暖橙/淡杏底,深色主题自动跟随),与官网的会员色观感接近;数字部分用主文字色,不用主题强调色 */
.dsh-skillhub-wallet{display:inline-flex;align-items:center;gap:2px;flex:none;padding:2px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px}
.dsh-skillhub-wallet-btn{display:inline-flex;align-items:center;gap:4px;height:22px;padding:0 7px;border:1px solid var(--dsw-alias-state-warn-label);border-radius:999px;background:var(--dsw-alias-state-warn-tertiary);color:var(--dsw-alias-state-warn-label);cursor:pointer;font:inherit;font-size:12px;line-height:1;transition:background .2s ease}
.dsh-skillhub-wallet-btn:hover{background:var(--dsw-alias-state-warn-secondary)}
/* 会员按钮高光掠过:周期性从左到右扫一道高光,深色主题改用亮琥珀;减少动态偏好下不播 */
.dsh-skillhub-wallet-btn--member{position:relative;overflow:hidden;background:var(--dsw-alias-state-warn-primary);border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-static-neutral-00)}
.dsh-skillhub-wallet-btn--member:hover{background:var(--dsw-alias-state-warn-label);border-color:var(--dsw-alias-state-warn-label)}
.dsh-skillhub-wallet-btn--member::after{content:'';position:absolute;top:0;bottom:0;left:0;width:45%;pointer-events:none;background:linear-gradient(110deg,transparent 0%,color-mix(in srgb,var(--dsw-static-neutral-00) 75%,transparent) 50%,transparent 100%);transform:translateX(-140%) skewX(-20deg);animation:dsh-skillhub-wallet-sheen 4s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.dsh-skillhub-wallet-btn--member::after,.dsh-skillhub-member-buy::after{animation:none;display:none}}
@keyframes dsh-skillhub-wallet-sheen{0%,55%{transform:translateX(-140%) skewX(-20deg)}85%,100%{transform:translateX(320%) skewX(-20deg)}}
.dsh-skillhub-wallet-btn--points{border:0;background:transparent;color:var(--dsw-alias-label-primary);font-weight:600;cursor:default}
.dsh-skillhub-wallet-btn--points.dsh-skillhub-wallet-btn--live{cursor:pointer;transition:background .2s ease}
@media (hover:hover){.dsh-skillhub-wallet-btn--points.dsh-skillhub-wallet-btn--live:hover{background:var(--dsw-alias-interactive-bg-hover)}}
.dsh-skillhub-wallet-icon{flex:none}
/* 「签到领积分」:照官网头部签到按钮(绿色日历图标 + 白底细绿边胶囊;外框与钱包胶囊一样高 28px) */
.dsh-skillhub-signin-btn{display:inline-flex;align-items:center;gap:4px;flex:none;height:28px;padding:0 10px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-success-primary) 30%,transparent);border-radius:999px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-state-success-primary);cursor:pointer;font:inherit;font-size:12px;line-height:1;transition:background .2s ease}
@media (hover:hover){.dsh-skillhub-signin-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}}
.dsh-skillhub-signin-btn:disabled{cursor:default;opacity:.7}
.dsh-skillhub-signin-icon{flex:none}
/* GitHub Star 入口:放在签到按钮左边,点击先在插件内展示引导,不直接跳转 */
.dsh-skillhub-star-btn{display:inline-flex;align-items:center;gap:4px;flex:none;height:28px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);cursor:pointer;font:inherit;font-size:12px;line-height:1;transition:background .2s ease}
@media (hover:hover){.dsh-skillhub-star-btn:hover{background:var(--dsw-alias-interactive-bg-hover)}}
.dsh-skillhub-star-btn-icon{flex:none}
.dsh-skillhub-star-close{position:absolute;top:16px;right:16px;z-index:1;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;padding:0;border:0;border-radius:50%;background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary);font:inherit;font-size:16px;line-height:1;cursor:pointer}
.dsh-skillhub-star-close:hover{background:var(--dsw-alias-interactive-bg-active)}
.dsh-skillhub-star-dialog{position:relative;width:min(440px,100%)}
.dsh-skillhub-star-dialog .dsh-skillhub-dialog-head{padding-right:56px}
.dsh-skillhub-star-lead{display:flex;align-items:flex-start;gap:12px;font-size:14px;line-height:22px;color:var(--dsw-alias-label-primary)}
.dsh-skillhub-star-badge{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;flex:none;border-radius:12px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.dsh-skillhub-star-steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-star-step{display:flex;align-items:flex-start;gap:8px}
.dsh-skillhub-star-num{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;flex:none;border-radius:50%;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-size:12px;font-weight:600;line-height:1}
.dsh-skillhub-star-note{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-star-go{text-decoration:none}
/* 充值 / 会员弹窗:档位卡(三列网格,窄屏单列)+ 付款页(二维码居中,金额与状态在右侧) */
.dsh-skillhub-tiers{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
@media (max-width:640px){.dsh-skillhub-tiers{grid-template-columns:1fr}}
.dsh-skillhub-tier{position:relative;display:flex;flex-direction:column;gap:6px;box-sizing:border-box;min-width:0;padding:12px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md,12px);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer;transition:border-color .15s,background .15s}
.dsh-skillhub-tier:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.dsh-skillhub-tier--active,.dsh-skillhub-tier--active:hover:not(:disabled){border-color:var(--dsw-alias-state-business-primary);background:var(--dsw-alias-state-business-tertiary)}
.dsh-skillhub-tier:disabled{cursor:not-allowed;opacity:.6}
.dsh-skillhub-tier-badge{position:absolute;top:-9px;right:10px;padding:1px 8px;border-radius:999px;background:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-brand-primary-invert);font-size:11px;line-height:16px}
.dsh-skillhub-tier-name{font-size:16px;line-height:22px;font-weight:600}
.dsh-skillhub-tier-name>small{margin-left:2px;font-size:12px;font-weight:400;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-tier-priceline{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.dsh-skillhub-tier-price{font-size:20px;line-height:26px;font-weight:600}
.dsh-skillhub-tier-price>small{margin-left:2px;font-size:12px;font-weight:400;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-tier-original{font-size:12px;font-weight:400;color:var(--dsw-alias-label-tertiary);text-decoration:line-through}
.dsh-skillhub-tier-limited{margin-left:6px;padding:1px 6px;border-radius:8px;background:var(--dsw-alias-state-error-tertiary);color:var(--dsw-alias-state-error-primary);font-size:11px;line-height:16px;font-weight:600}
.dsh-skillhub-tier-benefits{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-tier-action{margin-top:auto;font-size:12px;line-height:18px;color:var(--dsw-alias-state-business-primary);font-weight:500}
.dsh-skillhub-tier-action--disabled{color:var(--dsw-alias-label-tertiary)}
/* 开通会员弹窗:照官网高级会员弹窗 —— 560px 白卡、居中标题(「高级」琥珀色)、普通会员灰卡、
 * 每档一张横向权益卡(左权益、右原价/限时价/开通按钮,选中档描边+淡底)、底部红色倒计时 */
.dsh-skillhub-dialog.dsh-skillhub-dialog--member{width:min(560px,100%);border-radius:16px}
.dsh-skillhub-member-close,.dsh-skillhub-recharge-close{position:absolute;top:16px;right:16px;z-index:1;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;padding:0;border:0;border-radius:50%;background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary);font:inherit;font-size:16px;line-height:1;cursor:pointer}
.dsh-skillhub-member-close:hover,.dsh-skillhub-recharge-close:hover{background:var(--dsw-alias-interactive-bg-active)}
.dsh-skillhub-dialog-body.dsh-skillhub-member-body{gap:0;padding:24px;overflow-y:auto}
.dsh-skillhub-member-title{margin:0 0 8px;font-size:22px;line-height:30px;font-weight:700;text-align:center;color:var(--dsw-alias-label-primary)}
.dsh-skillhub-member-title-lead{color:var(--dsw-alias-state-warn-primary)}
.dsh-skillhub-member-subtitle{margin:0 0 12px;font-size:13px;line-height:20px;text-align:center;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-member-usage{margin:-8px 0 16px;font-size:12px;line-height:18px;text-align:center;color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-member-usage--full{color:var(--dsw-alias-state-error-primary)}
.dsh-skillhub-member-current{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 16px;padding:10px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-2);font-size:13px;line-height:20px}
.dsh-skillhub-member-current-name{display:inline-flex;align-items:center;gap:6px;font-weight:600}
.dsh-skillhub-member-current-date{color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-member-expired{color:var(--dsw-alias-state-error-primary)}
.dsh-skillhub-member-list{display:flex;flex-direction:column;gap:12px;margin-bottom:16px}
.dsh-skillhub-member-card{display:flex;align-items:center;gap:12px;box-sizing:border-box;padding:14px 16px;border:2px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-base);cursor:pointer;transition:border-color .2s,background .2s}
.dsh-skillhub-member-card:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}
.dsh-skillhub-member-card--active{border-color:var(--dsh-skillhub-tier-color,var(--dsw-alias-border-l2));background:var(--dsh-skillhub-tier-bg,transparent)}
.dsh-skillhub-member-card--normal{margin-bottom:12px;padding:12px 16px;background:var(--dsw-alias-bg-layer-2);cursor:default}
.dsh-skillhub-member-card-main{flex:1;min-width:0}
.dsh-skillhub-member-card-head{display:flex;align-items:center;gap:8px}
.dsh-skillhub-member-crown-wrap{display:inline-flex;flex:none;color:var(--dsh-skillhub-tier-color,var(--dsw-alias-label-tertiary))}
.dsh-skillhub-member-card-name{font-size:15px;line-height:22px;font-weight:700;color:var(--dsh-skillhub-tier-color,var(--dsw-alias-label-secondary))}
.dsh-skillhub-member-card--normal .dsh-skillhub-member-card-name{color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-member-current-badge{flex:none;padding:1px 6px;border-radius:8px;background:var(--dsh-skillhub-tier-color,var(--dsw-alias-label-tertiary));color:var(--dsw-alias-label-primary-foreground);font-size:11px;line-height:16px}
.dsh-skillhub-member-benefit{display:flex;align-items:center;gap:4px;margin-top:2px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-member-benefit--off{color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-member-check{flex:none;color:var(--dsw-alias-state-success-primary)}
.dsh-skillhub-member-cross{flex:none;color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-member-card-side{display:flex;flex:none;flex-direction:column;align-items:flex-end;gap:2px;text-align:right}
.dsh-skillhub-member-free{font-size:16px;line-height:24px;font-weight:700;color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-member-original{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-member-original s{text-decoration:line-through}
.dsh-skillhub-member-price-line{display:flex;align-items:center;justify-content:flex-end;gap:6px}
.dsh-skillhub-member-limited{padding:1px 6px;border-radius:8px;background:var(--dsw-alias-state-error-tertiary);color:var(--dsw-alias-state-error-primary);font-size:11px;line-height:16px;font-weight:600}
.dsh-skillhub-member-price{font-size:18px;line-height:24px;font-weight:700;color:var(--dsw-alias-label-primary)}
.dsh-skillhub-member-price>small{font-size:12px;font-weight:400;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-member-buy{position:relative;overflow:hidden;margin-top:6px;padding:6px 14px;border:0;border-radius:8px;background:var(--dsh-skillhub-tier-fill,var(--dsw-alias-brand-primary));color:var(--dsw-alias-label-primary-foreground);font:inherit;font-size:13px;line-height:18px;font-weight:600;cursor:pointer;white-space:nowrap}
.dsh-skillhub-member-buy::after{content:'';position:absolute;top:0;bottom:0;left:0;width:45%;pointer-events:none;background:linear-gradient(110deg,transparent 0%,color-mix(in srgb,var(--dsw-static-neutral-00) 75%,transparent) 50%,transparent 100%);transform:translateX(-140%) skewX(-20deg);animation:dsh-skillhub-wallet-sheen 4s ease-in-out infinite}
.dsh-skillhub-member-buy:hover:not(:disabled){opacity:.9}
.dsh-skillhub-member-buy:disabled{cursor:not-allowed;opacity:.55}
.dsh-skillhub-pay-limit{margin:0 0 12px;padding:8px 12px;border-radius:8px;background:var(--dsw-alias-state-warn-tertiary);color:var(--dsw-alias-state-warn-label);font-size:12px;line-height:18px;text-align:center;font-weight:600}
.dsh-skillhub-member-countdown{margin-bottom:2px;font-size:13px;line-height:20px;font-weight:600;text-align:center;color:var(--dsw-alias-state-error-primary)}
.dsh-skillhub-member-tier--normal{--dsh-skillhub-tier-color:var(--dsw-alias-label-tertiary);--dsh-skillhub-tier-bg:transparent;--dsh-skillhub-tier-fill:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-member-tier--gold{--dsh-skillhub-tier-color:var(--dsw-alias-state-warn-label);--dsh-skillhub-tier-bg:var(--dsw-alias-state-warn-tertiary);--dsh-skillhub-tier-fill:var(--dsw-alias-state-warn-label)}
.dsh-skillhub-member-tier--platinum{--dsh-skillhub-tier-color:var(--dsw-alias-label-secondary);--dsh-skillhub-tier-bg:color-mix(in srgb,var(--dsw-alias-label-secondary) 12%,transparent);--dsh-skillhub-tier-fill:var(--dsw-alias-label-secondary)}
.dsh-skillhub-member-tier--diamond{--dsh-skillhub-tier-color:var(--dsw-alias-state-business-primary);--dsh-skillhub-tier-bg:var(--dsw-alias-state-business-tertiary);--dsh-skillhub-tier-fill:var(--dsw-alias-state-business-primary)}
@media (max-width:480px){.dsh-skillhub-member-card{flex-wrap:wrap}.dsh-skillhub-member-card-side{margin-left:auto}}

/* 积分充值弹窗:照官网充值弹窗(不要「派点付」)—— 550px、居中标题「积分」琥珀色、当前积分渐变胶囊、
 * 3 列档位卡(赠积分橙标/角标红标/选中蓝框打勾/底部性价比进度条)、应付金额与「获得 N 积分」支付卡、底部三项保障 */
.dsh-skillhub-dialog.dsh-skillhub-dialog--recharge{width:min(550px,100%);border-radius:16px;background:linear-gradient(180deg,var(--dsw-alias-bg-layer-2),var(--dsw-alias-bg-overlay))}
.dsh-skillhub-dialog-body.dsh-skillhub-recharge-body{gap:0;padding:24px 24px 18px;overflow-y:auto}
.dsh-skillhub-recharge-title{margin:0 0 16px;font-size:24px;line-height:32px;font-weight:700;text-align:center;color:var(--dsw-alias-label-primary)}
.dsh-skillhub-recharge-title-lead{color:var(--dsw-alias-state-warn-primary)}
.dsh-skillhub-recharge-balance{display:flex;align-items:center;justify-content:center;gap:8px;width:fit-content;margin:0 auto 20px;padding:8px 16px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-success-primary) 28%,transparent);border-radius:20px;background:linear-gradient(135deg,color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,transparent),color-mix(in srgb,var(--dsw-alias-state-business-primary) 12%,transparent))}
.dsh-skillhub-recharge-balance-label{font-size:14px;line-height:20px;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-recharge-balance-value{font-size:20px;line-height:26px;font-weight:700;color:var(--dsw-alias-state-warn-primary);font-variant-numeric:tabular-nums}
.dsh-skillhub-recharge-point-icon{display:inline-flex;align-items:center;justify-content:center;flex:none}
.dsh-skillhub-recharge-point-icon>svg{width:100%;height:100%}
.dsh-skillhub-recharge-point-icon--lg{width:24px;height:24px}
.dsh-skillhub-recharge-point-icon--md{width:24px;height:24px}
.dsh-skillhub-recharge-point-icon--sm{width:16px;height:16px}
.dsh-skillhub-recharge-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:20px}
.dsh-skillhub-recharge-pkg{position:relative;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;padding:32px 12px 20px;border:2px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-base);cursor:pointer;transition:border-color .2s,background .2s,box-shadow .2s;outline:none;overflow:hidden}
.dsh-skillhub-recharge-pkg:hover{border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 55%,var(--dsw-alias-border-l2))}
.dsh-skillhub-recharge-pkg:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}
.dsh-skillhub-recharge-pkg--selected{border-color:var(--dsw-alias-state-business-primary);background:linear-gradient(135deg,color-mix(in srgb,var(--dsw-alias-state-business-primary) 10%,var(--dsw-alias-bg-base)),var(--dsw-alias-bg-base));box-shadow:0 4px 14px color-mix(in srgb,var(--dsw-alias-state-business-primary) 16%,transparent)}
.dsh-skillhub-recharge-pkg-badge{position:absolute;top:8px;padding:1px 7px;border-radius:8px;color:white;font-size:11px;line-height:16px;font-weight:600;white-space:nowrap}
.dsh-skillhub-recharge-pkg-badge--bonus{left:8px;background:linear-gradient(135deg,var(--dsw-alias-state-warn-label),var(--dsw-alias-state-warn-primary))}
.dsh-skillhub-recharge-pkg-badge--badge{right:8px;background:linear-gradient(135deg,var(--dsw-alias-state-error-primary),color-mix(in srgb,var(--dsw-alias-state-error-primary) 78%,black))}
.dsh-skillhub-recharge-pkg-check{position:absolute;top:8px;right:8px;z-index:1;display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:var(--dsw-alias-state-business-primary);color:white}
.dsh-skillhub-recharge-pkg-check>svg{width:12px;height:12px;color:white}
.dsh-skillhub-recharge-pkg-points{display:inline-flex;align-items:center;gap:4px;font-size:22px;line-height:28px;font-weight:700;color:var(--dsw-alias-state-warn-primary);font-variant-numeric:tabular-nums}
.dsh-skillhub-recharge-pkg-price{margin-top:4px;font-size:16px;line-height:22px;font-weight:600;color:var(--dsw-alias-label-primary)}
.dsh-skillhub-recharge-pkg-bar{position:relative;display:block;width:100%;height:6px;margin-top:14px;border-radius:3px;background:var(--dsw-alias-interactive-bg-hover);overflow:hidden}
.dsh-skillhub-recharge-pkg-bar-fill{display:block;height:100%;border-radius:3px;background:linear-gradient(90deg,var(--dsw-alias-state-success-primary),var(--dsw-alias-state-business-primary))}
.dsh-skillhub-recharge-paycard{box-sizing:border-box;padding:14px 18px 12px;border:2px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-base)}
.dsh-skillhub-recharge-due-row{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:10px}
.dsh-skillhub-recharge-due-label{font-size:13px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-recharge-due{margin-top:2px;font-size:32px;line-height:38px;font-weight:700;color:var(--dsw-alias-state-error-primary);font-variant-numeric:tabular-nums}
.dsh-skillhub-recharge-due>span{margin-right:2px;font-size:18px;font-weight:600}
.dsh-skillhub-recharge-gain-wrap{display:flex;flex-direction:column;align-items:flex-end;gap:4px;padding-top:2px}
.dsh-skillhub-recharge-gain{display:inline-flex;align-items:center;gap:4px;padding:5px 10px;border-radius:8px;background:var(--dsw-alias-state-business-tertiary);color:var(--dsw-alias-state-business-primary);font-size:13px;line-height:18px;font-weight:600;white-space:nowrap}
.dsh-skillhub-recharge-bonus-note{font-size:12px;line-height:17px;color:var(--dsw-alias-state-warn-label)}
.dsh-skillhub-recharge-pay-btn{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;padding:12px 20px;border:0;border-radius:10px;background:linear-gradient(135deg,color-mix(in srgb,var(--dsw-alias-state-business-primary) 82%,white),var(--dsw-alias-state-business-primary));color:white;font:inherit;font-size:16px;line-height:22px;font-weight:700;cursor:pointer;box-shadow:0 4px 12px color-mix(in srgb,var(--dsw-alias-state-business-primary) 28%,transparent)}
.dsh-skillhub-recharge-pay-btn:hover:not(:disabled){filter:brightness(1.06)}
.dsh-skillhub-recharge-pay-btn:disabled{cursor:not-allowed;opacity:.6}
.dsh-skillhub-recharge-auto{display:flex;align-items:center;justify-content:center;gap:5px;margin-top:10px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-recharge-info-icon{flex:none}
.dsh-skillhub-recharge-assurance{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px 24px;margin-top:16px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-recharge-assurance-item{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.dsh-skillhub-recharge-assurance-icon{flex:none;color:var(--dsw-alias-state-business-primary)}
.dsh-skillhub-recharge-loading{display:flex;align-items:center;justify-content:center;gap:8px;margin:24px 0;text-align:center}
@media (max-width:480px){.dsh-skillhub-recharge-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
/* 付款页照官网 pay 页的版式:单列居中 —— 标题 → 大号金额 → 二维码白卡片 → 扫码提示 → 状态;
 * 订单号/有效期收成一行小字,操作只留「暂不支付(保留订单)」与次要的「取消订单」 */
.dsh-skillhub-pay{display:flex;gap:24px;align-items:stretch}
@media (max-width:560px){.dsh-skillhub-pay{flex-direction:column;align-items:center}}
/* 右栏照官网 pay 页的层级:标题 → 大号金额 → 说明 → 状态 → 操作;文字居左(用户反馈居中不好看),整栏垂直居中于左栏二维码 */
.dsh-skillhub-pay-meta{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:0;flex:1;min-width:0;text-align:left;padding:0 8px}
.dsh-skillhub-pay-amount{font-size:32px;line-height:40px;font-weight:600;letter-spacing:-.01em;margin:2px 0 2px}
.dsh-skillhub-pay-gain{margin:0 0 16px;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary)}
/* 网关给的是 SVG(viewBox 0 0 132 132 = 33 个模块 × 4 单位,**不带静区**):显示尺寸取 33 的整数倍,模块才落在整像素上;
 * 静区由白卡片的 padding 提供(官网 .qr 220 = 16 边 + 188 图,这里 16 + 198,每模块 6px) */
.dsh-skillhub-pay-qr{flex:none;box-sizing:border-box;padding:16px;display:flex;align-items:center;justify-content:center;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-lg,12px);box-shadow:0 6px 24px rgba(31,35,41,.06)}
.dsh-skillhub-pay-qr-img{display:block;width:198px;height:198px;image-rendering:crisp-edges}
.dsh-skillhub-pay-qr-fallback{width:198px;padding:12px;box-sizing:border-box;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);text-align:center}
.dsh-skillhub-pay-scan{margin:0 0 2px;font-size:16px;line-height:24px;font-weight:600}
.dsh-skillhub-pay-status{display:flex;align-items:center;justify-content:flex-start;gap:6px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-pay-order{margin-top:10px;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary);word-break:break-all}
.dsh-skillhub-pay-actions{display:flex;flex-wrap:wrap;justify-content:flex-start;gap:8px;margin-top:12px}
.dsh-skillhub-pay-actions .dsh-skillhub-button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);height:28px;padding:0 10px}
.dsh-skillhub-pay-actions .dsh-skillhub-button:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
/* 下拉菜单照宿主 Menu 的观感:半透明面 + 毛玻璃 + 发丝描边投影(深色主题描边用 l3) */
.dsh-skillhub-menu{position:absolute;top:calc(100% + 6px);right:0;z-index:100;min-width:144px;padding:4px;display:flex;flex-direction:column;border:0;border-radius:var(--dsw-radius-lg);background:var(--dsw-menu-surface-fill,var(--dsw-alias-bg-overlay));backdrop-filter:var(--dsw-menu-backdrop-filter,none);--dsw-elevation-stroke-color:var(--dsw-alias-border-l1);box-shadow:var(--dsw-elevation-prominent,0 0 0 .5px var(--dsw-alias-border-l1),0 4px 16px rgba(0,0,0,.08))}
body[data-ds-dark-theme] .dsh-skillhub-menu{--dsw-elevation-stroke-color:var(--dsw-alias-border-l3)}
.dsh-skillhub-menu-item{display:flex;align-items:center;gap:6px;width:100%;min-height:34px;padding:6px 8px;border:0;border-radius:var(--dsw-radius-md);background:transparent;cursor:pointer;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary);text-align:left}
@media (hover:hover){.dsh-skillhub-menu-item:hover{background:var(--dsw-alias-interactive-bg-hover)}}
.dsh-skillhub-strip{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:0;padding:10px 12px;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-state-business-tertiary);font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-strip-warn{background:var(--dsw-alias-state-warn-tertiary)}
.dsh-skillhub-strip-error{background:var(--dsw-alias-state-error-secondary);color:var(--dsw-alias-state-error-primary)}
.dsh-skillhub-strip-success{background:var(--dsw-alias-state-success-tertiary);color:var(--dsw-alias-state-success-primary)}
.dsh-skillhub-strip-text{flex:1 1 240px;min-width:0;overflow-wrap:anywhere}
.dsh-skillhub-link{background:none;border:0;padding:0;color:var(--dsw-alias-state-business-primary);font:inherit;font-size:12px;text-decoration:none;cursor:pointer;white-space:nowrap}
.dsh-skillhub-link:hover{text-decoration:underline}
.dsh-skillhub-link-strong{font-weight:500}
/* 主列表两列卡片(与「最近收录」小卡同观感:描边 + 一层底色);窄栏单列 */
.dsh-skillhub-cards{box-sizing:border-box;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:0;padding:0;list-style:none}
@container (max-width:900px){.dsh-skillhub-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}
@container (max-width:640px){.dsh-skillhub-cards{grid-template-columns:1fr}}
.dsh-skillhub-card{position:relative;box-sizing:border-box;display:flex;flex-direction:column;align-items:stretch;gap:6px;min-width:0;margin:0;padding:12px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-bg-layer-1)}
.dsh-skillhub-card:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dsh-skillhub-card-main{display:flex;flex:1;flex-direction:column;gap:6px;min-width:0}
.dsh-skillhub-card-title{display:flex;align-items:center;gap:8px;min-width:0}
.dsh-skillhub-card-lead{display:flex;flex:1;flex-wrap:nowrap;align-items:center;gap:8px;min-width:0}
.dsh-skillhub-card-title>.dsh-skillhub-card-end{margin-top:0}
.dsh-skillhub-card-title>.dsh-skillhub-card-end .dsh-skillhub-tag{margin-top:0}
/* 名字拿标题行的剩余宽度(与已购标签、操作按钮同行),超长省略 */
.dsh-skillhub-card-name{min-width:0;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* 卡内所有文字单行省略(标题名、调用标签、作者名、简介两行),互不挤压、不换行 */
.dsh-skillhub-card-name{padding:0;border:0;background:none;font:inherit;font-size:14px;line-height:20px;font-weight:500;color:var(--dsw-alias-label-primary);cursor:pointer;text-align:left;overflow-wrap:anywhere}
.dsh-skillhub-card-name::after{content:'';position:absolute;inset:0;border-radius:var(--dsw-radius-xl)}
.dsh-skillhub-card-name:focus-visible{outline:none}
.dsh-skillhub-card-name:focus-visible::after{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}
.dsh-skillhub-desc{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-size:13px;line-height:18px;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}
/* 技能 / 插件 Segmented:与搜索框同高,放在搜索组件左边 */
.dsh-skillhub-source-switch{flex:none}
.dsh-skillhub-source-switch .dsh-skillhub-segtab{flex:0 0 auto;height:28px;line-height:28px;padding:0 12px;font-size:13px}
/* 插件卡:图标 + 标题,下一行包名;元信息与简介沿用技能卡样式 */
.dsh-skillhub-plugin-card .dsh-skillhub-card-lead{gap:8px}
.dsh-skillhub-plugin-icon{flex:none;width:22px;height:22px;border-radius:6px;object-fit:contain;background:var(--dsw-alias-bg-layer-2)}
.dsh-skillhub-plugin-icon-fallback{display:inline-flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2)}
.dsh-skillhub-plugin-icon-fallback>svg{width:14px;height:14px}
.dsh-skillhub-plugin-install{flex:none;height:24px;padding:0 9px;font-size:12px}
.dsh-skillhub-plugin-name{font-family:var(--dsw-font-mono,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* 插件 / 技能详情弹窗:统一 720 宽并限制最大高度,README 与 SKILL.md 跟着弹窗整体滚动 */
.dsh-skillhub-dialog.dsh-skillhub-plugin-dialog,.dsh-skillhub-dialog.dsh-skillhub-skill-dialog{--dsh-skillhub-detail-w:min(720px,calc(100vw - 48px));width:var(--dsh-skillhub-detail-w);max-height:min(calc(var(--dsh-skillhub-detail-w) * 4 / 3),calc(100vh - 48px))}
.dsh-skillhub-plugin-detail-icon{flex:none;width:32px;height:32px;border-radius:8px;object-fit:contain;background:var(--dsw-alias-bg-layer-2)}
.dsh-skillhub-plugin-detail-icon.dsh-skillhub-plugin-icon-fallback>svg{width:18px;height:18px}
.dsh-skillhub-dialog-head>.dsh-skillhub-tag{flex:none}
.dsh-skillhub-plugin-dialog .dsh-skillhub-dialog-body,.dsh-skillhub-skill-dialog .dsh-skillhub-dialog-body{gap:12px}
.dsh-skillhub-plugin-dialog .dsh-skillhub-doc{max-height:none;overflow:visible}
.dsh-skillhub-skill-dialog .dsh-skillhub-doc{max-height:none;overflow:visible}
.dsh-skillhub-plugin-screenshots{display:flex;flex-direction:column;gap:8px}
.dsh-skillhub-plugin-screenshots-title{margin:0;font-size:13px;font-weight:600;line-height:18px;color:var(--dsw-alias-label-primary)}
.dsh-skillhub-plugin-screenshot-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}
.dsh-skillhub-plugin-screenshot{display:block;width:100%;height:160px;object-fit:cover;object-position:top;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);cursor:pointer}
.dsh-skillhub-markdown{font-size:13px;line-height:21px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.dsh-skillhub-markdown>:first-child{margin-top:0}
.dsh-skillhub-markdown>:last-child{margin-bottom:0}
.dsh-skillhub-markdown-h1,.dsh-skillhub-markdown-h2,.dsh-skillhub-markdown-h3,.dsh-skillhub-markdown-h4,.dsh-skillhub-markdown-h5,.dsh-skillhub-markdown-h6{margin:16px 0 8px;color:var(--dsw-alias-label-primary);font-weight:600;line-height:1.35}
.dsh-skillhub-markdown-h1{font-size:20px;padding-bottom:6px;border-bottom:1px solid var(--dsw-alias-border-l2)}
.dsh-skillhub-markdown-h2{font-size:17px}
.dsh-skillhub-markdown-h3{font-size:15px}
.dsh-skillhub-markdown-h4,.dsh-skillhub-markdown-h5,.dsh-skillhub-markdown-h6{font-size:14px}
.dsh-skillhub-markdown-p{margin:8px 0;white-space:pre-wrap}
.dsh-skillhub-markdown-list{margin:8px 0;padding-left:20px;display:flex;flex-direction:column;gap:4px}
.dsh-skillhub-markdown-list li{padding-left:2px}
.dsh-skillhub-markdown code{padding:1px 4px;border-radius:4px;background:var(--dsw-alias-bg-layer-2);font-family:var(--dsw-font-mono,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:12px;color:var(--dsw-alias-label-primary)}
.dsh-skillhub-markdown-pre{margin:10px 0;padding:10px 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-base);overflow-x:auto;white-space:pre}
.dsh-skillhub-markdown-pre code{padding:0;background:none;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-markdown a{color:var(--dsw-alias-state-business-primary);text-decoration:none}
.dsh-skillhub-markdown a:hover{text-decoration:underline}
.dsh-skillhub-markdown-image{display:block;max-width:100%;height:auto;margin:10px 0;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md)}
.dsh-skillhub-markdown-image-inline{display:inline-block;max-width:100%;height:auto;margin:2px 4px 2px 0;border:0;border-radius:0;vertical-align:middle}
.dsh-skillhub-markdown-image-alt{display:block;margin:8px 0;font-size:12px;color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-markdown-image-alt-inline{display:inline;margin:0 4px 0 0}
.dsh-skillhub-markdown-mermaid{margin:10px 0;padding:10px 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-base);overflow-x:auto;text-align:center}
.dsh-skillhub-markdown-mermaid svg{max-width:100%;height:auto}
.dsh-skillhub-markdown-mermaid-img{margin:10px auto}
.dsh-skillhub-markdown-note{margin:8px 0;font-size:12px;color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-markdown details{margin:8px 0;padding:8px 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-1)}
.dsh-skillhub-markdown summary{cursor:pointer;color:var(--dsw-alias-label-primary);font-weight:500}
.dsh-skillhub-markdown figure{margin:10px 0}
.dsh-skillhub-markdown figcaption{margin-top:4px;font-size:12px;color:var(--dsw-alias-label-tertiary);text-align:center}
.dsh-skillhub-markdown kbd{padding:1px 5px;border:1px solid var(--dsw-alias-border-l2);border-radius:4px;background:var(--dsw-alias-bg-layer-2);font-family:var(--dsw-font-mono,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:11px}
.dsh-skillhub-markdown mark{padding:0 2px;border-radius:2px;background:var(--dsw-alias-state-warn-tertiary);color:inherit}
.dsh-skillhub-markdown center{display:block;text-align:center}
.dsh-skillhub-markdown img{max-width:100%;height:auto}
.dsh-skillhub-markdown-quote{margin:10px 0;padding:4px 12px;border-left:3px solid var(--dsw-alias-border-l2);border-radius:0 var(--dsw-radius-sm) var(--dsw-radius-sm) 0;background:var(--dsw-alias-bg-layer-1)}
.dsh-skillhub-markdown-quote .dsh-skillhub-markdown-p{margin:4px 0}
.dsh-skillhub-markdown-hr{margin:14px 0;border:0;border-top:1px solid var(--dsw-alias-border-l2)}
.dsh-skillhub-markdown-table-wrap{margin:10px 0;overflow-x:auto}
.dsh-skillhub-markdown-table{width:100%;border-collapse:collapse;font-size:12px;line-height:18px}
.dsh-skillhub-markdown-table th,.dsh-skillhub-markdown-table td{padding:6px 8px;border:1px solid var(--dsw-alias-border-l2);text-align:left;vertical-align:top}
.dsh-skillhub-markdown-table th{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-weight:500}
.dsh-skillhub-plugin-package{display:flex;align-items:center;gap:8px;min-width:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-plugin-package-label{flex:none;color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-plugin-package .dsh-skillhub-invoke{height:22px;font-size:12px}
.dsh-skillhub-meta{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.dsh-skillhub-card-end{position:relative;z-index:1;display:inline-flex;flex:none;align-items:center;gap:8px}
.dsh-skillhub-tag{display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:5px;font-size:11px;line-height:18px;background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary);white-space:nowrap}
.dsh-skillhub-tag-paid{background:var(--dsw-alias-state-warn-tertiary);color:var(--dsw-alias-state-warn-label)}
.dsh-skillhub-tag-done{background:var(--dsw-alias-state-success-tertiary);color:var(--dsw-alias-state-success-primary)}
.dsh-skillhub-tag-feature{background:var(--dsw-alias-state-business-tertiary);color:var(--dsw-alias-state-business-primary)}
/* 调用标签(/skillpie)、作者头像、带标签的一行元信息 */
.dsh-skillhub-invoke{display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:5px;font-family:var(--dsw-font-mono,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:11px;line-height:18px;color:var(--dsw-alias-label-tertiary);background:var(--dsw-alias-bg-layer-2);white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.dsh-skillhub-meta-row{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;min-width:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-card .dsh-skillhub-meta-row,.dsh-skillhub-rail-card .dsh-skillhub-meta-row{flex-wrap:nowrap;gap:6px}
.dsh-skillhub-card .dsh-skillhub-meta-row>.dsh-skillhub-tag,.dsh-skillhub-rail-card .dsh-skillhub-meta-row>.dsh-skillhub-tag{flex:none}
.dsh-skillhub-card .dsh-skillhub-meta-row>.dsh-skillhub-stats,.dsh-skillhub-rail-card .dsh-skillhub-meta-row>.dsh-skillhub-stats{flex:none}
.dsh-skillhub-stats{display:inline-flex;flex-wrap:wrap;align-items:center;gap:6px;min-width:0;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums;white-space:nowrap}
.dsh-skillhub-meta-sep{color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-author{display:inline-flex;align-items:center;gap:6px;min-width:0;max-width:100%}
.dsh-skillhub-avatar{flex:none;width:16px;height:16px;border-radius:50%;object-fit:cover;background:var(--dsw-alias-bg-layer-2)}
.dsh-skillhub-avatar-fallback{display:inline-flex;align-items:center;justify-content:center;font-size:10px;line-height:1;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-3)}
.dsh-skillhub-author-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-skillhub-button-danger{color:var(--dsw-alias-state-error-primary)}
.dsh-skillhub-button-danger:hover{background:var(--dsw-alias-state-error-tertiary)}
.dsh-skillhub-flip{display:inline-flex;transform:scaleX(-1)}
/* 「最近收录」:横向滚动,一屏三张,滚到末尾自动取下一页 */
.dsh-skillhub-latest{display:flex;flex-direction:column;gap:8px}
.dsh-skillhub-rail-head{display:flex;align-items:center;gap:8px}
.dsh-skillhub-rail{display:flex;gap:12px;margin:-2px -2px 0;padding:2px 2px 8px;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x proximity;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l3) transparent;container-type:inline-size;list-style:none}
.dsh-skillhub-rail:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}
.dsh-skillhub-rail-card{position:relative;box-sizing:border-box;flex:0 0 calc((100% - 24px) / 3);min-width:0;display:flex;flex-direction:column;gap:6px;padding:12px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-bg-layer-1);scroll-snap-align:start}
@container (max-width:760px){.dsh-skillhub-rail-card{flex-basis:calc((100% - 12px) / 2)}}
@container (max-width:520px){.dsh-skillhub-rail-card{flex-basis:100%}}
/* 小卡:标题行按钮与名字精确垂直居中;其余(单行省略、小字行不换行、简介两行)与主列表卡共用上面的规则 */
.dsh-skillhub-rail-card .dsh-skillhub-card-title{align-items:center}
.dsh-skillhub-rail-card .dsh-skillhub-card-title>.dsh-skillhub-card-end{margin-top:0}
.dsh-skillhub-rail-card .dsh-skillhub-card-title>.dsh-skillhub-card-end .dsh-skillhub-tag{margin-top:0}
.dsh-skillhub-rail-card .dsh-skillhub-card-lead{flex-wrap:nowrap}
.dsh-skillhub-card .dsh-skillhub-desc,.dsh-skillhub-rail-card .dsh-skillhub-desc{min-height:36px}
.dsh-skillhub-muted{margin:0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-state{display:flex;flex-direction:column;align-items:center;gap:8px;padding:48px 0;text-align:center}
.dsh-skillhub-state-title{margin:0;font-size:14px;line-height:20px;font-weight:500;color:var(--dsw-alias-label-primary)}
.dsh-skillhub-spinner{flex:none;width:14px;height:14px;border-radius:50%;border:2px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-state-business-primary);animation:dsh-skillhub-spin .8s linear infinite}
@keyframes dsh-skillhub-spin{to{transform:rotate(360deg)}}
.dsh-skillhub-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.dsh-skillhub-title{margin:0;font-size:16px;line-height:24px;font-weight:600;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.dsh-skillhub-paragraph{margin:0;font-size:14px;line-height:22px;color:var(--dsw-alias-label-secondary);white-space:pre-wrap;overflow-wrap:anywhere}
.dsh-skillhub-doc{margin:0;padding:12px 14px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-base);font:12px/18px ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--dsw-alias-label-secondary);white-space:pre-wrap;overflow-wrap:anywhere;max-height:520px;overflow:auto}
.dsh-skillhub-section-title{margin:0;font-size:14px;line-height:20px;font-weight:500;color:var(--dsw-alias-label-primary)}
/* 精选技能标题:与「最近收录」标题→卡片边框 11px 对齐(section 顶贴标题,间距由标题 margin-bottom 给) */
.dsh-skillhub-featured-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:11px}
.dsh-skillhub-section{display:flex;flex-direction:column;gap:8px}
.dsh-skillhub-sentinel{height:1px}
.dsh-skillhub-list-head{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-list-foot{display:flex;justify-content:center;align-items:center;gap:8px;padding:16px 0 8px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-facts{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 12px;margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-facts dt{color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-facts dd{margin:0;overflow-wrap:anywhere}
/* 技能详情顶部元信息条:作者与统计在左,分类/版本/大小以标签胶囊靠右 */
.dsh-skillhub-skill-head-meta{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 12px;min-width:0;padding:8px 12px;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-2);font-size:12px;line-height:18px}
.dsh-skillhub-skill-author-side{display:inline-flex;flex-wrap:wrap;align-items:center;gap:4px 10px;min-width:0;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-skill-author-side .dsh-skillhub-author{font-weight:500;color:var(--dsw-alias-label-primary)}
.dsh-skillhub-skill-author-side .dsh-skillhub-avatar{width:20px;height:20px}
.dsh-skillhub-skill-author-side .dsh-skillhub-stats{padding-left:10px;border-left:1px solid var(--dsw-alias-border-l2)}
.dsh-skillhub-skill-facts-inline{display:inline-flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:6px;margin-left:auto}
.dsh-skillhub-fact-pill{display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 8px;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-base);white-space:nowrap;font-variant-numeric:tabular-nums}
.dsh-skillhub-fact-label{color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-fact-value{color:var(--dsw-alias-label-primary);font-weight:500}
.dsh-skillhub-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.dsh-skillhub-overlay{position:fixed;inset:0;z-index:1200;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;background:color-mix(in srgb,var(--dsw-alias-label-primary) 32%,transparent)}
.dsh-skillhub-dialog{display:flex;flex-direction:column;width:min(680px,100%);max-height:100%;box-sizing:border-box;background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-xl);box-shadow:var(--dsw-elevation-prominent,0 18px 48px rgba(0,0,0,.24));outline:none}
.dsh-skillhub-dialog-head{display:flex;align-items:center;gap:12px;padding:14px 16px 10px 20px}
.dsh-skillhub-dialog-title{flex:1;min-width:0;margin:0;font-size:16px;line-height:24px;font-weight:600}
/* 技能详情标题:标题与 /调用名 紧挨在一起,不再被 flex:1 推到弹窗最右侧 */
.dsh-skillhub-dialog-title-wrap{display:flex;flex:1 1 auto;flex-wrap:wrap;align-items:center;gap:6px 8px;min-width:0}
.dsh-skillhub-dialog-title-wrap .dsh-skillhub-dialog-title{flex:0 1 auto}
.dsh-skillhub-skill-dialog .dsh-skillhub-invoke{height:22px;padding:0 7px;border-radius:6px;font-size:12px;line-height:22px}
.dsh-skillhub-dialog-step{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-dialog-body{flex:1;min-height:0;overflow-y:auto;padding:4px 20px 16px;display:flex;flex-direction:column;gap:10px}
.dsh-skillhub-dialog-search{flex:0 0 auto}
/* 定价一行:分段标签靠左定宽,价格框 + 提示靠右;窗口窄放不下时提示折到下一行 */
.dsh-skillhub-pricing{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}
.dsh-skillhub-pricing>.dsh-skillhub-segtabs{flex:0 0 auto}
.dsh-skillhub-pricebox{display:flex;flex:1 1 0;min-width:0;align-items:center;gap:8px}
.dsh-skillhub-pricebox>.dsh-skillhub-input{flex:0 0 160px;width:160px}
.dsh-skillhub-price-hint{flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsh-skillhub-price-unit{font-size:13px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-dialog-select{flex:0 0 auto;display:flex;flex-direction:column;gap:10px}
.dsh-skillhub-dialog-foot{position:relative;display:flex;align-items:center;gap:8px;padding:12px 20px 16px;border-top:1px solid var(--dsw-alias-border-l1)}
.dsh-skillhub-publish-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px}
.dsh-skillhub-publish-row{display:flex;align-items:center;gap:12px;width:100%;box-sizing:border-box;padding:8px 10px;border:0;border-radius:var(--dsw-radius-lg);background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.dsh-skillhub-publish-row:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.dsh-skillhub-publish-row:disabled{cursor:default;opacity:.72}
.dsh-skillhub-publish-main{display:flex;flex:1;flex-direction:column;gap:2px;min-width:0}
.dsh-skillhub-publish-name{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:14px;line-height:20px;font-weight:500}
.dsh-skillhub-publish-desc{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-skillhub-publish-status{display:inline-flex;align-items:center;gap:6px;flex:none;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-field{display:flex;flex-direction:column;gap:6px}
.dsh-skillhub-field-label{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-field-hint{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
.dsh-skillhub-input,.dsh-skillhub-textarea{box-sizing:border-box;width:100%;padding:6px 10px;border:1px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:18px;outline:none}
.dsh-skillhub-textarea{resize:vertical;min-height:66px}
.dsh-skillhub-input:focus,.dsh-skillhub-textarea:focus{border-color:var(--dsw-alias-state-business-primary)}
.dsh-skillhub-selectbox-field{width:100%}
.dsh-skillhub-selectbox-field>.dsh-skillhub-select{width:100%;height:30px;border-color:var(--dsw-alias-border-l3);background:var(--dsw-alias-bg-layer-1)}
.dsh-skillhub-error{font-size:13px;line-height:20px;color:var(--dsw-alias-state-error-primary)}
.dsh-skillhub-pay-limited{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);white-space:nowrap;font-size:13px;line-height:18px;font-weight:600;color:var(--dsw-alias-state-error-primary)}
.dsh-skillhub-dialog--sm{width:min(440px,100%)}
.dsh-skillhub-quick-desc{margin:0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary);white-space:pre-line}
.dsh-skillhub-buy{display:flex;flex-direction:column;gap:12px}
.dsh-skillhub-buy-card{display:flex;flex-direction:column;gap:8px;box-sizing:border-box;padding:14px 16px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md,12px);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary)}
.dsh-skillhub-buy-row{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary)}
.dsh-skillhub-buy-value{display:inline-flex;align-items:center;gap:6px;min-width:0;font-size:14px;line-height:20px;font-weight:500;color:var(--dsw-alias-label-primary)}
.dsh-skillhub-buy-value>svg{flex:none}
.dsh-skillhub-buy-cost{font-size:16px;font-weight:600}
.dsh-skillhub-buy-divider{height:1px;margin:2px 0;background:var(--dsw-alias-border-l1)}
.dsh-skillhub-buy-wallet{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:var(--dsw-radius-sm,8px);background:var(--dsw-alias-state-success-tertiary);color:var(--dsw-alias-label-primary)}
.dsh-skillhub-buy-wallet--short{background:var(--dsw-alias-state-error-tertiary)}
.dsh-skillhub-buy-member{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 12px;padding:10px 12px;border-radius:var(--dsw-radius-sm,8px);background:var(--dsw-alias-state-warn-tertiary);color:var(--dsw-alias-state-warn-label);font-size:13px;line-height:18px}
.dsh-skillhub-buy-member>.dsh-skillhub-button{border:0;background:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-brand-primary-invert)}
.dsh-skillhub-buy-member>.dsh-skillhub-button:hover:not(:disabled){background:var(--dsw-alias-state-warn-secondary)}
.dsh-skillhub-dialog-done{display:flex;flex-direction:column;gap:8px;padding:8px 0 16px;font-size:14px;line-height:22px;color:var(--dsw-alias-label-secondary)}
`
    function installStyles(doc) {
      if (doc.getElementById('dsh-skillhub-style')) return () => {}
      const element = doc.createElement('style')
      element.id = 'dsh-skillhub-style'
      element.textContent = STYLES
      doc.head.appendChild(element)
      return () => element.remove()
    }

    const ICON_SEARCH = h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'aria-hidden': 'true' },
      h('circle', { cx: 7, cy: 7, r: 4.5 }), h('path', { d: 'M10.5 10.5L14 14', strokeLinecap: 'round' }))
    const ICON_REFRESH = h('svg', { width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'aria-hidden': 'true' },
      h('path', { d: 'M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3', strokeLinecap: 'round', strokeLinejoin: 'round' }))
    const ICON_BACK = h('svg', { width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'aria-hidden': 'true' },
      h('path', { d: 'M10 3L5 8l5 5', strokeLinecap: 'round', strokeLinejoin: 'round' }))
    // 「N积分」按钮前的解锁图标(开锁:锁梁打开 + 圆角锁体),与 SEARCH/BACK 同一套 16 视窗 1.5 描边
    const ICON_UNLOCK = h('svg', { width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'aria-hidden': 'true' },
      h('rect', { x: 3, y: 7, width: 10, height: 7, rx: 1.5 }),
      h('path', { d: 'M5.5 7V4.5a2.5 2.5 0 0 1 5 0', strokeLinecap: 'round' }))
    const ICON_CALENDAR = h('svg', { className: 'dsh-skillhub-signin-icon', width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
      h('rect', { x: 3, y: 4, width: 18, height: 18, rx: 2, ry: 2 }),
      h('line', { x1: 16, y1: 2, x2: 16, y2: 6 }),
      h('line', { x1: 8, y1: 2, x2: 8, y2: 6 }),
      h('line', { x1: 3, y1: 10, x2: 21, y2: 10 }))
    const ICON_GITHUB = h('svg', { className: 'dsh-skillhub-star-btn-icon', width: 14, height: 14, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' },
      h('path', { d: 'M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.11.79-.25.79-.56v-2.17c-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.69 1.25 3.35.96.1-.74.4-1.25.73-1.54-2.55-.29-5.23-1.28-5.23-5.7 0-1.26.45-2.29 1.18-3.1-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.62 1.59.23 2.76.11 3.05.73.81 1.18 1.84 1.18 3.1 0 4.43-2.69 5.41-5.25 5.69.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5z' }))
    const ICON_GITHUB_STAR = h('svg', { className: 'dsh-skillhub-star-btn-icon', width: 13, height: 13, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' },
      h('path', { d: 'M12 2.5l2.95 5.98 6.6.96-4.77 4.65 1.13 6.57L12 17.55l-5.91 3.11 1.13-6.57L2.45 9.44l6.6-.96L12 2.5z' }))
    const ICON_CROWN = h('svg', { className: 'dsh-skillhub-wallet-icon', width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
      h('path', { d: 'M3 8l4.5 3.5L12 5l4.5 6.5L21 8l-1.6 10H4.6L3 8z', fill: 'currentColor' }),
      h('rect', { x: 4.6, y: 18.6, width: 14.8, height: 2.2, rx: 1.1, fill: 'currentColor' }))
    // 会员弹窗(照官网):普通会员的灰色皇冠、权益行的绿色对勾与灰色叉号
    const ICON_MEMBER_CROWN = h('svg', { className: 'dsh-skillhub-member-crown', width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
      h('path', { d: 'M3 8l4.5 3.5L12 5l4.5 6.5L21 8l-1.6 10H4.6L3 8z', fill: 'currentColor' }),
      h('rect', { x: 4.6, y: 18.6, width: 14.8, height: 2.2, rx: 1.1, fill: 'currentColor' }),
      h('circle', { cx: 12, cy: 13.5, r: 1.6, fill: 'var(--dsw-alias-bg-overlay)', opacity: '0.85' }))
    const ICON_BENEFIT_CHECK = h('svg', { className: 'dsh-skillhub-member-check', width: 12, height: 12, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
      h('polyline', { points: '20 6 9 17 4 12' }))
    const ICON_BENEFIT_CROSS = h('svg', { className: 'dsh-skillhub-member-cross', width: 12, height: 12, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
      h('line', { x1: 18, y1: 6, x2: 6, y2: 18 }),
      h('line', { x1: 6, y1: 6, x2: 18, y2: 18 }))
    const ICON_INFO = h('svg', { className: 'dsh-skillhub-recharge-info-icon', width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
      h('circle', { cx: 12, cy: 12, r: 10 }),
      h('line', { x1: 12, y1: 16, x2: 12, y2: 12 }),
      h('line', { x1: 12, y1: 8, x2: 12.01, y2: 8 }))
    const ICON_SHIELD = h('svg', { className: 'dsh-skillhub-recharge-assurance-icon', width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
      h('path', { d: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' }),
      h('path', { d: 'M9 12l2 2 4-4' }))
    const ICON_CLOCK = h('svg', { className: 'dsh-skillhub-recharge-assurance-icon', width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
      h('circle', { cx: 12, cy: 12, r: 10 }),
      h('polyline', { points: '12 6 12 12 16 14' }))
    const ICON_STAR = h('svg', { className: 'dsh-skillhub-recharge-assurance-icon', width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
      h('polygon', { points: '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2' }))
    const ICON_POINTS = h('svg', { className: 'dsh-skillhub-wallet-icon', width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
      h('circle', { cx: 12, cy: 12, r: 10, fill: '#f59e0b' }),
      h('path', { d: 'M15.2 8.6c-.5-.9-1.6-1.4-3.2-1.4-1.9 0-3.1.8-3.1 2.1 0 1.2 1 1.7 2.8 2.1l1.2.3c1.2.3 1.6.6 1.6 1.2 0 .8-.8 1.3-2.1 1.3-1.4 0-2.3-.5-2.8-1.5l-1.6.9c.7 1.3 2 2 4.4 2 2.3 0 3.7-1 3.7-2.6 0-1.2-.8-1.8-2.8-2.2l-1.3-.3c-1.1-.3-1.5-.5-1.5-1.1 0-.7.7-1.1 1.8-1.1 1.1 0 1.9.4 2.3 1.2l1.6-.9zM12.9 6h-1.8v2h1.8V6zm0 10h-1.8v2h1.8v-2z', fill: '#fff' }))
    const ICON_CHEVRON = h('svg', { className: 'dsh-skillhub-account-chevron', width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'aria-hidden': 'true' },
      h('path', { d: 'M4 6l4 4 4-4', strokeLinecap: 'round', strokeLinejoin: 'round' }))
    // 排序下拉框自绘的下拉箭头:select 关掉原生外观后由容器绝对定位在右侧,与文字留出间距
    const SELECT_CHEVRON = h('svg', { className: 'dsh-skillhub-select-chevron', width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'aria-hidden': 'true' },
      h('path', { d: 'M4 6l4 4 4-4', strokeLinecap: 'round', strokeLinejoin: 'round' }))
    const SPINNER = h('span', { className: 'dsh-skillhub-spinner', 'aria-hidden': 'true' })

    // ── 展示组件 ───────────────────────────────────────────────────────────
    function Tag({ tone = '', children }) {
      return h('span', { className: `dsh-skillhub-tag${tone ? ` dsh-skillhub-tag-${tone}` : ''}` }, children)
    }

    function State({ title, hint, children }) {
      return h('div', { className: 'dsh-skillhub-state' },
        children,
        title ? h('p', { className: 'dsh-skillhub-state-title' }, title) : null,
        hint ? h('p', { className: 'dsh-skillhub-muted' }, hint) : null)
    }

    // ── Markdown 渲染:与「插件-发现页」相同的轻量解析(不引入第三方包) ──
    // 支持围栏代码块 + mermaid 图、标题/引用/表格/列表/段落、徽章/块图片、
    // 行内粗体/斜体/删除线/代码/链接/自动链接,以及白名单内嵌 HTML(DOMParser 安全重建节点)。

    let mermaidMod = null
    let mermaidLoading = null
    function loadMermaid() {
      if (mermaidMod) return Promise.resolve(mermaidMod)
      if (!mermaidLoading) {
        mermaidLoading = import('https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs')
          .then((m) => {
            const mm = m.default
            mm.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'default' })
            mermaidMod = mm
            return mm
          })
          .catch((err) => { mermaidLoading = null; throw err })
      }
      return mermaidLoading
    }

    // unicode 安全的 base64url(mermaid.ink 图源参数)
    function b64url(text) {
      return btoa(unescape(encodeURIComponent(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    }

    let mermaidSeq = 0
    function MermaidBlock({ code }) {
      const [state, setState] = useState({ mode: 'loading', html: '', imgUrl: '' })
      const [imgFail, setImgFail] = useState(false)
      useEffect(() => {
        let alive = true
        setState({ mode: 'loading', html: '', imgUrl: '' })
        setImgFail(false)
        const id = 'dsh-skillhub-mmd-' + (++mermaidSeq)
        loadMermaid().then((mm) => mm.render(id, code)).then((res) => {
          if (alive) setState({ mode: 'ok', html: res && res.svg ? res.svg : '', imgUrl: '' })
        }).catch(() => {
          if (!alive) return
          setState({ mode: 'img', html: '', imgUrl: 'https://mermaid.ink/img/' + b64url(code) })
        })
        return () => { alive = false }
      }, [code])
      if (state.mode === 'ok' && state.html) {
        return h('div', { className: 'dsh-skillhub-markdown-mermaid', dangerouslySetInnerHTML: { __html: state.html } })
      }
      if (state.mode === 'img' && state.imgUrl && !imgFail) {
        return h('img', {
          className: 'dsh-skillhub-markdown-image dsh-skillhub-markdown-mermaid-img',
          src: state.imgUrl, alt: 'mermaid', loading: 'lazy', referrerPolicy: 'no-referrer',
          onError: () => setImgFail(true),
        })
      }
      if (state.mode === 'loading') return h('p', { className: 'dsh-skillhub-markdown-note' }, '⏳ mermaid…')
      // 本地渲染失败且在线图不可用:退回源码块,信息不丢
      return h('pre', { className: 'dsh-skillhub-markdown-pre' }, h('code', null, code))
    }

    // 无语言标注的围栏块首行像 mermaid 语法也按图渲染(容错常见 README 写法)
    const MERMAID_SNIFF_RE = /^\s*(flowchart|graph|sequenceDiagram|classDiagram|stateDiagram(-v2)?|erDiagram|gantt|pie|mindmap|timeline|journey|gitGraph|requirementDiagram|C4Context)\b/

    function resolveMarkdownAssetUrls(url, baseUrl) {
      const raw = String(url || '').trim()
      if (!raw) return []
      if (/^(https?:\/\/|data:image\/)/i.test(raw)) return [raw]
      if (raw.startsWith('//')) return [`https:${raw}`]
      const bases = Array.isArray(baseUrl) ? baseUrl : [baseUrl]
      const out = []
      for (const base of bases) {
        if (!/^https?:\/\//i.test(String(base || ''))) continue
        const github = /^https:\/\/github\.com\/([^/]+)\/([^/?#]+)(?:[/?#]|$)/i.exec(String(base))
        let resolved = ''
        if (github) {
          const cleaned = raw.replace(/^\.\//, '').replace(/^\/+/, '')
          resolved = `https://raw.githubusercontent.com/${github[1]}/${github[2]}/HEAD/${cleaned}`
        } else {
          try {
            resolved = new URL(raw, String(base).endsWith('/') ? String(base) : `${base}/`).toString()
          } catch {
            resolved = ''
          }
        }
        if (resolved && /^(https?:\/\/|data:image\/)/i.test(resolved) && !out.includes(resolved)) out.push(resolved)
      }
      return out
    }

    function resolveMarkdownAssetUrl(url, baseUrl) {
      return resolveMarkdownAssetUrls(url, baseUrl)[0] || ''
    }

    function resolveMarkdownLinkUrl(url, baseUrl) {
      const raw = String(url || '').trim()
      if (!raw) return ''
      if (/^(https?:\/\/|mailto:|#)/i.test(raw)) return raw
      if (raw.startsWith('//')) return `https:${raw}`
      const bases = Array.isArray(baseUrl) ? baseUrl : [baseUrl]
      const primary = bases.find((base) => /^https:\/\/github\.com\//i.test(String(base || ''))) || bases.find((base) => /^https?:\/\//i.test(String(base || ''))) || ''
      if (!/^https?:\/\//i.test(String(primary || ''))) return ''
      const github = /^https:\/\/github\.com\/([^/]+)\/([^/?#]+)(?:[/?#]|$)/i.exec(primary)
      if (github) {
        const cleaned = raw.replace(/^\.\//, '').replace(/^\/+/, '')
        return `https://github.com/${github[1]}/${github[2]}/blob/HEAD/${cleaned}`
      }
      try {
        return new URL(raw, primary.endsWith('/') ? primary : `${primary}/`).toString()
      } catch {
        return ''
      }
    }

    /**
     * README 来自 npm 包,其中的相对图片也跟着包一起发布:
     * 优先走 npm CDN(jsDelivr / unpkg,国内可达),再退回 GitHub 仓库(含 monorepo 包目录猜测)。
     */
    function pluginReadmeBaseUrls(plugin) {
      const urls = []
      const pkg = String(plugin?.spec || plugin?.name || '').trim()
      const version = String(plugin?.version || '').trim()
      const validPkg = /^(?:@[A-Za-z0-9._-]+\/)?[A-Za-z0-9._-]+$/.test(pkg)
      const validVersion = /^[0-9A-Za-z][0-9A-Za-z.+_-]*$/.test(version)
      if (validPkg && validVersion) {
        const tag = `${pkg}@${encodeURIComponent(version)}`
        urls.push(`https://cdn.jsdelivr.net/npm/${tag}/`)
        urls.push(`https://unpkg.com/${tag}/`)
      }
      const homepage = String(plugin?.homepage || '').trim()
      const github = /^https:\/\/github\.com\/([^/]+)\/([^/?#]+)/i.exec(homepage)
      if (github) {
        const shortName = pkg.split('/').pop()
        if (shortName) urls.push(`https://cdn.jsdelivr.net/gh/${github[1]}/${github[2]}@main/${encodeURIComponent(shortName)}/`)
        urls.push(`https://cdn.jsdelivr.net/gh/${github[1]}/${github[2]}@main/`)
        urls.push(`https://raw.githubusercontent.com/${github[1]}/${github[2]}/HEAD/`)
      } else if (/^https?:\/\//i.test(homepage)) {
        urls.push(homepage.endsWith('/') ? homepage : `${homepage}/`)
      }
      return urls
    }

    // 徽章类小图判定(shields.io / *.svg / CI 徽章等):按行内元素渲染,不独占一行。
    const BADGE_URL_RE = /\.svg(?:[?#]|$)|shields\.io|badge|travis|circleci|codecov/i

    // ── README 内嵌 HTML 支持 ──
    // 用浏览器原生 DOMParser 解析(解析阶段不执行脚本、不加载资源),白名单标签/属性后
    // 重建 React 节点:脚本类标签整体丢弃,未知标签剥壳只留文字;不透传 class/style,
    // 杜绝样式冲突;javascript: 等危险协议的链接/图片直接丢弃。不用 dangerouslySetInnerHTML。
    // 注:<source> 故意不在白名单——宿主 React 对它抛 #137(element type invalid),
    // 剥壳后其 <img> 子节点照常渲染(深色模式图标退化为浅色图,信息不丢)。
    const HTML_ALLOWED = {
      a: ['href', 'title'], img: ['src', 'srcset', 'alt', 'title', 'width', 'height', 'align'],
      picture: [],
      p: ['align'], div: ['align'], span: [], center: [], font: ['color', 'size'],
      strong: [], b: [], em: [], i: [], u: [], s: [], del: [], ins: [], mark: [], small: [], big: [],
      sub: [], sup: [], abbr: ['title'], time: ['datetime'], kbd: [], code: [], br: [], hr: [],
      h1: ['align'], h2: ['align'], h3: ['align'], h4: ['align'], h5: ['align'], h6: ['align'],
      ul: [], ol: ['start', 'type'], li: [],
      table: [], thead: [], tbody: [], tr: [], th: ['colspan', 'rowspan', 'align'], td: ['colspan', 'rowspan', 'align'],
      blockquote: [], pre: [], figure: [], figcaption: [], details: ['open'], summary: [],
    }
    const HTML_DROP_RE = /^(script|style|iframe|object|embed|form|input|button|textarea|select|link|meta|base|template|svg|math|video|audio|canvas)$/i
    // 段落文本出现白名单 HTML 标签 → 走 DOM 解析;<https://…> 自动链接因非标签名不会误判
    const HTML_TAG_RE = /<(p|div|span|a|img|picture|source|br|hr|strong|b|em|i|u|s|del|ins|mark|small|big|sub|sup|abbr|time|kbd|code|ul|ol|li|table|thead|tbody|tr|th|td|h[1-6]|blockquote|pre|figure|figcaption|details|summary|center|font)(\s|\/?>)/i
    // 行首块级 HTML 标签 → 整块收集后一次解析(避免 table/details 等内部含空行被段落切分截断)
    const HTML_BLOCK_TAG_RE = /^(p|div|center|table|details|summary|ul|ol|blockquote|pre|figure|picture|h[1-6])$/
    // README 常见写法:HTML 块(details/table)里夹着 Markdown 文本。纯文本节点仍原样输出,带 Markdown 语法的再解析。
    const MARKDOWN_IN_HTML_RE = /!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\)|(?:^|\n)\s*(?:#{1,6}\s|[-*+]\s|\d+[.)]\s|```)|\*\*[^*\n]+\*\*|~~[^~\n]+~~/
    const INLINE_HTML_PARENTS = new Set(['summary', 'p', 'span', 'a', 'code', 'td', 'th', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'strong', 'b', 'em', 'i', 'u', 's', 'del', 'ins', 'mark', 'small', 'big', 'sub', 'sup', 'abbr', 'time', 'kbd', 'font'])
    const HTML_CLASS = {
      p: 'dsh-skillhub-markdown-p',
      ul: 'dsh-skillhub-markdown-list', ol: 'dsh-skillhub-markdown-list',
      h1: 'dsh-skillhub-markdown-h1', h2: 'dsh-skillhub-markdown-h2', h3: 'dsh-skillhub-markdown-h3',
      h4: 'dsh-skillhub-markdown-h4', h5: 'dsh-skillhub-markdown-h5', h6: 'dsh-skillhub-markdown-h6',
      blockquote: 'dsh-skillhub-markdown-quote',
      pre: 'dsh-skillhub-markdown-pre',
      hr: 'dsh-skillhub-markdown-hr',
      table: 'dsh-skillhub-markdown-table',
    }

    function makeMarkdownAnchor(href, kids, title, key) {
      const attrs = { href, target: '_blank', rel: 'noopener noreferrer' }
      if (title) attrs.title = title
      if (typeof key === 'string') attrs.key = key
      return h('a', attrs, kids)
    }

    // DOM 树 → React 节点(白名单递归);keyPrefix 保证跨段落 key 唯一
    function htmlNodes(rootEl, baseUrl, keyPrefix) {
      const seq = { n: 0 }
      const walk = (parent, isRoot) => {
        const out = []
        for (const node of Array.from(parent.childNodes || [])) {
          if (node.nodeType === 3) { // 文本节点
            const txt = String(node.nodeValue || '')
            if (txt && !(isRoot && !txt.trim())) {
              if (MARKDOWN_IN_HTML_RE.test(txt)) {
                const parentTag = String(parent.tagName || '').toLowerCase()
                if (INLINE_HTML_PARENTS.has(parentTag)) {
                  out.push(...renderInlineMarkdown(txt, { baseUrl }, `${keyPrefix}t${seq.n++}-`))
                } else {
                  out.push(...renderMarkdownBlocks(txt, { baseUrl }, `${keyPrefix}t${seq.n++}-`))
                }
              } else {
                out.push(txt)
              }
            }
            continue
          }
          if (node.nodeType !== 1) continue // 注释等跳过
          const tag = String(node.tagName || '').toLowerCase()
          if (HTML_DROP_RE.test(tag)) continue
          const allowed = HTML_ALLOWED[tag]
          if (!allowed) { out.push(...walk(node, false)); continue } // 未知标签:剥壳留文字
          const attrs = {}
          for (const name of allowed) {
            const v = node.getAttribute(name)
            if (v != null && v !== '') attrs[name] = v
          }
          const kids = walk(node, false)
          if (tag === 'a') {
            const href = attrs.href != null ? resolveMarkdownLinkUrl(attrs.href, baseUrl) : ''
            if (href && /^(https?:\/\/|mailto:|#)/i.test(href)) {
              out.push(makeMarkdownAnchor(href, kids, attrs.title, keyPrefix + (seq.n++)))
            } else {
              out.push(...kids) // 无 href 或危险协议:退化为纯内容
            }
            continue
          }
          if (tag === 'img') {
            const src = attrs.src != null ? resolveMarkdownAssetUrl(attrs.src, baseUrl) : ''
            if (!src || !/^(https?:\/\/|data:image\/)/i.test(src)) continue
            const hNum = parseInt(attrs.height, 10)
            out.push(h(MarkdownImage, {
              key: keyPrefix + (seq.n++),
              src,
              alt: attrs.alt || '',
              title: attrs.title,
              width: attrs.width,
              height: attrs.height,
              baseUrl,
              badge: BADGE_URL_RE.test(src) || (hNum > 0 && hNum <= 40),
            }))
            continue
          }
          const props = Object.assign({}, attrs, { key: keyPrefix + (seq.n++) })
          if (HTML_CLASS[tag]) props.className = HTML_CLASS[tag]
          out.push(h(tag, props, kids))
        }
        return out
      }
      return walk(rootEl, true)
    }

    // HTML 文本 → React 节点数组;DOMParser 不可用或解析为空时返回 null(调用方走 markdown 通道)
    function renderHtmlBlock(text, baseUrl, keyPrefix) {
      if (typeof DOMParser !== 'function') return null
      try {
        const doc = new DOMParser().parseFromString(String(text), 'text/html')
        const nodes = htmlNodes(doc.body, baseUrl, keyPrefix)
        return nodes.length ? nodes : null
      } catch { return null }
    }

    // 占位符还原:把 s 里 \u0000<idx>\u0000 换回暂存的节点
    function restoreInline(s, tokens) {
      const parts = String(s).split(/\u0000(\d+)\u0000/g)
      const out = []
      for (let i = 0; i < parts.length; i++) {
        if (i % 2 === 1) out.push(tokens[Number(parts[i])])
        else if (parts[i]) out.push(parts[i])
      }
      return out
    }

    // 行内解析(占位符两段式):粗体/删除线 → 图片 → 链接 → 行内代码 → 斜体 → 自动链接。
    // 图片先于链接,使 [![徽章](i)](l) 外链图可用;粗体内部递归解析,粗体套链接/链接套图片均正常。
    function renderInlineMarkdown(text, options = {}, keyPrefix = '') {
      const baseUrl = options.baseUrl || ''
      const tokens = []
      let seq = 0
      const nextKey = (kind) => `${keyPrefix}${kind}${seq++}`
      const stash = (node) => { tokens.push(node); return '\u0000' + (tokens.length - 1) + '\u0000' }
      const stashText = (value) => { tokens.push(value); return '\u0000' + (tokens.length - 1) + '\u0000' }
      const makeLink = (rawHref, kids, title) => {
        const href = resolveMarkdownLinkUrl(rawHref, baseUrl)
        if (!href || !/^(https?:\/\/|mailto:|#)/i.test(href)) {
          return h('span', { key: nextKey('span') }, kids)
        }
        return makeMarkdownAnchor(href, kids, title, nextKey('a'))
      }
      let s = String(text ?? '')
      s = s.replace(/\*\*([^*]+)\*\*/g, (m0, inner) => stash(h('strong', { key: nextKey('s') },
        renderInlineMarkdown(inner, options, `${keyPrefix}s${seq}-`))))
      s = s.replace(/~~([^~]+)~~/g, (m0, inner) => stash(h('del', { key: nextKey('d') }, restoreInline(inner, tokens))))
      s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+["']([^"']*)["'])?\)/g, (m0, alt, url, title) => {
        const resolved = resolveMarkdownAssetUrl(url, baseUrl)
        return stash(h(MarkdownImage, {
          key: nextKey('i'),
          src: url,
          alt: alt || '',
          title,
          baseUrl,
          badge: BADGE_URL_RE.test(resolved),
        }))
      })
      s = s.replace(/\[([^\]]*)\]\(([^)\s]+)(?:\s+["']([^"']*)["'])?\)/g, (m0, label, url, title) =>
        stash(makeLink(url, restoreInline(label, tokens), title)))
      s = s.replace(/`([^`]+)`/g, (m0, c) => stash(h('code', { key: nextKey('c') }, c)))
      s = s.replace(/\*([^*\n]+)\*/g, (m0, inner) => stash(h('em', { key: nextKey('e') }, restoreInline(inner, tokens))))
      s = s.replace(/<((?:https?:\/\/|mailto:)[^>\s]+)>/g, (m0, url) => stash(makeLink(url, [url])))
      // 裸自动链接:<https://…> 与 http(s)://…(URL 中间允许点/斜杠,仅结尾剔除标点)
      const TRAIL_PUNCT = /([.,;:!?"'）)\u3001\u3002\uff0c\uff1b\uff1a\uff01\uff1f\u201d\u2019]|[^\x20-\x7e])+$/
      s = s.replace(/(^|[\s(])(https?:\/\/[^\s<>()\u0000]+)/g, (m0, pre, rawUrl) => {
        const trailMatch = TRAIL_PUNCT.exec(rawUrl)
        const trail = trailMatch ? trailMatch[0] : ''
        const url = trail ? rawUrl.slice(0, -trail.length) : rawUrl
        return stashText(pre) + (url ? stash(makeLink(url, [url])) : '') + (trail ? stashText(trail) : '')
      })
      return restoreInline(s, tokens)
    }

    function MarkdownImage({ src, alt, baseUrl, badge = false, title, width, height }) {
      const [attempt, setAttempt] = useState(0)
      const candidates = resolveMarkdownAssetUrls(src, baseUrl)
      const resolved = candidates[attempt] || ''
      const safe = /^(https?:\/\/|data:image\/)/i.test(resolved)
      if (!safe) {
        return alt
          ? h('span', { className: badge ? 'dsh-skillhub-markdown-image-alt dsh-skillhub-markdown-image-alt-inline' : 'dsh-skillhub-markdown-image-alt' }, alt)
          : null
      }
      const props = {
        className: badge ? 'dsh-skillhub-markdown-image dsh-skillhub-markdown-image-inline' : 'dsh-skillhub-markdown-image',
        src: resolved,
        alt: alt || '',
        loading: 'lazy',
        referrerPolicy: 'no-referrer',
        onError: () => setAttempt(attempt + 1),
      }
      if (title) props.title = title
      if (width) props.width = width
      if (height) props.height = height
      return h('img', props)
    }

    function splitMarkdownTableRow(line) {
      const trimmed = String(line || '').trim().replace(/^\|/, '').replace(/\|$/, '')
      return trimmed.split('|').map((cell) => cell.trim())
    }

    function isMarkdownTableSeparator(line) {
      return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(String(line || ''))
    }

    /** 块级 Markdown:围栏代码块 / mermaid / 标题 / 引用 / 表格 / 列表 / 段落 / 内嵌 HTML。 */
    function renderMarkdownBlocks(markdown, options = {}, keyPrefix = '') {
      const baseUrl = options.baseUrl || ''
      const lines = String(markdown || '').replace(/\r\n?/g, '\n').split('\n')
      const blocks = []
      const para = []
      let index = 0
      let key = 0
      const nextKey = (prefix) => `${keyPrefix}${prefix}${key++}`
      const flushPara = () => {
        if (!para.length) return
        const text = para.join(' ')
        para.length = 0
        const htmlKids = HTML_TAG_RE.test(text) ? renderHtmlBlock(text, baseUrl, `${keyPrefix}h${key++}-`) : null
        if (htmlKids) { blocks.push(...htmlKids); return }
        blocks.push(h('p', { key: nextKey('p'), className: 'dsh-skillhub-markdown-p' },
          renderInlineMarkdown(text, { baseUrl }, `${keyPrefix}p${key}-`)))
      }
      while (index < lines.length) {
        const line = lines[index]
        // 行首块级 HTML 标签(且处于段落边界):按同名标签配对整块收集,一次 DOM 解析。
        // 空标签(img/br/hr 等自闭合)不在此列,交给段落通道;配不上闭合就收到 EOF。
        if (!para.length && typeof DOMParser === 'function' && /^\s*</.test(line)) {
          const bm = line.match(/^\s*<([a-zA-Z][a-zA-Z0-9]*)(?=[\s/>])/)
          const btag = bm && bm[1].toLowerCase()
          if (btag && HTML_BLOCK_TAG_RE.test(btag)) {
            const buf = []
            let depth = 0
            while (index < lines.length) {
              const l2 = lines[index]
              const openM = l2.match(new RegExp('<' + btag + '(?=[\\s/>])', 'gi'))
              const closeM = l2.match(new RegExp('</' + btag + '>', 'gi'))
              depth += ((openM && openM.length) || 0) - ((closeM && closeM.length) || 0)
              buf.push(l2)
              index += 1
              if (depth <= 0) break
            }
            flushPara()
            const htmlKids = renderHtmlBlock(buf.join('\n'), baseUrl, `${keyPrefix}hb${key++}-`)
            if (htmlKids) { blocks.push(...htmlKids); continue }
            // DOM 解析失败:退回 markdown 通道逐行消化
            for (const row of buf) para.push(row.trim())
            continue
          }
        }
        if (/^```/.test(line.trim())) {
          flushPara()
          const lang = line.trim().replace(/^`{3,}/, '').trim().toLowerCase()
          const buf = []
          index += 1
          while (index < lines.length && !/^```/.test(lines[index].trim())) {
            buf.push(lines[index])
            index += 1
          }
          if (index < lines.length) index += 1
          const codeText = buf.join('\n')
          if (lang === 'mermaid' || (!lang && MERMAID_SNIFF_RE.test(codeText))) {
            blocks.push(h(MermaidBlock, { code: codeText, key: nextKey('m') }))
          } else {
            blocks.push(h('pre', { key: nextKey('c'), className: 'dsh-skillhub-markdown-pre' }, h('code', null, codeText)))
          }
          continue
        }
        // 引用块(> 行,支持连续多行合并)
        if (/^\s*>\s?/.test(line)) {
          flushPara()
          const buf = []
          while (index < lines.length && /^\s*>\s?/.test(lines[index])) {
            buf.push(lines[index].replace(/^\s*>\s?/, ''))
            index += 1
          }
          blocks.push(h('blockquote', { key: nextKey('q'), className: 'dsh-skillhub-markdown-quote' },
            renderMarkdownBlocks(buf.join('\n'), options, `${keyPrefix}q${key}-`)))
          continue
        }
        // 表格(行内含 |,第二行是分隔行;兼容不带前导 | 的写法)
        if (line.includes('|') && index + 1 < lines.length && isMarkdownTableSeparator(lines[index + 1])) {
          flushPara()
          const headerCells = splitMarkdownTableRow(line)
          const rows = []
          index += 2
          while (index < lines.length && lines[index].includes('|') && lines[index].trim()) {
            if (!isMarkdownTableSeparator(lines[index])) rows.push(splitMarkdownTableRow(lines[index]))
            index += 1
          }
          blocks.push(h('div', { key: nextKey('t'), className: 'dsh-skillhub-markdown-table-wrap' },
            h('table', { className: 'dsh-skillhub-markdown-table' },
              h('thead', null, h('tr', null, headerCells.map((cell, cellIndex) =>
                h('th', { key: cellIndex }, renderInlineMarkdown(cell, { baseUrl }, `${keyPrefix}th${cellIndex}-`))))),
              rows.length
                ? h('tbody', null, rows.map((row, rowIndex) =>
                  h('tr', { key: rowIndex }, headerCells.map((_, cellIndex) =>
                    h('td', { key: cellIndex }, renderInlineMarkdown(row[cellIndex] || '', { baseUrl }, `${keyPrefix}td${rowIndex}-${cellIndex}-`))))))
                : null)))
          continue
        }
        const heading = /^(#{1,6})\s+(.*)$/.exec(line)
        if (heading) {
          flushPara()
          const level = Math.min(6, heading[1].length)
          blocks.push(h(`h${level}`, { key: nextKey('h'), className: `dsh-skillhub-markdown-h${level}` },
            renderInlineMarkdown(heading[2].trim(), { baseUrl }, `${keyPrefix}h${level}-`)))
          index += 1
          continue
        }
        if (/^(\s*([-*_])\s*){3,}$/.test(line)) {
          flushPara()
          blocks.push(h('hr', { key: nextKey('hr'), className: 'dsh-skillhub-markdown-hr' }))
          index += 1
          continue
        }
        const listMatch = /^\s*(?:([-*+])|(\d+)[.)])\s+(.*)$/.exec(line)
        if (listMatch) {
          flushPara()
          const ordered = Boolean(listMatch[2])
          const matcher = ordered ? /^\s*\d+[.)]\s+(.*)$/ : /^\s*[-*+]\s+(.*)$/
          const items = []
          while (index < lines.length) {
            const m2 = matcher.exec(lines[index])
            if (!m2) break
            items.push(m2[1])
            index += 1
          }
          blocks.push(h(ordered ? 'ol' : 'ul', { key: nextKey('l'), className: 'dsh-skillhub-markdown-list' },
            items.map((item, itemIndex) =>
              h('li', { key: itemIndex }, renderInlineMarkdown(item, { baseUrl }, `${keyPrefix}li${itemIndex}-`)))))
          continue
        }
        if (!line.trim()) { flushPara(); index += 1; continue }
        para.push(line.trim())
        index += 1
      }
      flushPara()
      return blocks
    }

    function Markdown({ source, baseUrl }) {
      return h('div', { className: 'dsh-skillhub-markdown' }, renderMarkdownBlocks(source, { baseUrl }))
    }

    /** 作者:头像 + 名字(站点没给头像时退回首字圆点)。 */
    function Author({ name, avatarUrl }) {
      const [failed, setFailed] = useState(false)
      if (!name) return null
      const src = typeof avatarUrl === 'string' && /^https?:\/\//i.test(avatarUrl) ? avatarUrl : ''
      return h('span', { className: 'dsh-skillhub-author' },
        src && !failed
          ? h('img', { className: 'dsh-skillhub-avatar', src, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', onError: () => setFailed(true) })
          : h('span', { className: 'dsh-skillhub-avatar dsh-skillhub-avatar-fallback', 'aria-hidden': 'true' }, Array.from(name)[0] || '?'),
        h('span', { className: 'dsh-skillhub-author-name' }, name))
    }

    /** 调用标签:技能在对话里的调用名 /<normalizedName>。 */
    function InvokeLabel({ skill }) {
      const cmd = `/${skill.normalizedName}`
      return h('code', { className: 'dsh-skillhub-invoke', title: T('invokeHint', { cmd }) }, cmd)
    }

    /** 卡片 / 详情 /最近收录共用:已安装 → 🔓N积分 → 安装。 */
    function SkillAction({ skill, view, onInstall, small = true }) {
      const paid = !skill.isFree && Number(skill.price) > 0
      const className = `dsh-skillhub-button dsh-skillhub-button-primary${small ? ' dsh-skillhub-button-sm' : ''}`
      if (view.installed) return h(Tag, { tone: 'done' }, T('installedTag'))
      if (paid && view.purchased === false) {
        return h('button', { type: 'button', className, disabled: view.busy, 'aria-label': T('unlockInstallAria', { price: PRICE(skill.price) }), onClick: () => onInstall(skill) },
          ICON_UNLOCK, T('unlockInstall', { price: PRICE(skill.price) }))
      }
      return h('button', { type: 'button', className, disabled: view.busy, onClick: () => onInstall(skill) }, T(view.busy ? 'installing' : 'install'))
    }

    /** 版本 · ↓下载数 · ★点赞数(v0.1.219 · ↓ 4.2M · ★ 9.4k 这种紧凑写法;哪项没有就省略,悬停看完整数字)。 */
    function Stats({ skill, version = true }) {
      const downloads = Math.trunc(Number(skill.downloadCount) || 0)
      const likes = Math.trunc(Number(skill.likeCount) || 0)
      const versionNo = version ? strOf(skill.versionNo) : ''
      const items = [
        versionNo ? h('span', { key: 'v', title: T('versionStat', { version: versionNo }) }, `v${versionNo}`) : null,
        h('span', { key: 'd', title: T('downloads', { n: count(downloads) }) }, `↓ ${compactStat(downloads)}`),
        h('span', { key: 'l', title: T('likes', { n: count(likes) }) }, `★ ${compactStat(likes)}`),
      ].filter(Boolean)
      return h('span', { className: 'dsh-skillhub-stats' },
        items.map((item, index) => [index > 0 ? h('span', { key: `sep${index}`, className: 'dsh-skillhub-meta-sep' }, '·') : null, item]))
    }

    /** 一行元信息:分类标签 · 作者头像与名字 · 版本/下载/点赞 · 日期(哪项没有就省略);tags 是排在最前面的标签(价格 / 精选等)。 */
    function MetaRow({ skill, date = true, version = true, category = true, tags = null }) {
      return h('div', { className: 'dsh-skillhub-meta-row' },
        category && skill.category ? h(Tag, null, skill.category) : null,
        tags,
        h(Author, { name: authorOf(skill), avatarUrl: skill.ownerAvatarUrl }),
        h(Stats, { skill, version }),
        date && DATE(skill.updatedAt) ? h('span', null, T('updatedAt', { date: DATE(skill.updatedAt) })) : null)
    }

    /** 卡片标题里的技能名:单行,放不下时省略。 */
    function SkillName({ skill, onOpen }) {
      return h('button', { type: 'button', className: 'dsh-skillhub-card-name', onClick: () => onOpen(skill), title: skill.description || '' }, skill.name)
    }

    /**
     * 主列表里的一张技能卡(两列)。标题行 = 技能名(… 已购标签) … 操作按钮(与名字垂直居中);
     * 不显示精选标签和 /xxx 调用名标签(用户要求;调用指令只在详情页和已安装列表里给)。
     * 作者 · 下载 · 点赞用小字紧随标题行其下作次要信息,再往下是两行简介;与「最近收录」小卡同结构。
     */
    function SkillCard({ skill, view, onOpen, onInstall }) {
      return h('li', { className: 'dsh-skillhub-card', 'data-skill-name': skill.normalizedName },
        h('div', { className: 'dsh-skillhub-card-main' },
          h('div', { className: 'dsh-skillhub-card-title' },
            h('div', { className: 'dsh-skillhub-card-lead' },
              h(SkillName, { skill, onOpen }),
              view.purchased ? h(Tag, null, T('purchased')) : null), // 已购标签保留(用户只要求去掉精选与调用名);精选标签不再显示
            h('div', { className: 'dsh-skillhub-card-end' }, h(SkillAction, { skill, view, onInstall }))),
          h(MetaRow, { skill }),
          skill.description ? h('div', { className: 'dsh-skillhub-desc', title: skill.description }, skill.description) : null))
    }

    /**
     * 「最近收录」横向栏里的一张卡(三张一屏)。窄卡里每行都不换行:标题行只有名字(超长省略)+ 按钮,
     * 小字行是作者 · 下载 · 赞,简介固定占两行 —— 三张卡结构一致、等高,短的也不会在底部留白。不显示精选标签。
     * 小卡不放调用指令,列表卡和详情页才有。
     */
    function RailCard({ skill, view, onOpen, onInstall }) {
      return h('li', { className: 'dsh-skillhub-rail-card', 'data-skill-name': skill.normalizedName },
        h('div', { className: 'dsh-skillhub-card-title' },
          h('div', { className: 'dsh-skillhub-card-lead' },
            h('button', { type: 'button', className: 'dsh-skillhub-card-name', onClick: () => onOpen(skill), title: skill.description || '' }, skill.name)),
          h('div', { className: 'dsh-skillhub-card-end' }, h(SkillAction, { skill, view, onInstall }))),
        h(MetaRow, { skill, date: false, category: false }),
        skill.description ? h('div', { className: 'dsh-skillhub-desc', title: skill.description }, skill.description) : null)
    }

    /** 插件图标:站点头像/图标加载失败或未配置时退回通用插件图标(不显示空位)。 */
    function PluginIcon({ plugin, className = 'dsh-skillhub-plugin-icon' }) {
      const [failed, setFailed] = useState(false)
      const icon = typeof plugin.icon === 'string' ? plugin.icon : ''
      if (icon && !failed) {
        return h('img', { className, src: icon, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', onError: () => setFailed(true) })
      }
      return h('span', { className: `${className} dsh-skillhub-plugin-icon-fallback`, 'aria-hidden': 'true' },
        h('svg', { viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': 1, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
          h('path', { d: 'M7.84457 5.06199C11.6605 4.93876 14.7962 6.14848 14.8484 7.76397C14.8875 8.97461 13.1838 10.0696 10.7215 10.5942' }),
          h('path', { d: 'M5.12742 8.07731C5.00419 4.26138 6.21391 1.12568 7.8294 1.07351C9.04004 1.03441 10.135 2.73808 10.6596 5.20037' }),
          h('path', { d: 'M8.02457 10.6802C4.20865 10.8034 1.07294 9.5937 1.02077 7.97821C0.981678 6.76758 2.68535 5.67262 5.14763 5.14798' }),
          h('path', { d: 'M10.7476 7.89535C10.8708 11.7113 9.66109 14.847 8.0456 14.8991C6.83496 14.9382 5.74 13.2346 5.21536 10.7723' })))
    }

    /** GitHub raw 在国内常不可达:截图优先走 jsdelivr gh 镜像,再回退原始地址与 master 分支。 */
    function pluginShotCandidates(url) {
      const match = String(url).match(/^https?:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/(HEAD|[0-9a-fA-F]{6,}|[^/]+)\/(.+)$/)
      if (!match) return [url]
      const [, owner, repo, ref, file] = match
      const branch = ref === 'HEAD' ? 'main' : ref
      return [
        `https://cdn.jsdelivr.net/gh/${owner}/${repo}@${branch}/${file}`,
        url,
        `https://cdn.jsdelivr.net/gh/${owner}/${repo}@master/${file}`,
      ]
    }

    function PluginScreenshot({ url }) {
      const candidates = pluginShotCandidates(url)
      const [failedIndex, setFailedIndex] = useState(0)
      if (failedIndex >= candidates.length) return null
      const src = candidates[failedIndex]
      return h('img', {
        className: 'dsh-skillhub-plugin-screenshot',
        src,
        alt: '',
        loading: 'lazy',
        referrerPolicy: 'no-referrer',
        onError: () => setFailedIndex(failedIndex + 1),
        onClick: () => {
          if (typeof window !== 'undefined' && typeof window.open === 'function') window.open(src, '_blank', 'noopener,noreferrer')
        },
      })
    }

    /** 插件元信息:分类 / 作者 / 版本 · 下载 · 赞(有哪项显示哪项)。 */
    function PluginMetaRow({ plugin }) {
      const stats = [
        plugin.version ? h('span', { key: 'v' }, `v${plugin.version}`) : null,
        plugin.local ? null : h('span', { key: 'd', title: T('downloads', { n: count(plugin.downloads) }) }, `↓ ${compactStat(plugin.downloads)}`),
        plugin.local ? null : h('span', { key: 's', title: T('likes', { n: count(plugin.stars) }) }, `★ ${compactStat(plugin.stars)}`),
      ].filter(Boolean)
      return h('div', { className: 'dsh-skillhub-meta-row' },
        plugin.categoryName ? h(Tag, null, plugin.categoryName) : null,
        h(Author, { name: plugin.author, avatarUrl: plugin.ownerAvatarUrl }),
        h('span', { className: 'dsh-skillhub-stats' },
          stats.map((item, index) => [index > 0 ? h('span', { key: `sep${index}`, className: 'dsh-skillhub-meta-sep' }, '·') : null, item])))
    }

    function parsePluginVersion(value) {
      const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(String(value || '').trim())
      if (!match) return null
      return {
        parts: [Number(match[1]), Number(match[2]), Number(match[3])],
        pre: match[4] ? match[4].split('.') : [],
      }
    }
    function comparePrerelease(a, b) {
      if (!a.length && !b.length) return 0
      if (!a.length) return 1
      if (!b.length) return -1
      const length = Math.max(a.length, b.length)
      for (let index = 0; index < length; index += 1) {
        const left = a[index]
        const right = b[index]
        if (left === undefined) return -1
        if (right === undefined) return 1
        if (left === right) continue
        const leftNumber = /^\d+$/.test(left)
        const rightNumber = /^\d+$/.test(right)
        if (leftNumber && rightNumber) return Number(left) - Number(right)
        if (leftNumber) return -1
        if (rightNumber) return 1
        return left < right ? -1 : 1
      }
      return 0
    }
    function comparePluginVersions(left, right) {
      const a = parsePluginVersion(left)
      const b = parsePluginVersion(right)
      if (!a || !b) return 0
      for (let index = 0; index < 3; index += 1) {
        if (a.parts[index] !== b.parts[index]) return a.parts[index] - b.parts[index]
      }
      return comparePrerelease(a.pre, b.pre)
    }

    /** 选取插件本地化文本:当前界面是英文时优先 en,否则优先 zh,最后回落到任意非空语言。 */
    function pickPluginLocalized(value) {
      if (typeof value === 'string') return value
      if (!value || typeof value !== 'object' || Array.isArray(value)) return ''
      const english = T('modePlugin') === 'Plugins'
      const keys = english ? ['en', 'zh', 'zh-CN', 'zh-Hans'] : ['zh', 'zh-CN', 'zh-Hans', 'en']
      for (const key of keys) {
        if (typeof value[key] === 'string' && value[key].trim()) return value[key]
      }
      for (const text of Object.values(value)) {
        if (typeof text === 'string' && text.trim()) return text
      }
      return ''
    }

    /** 把宿主 pluginManager 的本机已安装记录转成站点插件形状(站点目录里没有这个插件时使用)。 */
    function localPluginFromInstalled(installed) {
      const meta = installed?.meta && typeof installed.meta === 'object' ? installed.meta : {}
      const description = pickPluginLocalized(meta.description) || (typeof installed?.description === 'string' ? installed.description : '')
      return {
        id: `local:${installed.name}`,
        local: true,
        name: installed.name,
        title: pickPluginLocalized(meta.title) || installed.name,
        detail: description,
        description,
        version: typeof installed.version === 'string' ? installed.version : '',
        spec: typeof installed.spec === 'string' && installed.spec ? installed.spec : installed.name,
        icon: typeof meta.icon === 'string' ? meta.icon : '',
        isFeatured: false,
        categoryId: null,
        categoryName: '',
        author: '',
        ownerAvatarUrl: '',
        tags: [],
        stars: undefined,
        downloads: undefined,
        homepage: '',
        screenshots: [],
        readme: '',
      }
    }

    /** 插件列表卡:图标 + 标题 + 包名 + 元信息 + 两行简介;整卡可点开详情,右侧直接安装/更新。 */
    function PluginCard({ plugin, installed, updateVersion, installing, updating, onOpen, onInstall, onUpdate }) {
      const title = plugin.title || plugin.name
      const desc = plugin.detail || plugin.description || ''
      const hasUpdate = typeof updateVersion === 'string' && updateVersion !== ''
      const busy = hasUpdate ? updating : installing
      const installButton = h('button', {
        type: 'button',
        className: `dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-plugin-install${installed && !hasUpdate ? '' : ' dsh-skillhub-button-primary'}`,
        disabled: (installed && !hasUpdate) || busy,
        'aria-busy': busy ? 'true' : 'false',
        title: hasUpdate ? T('pluginUpdateTo', { version: updateVersion }) : installed ? T('installed') : T('install'),
        onClick: (event) => {
          event?.stopPropagation?.()
          if (hasUpdate) onUpdate(plugin)
          else if (!installed) onInstall(plugin)
        },
      }, busy ? SPINNER : null,
      hasUpdate ? (updating ? T('pluginUpdating') : T('pluginUpdate')) : installed ? T('installed') : installing ? T('installing') : T('install'))
      return h('li', { className: 'dsh-skillhub-card dsh-skillhub-plugin-card', 'data-plugin-id': plugin.id },
        h('div', { className: 'dsh-skillhub-card-main' },
          h('div', { className: 'dsh-skillhub-card-title' },
            h('div', { className: 'dsh-skillhub-card-lead' },
              h(PluginIcon, { plugin }),
              h('button', { type: 'button', className: 'dsh-skillhub-card-name', onClick: () => onOpen(plugin), title: desc }, title)),
            h('div', { className: 'dsh-skillhub-card-end' },
              plugin.local ? h(Tag, null, T('pluginLocal')) : plugin.isFeatured ? h(Tag, { tone: 'feature' }, T('featured')) : null,
              installButton)),
          plugin.name ? h('div', { className: 'dsh-skillhub-plugin-name', title: plugin.spec || plugin.name }, plugin.name) : null,
          h(PluginMetaRow, { plugin }),
          desc ? h('div', { className: 'dsh-skillhub-desc', title: desc }, desc) : null))
    }

    /** 「最近收录」里的插件小卡(与技能 RailCard 同结构):图标 + 标题 + 安装/更新,元信息一行,简介两行。 */
    function PluginRailCard({ plugin, installed, updateVersion, installing, updating, onOpen, onInstall, onUpdate }) {
      const title = plugin.title || plugin.name
      const desc = plugin.detail || plugin.description || ''
      const hasUpdate = typeof updateVersion === 'string' && updateVersion !== ''
      const busy = hasUpdate ? updating : installing
      const installButton = h('button', {
        type: 'button',
        className: `dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-plugin-install${installed && !hasUpdate ? '' : ' dsh-skillhub-button-primary'}`,
        disabled: (installed && !hasUpdate) || busy,
        'aria-busy': busy ? 'true' : 'false',
        title: hasUpdate ? T('pluginUpdateTo', { version: updateVersion }) : installed ? T('installed') : T('install'),
        onClick: (event) => {
          event?.stopPropagation?.()
          if (hasUpdate) onUpdate(plugin)
          else if (!installed) onInstall(plugin)
        },
      }, busy ? SPINNER : null,
      hasUpdate ? (updating ? T('pluginUpdating') : T('pluginUpdate')) : installed ? T('installed') : installing ? T('installing') : T('install'))
      return h('li', { className: 'dsh-skillhub-rail-card dsh-skillhub-plugin-rail-card', 'data-plugin-id': plugin.id },
        h('div', { className: 'dsh-skillhub-card-title' },
          h('div', { className: 'dsh-skillhub-card-lead' },
            h(PluginIcon, { plugin }),
            h('button', { type: 'button', className: 'dsh-skillhub-card-name', onClick: () => onOpen(plugin), title: desc }, title)),
          h('div', { className: 'dsh-skillhub-card-end' }, installButton)),
        h(PluginMetaRow, { plugin }),
        desc ? h('div', { className: 'dsh-skillhub-desc', title: desc }, desc) : null)
    }

    /** 插件详情弹窗:元信息 + 简介 + README + 安装/更新/卸载/打开插件主页。 */
    function PluginDetailDialog({ plugin, installed, updateVersion, installing, updating, uninstalling, onInstall, onUpdate, onUninstall, onClose }) {
      const dialogRef = useRef(null)
      const [detail, setDetail] = useState({ status: 'loading', data: null, error: '' })
      const [opening, setOpening] = useState(false)
      const [openError, setOpenError] = useState('')
      const [confirmUninstall, setConfirmUninstall] = useState(false)
      const [uninstallError, setUninstallError] = useState('')
      useEffect(() => {
        dialogRef.current?.focus()
        const onKeyDown = (event) => { if (event.key === 'Escape') onClose() }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [onClose])
      useEffect(() => {
        if (plugin.local) {
          setDetail({ status: 'ready', data: plugin, error: '' })
          setConfirmUninstall(false)
          setUninstallError('')
          return undefined
        }
        let cancelled = false
        setDetail({ status: 'loading', data: null, error: '' })
        setConfirmUninstall(false)
        setUninstallError('')
        api('plugin-detail', { id: plugin.id })
          .then((data) => { if (!cancelled) setDetail({ status: 'ready', data: data.detail ?? null, error: '' }) })
          .catch((error) => {
            if (!cancelled) setDetail({ status: 'error', data: null, error: error.code === 'NETWORK' ? T('errorNetwork') : (error.message || T('pluginLoadFailed')) })
          })
        return () => { cancelled = true }
      }, [plugin.id, plugin.local])
      useEffect(() => {
        if (!installed) setConfirmUninstall(false)
      }, [installed])
      const data = detail.data || plugin
      const title = data.title || data.name
      const readme = (data.readme || '').replace(/\r\n?/g, '\n')
      const desc = data.description || data.detail || ''
      const readmeBaseUrls = pluginReadmeBaseUrls(data)
      const screenshots = Array.isArray(data.screenshots) ? data.screenshots.filter((url) => typeof url === 'string' && url) : []
      const openHomepage = () => {
        if (opening) return
        setOpening(true)
        setOpenError('')
        api('plugin-open', { id: plugin.id })
          .catch((error) => setOpenError(error.code === 'NETWORK' ? T('errorNetwork') : (error.message || T('pluginLoadFailed'))))
          .finally(() => setOpening(false))
      }
      const removePlugin = () => {
        if (uninstalling) return
        setUninstallError('')
        Promise.resolve(onUninstall(plugin))
          .then((result) => {
            if (result && result.ok === false) setUninstallError(result.message || T('pluginLoadFailed'))
            else onClose()
          })
          .catch((error) => setUninstallError(error?.message || T('pluginLoadFailed')))
      }
      const updateButton = installed && typeof updateVersion === 'string' && updateVersion !== '' && !confirmUninstall
        ? h('button', {
          type: 'button',
          className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-primary',
          disabled: updating || uninstalling,
          'aria-busy': updating ? 'true' : 'false',
          title: T('pluginUpdateTo', { version: updateVersion }),
          onClick: () => onUpdate(plugin),
        }, updating ? SPINNER : null, updating ? T('pluginUpdating') : T('pluginUpdate'))
        : null
      return h('div', { className: 'dsh-skillhub-overlay', onClick: (event) => { if (event.target === event.currentTarget) onClose() } },
        h('div', {
          className: 'dsh-skillhub-dialog dsh-skillhub-plugin-dialog',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-labelledby': 'dsh-skillhub-plugin-title',
          tabIndex: -1,
          ref: dialogRef,
          onClick: (event) => event.stopPropagation(),
        },
          h('div', { className: 'dsh-skillhub-dialog-head' },
            h(PluginIcon, { plugin: data, className: 'dsh-skillhub-plugin-detail-icon' }),
            h('h2', { id: 'dsh-skillhub-plugin-title', className: 'dsh-skillhub-dialog-title' }, title),
            data.local ? h(Tag, null, T('pluginLocal')) : data.isFeatured ? h(Tag, { tone: 'feature' }, T('featured')) : null,
            h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-icon', 'aria-label': T('dismiss'), title: T('dismiss'), onClick: onClose }, '×')),
          h('div', { className: 'dsh-skillhub-dialog-body' },
            h(PluginMetaRow, { plugin: data }),
            (data.spec || data.name) ? h('div', { className: 'dsh-skillhub-plugin-package' },
              h('span', { className: 'dsh-skillhub-plugin-package-label' }, T('pluginPackage')),
              h('code', { className: 'dsh-skillhub-invoke' }, data.spec || data.name)) : null,
            desc ? h('p', { className: 'dsh-skillhub-paragraph' }, desc) : null,
            screenshots.length ? h('section', { className: 'dsh-skillhub-plugin-screenshots' },
              h('h3', { className: 'dsh-skillhub-plugin-screenshots-title' }, T('pluginScreenshots')),
              h('div', { className: 'dsh-skillhub-plugin-screenshot-grid' },
                screenshots.map((url, index) => h(PluginScreenshot, { key: `${url}#${index}`, url })))) : null,
            detail.status === 'loading'
              ? h(State, { title: T('loading') }, SPINNER)
              : detail.status === 'error'
                ? h('div', { className: 'dsh-skillhub-error', role: 'alert' }, detail.error || T('pluginLoadFailed'))
                : readme
                  ? h(Markdown, { source: readme, baseUrl: readmeBaseUrls })
                  : h('p', { className: 'dsh-skillhub-muted' }, T('pluginNoReadme')),
            (uninstallError || openError)
              ? h('div', { className: 'dsh-skillhub-error', role: 'alert' }, uninstallError || openError)
              : null),
          h('div', { className: 'dsh-skillhub-dialog-foot' },
            h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', onClick: onClose }, T('dismiss')),
            h('div', { className: 'dsh-skillhub-spacer' }),
            data.homepage
              ? h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', disabled: opening, 'aria-busy': opening ? 'true' : 'false', onClick: openHomepage },
                opening ? SPINNER : null, T('pluginOpenHomepage'))
              : null,
            updateButton,
            installed
              ? (uninstalling
                ? h('button', {
                  type: 'button',
                  className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-danger',
                  disabled: true,
                  'aria-busy': 'true',
                }, SPINNER, T('pluginUninstalling'))
                : confirmUninstall
                  ? [
                    h('button', {
                      key: 'cancel-uninstall',
                      type: 'button',
                      className: 'dsh-skillhub-button dsh-skillhub-button-sm',
                      onClick: () => setConfirmUninstall(false),
                    }, T('pluginUninstallCancel')),
                    h('button', {
                      key: 'confirm-uninstall',
                      type: 'button',
                      className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-danger',
                      onClick: removePlugin,
                    }, T('pluginUninstallConfirm')),
                  ]
                  : h('button', {
                    type: 'button',
                    className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-danger',
                    disabled: installing,
                    onClick: () => setConfirmUninstall(true),
                  }, T('pluginUninstall')))
              : h('button', {
                type: 'button',
                className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-primary',
                disabled: installing,
                'aria-busy': installing ? 'true' : 'false',
                onClick: () => onInstall(plugin),
              }, installing ? SPINNER : null, installing ? T('installing') : T('install')))))
    }

    /** 「最近收录」的翻页几何:量出当前屏、总屏数(按卡片宽+间距对齐),算出目标屏的 scrollLeft;末屏不满时贴到末尾。direction 为 null 是自动翻页(末屏绕回第一屏),±1 是手动(到头就停)。 */
    function railMetrics(el) {
      const items = el.querySelectorAll ? el.querySelectorAll('[data-skill-name],[data-plugin-id]') : []
      const first = items[0]
      if (!first) return null
      let gap = 0
      try { gap = Number.parseFloat(getComputedStyle(el).columnGap) || 0 } catch { gap = 0 }
      return { scrollLeft: el.scrollLeft, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, cardWidth: first.getBoundingClientRect().width, gap, count: items.length }
    }
    function railPageOffset(metrics, direction) {
      if (!metrics || !metrics.clientWidth || !metrics.cardWidth || metrics.count <= 0) return null
      const stride = metrics.cardWidth + metrics.gap
      const perPage = Math.max(1, Math.round((metrics.clientWidth + metrics.gap) / stride))
      const pages = Math.ceil(metrics.count / perPage)
      if (pages <= 1) return null
      const stepWidth = stride * perPage
      const maxLeft = Math.max(0, metrics.scrollWidth - metrics.clientWidth)
      const current = metrics.scrollLeft >= maxLeft - 1 ? pages - 1 : Math.min(pages - 1, Math.round(metrics.scrollLeft / stepWidth))
      const target = direction === null ? (current + 1) % pages : Math.min(pages - 1, Math.max(0, current + direction))
      if (target === current) return null
      return target === pages - 1 ? maxLeft : Math.min(maxLeft, target * stepWidth)
    }

    /** 「最近收录」:固定 3 屏,每 5 秒自动翻到下一屏、末屏绕回第一屏;鼠标悬停/键盘聚焦在里面时暂停,头部左右按钮手动翻屏。 */
    function LatestRail({ latest, view, onOpen, onInstall, onRetry, titleKey = 'latestTitle' }) {
      const railRef = useRef(null)
      const pausedRef = useRef(false)
      const scrollToPage = (direction) => {
        const el = railRef.current
        if (!el || typeof el.scrollTo !== 'function') return
        const left = railPageOffset(railMetrics(el), direction)
        if (left !== null) el.scrollTo({ left, behavior: 'smooth' })
      }
      // 自动翻页:元素在每次到点时才从 ref 取(列表晚于挂载到达);切走 tab 即卸载,定时器随之清掉
      useEffect(() => {
        const timer = setInterval(() => {
          if (pausedRef.current || document.hidden) return
          scrollToPage(null)
        }, RAIL_TICK_MS)
        return () => clearInterval(timer)
      }, [])
      let body = null
      if (latest.status === 'loading' || latest.status === 'idle') body = h(State, { title: T('loading') }, SPINNER)
      else if (latest.status === 'error') {
        body = h(State, { title: latest.error }, h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', onClick: onRetry }, T('retry')))
      } else if (latest.items.length > 0) {
        body = h('ul', { className: 'dsh-skillhub-rail', ref: railRef, tabIndex: 0, 'aria-label': T(titleKey),
          onMouseEnter: () => { pausedRef.current = true }, onMouseLeave: () => { pausedRef.current = false },
          onFocus: () => { pausedRef.current = true }, onBlur: () => { pausedRef.current = false } },
          latest.items.map((skill) => h(RailCard, { key: skill.normalizedName, skill, view: view(skill), onOpen, onInstall })))
      }
      if (!body) return null
      const nav = 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-icon'
      return h('section', { className: 'dsh-skillhub-latest', 'aria-label': T(titleKey) },
        h('div', { className: 'dsh-skillhub-rail-head' },
          h('h3', { className: 'dsh-skillhub-section-title' }, T(titleKey)),
          h('div', { className: 'dsh-skillhub-spacer' }),
          latest.items.length > 0 ? h('button', { type: 'button', className: nav, 'aria-label': T('railPrev'), title: T('railPrev'), onClick: () => scrollToPage(-1) }, ICON_BACK) : null,
          latest.items.length > 0 ? h('button', { type: 'button', className: nav, 'aria-label': T('railNext'), title: T('railNext'), onClick: () => scrollToPage(1) }, h('span', { className: 'dsh-skillhub-flip', 'aria-hidden': 'true' }, ICON_BACK)) : null),
        body)
    }

    /** 插件「最近收录」横向栏:结构与技能 LatestRail 一致,卡片用 PluginRailCard(带安装/更新操作)。 */
    function PluginLatestRail({ latest, onOpen, onInstall, onUpdate, isInstalled, updateVersionFor, busy, onRetry }) {
      const railRef = useRef(null)
      const pausedRef = useRef(false)
      const scrollToPage = (direction) => {
        const el = railRef.current
        if (!el || typeof el.scrollTo !== 'function') return
        const left = railPageOffset(railMetrics(el), direction)
        if (left !== null) el.scrollTo({ left, behavior: 'smooth' })
      }
      useEffect(() => {
        const timer = setInterval(() => {
          if (pausedRef.current || document.hidden) return
          scrollToPage(null)
        }, RAIL_TICK_MS)
        return () => clearInterval(timer)
      }, [])
      let body = null
      if (latest.status === 'loading' || latest.status === 'idle') body = h(State, { title: T('loading') }, SPINNER)
      else if (latest.status === 'error') {
        body = h(State, { title: latest.error }, h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', onClick: onRetry }, T('retry')))
      } else if (latest.items.length > 0) {
        body = h('ul', { className: 'dsh-skillhub-rail', ref: railRef, tabIndex: 0, 'aria-label': T('latestTitle'),
          onMouseEnter: () => { pausedRef.current = true }, onMouseLeave: () => { pausedRef.current = false },
          onFocus: () => { pausedRef.current = true }, onBlur: () => { pausedRef.current = false } },
          latest.items.map((plugin) => h(PluginRailCard, {
            key: plugin.id,
            plugin,
            installed: isInstalled(plugin),
            updateVersion: updateVersionFor(plugin),
            installing: busy.includes(plugin.id),
            updating: busy.includes(plugin.id),
            onOpen,
            onInstall,
            onUpdate,
          })))
      }
      if (!body) return null
      const nav = 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-icon'
      return h('section', { className: 'dsh-skillhub-latest', 'aria-label': T('latestTitle') },
        h('div', { className: 'dsh-skillhub-rail-head' },
          h('h3', { className: 'dsh-skillhub-section-title' }, T('latestTitle')),
          h('div', { className: 'dsh-skillhub-spacer' }),
          latest.items.length > 0 ? h('button', { type: 'button', className: nav, 'aria-label': T('railPrev'), title: T('railPrev'), onClick: () => scrollToPage(-1) }, ICON_BACK) : null,
          latest.items.length > 0 ? h('button', { type: 'button', className: nav, 'aria-label': T('railNext'), title: T('railNext'), onClick: () => scrollToPage(1) }, h('span', { className: 'dsh-skillhub-flip', 'aria-hidden': 'true' }, ICON_BACK)) : null),
        body)
    }

    /** 技能详情弹窗:标题栏 / 滚动体 / 底部操作,与插件详情弹窗保持同一套样式。 */
    function SkillDetailDialog({ detail, view, onInstall, onOpenSite, onClose }) {
      const dialogRef = useRef(null)
      useEffect(() => {
        dialogRef.current?.focus()
        const onKeyDown = (event) => { if (event.key === 'Escape') onClose() }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [onClose])
      const skill = detail?.data
      const ready = detail?.status === 'ready' && Boolean(skill)
      // 站点与本地 SKILL.md 多为 CRLF,<pre> 会把 \r 也当成换行而出现双倍空行
      const documentText = (skill?.skillMd || '').replace(/\r\n?/g, '\n')
      let body
      if (!detail || detail.status === 'loading') body = h(State, { title: T('loading') }, SPINNER)
      else if (detail.status === 'error' || !skill) {
        body = h(State, { title: detail.error || T('errorGeneric', { error: '' }), hint: T('emptyHint') })
      } else {
        const factPills = [
          h('span', { key: 'category', className: 'dsh-skillhub-fact-pill' },
            h('span', { className: 'dsh-skillhub-fact-label' }, T('categoryField')),
            h('span', { className: 'dsh-skillhub-fact-value' }, skill.category || '—')),
          skill.version?.versionNo ? h('span', { key: 'version', className: 'dsh-skillhub-fact-pill' },
            h('span', { className: 'dsh-skillhub-fact-label' }, T('version', { version: '' }).trim()),
            h('span', { className: 'dsh-skillhub-fact-value' }, String(skill.version.versionNo))) : null,
          SIZE(skill.version?.packageSize) ? h('span', { key: 'size', className: 'dsh-skillhub-fact-pill' },
            h('span', { className: 'dsh-skillhub-fact-label' }, T('size', { size: '' }).trim()),
            h('span', { className: 'dsh-skillhub-fact-value' }, SIZE(skill.version.packageSize))) : null,
          DATE(skill.updatedAt) ? h('span', { key: 'updated', className: 'dsh-skillhub-fact-pill' },
            h('span', { className: 'dsh-skillhub-fact-label' }, T('updatedAt', { date: '' }).trim()),
            h('span', { className: 'dsh-skillhub-fact-value' }, DATE(skill.updatedAt))) : null,
        ].filter(Boolean)
        body = [
          h('div', { key: 'meta', className: 'dsh-skillhub-skill-head-meta' },
            h('div', { className: 'dsh-skillhub-skill-author-side' },
              h(Author, { name: authorOf(skill), avatarUrl: skill.ownerAvatarUrl }),
              h(Stats, { skill, version: false })),
            h('div', { className: 'dsh-skillhub-skill-facts-inline' }, factPills)),
          skill.description ? h('div', { key: 'desc', className: 'dsh-skillhub-section' }, h('h3', { className: 'dsh-skillhub-section-title' }, T('descriptionTitle')), h('p', { className: 'dsh-skillhub-paragraph' }, skill.description)) : null,
          skill.usageInstructions ? h('div', { key: 'usage', className: 'dsh-skillhub-section' }, h('h3', { className: 'dsh-skillhub-section-title' }, T('usageTitle')), h(Markdown, { source: skill.usageInstructions })) : null,
          h('div', { key: 'doc', className: 'dsh-skillhub-section' },
            h('h3', { className: 'dsh-skillhub-section-title' }, T('documentTitle')),
            documentText ? h(Markdown, { source: documentText }) : h('p', { className: 'dsh-skillhub-muted' }, T('paidHint'))),
        ]
      }
      return h('div', { className: 'dsh-skillhub-overlay', onClick: (event) => { if (event.target === event.currentTarget) onClose() } },
        h('div', {
          className: 'dsh-skillhub-dialog dsh-skillhub-skill-dialog',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-labelledby': 'dsh-skillhub-skill-title',
          tabIndex: -1,
          ref: dialogRef,
          onClick: (event) => event.stopPropagation(),
        },
          h('div', { className: 'dsh-skillhub-dialog-head' },
            h('div', { className: 'dsh-skillhub-dialog-title-wrap' },
              h('h2', { id: 'dsh-skillhub-skill-title', className: 'dsh-skillhub-dialog-title' }, ready ? skill.name : (detail?.name || '')),
              ready ? h(InvokeLabel, { skill }) : null),
            view?.purchased ? h(Tag, null, T('purchased')) : null,
            h('div', { className: 'dsh-skillhub-spacer' }),
            h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-icon', 'aria-label': T('dismiss'), title: T('dismiss'), onClick: onClose }, '×')),
          h('div', { className: 'dsh-skillhub-dialog-body' }, body),
          h('div', { className: 'dsh-skillhub-dialog-foot' },
            h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', onClick: onClose }, T('dismiss')),
            h('div', { className: 'dsh-skillhub-spacer' }),
            h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', onClick: () => onOpenSite('skill', detail.name) }, T('openSite')),
            ready ? h(SkillAction, { skill, view, onInstall, small: true }) : null)))
    }

    /** 已安装技能的 SKILL.md 弹窗:和技能/插件详情弹窗同一套壳子。 */
    function SkillFileDialog({ fileName, file, onClose }) {
      const dialogRef = useRef(null)
      useEffect(() => {
        dialogRef.current?.focus()
        const onKeyDown = (event) => { if (event.key === 'Escape') onClose() }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [onClose])
      const current = file && file.name === fileName ? file : null
      let body
      if (!current || current.status === 'loading') body = h(State, { title: T('loading') }, SPINNER)
      else if (current.status === 'error') body = h(State, { title: current.error })
      else body = h(Markdown, { source: String(current.text || '').replace(/\r\n?/g, '\n') })
      return h('div', { className: 'dsh-skillhub-overlay', onClick: (event) => { if (event.target === event.currentTarget) onClose() } },
        h('div', {
          className: 'dsh-skillhub-dialog dsh-skillhub-skill-dialog',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-labelledby': 'dsh-skillhub-skill-file-title',
          tabIndex: -1,
          ref: dialogRef,
          onClick: (event) => event.stopPropagation(),
        },
          h('div', { className: 'dsh-skillhub-dialog-head' },
            h('h2', { id: 'dsh-skillhub-skill-file-title', className: 'dsh-skillhub-dialog-title' }, `${fileName} · ${T('documentTitle')}`),
            h(InvokeLabel, { skill: { normalizedName: fileName } }),
            h('div', { className: 'dsh-skillhub-spacer' }),
            h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-icon', 'aria-label': T('dismiss'), title: T('dismiss'), onClick: onClose }, '×')),
          h('div', { className: 'dsh-skillhub-dialog-body' }, body),
          h('div', { className: 'dsh-skillhub-dialog-foot' },
            h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', onClick: onClose }, T('dismiss')))))
    }

    /** 「卸载」两步确认:第一下变成「确认卸载」,4 秒内再点一下才真删;点别处/超时自动复位。 */
    function UninstallButton({ skill, busy, onUninstall }) {
      const [confirming, setConfirming] = useState(false)
      const timer = useRef(null)
      useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
      const onClick = () => {
        if (busy) return
        if (!confirming) {
          setConfirming(true)
          timer.current = setTimeout(() => { timer.current = null; setConfirming(false) }, 4000)
          return
        }
        if (timer.current) { clearTimeout(timer.current); timer.current = null }
        setConfirming(false)
        onUninstall(skill)
      }
      return h('button', {
        type: 'button',
        className: `dsh-skillhub-button dsh-skillhub-button-sm${confirming ? ' dsh-skillhub-button-danger' : ''}`,
        title: T(confirming ? 'uninstallHint' : 'uninstall'),
        disabled: busy,
        onClick,
      }, T(busy ? 'uninstalling' : confirming ? 'uninstallConfirm' : 'uninstall'))
    }

    /** 已安装技能列表:点整行看 SKILL.md;行尾仅在版本号不一致时显示「更新」(技能派装的才有)和「卸载」。 */
    function installedHasUpdate(skill, versions) {
      if (!skill?.managed) return false
      const latest = versions?.[skill.normalizedName]?.versionNo
      if (latest == null || String(latest) === '') return false
      // 版本一致不显示;本地版本未知(老版本 sidecar 没记版本)时按可更新处理,确保能升上来
      return !skill.version || String(skill.version) !== String(latest)
    }

    function InstalledList({ skills, busy, versions, onOpenFile, onUpdate, onUninstall, onBack }) {
      return h('div', { className: 'dsh-skillhub' },
        h('div', { className: 'dsh-skillhub-toolbar' },
          h('span', { className: 'dsh-skillhub-title' }, T('installedTitle')),
          skills.length ? h('span', { className: 'dsh-skillhub-meta' }, T('resultCount', { n: skills.length })) : null,
          h('div', { className: 'dsh-skillhub-spacer' }),
          h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', onClick: onBack }, T('back'))),
        skills.length === 0
          ? h(State, { title: T('installedEmpty'), hint: T('installedEmptyHint') })
          : h('ul', { className: 'dsh-skillhub-cards' }, skills.map((skill) => {
            const isBusy = busy.includes(skill.normalizedName)
            const latest = versions?.[skill.normalizedName]?.versionNo
            const hasUpdate = installedHasUpdate(skill, versions)
            const facts = [
              skill.version ? T('installedVersion', { version: skill.version }) : '',
              latest && hasUpdate ? T('updateTo', { version: latest }) : '',
              skill.category || '',
              DATE(skill.installedAt) ? T('updatedAt', { date: DATE(skill.installedAt) }) : '',
              skill.path ? `${T('pathLabel')} ${skill.path}` : '',
            ].filter(Boolean).join(' · ')
            return h('li', { key: skill.normalizedName, className: 'dsh-skillhub-card', 'data-skill-name': skill.normalizedName },
              h('div', { className: 'dsh-skillhub-card-main' },
                h('div', { className: 'dsh-skillhub-card-title' },
                  h('div', { className: 'dsh-skillhub-card-lead' },
                    h('button', { type: 'button', className: 'dsh-skillhub-card-name', onClick: () => onOpenFile(skill), title: T('viewFile') }, skill.title || skill.normalizedName),
                    h(InvokeLabel, { skill }),
                    h(Tag, { tone: skill.managed ? 'done' : '' }, T(skill.managed ? 'managed' : 'unmanaged'))),
                  h('div', { className: 'dsh-skillhub-card-end' },
                    hasUpdate ? h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', disabled: isBusy, title: T('updateTo', { version: latest }), onClick: () => onUpdate(skill) }, T(isBusy ? 'updating' : 'update')) : null,
                    h(UninstallButton, { skill, busy: isBusy, onUninstall }))),
                h('div', { className: 'dsh-skillhub-meta', title: skill.path }, facts),
                skill.description ? h('div', { className: 'dsh-skillhub-desc', title: skill.description }, skill.description) : null))
          })))
    }

    // ── tab 根组件 ─────────────────────────────────────────────────────────
    /**
     * 已登录后的账户入口:头像 + 昵称,点开一个下拉菜单(进入官网)。
     * 退出登录只保留在官网;插件面板不再提供退出入口。
     * 点外面 / Esc / 窗口失焦都会收起;Esc 收起后焦点回到触发器。
     */
    /** 发布 / 更新技能弹窗:选本地技能 → 确认信息(frontmatter 自动预填)→ 提交;自己已发布的技能标记为「可更新」,可直接发新版本。 */
    /** 把宿主「批量检查本地技能」的结果整理成弹窗用的逐技能状态:能发布的 / 技能派上已有的 / 坏包的;没有结果的按坏包处理。 */
    function publishChecks(names, results, userId) {
      const broken = (error) => {
        const code = error?.code
        return { status: code === 'NO_SKILL_MD' ? 'no-skill-md' : 'broken', error: code === 'NETWORK' ? T('errorNetwork') : error?.message || T('publishFailed') }
      }
      return Object.fromEntries(names.map((name) => {
        const result = results[name]
        if (!result) return [name, broken(null)]
        if (result.error) return [name, broken(result.error)]
        return [name, result.existing
          ? { status: userId && result.existing.ownerUserId && result.existing.ownerUserId === userId ? 'updatable' : 'exists', skill: result.skill, existing: result.existing }
          : { status: 'ready', skill: result.skill }]
      }))
    }

    function PublishDialog({ categories, skills, checks, userId, onClose, onPublished, onNeedLogin, onOpenDetail }) {
      const isMine = (check) => Boolean(userId && check?.existing?.ownerUserId && check.existing.ownerUserId === userId)
      const [step, setStep] = useState('select') // select | form | done
      const [query, setQuery] = useState('')
      // checks:打开前就检查完的逐技能结果 normalizedName → { status: ready|exists|no-skill-md|broken, skill?, existing?, error? }
      // (「发布技能」按钮上检查,检查完才打开弹窗,所以弹窗里没有检查中状态)
      const [form, setForm] = useState(null)
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')
      const [result, setResult] = useState(null)
      const overlayRef = useRef(null)
      const dialogRef = useRef(null)
      const closeRef = useRef(onClose)
      closeRef.current = onClose

      // Esc 关闭;遮罩上拦住滚轮,不让页面在弹窗底下跟着滚
      useEffect(() => {
        const onKey = (event) => { if (event.key === 'Escape' && !busy) { event.stopPropagation(); closeRef.current() } }
        const overlay = overlayRef.current
        const dialog = dialogRef.current
        const onWheel = (event) => { if (!dialog || !dialog.contains(event.target)) event.preventDefault() }
        document.addEventListener('keydown', onKey)
        if (overlay) overlay.addEventListener('wheel', onWheel, { passive: false })
        return () => {
          document.removeEventListener('keydown', onKey)
          if (overlay) overlay.removeEventListener('wheel', onWheel)
        }
      }, [busy])

      const pick = (skill, check, update = false) => {
        const info = check.skill
        const wanted = String(info.categoryText || '').trim().toLowerCase()
        const matched = wanted
          ? categories.find((item) => { const display = String(item.displayName || '').toLowerCase(); const name = String(item.name || '').toLowerCase(); return display === wanted || name === wanted || wanted.includes(display) || display.includes(wanted) })
          : undefined
        const fallback = categories.find((item) => item.name === 'common') ?? categories[0]
        setForm({
          name: info.normalizedName,
          mode: update ? 'update' : 'publish',
          slug: info.slug,
          displayName: info.displayName || info.normalizedName,
          categoryId: (matched ?? fallback)?.id ?? '',
          description: info.description || '',
          usageInstructions: '',
          currentVersion: update ? (check.existing.versionNo ?? 1) : null,
          isFree: true,
          price: '',
          files: info.files,
          sizeText: info.sizeText,
          excluded: (info.excluded || []).length,
        })
        setError('')
        setStep('form')
      }

      const submit = async () => {
        // 收费时价格必须是 1 ~ 9999 的整数积分(与技能派后台同一规则),不合格就地提示、不发请求
        const update = form.mode === 'update'
        const price = String(form.price ?? '').trim()
        const priceNumber = Number(price)
        if (!update && !form.isFree && !(price !== '' && Number.isInteger(priceNumber) && priceNumber >= 1 && priceNumber <= 9999)) {
          setError(T('publishPriceInvalid'))
          return
        }
        setBusy(true)
        setError('')
        try {
          const data = await api('publish', { name: form.name, mode: form.mode, displayName: form.displayName, categoryId: form.categoryId, description: form.description, usageInstructions: form.usageInstructions, isFree: !!form.isFree, price: form.isFree ? null : priceNumber })
          setResult(data.result ?? null)
          setStep('done')
          onPublished(data.result ?? null)
        } catch (failure) {
          if (failure?.code === 'UNAUTHORIZED') onNeedLogin(update)
          else setError(failure?.code === 'NETWORK' ? T('errorNetwork') : failure?.message || T(update ? 'publishNotUpdated' : 'publishFailed'))
        } finally { setBusy(false) }
      }

      const statusOf = (check) => {
        // 弹窗打开前检查就做完了;没有结果只可能是检查之后新装进来的技能,标成「未检查」而不是永远转圈
        if (!check || check.status === 'checking') return h('span', { className: 'dsh-skillhub-publish-status', title: T('publishUnchecked') }, h(Tag, null, T('publishUnchecked')))
        if (check.status === 'ready') {
          return h('span', { className: 'dsh-skillhub-publish-status' },
            h(Tag, { tone: 'done' }, T('publishReady')),
            h('span', { className: 'dsh-skillhub-muted' }, T('publishFiles', { n: check.skill.files, size: check.skill.sizeText })))
        }
        if (check.status === 'updatable' || check.status === 'exists') {
          const by = T('publishExistsBy', { name: check.existing.ownerDisplayName || T('unknownAuthor'), version: check.existing.versionNo ?? 1 })
          if (check.status === 'exists') return h('span', { className: 'dsh-skillhub-publish-status', title: check.existing.ownerUserId ? T('publishOthersExists', { version: check.existing.versionNo ?? 1 }) : by },
            h(Tag, { tone: 'paid' }, T('publishExists')))
          return h('span', { className: 'dsh-skillhub-publish-status', title: by },
            h(Tag, { tone: 'feature' }, T('publishUpdatable')),
            h('span', { className: 'dsh-skillhub-muted' }, by))
        }
        return h('span', { className: 'dsh-skillhub-publish-status', title: check.error || '' }, h(Tag, null, check.status === 'no-skill-md' ? T('publishNoSkillMd') : T('publishBroken')))
      }

      let content
      let foot
      if (step === 'select') {
        const needle = query.trim().toLowerCase()
        // 已发布且不是自己作者的技能不展示;自己发布的留下来供更新
        const shown = (skill) => checks[skill.normalizedName]?.status !== 'exists'
        const visible = skills.filter((skill) => shown(skill) && (!needle
          || skill.normalizedName.toLowerCase().includes(needle)
          || String(skill.title || '').toLowerCase().includes(needle)
          || String(skill.description || '').toLowerCase().includes(needle)))
        const allPublished = skills.length > 0 && skills.every((skill) => checks[skill.normalizedName]?.status === 'exists')
        content = [h('div', { className: 'dsh-skillhub-dialog-select' },
          skills.length
            ? h('div', { className: 'dsh-skillhub-searchbox dsh-skillhub-dialog-search' }, ICON_SEARCH,
              h('input', { type: 'search', className: 'dsh-skillhub-search', value: query, placeholder: T('publishSearch'), 'aria-label': T('publishSearchLabel'), autoFocus: true, onChange: (event) => setQuery(event.target.value) }))
            : null,
          skills.length === 0
            ? h(State, { title: T('publishNoSkills') })
            : visible.length === 0
              ? h(State, { title: needle ? T('publishEmpty') : allPublished ? T('publishAllExists') : T('publishEmpty') })
              : h('ul', { className: 'dsh-skillhub-publish-list', role: 'list' }, visible.map((skill) => {
                const check = checks[skill.normalizedName]
                const disabled = !check || (check.status !== 'ready' && check.status !== 'updatable')
                return h('li', { key: skill.normalizedName },
                  h('button', { type: 'button', className: 'dsh-skillhub-publish-row', disabled, 'aria-disabled': disabled ? 'true' : 'false', onClick: () => pick(skill, check, check.status === 'updatable') },
                    h('div', { className: 'dsh-skillhub-publish-main' },
                      h('div', { className: 'dsh-skillhub-publish-name' }, skill.title || skill.normalizedName, h(InvokeLabel, { skill })),
                      h('div', { className: 'dsh-skillhub-publish-desc' }, skill.description || (check?.skill ? T('publishFiles', { n: check.skill.files, size: check.skill.sizeText }) : ''))),
                    statusOf(check)))
              })))]
        foot = [h('div', { className: 'dsh-skillhub-spacer' }), h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', onClick: onClose }, T('publishCancel'))]
      } else if (step === 'form') {
        const update = form.mode === 'update'
        const field = (label, control, hint) => h('div', { className: 'dsh-skillhub-field' },
          label ? h('label', { className: 'dsh-skillhub-field-label' }, label) : null,
          control,
          hint ? h('div', { className: 'dsh-skillhub-field-hint' }, hint) : null)
        content = [
          field(T('publishName'),
            h('input', { className: 'dsh-skillhub-input', value: form.displayName, autoFocus: true, onChange: (event) => setForm({ ...form, displayName: event.target.value }) }),
            T('publishSlug', { slug: form.slug })),
          field(T('publishCategory'),
            h('div', { className: 'dsh-skillhub-selectbox dsh-skillhub-selectbox-field' },
              h('select', { className: 'dsh-skillhub-select', value: form.categoryId, 'aria-label': T('publishCategory'), disabled: !categories.length, onChange: (event) => setForm({ ...form, categoryId: event.target.value }) },
                categories.map((item) => h('option', { key: item.id, value: item.id }, item.displayName))),
              SELECT_CHEVRON)),
          field(T('publishDescription'),
            h('textarea', { className: 'dsh-skillhub-textarea', rows: 3, value: form.description, placeholder: T('publishDescriptionHint'), onChange: (event) => setForm({ ...form, description: event.target.value }) })),
          // 更新保留站点原有定价,定价控件只在首次发布时显示
          update ? null : field(null,
            h('div', { className: 'dsh-skillhub-pricing' },
              h('div', { className: 'dsh-skillhub-segtabs', role: 'tablist', 'aria-label': T('publishPricing') },
                h('button', { type: 'button', role: 'tab', className: 'dsh-skillhub-segtab', 'aria-selected': form.isFree ? 'true' : 'false', onClick: () => setForm({ ...form, isFree: true }) }, T('publishTabFree')),
                h('button', { type: 'button', role: 'tab', className: 'dsh-skillhub-segtab', 'aria-selected': form.isFree ? 'false' : 'true', onClick: () => setForm({ ...form, isFree: false }) }, T('publishTabPaid'))),
              form.isFree
                ? h('span', { className: 'dsh-skillhub-field-hint' }, T('publishFreeHint'))
                : h('div', { className: 'dsh-skillhub-pricebox' },
                  h('input', { className: 'dsh-skillhub-input', type: 'number', min: 1, max: 9999, step: 1, inputMode: 'numeric', value: form.price, placeholder: '1 ~ 9999', 'aria-label': T('publishPrice'), onChange: (event) => setForm({ ...form, price: event.target.value }) }),
                  h('span', { className: 'dsh-skillhub-price-unit' }, T('publishPriceUnit')),
                  h('span', { className: 'dsh-skillhub-field-hint dsh-skillhub-price-hint', title: T('publishPriceHint') }, T('publishPriceHint'))))),
          field(T('publishUsage'),
            h('textarea', { className: 'dsh-skillhub-textarea', rows: 4, value: form.usageInstructions, placeholder: T('publishUsageHint'), onChange: (event) => setForm({ ...form, usageInstructions: event.target.value }) }),
            T('publishUsageHint')),
          update ? h('div', { className: 'dsh-skillhub-field-hint' }, T('publishUpdateVersion', { version: form.currentVersion ?? 1 }), ' · ', T('publishPricingUnchanged')) : null,
          h('div', { className: 'dsh-skillhub-field-hint' },
            T('publishFiles', { n: form.files, size: form.sizeText }),
            form.excluded ? ` · ${T('publishExcluded', { n: form.excluded })}` : '',
            update ? '' : ` · ${form.isFree ? T('publishPricingFree') : T('publishPaidSummary', { price: String(form.price ?? '').trim() || '?' })}`),
          error ? h('div', { className: 'dsh-skillhub-error', role: 'alert' }, error) : null,
        ]
        foot = [
          h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', disabled: busy, onClick: () => setStep('select') }, T('publishBack')),
          h('div', { className: 'dsh-skillhub-spacer' }),
          h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-primary', disabled: busy || !form.displayName.trim() || !form.description.trim(), onClick: submit },
            busy ? (update ? T('publishUpdating') : T('publishSubmitting')) : (update ? T('publishUpdateSubmit') : T('publishSubmit'))),
        ]
      } else {
        content = [h('div', { className: 'dsh-skillhub-dialog-done' }, T(form.mode === 'update' ? 'publishUpdateDoneText' : 'publishDoneText', { name: result?.skill?.name ?? form.displayName, version: result?.version?.versionNo ?? (form.currentVersion ?? 1) + 1 }))]
        foot = [
          h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', onClick: onClose }, T('publishClose')),
          h('div', { className: 'dsh-skillhub-spacer' }),
          h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-primary', onClick: () => { onClose(); onOpenDetail(result?.skill?.normalizedName) } }, T('publishView')),
        ]
      }
      const stepLabel = step === 'select' ? T('publishStepSelect') : step === 'form' ? (form?.mode === 'update' ? T('publishUpdateTitle') : T('publishStepForm')) : T(form?.mode === 'update' ? 'publishUpdateStepDone' : 'publishStepDone')
      return h('div', { className: 'dsh-skillhub-overlay', ref: overlayRef, onMouseDown: (event) => { if (event.target === event.currentTarget && !busy) onClose() } },
        h('div', { className: 'dsh-skillhub-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dsh-skillhub-publish-title', ref: dialogRef, tabIndex: -1 },
          h('div', { className: 'dsh-skillhub-dialog-head' },
            h('h2', { id: 'dsh-skillhub-publish-title', className: 'dsh-skillhub-dialog-title' }, T(form?.mode === 'update' ? 'publishUpdateTitle' : 'publishTitle')),
            h('span', { className: 'dsh-skillhub-dialog-step' }, stepLabel),
            h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-icon', 'aria-label': T('publishClose'), title: T('publishClose'), disabled: busy, onClick: onClose }, '×')),
          h('div', { className: 'dsh-skillhub-dialog-body' }, content),
          h('div', { className: 'dsh-skillhub-dialog-foot' }, foot)))
    }

    /** 插件发布弹窗:在插件端填写信息,直接提交站点插件收录接口(不再跳官网)。 */
    function PluginPublishDialog({ categories, onClose, onPublished, onNeedLogin }) {
      const [step, setStep] = useState('form') // form | done
      const [form, setForm] = useState({ name: '', title: '', categoryId: '' })
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')
      const [result, setResult] = useState(null)
      const overlayRef = useRef(null)
      const dialogRef = useRef(null)
      const closeRef = useRef(onClose)
      closeRef.current = onClose

      useEffect(() => {
        dialogRef.current?.focus()
        const onKey = (event) => { if (event.key === 'Escape' && !busy) { event.stopPropagation(); closeRef.current() } }
        const overlay = overlayRef.current
        const dialog = dialogRef.current
        const onWheel = (event) => { if (!dialog || !dialog.contains(event.target)) event.preventDefault() }
        document.addEventListener('keydown', onKey)
        if (overlay) overlay.addEventListener('wheel', onWheel, { passive: false })
        return () => {
          document.removeEventListener('keydown', onKey)
          if (overlay) overlay.removeEventListener('wheel', onWheel)
        }
      }, [busy])

      const field = (label, control, hint) => h('div', { className: 'dsh-skillhub-field' },
        label ? h('label', { className: 'dsh-skillhub-field-label' }, label) : null,
        control,
        hint ? h('div', { className: 'dsh-skillhub-field-hint' }, hint) : null)
      const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }))
      const submit = async () => {
        const name = form.name.trim()
        const title = form.title.trim()
        if (!name) { setError(T('pluginPublishNameRequired')); return }
        if (name.length < 2 || name.length > 214 || !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(name)) { setError(T('pluginPublishNameInvalid')); return }
        if (!title) { setError(T('pluginPublishTitleRequired')); return }
        const payload = { name, title }
        if (form.categoryId) payload.categoryId = form.categoryId
        setBusy(true)
        setError('')
        try {
          const data = await api('plugin-publish', payload)
          setResult(data.plugin ?? null)
          setStep('done')
          onPublished?.(data.plugin ?? null)
        } catch (failure) {
          if (failure?.code === 'UNAUTHORIZED') onNeedLogin()
          else setError(failure?.code === 'NETWORK' ? T('errorNetwork') : failure?.message || T('pluginPublishFailed'))
        } finally { setBusy(false) }
      }

      let content
      let foot
      if (step === 'form') {
        content = [
          h('p', { key: 'intro', className: 'dsh-skillhub-muted' }, T('pluginPublishIntro')),
          field(T('pluginPublishName'),
            h('input', { className: 'dsh-skillhub-input', value: form.name, autoFocus: true, placeholder: 'dsh-my-plugin', 'aria-label': T('pluginPublishName'), onChange: (event) => update('name', event.target.value) }),
            T('pluginPublishNameHint')),
          field(T('pluginPublishTitleLabel'),
            h('input', { className: 'dsh-skillhub-input', value: form.title, 'aria-label': T('pluginPublishTitleLabel'), onChange: (event) => update('title', event.target.value) })),
          field(T('pluginPublishCategory'),
            h('div', { className: 'dsh-skillhub-selectbox dsh-skillhub-selectbox-field' },
              h('select', { className: 'dsh-skillhub-select', value: form.categoryId, 'aria-label': T('pluginPublishCategory'), disabled: !categories?.length, onChange: (event) => update('categoryId', event.target.value) },
                h('option', { value: '' }, T('pluginPublishUncategorized')),
                (categories || []).map((item) => h('option', { key: item.id, value: item.id }, item.displayName || item.name))),
              SELECT_CHEVRON)),
          error ? h('div', { key: 'error', className: 'dsh-skillhub-error', role: 'alert' }, error) : null,
        ]
        foot = [
          h('div', { className: 'dsh-skillhub-spacer' }),
          h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', disabled: busy, onClick: onClose }, T('dismiss')),
          h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-primary', disabled: busy, 'aria-busy': busy ? 'true' : 'false', onClick: submit },
            busy ? SPINNER : null, busy ? T('pluginPublishSubmitting') : T('pluginPublishSubmit')),
        ]
      } else {
        content = [
          h('div', { key: 'done', className: 'dsh-skillhub-dialog-done' }, T('pluginPublishDoneText', { name: result?.title || result?.name || form.name.trim() })),
          h('p', { key: 'hint', className: 'dsh-skillhub-muted' }, T('pluginPublishDoneHint')),
        ]
        foot = [
          h('div', { className: 'dsh-skillhub-spacer' }),
          h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-primary', onClick: onClose }, T('dismiss')),
        ]
      }
      const stepLabel = step === 'form' ? T('pluginPublishStepForm') : T('pluginPublishStepDone')
      return h('div', { className: 'dsh-skillhub-overlay', ref: overlayRef, onMouseDown: (event) => { if (event.target === event.currentTarget && !busy) onClose() } },
        h('div', { className: 'dsh-skillhub-dialog dsh-skillhub-plugin-publish-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dsh-skillhub-plugin-publish-title', ref: dialogRef, tabIndex: -1 },
          h('div', { className: 'dsh-skillhub-dialog-head' },
            h('h2', { id: 'dsh-skillhub-plugin-publish-title', className: 'dsh-skillhub-dialog-title' }, T('pluginPublishDialogTitle')),
            h('span', { className: 'dsh-skillhub-dialog-step' }, stepLabel),
            h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-icon', 'aria-label': T('dismiss'), title: T('dismiss'), disabled: busy, onClick: onClose }, '×')),
          h('div', { className: 'dsh-skillhub-dialog-body' }, content),
          h('div', { className: 'dsh-skillhub-dialog-foot' }, foot)))
    }

    /** 付款倒计时 mm:ss;超过一小时就显示 hh:mm:ss。 */
    function countdownText(ms) {
      const total = Math.max(0, Math.ceil(ms / 1000))
      const pad = (n) => String(n).padStart(2, '0')
      const h = Math.floor(total / 3600)
      const m = Math.floor((total % 3600) / 60)
      const s = total % 60
      return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
    }

    /** 会员权益行:「每日免费下载 20 次,智能克隆 不限次」。 */
    function quotaText(n) {
      return n === null || n === undefined ? T('payUnlimited') : T('payTimes', { n })
    }

    /**
     * 充值 / 开通会员弹窗(微信支付,不离开插件)。
     * 选档 → 宿主向站点下单 → 页内显示站点签发的支付二维码 → 轮询订单状态,PAID 即刷新账户并提示。
     * 会员档位表优先用站点 /api/membership 下发的 tiers(价格以站点为准),没拿到时退回宿主镜像;
     * 按钮文案照官网规则:未开通 → 开通;更高档 → 升级(补差价);同档 → 续费;更低档 → 禁用。
     * 关掉弹窗不取消订单:进行中的付款记在 flow(sessionStorage),条幅上留「继续付款」入口,切 tab 回来接着付。
     */
    function PayDialog({ mode, user, initialTier, onClose, onPaid, onOpenExternal, resume, onFlowChange, reason }) {
      const isMember = mode === 'member'
      // 进行中的付款既写 sessionStorage(切 tab 回来能续上)也回报给父级(条幅上留「继续付款」入口)
      const setFlowEntry = (entry) => { writeFlow(entry); onFlowChange?.(entry) }
      const [step, setStep] = useState(resume ? 'pay' : 'choose') // choose | pay
      const [packages, setPackages] = useState(null)
      const [tiers, setTiers] = useState(null)
      const [membership, setMembership] = useState(undefined) // undefined = 还没回来;null = 没有
      const [selected, setSelected] = useState(isMember ? (initialTier || 'GOLD') : 'sp100')
      const [order, setOrder] = useState(resume?.order ?? null)
      const [payState, setPayState] = useState(resume ? 'waiting' : 'idle') // idle | creating | waiting | expired | error
      const [error, setError] = useState('')
      const [qrBroken, setQrBroken] = useState(false)
      const [now, setNow] = useState(Date.now())
      const [membershipTick, setMembershipTick] = useState(0)
      const [limitedLeft, setLimitedLeft] = useState(LIMITED_PERIOD_MS)
      const dialogRef = useRef(null)
      const seq = useRef(0)
      // 「续付」只在挂载那一刻有意义:下单后父级会立刻把订单记进 flow,resume 随之变真——
      // 首轮查单的时机要看挂载时是不是续付,不能每次 effect 跑都重新读 resume(否则刚下的单会立刻查一次)
      const resumedOnMount = useRef(Boolean(resume))
      useEffect(() => () => { seq.current += 1 }, [])
      // 聚焦对话框;Esc 关闭
      useEffect(() => {
        dialogRef.current?.focus()
        const onKeyDown = (event) => { if (event.key === 'Escape') onClose() }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [onClose])
      // 倒计时每秒走一格(只在等付款时)
      useEffect(() => {
        if (payState !== 'waiting' || !order?.expiresAt) return undefined
        setNow(Date.now())
        const timer = setInterval(() => setNow(Date.now()), 1000)
        return () => clearInterval(timer)
      }, [payState, order?.expiresAt])
      // 限时倒计时每秒一格(弹窗开着才走,组件只在弹窗打开时挂载)
      useEffect(() => {
        const tick = () => {
          const elapsed = (Date.now() - LIMITED_ANCHOR) % LIMITED_PERIOD_MS
          setLimitedLeft(LIMITED_PERIOD_MS - elapsed)
        }
        tick()
        const timer = setInterval(tick, 1000)
        return () => clearInterval(timer)
      }, [])
      // 档位表:充值拿宿主镜像;会员拿站点下发的 tiers(含当前等级)
      useEffect(() => {
        let cancelled = false
        if (isMember) {
          api('membership').then((data) => {
            if (cancelled) return
            const info = data.membership
            setMembership(info ?? null)
            const list = Array.isArray(info?.tiers) ? info.tiers : []
            setTiers(list.length ? list : null)
          }).catch(() => { if (!cancelled) { setMembership(null); setTiers(null) } })
        } else {
          api('recharge-packages').then((data) => { if (!cancelled) setPackages(Array.isArray(data.packages) ? data.packages : []) }).catch(() => { if (!cancelled) setPackages([]) })
        }
        return () => { cancelled = true }
      }, [isMember, membershipTick])
      // 等付款:每 5s 查一次订单状态(照官网节奏),窗口回到前台立刻查;PAID → 刷新账户
      useEffect(() => {
        if (payState !== 'waiting' || !order) return undefined
        const orderNo = order.orderNo
        let cancelled = false
        let timer = null
        let inFlight = false
        const tick = async () => {
          if (cancelled || inFlight) return
          if (order.expiresAt && Date.now() > new Date(order.expiresAt).getTime()) {
            setFlowEntry(null); setPayState('expired'); return
          }
          inFlight = true
          let repeat = true
          try {
            const data = await api('order-status', { orderNo })
            if (cancelled) return
            if (data.status === 'PAID') {
              repeat = false
              setFlowEntry(null)
              setPayState('idle')
              onPaid(isMember ? 'member' : 'points')
              onClose()
              return
            }
            if (data.status === 'CANCELLED') { repeat = false; setFlowEntry(null); setPayState('expired') }
          } catch (failure) {
            if (!cancelled && failure.code !== 'NETWORK') { repeat = false; setFlowEntry(null); setError(failure.message); setPayState('error') }
          } finally { inFlight = false }
          if (repeat && !cancelled) timer = setTimeout(tick, PAY_TICK_MS)
        }
        const onFocus = () => { if (timer) { clearTimeout(timer); timer = null }; tick() }
        timer = setTimeout(tick, resumedOnMount.current ? 0 : 1500)
        window.addEventListener('focus', onFocus)
        return () => { cancelled = true; if (timer) clearTimeout(timer); window.removeEventListener('focus', onFocus) }
      }, [payState, order?.orderNo])
      const submit = async (tier) => {
        setError('')
        setQrBroken(false)
        setPayState('creating')
        const current = ++seq.current
        const chosenTier = tier || selected
        try {
          const data = isMember ? await api('membership-create', { tier: chosenTier }) : await api('recharge-create', { packageId: selected })
          if (current !== seq.current) return
          const entry = { type: 'pay', mode, orderNo: data.order.orderNo, order: data.order, startedAt: Date.now() }
          setFlowEntry(entry)
          setOrder(data.order)
          setPayState('waiting')
          setStep('pay')
        } catch (failure) {
          if (current !== seq.current) return
          setError(failure.code === 'NETWORK' ? T('errorNetwork') : failure.message)
          setPayState('error')
        }
      }
      const cancelOrder = async () => {
        if (order) { try { await api('order-cancel', { orderNo: order.orderNo }) } catch { /* 站点没取消成功也不影响本地放下 */ } }
        setFlowEntry(null)
        setOrder(null)
        setQrBroken(false)
        setError('')
        setPayState('idle')
        setStep('choose')
        if (isMember) setMembershipTick((n) => n + 1)
      }
      const tierRank = { GOLD: 1, PLATINUM: 2, DIAMOND: 3 }
      // 站点对没有会员的用户回 level: "NONE"(真机实测),不是 null —— 按档位表里有的才算一个等级
      const levelOf = (info) => { const key = String(info?.level ?? '').toUpperCase(); return tierRank[key] ? key : '' }
      const currentLevel = isMember && membership?.active ? levelOf(membership) : ''
      const currentPrice = currentLevel ? (tiers || []).find((item) => item.tier === currentLevel)?.price : 0
      /** 官网规则:未开通→开通;更高档→升级(补差价);同档→续费;更低档→禁用。 */
      const tierAction = (item) => {
        const price = Number(item.price) || 0
        const perYear = T('payPerYear')
        if (!currentLevel) return { text: T('payActionOpen', { price, perYear }), disabled: false }
        const diff = (tierRank[item.tier] || 0) - (tierRank[currentLevel] || 0)
        if (diff > 0) return { text: T('payActionUpgrade', { price: price - (Number(currentPrice) || 0), perYear }), disabled: false }
        if (diff === 0) return { text: T('payActionRenew', { price, perYear }), disabled: false }
        return { text: T('payActionLower'), disabled: true }
      }
      const title = isMember ? T('payMemberTitle') : T('payRechargeTitle')
      const expiresMs = order?.expiresAt ? new Date(order.expiresAt).getTime() - now : 0
      const waiting = payState === 'waiting'
      const busy = payState === 'creating'
      let content
      if (step === 'choose') {
        if (isMember) {
          const list = tiers || Object.entries(MEMBERSHIP_TIERS_FALLBACK).map(([tier, item]) => ({ tier, ...item }))
          // 权益行:照官网——每日免费下载、可免费下载的技能价格上限、推广代理(白金/钻石)
          const benefitsOf = (item) => {
            const rows = []
            const quota = item.downloadQuota
            rows.push(quota === null || quota === undefined
              ? T('payBenefitDownload', { quota: T('payUnlimited') })
              : T('payBenefitDownload', { quota: T('payTimes', { n: quota }) }))
            const limit = item.maxPrice === undefined
              ? ({ GOLD: 100, PLATINUM: 300, DIAMOND: null })[item.tier]
              : item.maxPrice
            rows.push(limit === null || limit === undefined
              ? T('payBenefitAllPrice')
              : T('payBenefitMaxPrice', { price: limit }))
            if (item.agentGrant) rows.push(T('payBenefitAgent'))
            return rows
          }
          // 站点没回额度字段时不显示用量行(别把 undefined 当成「不限次」)
          const quotaKnown = membership && membership.downloadQuota !== undefined
          const memberUsage = quotaKnown
            ? membership.downloadQuota === null
              ? T('payUsageUnlimited')
              : T('payUsage', { used: Number(membership.downloadUsedToday) || 0, quota: membership.downloadQuota })
            : ''
          const usageFull = quotaKnown && membership.downloadQuota !== null && Number(membership.downloadUsedToday) >= Number(membership.downloadQuota)
          const hasLevel = Boolean(membership && String(membership.level ?? '') !== '' && String(membership.level ?? '').toUpperCase() !== 'NONE')
          content = [
            h('h2', { id: 'dsh-skillhub-pay-title', className: 'dsh-skillhub-member-title' },
              h('span', { className: 'dsh-skillhub-member-title-lead' }, T('payMemberTitleLead')),
              T('payMemberTitleTail')),
            h('p', { className: 'dsh-skillhub-member-subtitle' }, T('payMemberSubtitle')),
            isMember && reason === 'download_limit' ? h('div', { className: 'dsh-skillhub-pay-limit', role: 'status' }, T('payLimitReason')) : null,
            membership === undefined
              ? h('p', { className: 'dsh-skillhub-member-usage' }, SPINNER, T('payLoading'))
              : memberUsage
                ? h('p', { className: `dsh-skillhub-member-usage${usageFull ? ' dsh-skillhub-member-usage--full' : ''}` }, memberUsage)
                : null,
            // 已开通/已过期的档位状态条:照官网的灰底小条
            hasLevel
              ? h('div', { className: 'dsh-skillhub-member-current' },
                  h('span', { className: 'dsh-skillhub-member-current-name' },
                    h('span', { className: `dsh-skillhub-member-crown-wrap dsh-skillhub-member-tier--${String(membership.level).toLowerCase()}` }, ICON_MEMBER_CROWN),
                    membership.label || membership.level,
                    membership.active ? null : h('span', { className: 'dsh-skillhub-member-expired' }, T('payExpiredTag'))),
                  h('span', { className: 'dsh-skillhub-member-current-date' },
                    membership.expiresAt ? T('payValidUntil', { date: new Date(membership.expiresAt).toLocaleDateString() }) : ''))
              : null,
            // 普通会员对比卡(灰色,不可购买);常驻渲染,会员状态回来前先不带「当前档位」徽标
            h('div', { className: 'dsh-skillhub-member-card dsh-skillhub-member-card--normal' },
              h('div', { className: 'dsh-skillhub-member-card-main' },
                h('div', { className: 'dsh-skillhub-member-card-head' },
                  h('span', { className: 'dsh-skillhub-member-crown-wrap dsh-skillhub-member-tier--normal' }, ICON_MEMBER_CROWN),
                  h('span', { className: 'dsh-skillhub-member-card-name' }, T('payNormalMember')),
                  membership !== undefined && !currentLevel ? h('span', { className: 'dsh-skillhub-member-current-badge' }, T('payCurrentTierBadge')) : null),
                h('div', { className: 'dsh-skillhub-member-benefit dsh-skillhub-member-benefit--off' }, ICON_BENEFIT_CROSS, T('payFreeQuota'))),
              h('div', { className: 'dsh-skillhub-member-card-side' },
                h('span', { className: 'dsh-skillhub-member-free' }, T('payFreePrice')))),
            h('div', { className: 'dsh-skillhub-member-list', role: 'radiogroup', 'aria-label': title },
              list.map((item) => {
                const rank = tierRank[item.tier] || 0
                const action = tierAction(item)
                const active = selected === item.tier || (!selected && rank === 1)
                const tierKey = String(item.tier || '').toLowerCase()
                const isCurrent = currentLevel === item.tier
                return h('div', {
                  key: item.tier,
                  className: `dsh-skillhub-member-card dsh-skillhub-member-tier--${tierKey}${active ? ' dsh-skillhub-member-card--active' : ''}`,
                  role: 'radio',
                  'aria-checked': active ? 'true' : 'false',
                  'data-tier': item.tier,
                  tabIndex: 0,
                  onClick: () => setSelected(item.tier),
                  onKeyDown: (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelected(item.tier) } },
                },
                  h('div', { className: 'dsh-skillhub-member-card-main' },
                    h('div', { className: 'dsh-skillhub-member-card-head' },
                      h('span', { className: 'dsh-skillhub-member-crown-wrap' }, ICON_MEMBER_CROWN),
                      h('span', { className: 'dsh-skillhub-member-card-name' }, item.label || item.tier),
                      isCurrent ? h('span', { className: 'dsh-skillhub-member-current-badge dsh-skillhub-member-current-badge--tier' }, T('payTierCurrent')) : null),
                    benefitsOf(item).map((line, index) => h('div', { key: index, className: 'dsh-skillhub-member-benefit' }, ICON_BENEFIT_CHECK, line))),
                  h('div', { className: 'dsh-skillhub-member-card-side' },
                    Number(item.originalPrice) > Number(item.price)
                      ? h('span', { className: 'dsh-skillhub-member-original' }, T('payOriginalPrefix'), h('s', null, `¥${Number(item.originalPrice)}${T('payPerYear')}`))
                      : null,
                    h('div', { className: 'dsh-skillhub-member-price-line' },
                      Number(item.originalPrice) > Number(item.price)
                        ? h('span', { className: 'dsh-skillhub-member-limited' }, T('payLimitedBadge'))
                        : null,
                      h('span', { className: 'dsh-skillhub-member-price' }, `¥${Number(item.price) || 0}`, h('small', null, T('payPerYear')))),
                    h('button', {
                      type: 'button',
                      className: 'dsh-skillhub-member-buy',
                      disabled: action.disabled || busy,
                      onClick: (event) => { event?.stopPropagation?.(); setSelected(item.tier); submit(item.tier) },
                    }, busy && selected === item.tier ? SPINNER : action.text)))
              })),
            error ? h('div', { className: 'dsh-skillhub-error', role: 'alert' }, error) : null,
            h('div', { className: 'dsh-skillhub-member-countdown', role: 'timer' }, T('payLimitedCountdown', { time: limitedCountdownText(limitedLeft) })),
          ]
        } else {
          // 积分充值选档页照官网弹窗(不要「派点付」切换页):居中标题 + 当前积分胶囊 + 3 列档位卡
          // (赠积分橙标/最划算红标/选中蓝框打勾/底部性价比进度条)+ 应付金额与立即支付卡 + 底部三项保障
          const list = packages || []
          const chosenPkg = list.find((pkg) => pkg.id === selected) || list[0] || null
          const barPercent = (pkg) => {
            const perYuan = Number(pkg.price) > 0 ? Number(pkg.points) / Number(pkg.price) : 10
            return Math.min(100, Math.max(10, ((perYuan - 10) / (12.5 - 10)) * 90 + 10))
          }
          content = [
            h('h2', { id: 'dsh-skillhub-pay-title', className: 'dsh-skillhub-recharge-title' },
              h('span', { className: 'dsh-skillhub-recharge-title-lead' }, T('payRechargeTitleLead')),
              T('payRechargeTitleTail')),
            h('div', { className: 'dsh-skillhub-recharge-balance' },
              h('span', { className: 'dsh-skillhub-recharge-point-icon dsh-skillhub-recharge-point-icon--lg' }, ICON_POINTS),
              h('span', { className: 'dsh-skillhub-recharge-balance-label' }, T('payRechargeBalanceLabel')),
              h('span', { className: 'dsh-skillhub-recharge-balance-value' }, String(Number(user?.skillPoints) || 0))),
          ]
          if (packages === null) {
            content.push(h('p', { className: 'dsh-skillhub-muted dsh-skillhub-recharge-loading' }, SPINNER, T('payLoading')))
          } else if (list.length === 0) {
            content.push(h('p', { className: 'dsh-skillhub-muted dsh-skillhub-recharge-loading' }, T('errorNetwork')))
          } else {
            content.push(
              h('div', { className: 'dsh-skillhub-recharge-grid', role: 'radiogroup', 'aria-label': title },
                list.map((pkg) => {
                  const active = chosenPkg?.id === pkg.id
                  return h('div', {
                    key: pkg.id,
                    className: `dsh-skillhub-recharge-pkg${active ? ' dsh-skillhub-recharge-pkg--selected' : ''}`,
                    role: 'radio',
                    'aria-checked': active ? 'true' : 'false',
                    'data-package': pkg.id,
                    tabIndex: 0,
                    onClick: () => setSelected(pkg.id),
                    onKeyDown: (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelected(pkg.id) } },
                  },
                    pkg.bonus > 0 ? h('span', { className: 'dsh-skillhub-recharge-pkg-badge dsh-skillhub-recharge-pkg-badge--bonus' }, T('payRechargeBonusTag', { bonus: String(pkg.bonus) })) : null,
                    pkg.badge && !active ? h('span', { className: 'dsh-skillhub-recharge-pkg-badge dsh-skillhub-recharge-pkg-badge--badge' }, pkg.badge) : null,
                    active ? h('span', { className: 'dsh-skillhub-recharge-pkg-check' }, ICON_BENEFIT_CHECK) : null,
                    h('span', { className: 'dsh-skillhub-recharge-pkg-points' },
                      h('span', { className: 'dsh-skillhub-recharge-point-icon dsh-skillhub-recharge-point-icon--md' }, ICON_POINTS),
                      String(pkg.points)),
                    h('span', { className: 'dsh-skillhub-recharge-pkg-price' }, `¥${pkg.price}`),
                    h('span', { className: 'dsh-skillhub-recharge-pkg-bar' },
                      h('span', { className: 'dsh-skillhub-recharge-pkg-bar-fill', style: { width: `${barPercent(pkg)}%` } })))
                })),
              h('div', { className: 'dsh-skillhub-recharge-paycard' },
                h('div', { className: 'dsh-skillhub-recharge-due-row' },
                  h('div', { className: 'dsh-skillhub-recharge-due-wrap' },
                    h('div', { className: 'dsh-skillhub-recharge-due-label' }, T('payRechargeDue')),
                    h('div', { className: 'dsh-skillhub-recharge-due' }, h('span', null, '¥'), String(chosenPkg.price))),
                  h('div', { className: 'dsh-skillhub-recharge-gain-wrap' },
                    h('span', { className: 'dsh-skillhub-recharge-gain' },
                      h('span', { className: 'dsh-skillhub-recharge-point-icon dsh-skillhub-recharge-point-icon--sm' }, ICON_POINTS),
                      T('payRechargeGain', { points: String(chosenPkg.points) })),
                    chosenPkg.bonus > 0 ? h('span', { className: 'dsh-skillhub-recharge-bonus-note' }, T('payRechargeBonusNote', { bonus: String(chosenPkg.bonus) })) : null)),
                error ? h('div', { className: 'dsh-skillhub-error', role: 'alert' }, error) : null,
                h('button', {
                  type: 'button',
                  className: 'dsh-skillhub-recharge-pay-btn',
                  disabled: busy,
                  'aria-busy': busy ? 'true' : 'false',
                  onClick: () => submit(),
                }, busy ? SPINNER : null, busy ? T('payRechargePaying') : T('payRechargePayNow')),
                h('div', { className: 'dsh-skillhub-recharge-auto' }, ICON_INFO, T('payRechargeAuto'))),
              h('div', { className: 'dsh-skillhub-recharge-assurance' },
                h('span', { className: 'dsh-skillhub-recharge-assurance-item' }, ICON_SHIELD, T('payRechargeSafe')),
                h('span', { className: 'dsh-skillhub-recharge-assurance-item' }, ICON_CLOCK, T('payRechargeInstant')),
                h('span', { className: 'dsh-skillhub-recharge-assurance-item' }, ICON_STAR, T('payRechargeNeverExpire'))))
          }
        }
      } else {
        // 付款页:码在左,右栏照官网 pay 页的层级(标题 → 大号金额 → 说明 → 状态 → 操作,文字居左);
        // 图加载不出来(CSP 挡了跨源图片)就给「在浏览器打开支付页」
        content = [
          order
            ? h('div', { className: 'dsh-skillhub-pay' },
                // 二维码卡片必须是纯白底:与网关 SVG 自带的 <rect fill="white"> 同色,深色主题下也不例外(白底是扫码媒体的物理要求,不是装饰色;
                // 主题里没有「恒为纯白」的 token——brand-primary-invert 在深色下是 #f9fafb、浅色下是黑色——所以这个颜色写在 inline style 里,不进样式表)
                h('div', { className: 'dsh-skillhub-pay-qr', style: { background: '#fff' } },
                  order.payQrcodeUrl && !qrBroken
                    ? h('img', { className: 'dsh-skillhub-pay-qr-img', src: order.payQrcodeUrl, alt: T('payScanTitle'), referrerPolicy: 'no-referrer', onError: () => setQrBroken(true) })
                    : h('div', { className: 'dsh-skillhub-pay-qr-fallback' }, T('payQrBroken'))),
                h('div', { className: 'dsh-skillhub-pay-meta' },
                  h('p', { className: 'dsh-skillhub-muted' }, T('payScanTitle')),
                  h('div', { className: 'dsh-skillhub-pay-amount' }, `¥${order.amount}`),
                  isMember
                    ? h('p', { className: 'dsh-skillhub-pay-gain' }, T('payScanGainMember', { label: order.tierLabel || order.tier || '' }))
                    : h('p', { className: 'dsh-skillhub-pay-gain' }, order.bonus > 0 ? T('payScanGainBonus', { points: count(order.points), bonus: count(order.bonus) }) : T('payScanGain', { points: count(order.points) })),
                  h('p', { className: 'dsh-skillhub-pay-scan' }, T('payScanDone')),
                  waiting
                    ? h('div', { className: 'dsh-skillhub-pay-status' }, SPINNER, T('payWaiting'))
                    : h('div', { className: 'dsh-skillhub-pay-status' }, T('payScanHint')),
                  h('div', { className: 'dsh-skillhub-pay-order' }, expiresMs > 0 ? `${order.orderNo} · ${T('payExpiresIn', { time: countdownText(expiresMs) })}` : order.orderNo),
                  payState === 'expired'
                    ? h('div', { className: 'dsh-skillhub-error', role: 'alert' }, T('payExpired'))
                    : payState === 'error'
                      ? h('div', { className: 'dsh-skillhub-error', role: 'alert' }, error)
                      : null,
                  h('div', { className: 'dsh-skillhub-pay-actions' },
                    order.payUrl
                      ? h('button', { type: 'button', className: 'dsh-skillhub-button', onClick: () => onOpenExternal(order.payUrl) }, T('payOpenBrowser'))
                      : null,
                    h('button', { type: 'button', className: 'dsh-skillhub-button', onClick: cancelOrder }, T('payCancel')))))
            : h('p', { className: 'dsh-skillhub-muted' }, SPINNER, T('payLoading')),
        ]
      }
      // 会员/充值选档页都照官网弹窗:居中标题、右上角圆形关闭、无标准头与底部按钮
      const memberChoose = isMember && step === 'choose'
      const rechargeChoose = !isMember && step === 'choose'
      const foot = [
        ...(isMember
          ? [h('span', { className: 'dsh-skillhub-pay-limited', role: 'timer' }, T('payLimitedCountdown', { time: limitedCountdownText(limitedLeft) }))]
          : []),
        h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', onClick: onClose }, step === 'pay' ? T('payLater') : T('dismiss')),
        h('div', { className: 'dsh-skillhub-spacer' }),
      ]
      if (step === 'pay' && waiting) {
        foot.push(h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-primary', onClick: () => { if (order) { setFlowEntry({ type: 'pay', mode, orderNo: order.orderNo, order, startedAt: Date.now() }); onClose() } } }, T('payKeepWaiting')))
      }
      const dialogVariant = memberChoose ? ' dsh-skillhub-dialog--member' : rechargeChoose ? ' dsh-skillhub-dialog--recharge' : ''
      const bodyVariant = memberChoose ? ' dsh-skillhub-member-body' : rechargeChoose ? ' dsh-skillhub-recharge-body' : ''
      return h('div', { className: 'dsh-skillhub-overlay', onMouseDown: (event) => { if (event.target === event.currentTarget && !busy) onClose() } },
        h('div', { className: `dsh-skillhub-dialog${dialogVariant}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dsh-skillhub-pay-title', ref: dialogRef, tabIndex: -1 },
          memberChoose
            ? h('button', { type: 'button', className: 'dsh-skillhub-member-close', 'aria-label': T('dismiss'), title: T('dismiss'), disabled: busy, onClick: onClose }, '×')
            : rechargeChoose
              ? h('button', { type: 'button', className: 'dsh-skillhub-recharge-close', 'aria-label': T('dismiss'), title: T('dismiss'), disabled: busy, onClick: onClose }, '×')
              : h('div', { className: 'dsh-skillhub-dialog-head' },
                  h('h2', { id: 'dsh-skillhub-pay-title', className: 'dsh-skillhub-dialog-title' }, title),
                  h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-icon', 'aria-label': T('dismiss'), title: T('dismiss'), disabled: busy, onClick: onClose }, '×')),
          h('div', { className: `dsh-skillhub-dialog-body${bodyVariant}` }, content),
          memberChoose || rechargeChoose ? null : h('div', { className: 'dsh-skillhub-dialog-foot' }, foot)))
    }

    /** 会员档位高低(与 PayDialog 同序),用来判断「当前会员是否已覆盖这个技能」。 */
    const TIER_RANK = { GOLD: 1, PLATINUM: 2, DIAMOND: 3 }

    /**
     * 解锁付费技能的确认弹窗(照官网 PurchaseConfirmDialog 的结构,全程不离开插件):
     * 灰卡「技能名称 / 消耗 N 积分」→ 余额块(当前余额 / 购后余额,不够时红底并引导充值)→ 会员引导条 →「确认解锁」。
     * 「确认解锁」调宿主 purchase:扣积分并安装一次完成(会员覆盖的技能走不到这里——面板先试装过)。
     * 本地余额是旧的、站点扣款时才发现不够:按站点回的余额算差额并重取账户。
     */
    function UnlockDialog({ skill, user, onClose, onDone, onRefresh, onNeedLogin, onOpenPay }) {
      const price = Number(skill?.price) || 0
      const balance = Number.isFinite(user?.skillPoints) ? Math.trunc(user.skillPoints) : null
      const after = balance === null ? null : balance - price
      const short = after !== null && after < 0
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')
      const [shortBy, setShortBy] = useState(null) // 站点扣款时才发现余额不够:差额(null = 没发生)
      const [memberPick, setMemberPick] = useState(null) // { tier, label }:能覆盖此技能的最低会员档;null = 不引导
      const dialogRef = useRef(null)
      const seq = useRef(0)
      useEffect(() => () => { seq.current += 1 }, [])
      // 聚焦对话框;Esc 关闭
      useEffect(() => {
        dialogRef.current?.focus()
        const onKeyDown = (event) => { if (event.key === 'Escape' && !busy) onClose() }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [onClose, busy])
      // 会员引导:档位表里找「能覆盖此价格、且比当前会员高」的最低档;当前会员已覆盖(或拿不到档位表)就不引导
      useEffect(() => {
        let cancelled = false
        api('membership').then((data) => {
          if (cancelled) return
          const info = data.membership
          const level = String(info?.level ?? '').toUpperCase()
          const current = info?.active && TIER_RANK[level] ? TIER_RANK[level] : 0
          const covered = level === 'DIAMOND' || (info?.maxPrice !== null && info?.maxPrice !== undefined && Number(info.maxPrice) >= price)
          const list = Array.isArray(info?.tiers) ? info.tiers : []
          const pick = list
            .filter((tier) => (tier.maxPrice === null || tier.maxPrice === undefined || Number(tier.maxPrice) >= price) && (TIER_RANK[tier.tier] || 0) > current)
            .sort((a, b) => (TIER_RANK[a.tier] || 0) - (TIER_RANK[b.tier] || 0))[0]
          if (!(current && covered)) setMemberPick(pick ? { tier: pick.tier, label: pick.label || MEMBERSHIP_TIERS_FALLBACK[pick.tier]?.label || pick.tier, price: Number(pick.price) || MEMBERSHIP_TIERS_FALLBACK[pick.tier]?.price || 49 } : null)
        }).catch(() => { if (!cancelled) setMemberPick(null) })
        return () => { cancelled = true }
      }, [price])

      const confirm = async () => {
        if (busy || short) return
        setBusy(true)
        setError('')
        const token = seq.current
        try {
          const data = await api('purchase', { id: skill.id, name: skill.normalizedName })
          if (token !== seq.current) return
          onDone(data, skill)
        } catch (failure) {
          if (token !== seq.current) return
          if (failure.code === 'INSUFFICIENT_BALANCE') {
            const latest = typeof failure.balance === 'number' ? failure.balance : balance
            setShortBy(Math.max(price - (latest ?? 0), 0))
            onRefresh()
          } else if (failure.code === 'UNAUTHORIZED') onNeedLogin()
          else setError(failure.code === 'NETWORK' ? T('errorNetwork') : T('buyFailed', { error: failure.message }))
        } finally {
          if (token === seq.current) setBusy(false)
        }
      }

      const points = (value) => h('span', { className: 'dsh-skillhub-buy-value' }, ICON_POINTS, value)
      const row = (label, value) => h('div', { className: 'dsh-skillhub-buy-row' }, h('span', null, label), value)
      const walletShort = short || shortBy !== null
      return h('div', { className: 'dsh-skillhub-overlay', onMouseDown: (event) => { if (event.target === event.currentTarget && !busy) onClose() } },
        h('div', { className: 'dsh-skillhub-dialog dsh-skillhub-dialog--sm', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dsh-skillhub-buy-title', ref: dialogRef, tabIndex: -1 },
          h('div', { className: 'dsh-skillhub-dialog-head' },
            h('h2', { id: 'dsh-skillhub-buy-title', className: 'dsh-skillhub-dialog-title' }, T('buyTitle')),
            h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-icon', 'aria-label': T('dismiss'), title: T('dismiss'), disabled: busy, onClick: onClose }, '×')),
          h('div', { className: 'dsh-skillhub-dialog-body' },
            h('div', { className: 'dsh-skillhub-buy' },
              h('div', { className: 'dsh-skillhub-buy-card' },
                row(T('buySkillLabel'), h('span', { className: 'dsh-skillhub-buy-value' }, skill.name)),
                h('div', { className: 'dsh-skillhub-buy-divider' }),
                row(T('buyCostLabel'), h('span', { className: 'dsh-skillhub-buy-value dsh-skillhub-buy-cost' }, ICON_POINTS, count(price), T('buyPointsUnit')))),
              h('div', { className: `dsh-skillhub-buy-wallet${walletShort ? ' dsh-skillhub-buy-wallet--short' : ''}` },
                row(T('buyBalanceLabel'), points(balance === null ? '—' : count(balance))),
                row(T('buyAfterLabel'), points(after === null || short ? '—' : count(after))),
                walletShort ? row(T('buyShortBy', { n: count(short ? price - balance : shortBy) })) : null),
              memberPick ? h('div', { className: 'dsh-skillhub-buy-member' },
                h('span', null, T('buyMemberHint', { tier: memberPick.label, price: memberPick.price }))) : null,
              error ? h('div', { className: 'dsh-skillhub-error', role: 'alert' }, error) : null)),
          h('div', { className: 'dsh-skillhub-dialog-foot' },
            h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', disabled: busy, onClick: onClose }, T('cancel')),
            h('div', { className: 'dsh-skillhub-spacer' }),
            walletShort ? h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', disabled: busy, onClick: () => onOpenPay('points') }, T('buyRecharge')) : null,
            memberPick && !walletShort ? h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', disabled: busy, onClick: confirm }, busy ? SPINNER : T('buyUsePoints', { price: count(price) })) : null,
            memberPick
              ? h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-primary', disabled: busy, onClick: () => onOpenPay('member', memberPick.tier) }, T('buyMemberPrimary', { tier: memberPick.label, price: memberPick.price }))
              : h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-primary', disabled: busy || short, 'aria-busy': busy ? 'true' : 'false', onClick: confirm },
                busy ? SPINNER : null, busy ? T('buyConfirming') : T('buyConfirm')))))
    }

    /** 全局浮层宿主:订阅工厂闭包里的目标,有目标就渲染快捷弹窗(同一时刻最多一个)。 */
    function SkillpieOverlayHost() {
      const [target, setTarget] = useState(overlayTarget)
      const [starOpen, setStarOpen] = useState(starGuideOpen)
      useEffect(() => {
        const sync = () => { setTarget(overlayTarget); setStarOpen(starGuideOpen) }
        overlayListeners.add(sync)
        return () => overlayListeners.delete(sync)
      }, [])
      if (!target && !starOpen) return null
      return [
        target ? h(QuickSkillDialog, { key: `quick-${target.normalizedName}`, skill: target, onClose: closeSkillOverlay }) : null,
        starOpen ? h(StarGuideDialog, { key: 'star-guide', onClose: closeStarGuide }) : null,
      ]
    }

    /**
     * 斜杠菜单点开的技能详情弹窗:看简介/作者/价格,就地安装;付费技能接着弹解锁确认(扣积分)。
     * 配对登录和充值的界面都在插件 tab 里,这里不重复做:没登录/积分不足时给指路提示。
     */
    function QuickSkillDialog({ skill: target, onClose }) {
      const [info, setInfo] = useState(null)
      const [error, setError] = useState('')
      // 登录态/积分先用首屏缓存顶上(主面板挂载时已写入),api('me') 回来再校准
      const [user, setUser] = useState(() => {
        try {
          const parsed = JSON.parse(sessionStorage.getItem(STORAGE_ME) || 'null')
          return parsed && typeof parsed === 'object' && parsed.user ? { user: parsed.user, expiresAt: parsed.expiresAt ?? null, loggedInAt: parsed.loggedInAt ?? null } : null
        } catch { return null }
      })
      const [userLoaded, setUserLoaded] = useState(false)
      const [busy, setBusy] = useState(false)
      const [done, setDone] = useState(false)
      const [unlock, setUnlock] = useState(null)
      const [pay, setPay] = useState(null) // 快捷弹窗内的付款:null | { mode, tier }
      const dialogRef = useRef(null)
      const installedCountRef = useRef(null)
      // 聚焦对话框;Esc 关闭
      useEffect(() => {
        dialogRef.current?.focus()
        const onKeyDown = (event) => { if (event.key === 'Escape' && !busy) onClose() }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [onClose, busy])
      // 详情 / 登录态 / 本机是否已装(detail 自带 installed,一次拿齐)
      useEffect(() => {
        let cancelled = false
        api('detail', { name: target.normalizedName })
          .then((data) => { if (!cancelled) setInfo(data.detail || null) })
          .catch(() => { /* 详情拿不到就只显示名字和按钮 */ })
        api('me')
          .then((data) => { if (!cancelled) { const account = data.user ? data : null; try { if (account) sessionStorage.setItem(STORAGE_ME, JSON.stringify({ at: Date.now(), user: account.user, expiresAt: account.expiresAt ?? null, loggedInAt: account.loggedInAt ?? null })) } catch { /* 存不下就算了 */ } setUser(account); setUserLoaded(true) } })
          .catch(() => { if (!cancelled) setUserLoaded(true) })
        api('installed')
          .then((data) => { if (!cancelled) installedCountRef.current = Array.isArray(data.skills) ? data.skills.length : 0 })
          .catch(() => { if (!cancelled) installedCountRef.current = -1 })
        return () => { cancelled = true }
      }, [target.normalizedName])
      // 装好停一拍再自动关,让用户看到「安装成功」(Star 引导会延迟 2 秒在浮层里自己弹)
      useEffect(() => {
        if (!done) return undefined
        const timer = setTimeout(() => { onClose() }, 1400)
        return () => clearTimeout(timer)
      }, [done, onClose])

      const install = async () => {
        if (busy || done) return
        setBusy(true)
        setError('')
        try {
          if (installedCountRef.current === null) {
            installedCountRef.current = await api('installed')
              .then((data) => (Array.isArray(data.skills) ? data.skills.length : 0))
              .catch(() => -1)
          }
          const data = await api('install', { name: target.normalizedName })
          installedNamesPromise = null // 名单变了,斜杠候选下次重取
          maybeAutoOpenStarGuide(data.result, installedCountRef.current)
          setDone(true)
        } catch (failure) {
          if (failure.code === 'NEED_PURCHASE') {
            // 账户没回来先等它,别把已登录用户赶去登录
            const account = userLoaded ? user : await api('me').then((data) => (data.user ? data : null)).catch(() => null)
            if (account) setUnlock({ normalizedName: target.normalizedName, name: (info && info.name) || target.name, id: info && info.id, price: (info && Number(info.price)) || 0 })
            else setError(T('quickNeedLogin'))
          } else if (failure.code === 'UNAUTHORIZED') setError(T('quickNeedLogin'))
          else setError(failure.code === 'NETWORK' ? T('errorNetwork') : T('errorGeneric', { error: failure.message }))
        } finally { setBusy(false) }
      }

      if (unlock) {
        return h(UnlockDialog, {
          skill: unlock,
          user,
          onClose: () => setUnlock(null),
          onDone: (data) => { setUnlock(null); installedNamesPromise = null; maybeAutoOpenStarGuide(data.result, installedCountRef.current); setDone(true) },
          onRefresh: () => { api('me').then((data) => setUser(data.user ? data : null)).catch(() => {}) },
          onNeedLogin: () => { setUnlock(null); setError(T('quickNeedLogin')) },
          onOpenPay: (mode, tier) => { setUnlock(null); setPay({ mode, tier: tier || null }) },
        })
      }
      if (pay) {
        return h(PayDialog, {
          key: `quick-pay-${pay.mode}`,
          mode: pay.mode,
          user: user?.user ?? null,
          initialTier: pay.tier,
          reason: pay.mode === 'member' ? 'unlock_member' : null,
          onClose: () => setPay(null),
          onOpenExternal: (url) => { api('open-url', { url }).catch(() => {}) },
          onPaid: () => {
            setPay(null)
            setUnlock(null)
            api('me').then((data) => { setUser(data.user ? data : null) }).catch(() => {})
          },
        })
      }

      const name = (info && info.name) || target.name
      const paid = info ? !info.isFree && Number(info.price) > 0 : false
      const installed = Boolean(info && info.installed)
      const description = (info && ((info.version && info.version.description) || info.description)) || ''
      return h('div', { className: 'dsh-skillhub-overlay', onMouseDown: (event) => { if (event.target === event.currentTarget && !busy) onClose() } },
        h('div', { className: 'dsh-skillhub-dialog dsh-skillhub-dialog--sm', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dsh-skillhub-quick-title', ref: dialogRef, tabIndex: -1 },
          h('div', { className: 'dsh-skillhub-dialog-head' },
            h('h2', { id: 'dsh-skillhub-quick-title', className: 'dsh-skillhub-dialog-title' }, name),
            h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-icon', 'aria-label': T('dismiss'), title: T('dismiss'), disabled: busy, onClick: onClose }, '×')),
          h('div', { className: 'dsh-skillhub-dialog-body' },
            info ? h(MetaRow, { skill: info, date: false }) : null,
            paid ? h('div', null, h(Tag, { tone: 'warn' }, ICON_UNLOCK, T('unlockInstall', { price: PRICE(info.price) }))) : null,
            description ? h('p', { className: 'dsh-skillhub-quick-desc' }, description) : null,
            error ? h('div', { className: 'dsh-skillhub-error', role: 'alert' }, error) : null,
            done ? h('div', { className: 'dsh-skillhub-dialog-done' }, T('quickInstalledDone')) : null),
          h('div', { className: 'dsh-skillhub-dialog-foot' },
            h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', disabled: busy, onClick: onClose }, T('dismiss')),
            h('div', { className: 'dsh-skillhub-spacer' }),
            installed
              ? h(Tag, { tone: 'done' }, T('installedTag'))
              : h('button', {
                  type: 'button',
                  className: 'dsh-skillhub-button dsh-skillhub-button-primary',
                  disabled: busy || done || (!info && !error),
                  'aria-busy': busy ? 'true' : 'false',
                  onClick: install,
                }, busy ? SPINNER : null, done ? T('installedTag') : paid ? [ICON_UNLOCK, T('unlockInstall', { price: PRICE((info && info.price) || 0) })] : T(busy ? 'installing' : 'install')))))
    }


    /**
     * 账户区:「会员」「积分」两个入口(照官网头部)+ 头像昵称下拉。
     * 两个入口都打开官网:会员 → 官网首页(高级会员弹窗);积分 → 官网首页(积分充值弹窗)。站点没有这两个弹窗的直达地址,
     * 都是首页上的状态弹窗,只能落到首页。积分数来自 /api/user/me 的 skillPoints;没登录/没拿到时只显示「积分」不显示数字。
     */
    /** 本地自然日比较:官网按 lastCheckInDate 判断今天是否已签到。 */
    function checkedInToday(value) {
      if (!value) return false
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return false
      return date.toDateString() === new Date().toDateString()
    }

    /** GitHub Star 引导弹窗:先在插件内讲清步骤,由用户自己点「去 GitHub 点 Star」再打开系统浏览器。 */
    function StarGuideDialog({ onClose }) {
      const dialogRef = useRef(null)
      useEffect(() => {
        dialogRef.current?.focus()
        const onKeyDown = (event) => { if (event.key === 'Escape') onClose() }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [onClose])
      return h('div', { className: 'dsh-skillhub-overlay', onClick: onClose },
        h('div', {
          className: 'dsh-skillhub-dialog dsh-skillhub-dialog--sm dsh-skillhub-star-dialog',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-labelledby': 'dsh-skillhub-star-title',
          tabIndex: -1,
          ref: dialogRef,
          onClick: (event) => event.stopPropagation(),
        },
          h('div', { className: 'dsh-skillhub-dialog-head' },
            h('h2', { id: 'dsh-skillhub-star-title', className: 'dsh-skillhub-dialog-title' }, T('starTitle'))),
          h('button', { type: 'button', className: 'dsh-skillhub-star-close', 'aria-label': T('dismiss'), title: T('dismiss'), onClick: onClose }, '×'),
          h('div', { className: 'dsh-skillhub-dialog-body' },
            h('div', { className: 'dsh-skillhub-star-lead' },
              h('span', { className: 'dsh-skillhub-star-badge' }, ICON_GITHUB),
              h('p', { style: { margin: 0 } }, T('starLead'))),
            h('ol', { className: 'dsh-skillhub-star-steps' },
              h('li', { className: 'dsh-skillhub-star-step' },
                h('span', { className: 'dsh-skillhub-star-num' }, '1'),
                h('span', null, T('starStep1'))),
              h('li', { className: 'dsh-skillhub-star-step' },
                h('span', { className: 'dsh-skillhub-star-num' }, '2'),
                h('span', null, T('starStep2')))),
            h('p', { className: 'dsh-skillhub-star-note' }, T('starNote'))),
          h('div', { className: 'dsh-skillhub-dialog-foot' },
            h('a', {
              className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-primary dsh-skillhub-star-go',
              href: GITHUB_URL,
              target: '_blank',
              rel: 'noreferrer noopener',
              title: T('starCtaTitle'),
              onClick: onClose,
            }, ICON_GITHUB_STAR, h('span', null, T('starGo'))),
            h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', onClick: onClose }, T('starLater')))))
    }

    function AccountMenu({ user, onOpenSite, onOpenPay, onOpenStar, onNotice, onRefresh }) {
      const name = T('loggedIn', { name: user?.displayName || user?.username || '' })
      const [open, setOpen] = useState(false)
      const [checkingIn, setCheckingIn] = useState(false)
      const checkingRef = useRef(false)
      const checkInTimer = useRef(null)
      const rootRef = useRef(null)
      const triggerRef = useRef(null)
      const alreadyCheckedIn = checkedInToday(user?.lastCheckInDate)
      useEffect(() => () => { if (checkInTimer.current) clearTimeout(checkInTimer.current) }, [])
      // 照官网:先签到(成功提示 + 刷新积分/签到状态),1 秒后弹「高级会员」;已签到或失败也照样弹,用户点签到就是要看会员弹窗
      const handleCheckIn = async () => {
        if (checkingRef.current) return
        const openMember = () => { checkInTimer.current = null; onOpenPay('member') }
        const queueMember = () => {
          if (checkInTimer.current) clearTimeout(checkInTimer.current)
          checkInTimer.current = setTimeout(openMember, 1000)
        }
        if (alreadyCheckedIn) {
          onNotice({ kind: 'info', text: T('checkInAlready') })
          queueMember()
          return
        }
        checkingRef.current = true
        setCheckingIn(true)
        try {
          const data = await api('check-in')
          onNotice(data.alreadyCheckedIn
            ? { kind: 'info', text: T('checkInAlready') }
            : { kind: 'success', text: T('checkInSuccess', { points: data.bonusPoints ?? 10 }) })
          onRefresh?.()
        } catch (error) {
          onNotice({ kind: 'error', text: error?.code === 'NETWORK' ? T('errorNetwork') : (error?.message || T('checkInFailed')) })
        } finally {
          checkingRef.current = false
          setCheckingIn(false)
          queueMember()
        }
      }
      useEffect(() => {
        if (!open) return undefined
        const onPointerDown = (event) => { if (!rootRef.current?.contains(event.target)) setOpen(false) }
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return
          setOpen(false)
          triggerRef.current?.focus()
        }
        const onBlur = () => setOpen(false)
        document.addEventListener('pointerdown', onPointerDown)
        document.addEventListener('keydown', onKeyDown)
        window.addEventListener('blur', onBlur)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown)
          document.removeEventListener('keydown', onKeyDown)
          window.removeEventListener('blur', onBlur)
        }
      }, [open])
      const points = Number.isFinite(user?.skillPoints) ? Math.trunc(user.skillPoints) : null
      return h('div', { className: 'dsh-skillhub-account', ref: rootRef },
        h('button', {
          type: 'button',
          className: 'dsh-skillhub-star-btn',
          title: T('starCtaTitle'),
          onClick: onOpenStar,
        }, ICON_GITHUB, h('span', null, T('star'))),
        h('button', {
          type: 'button',
          className: 'dsh-skillhub-signin-btn',
          title: alreadyCheckedIn ? T('checkInDoneTitle') : T('checkIn'),
          disabled: checkingIn,
          'aria-busy': checkingIn ? 'true' : 'false',
          onClick: handleCheckIn,
        }, checkingIn ? SPINNER : ICON_CALENDAR, h('span', null, T('checkIn'))),
        h('div', { className: 'dsh-skillhub-wallet', role: 'group', 'aria-label': T('walletLabel') },
          h('button', { type: 'button', className: 'dsh-skillhub-wallet-btn dsh-skillhub-wallet-btn--member', title: T('memberTitle'), onClick: () => onOpenPay('member') }, ICON_CROWN, h('span', null, T('member'))),
          h('button', {
            type: 'button',
            className: `dsh-skillhub-wallet-btn dsh-skillhub-wallet-btn--points${points !== null ? ' dsh-skillhub-wallet-btn--live' : ''}`,
            title: T('pointsTitle'),
            'aria-disabled': points !== null ? 'false' : 'true',
            onClick: () => onOpenPay('points'),
          }, ICON_POINTS, h('span', null, points !== null ? count(points) : T('points')))),
        h('button', { type: 'button', className: 'dsh-skillhub-account-trigger', ref: triggerRef, title: name, 'aria-haspopup': 'menu', 'aria-expanded': open, onClick: () => setOpen(!open) },
          user?.avatarUrl ? h('img', { className: 'dsh-skillhub-avatar', src: user.avatarUrl, alt: '' }) : null,
          h('span', { className: 'dsh-skillhub-account-name' }, name),
          ICON_CHEVRON),
        open
          ? h('div', { className: 'dsh-skillhub-menu', role: 'menu' },
            h('button', { type: 'button', className: 'dsh-skillhub-menu-item', role: 'menuitem', onClick: () => { setOpen(false); onOpenSite() } }, T('enterSite')))
          : null)
    }

    /**
     * 账户区(会员 / 积分 / 头像昵称):面板页头右端的一行(margin-left:auto 靠右),不再做任何几何测量。
     * 旧版钉在宿主插件页 tab 行最右侧的 fixed + 量几何方案随 tab 入口一起退役。
     */
    function AccountBar({ children }) {
      return h('div', { className: 'dsh-skillhub-account-bar' }, children)
    }

    /** 官网彩色 logo「分你一角」(icon.svg 同款):紫渐变圆角方块 + 白 π + 暖橙切角,仅用于页头。 */
    function SkillpieLogo({ size = 22 }) {
      const id = 'dsh-skillhub-logo'
      return h('svg', { width: size, height: size, viewBox: '0 0 1024 1024', fill: 'none', 'aria-hidden': 'true', style: { display: 'block', flex: 'none' } },
        h('defs', null,
          h('linearGradient', { id: `${id}-bg`, x1: '0%', y1: '0%', x2: '100%', y2: '100%' },
            h('stop', { offset: '0%', stopColor: '#6A6DFF' }),
            h('stop', { offset: '.52', stopColor: '#7C5AFF' }),
            h('stop', { offset: '1', stopColor: '#B95EFF' })),
          h('linearGradient', { id: `${id}-pi`, x1: '0%', y1: '0%', x2: '100%', y2: '100%' },
            h('stop', { offset: '0%', stopColor: '#FFFFFF' }),
            h('stop', { offset: '1', stopColor: '#F4F0FF' })),
          h('linearGradient', { id: `${id}-slice`, x1: '0%', y1: '0%', x2: '.9', y2: '1' },
            h('stop', { offset: '0%', stopColor: '#FFE38C' }),
            h('stop', { offset: '.55', stopColor: '#FFB44F' }),
            h('stop', { offset: '1', stopColor: '#FF8C4C' })),
          h('radialGradient', { id: `${id}-glow`, cx: '.22', cy: '.14', r: '.85' },
            h('stop', { offset: '0%', stopColor: '#FFFFFF', stopOpacity: '.25' }),
            h('stop', { offset: '.55', stopColor: '#FFFFFF', stopOpacity: '0' })),
          h('filter', { id: `${id}-shadow`, x: '-20%', y: '-20%', width: '140%', height: '150%' },
            h('feDropShadow', { dx: 0, dy: 20, stdDeviation: 20, floodColor: '#2E187D', floodOpacity: '.25' })),
          h('mask', { id: `${id}-cut`, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 1024, height: 1024 },
            h('rect', { width: 1024, height: 1024, fill: '#fff' }),
            h('g', { transform: 'translate(744 426) scale(1.06) translate(-744 -426)' },
              h('path', { d: 'M744 426 756 122 A300 300 0 0 1 988 352Z', fill: '#000' })))),
        h('rect', { width: 1024, height: 1024, rx: 232, fill: `url(#${id}-bg)` }),
        h('rect', { width: 1024, height: 1024, rx: 232, fill: `url(#${id}-glow)` }),
        h('g', { transform: 'translate(-50 48)' },
          h('g', { filter: `url(#${id}-shadow)`, mask: `url(#${id}-cut)`, fill: `url(#${id}-pi)` },
            h('rect', { x: 196, y: 336, width: 600, height: 138, rx: 69 }),
            h('rect', { x: 316, y: 416, width: 136, height: 418, rx: 68 }),
            h('rect', { x: 560, y: 416, width: 136, height: 304, rx: 68 })),
          h('g', { transform: 'translate(40 -24) rotate(12 780 250)', filter: `url(#${id}-shadow)` },
            h('path', { d: 'M744 426 756 122 A300 300 0 0 1 988 352Z', fill: `url(#${id}-slice)` }),
            h('path', { d: 'M776 160 A266 266 0 0 1 950 343', stroke: '#FFF3CB', strokeOpacity: '.5', strokeWidth: 14, strokeLinecap: 'round' })))
      )
    }

    /** 侧栏「技能市场」图标:SkillPie 紫蓝渐变描边;渐变缓慢流动(减少动态效果时保持静态)。 */
    function SkillpieGlyph({ size = 18 }) {
      const reduceMotion = typeof window !== 'undefined' && window.matchMedia
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true',
        fill: 'none', stroke: 'url(#dsh-skillhub-glyph-grad)', 'stroke-width': 1.7,
        'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        style: { display: 'block', flex: 'none' },
      },
        h('defs', null,
          h('linearGradient', { id: 'dsh-skillhub-glyph-grad', gradientUnits: 'userSpaceOnUse', x1: '0', y1: '0', x2: '24', y2: '0', spreadMethod: 'repeat' },
            h('stop', { offset: '0%', stopColor: '#3fa9ff' }),
            h('stop', { offset: '15%', stopColor: '#5267ff' }),
            h('stop', { offset: '35%', stopColor: '#9d5eff' }),
            h('stop', { offset: '50%', stopColor: '#d966ff' }),
            h('stop', { offset: '65%', stopColor: '#9d5eff' }),
            h('stop', { offset: '85%', stopColor: '#5267ff' }),
            h('stop', { offset: '100%', stopColor: '#3fa9ff' }),
            reduceMotion ? null : h('animateTransform', {
              attributeName: 'gradientTransform', type: 'translate', from: '0 0', to: '24 0',
              dur: '2.8s', repeatCount: 'indefinite',
            }))),
        h('path', { d: 'M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z' }),
        h('path', { d: 'M20 2v4' }),
        h('path', { d: 'M22 4h-4' }),
        h('circle', { cx: 4, cy: 20, r: 2 }))
    }

    function SkillpieSection() {
      // 账户与目录
      const [me, setMe] = useState(null) // null = 未登录;{ user, expiresAt, loggedInAt }
      const [purchases, setPurchases] = useState(null) // null = 未知;Set<normalizedName>
      const [categories, setCategories] = useState([])
      // 市场内容:技能 / 插件(独立于技能,数据来自站点插件列表)
      const source = 'skills'
      const [pluginQuery, setPluginQuery] = useState('')
      const [pluginDebounced, setPluginDebounced] = useState('')
      const [pluginCategoryId, setPluginCategoryId] = useState('')
      const [pluginCategories, setPluginCategories] = useState([])
      const [pluginListing, setPluginListing] = useState({ status: 'idle', items: [], nextCursor: null, error: '' })
      const [pluginLatest, setPluginLatest] = useState({ status: 'idle', items: [], error: '' })
      const [pluginTarget, setPluginTarget] = useState(null)
      const [pluginInstalledList, setPluginInstalledList] = useState([])
      const [pluginInstalledReady, setPluginInstalledReady] = useState(false)
      const [pluginInstalledOnly, setPluginInstalledOnly] = useState(false)
      const [pluginMine, setPluginMine] = useState(false) // 插件「我的发布」开关:只看自己发布的插件
      const [pluginBusy, setPluginBusy] = useState([])
      // 已加载过的站点插件(包名/名称 → 插件对象):「已安装」筛选里优先用站点元数据(标题/分类/README),
      // 站点目录里没有的本机插件再用宿主 pluginManager 的数据兜底
      const pluginCatalogRef = useRef(new Map())
      const [installedList, setInstalledList] = useState([])
      const [installedNames, setInstalledNames] = useState([])
      const [installedVersions, setInstalledVersions] = useState({})
      // 首次「已安装」落地之前不取列表:否则第一页是带着已安装的取回来的,剔掉后缺一截、也凑不满
      const [installedReady, setInstalledReady] = useState(false)
      // 视图:market / installed;技能详情与 SKILL.md 改为弹窗(不切页)
      const [view, setView] = useState({ mode: 'market' })
      const [skillTarget, setSkillTarget] = useState(null) // 技能详情弹窗 { name }
      const [fileTarget, setFileTarget] = useState(null) // SKILL.md 弹窗 { name }
      const [pluginPublishOpen, setPluginPublishOpen] = useState(false)
      // 筛选与列表
      const [query, setQuery] = useState('')
      const [debounced, setDebounced] = useState('')
      const [categoryId, setCategoryId] = useState('')
      const [sort, setSort] = useState('comprehensive')
      const [filter, setFilter] = useState('all')
      const [mine, setMine] = useState(false) // 「我的发布」开关:开着时列表只看自己发布的技能,再点一次恢复
      const [reloadKey, setReloadKey] = useState(0)
      const [listing, setListing] = useState({ status: 'idle', skills: [], nextCursor: null, totalCount: 0, error: '' })
      const [busy, setBusy] = useState([])
      // 进行中的流程:配对登录 / 等付款(sessionStorage 里恢复,插件页切 tab 会卸载)
      const [flow, setFlow] = useState(readFlow)
      const [flowState, setFlowState] = useState(readFlow ? 'waiting' : 'idle') // idle | starting | waiting | expired | error
      const [flowError, setFlowError] = useState('')
      const [notice, setNotice] = useState(null) // { kind: info|warn|error|success, text, link? }
      const [detail, setDetail] = useState(null)
      const [file, setFile] = useState(null)
      const [detailTick, setDetailTick] = useState(0)
      // 「最近收录」横向栏:sort=latest 的独立一串,滚到末尾续取
      const [latest, setLatest] = useState({ status: 'idle', items: [], error: '' })
      // 本次挂载里发起的流程 key:它们的首轮轮询稍等再查;其余都是恢复的,立刻查
      const freshFlows = useRef(new Set())
      const [publishOpen, setPublishOpen] = useState(false)
      // 充值 / 会员弹窗:null | 'points' | 'member'。关掉弹窗不取消订单,进行中的付款留在 flow 里,条幅上可「继续付款」
      const [payOpen, setPayOpen] = useState(null)
      const [unlockTarget, setUnlockTarget] = useState(null) // 待确认解锁的付费技能(登录后才弹)
      const [payTier, setPayTier] = useState(null) // 解锁弹窗「去开通」预选的会员档
      const [payReason, setPayReason] = useState(null) // 触发付款弹窗的原因(如 download_limit)
      // 「发布技能」:先在按钮上检查本地技能(能不能打包、技能派上有没有),检查完再弹窗;checks 是弹窗要用的逐技能结果
      const [publishPrep, setPublishPrep] = useState({ status: 'idle', checks: {} }) // idle | checking
      const prepSeq = useRef(0)
      // 挂载那次账户请求:落地前 me 为 null 只说明「还不知道」,「发布技能」要先等它,否则已登录的用户会被白白送去配对登录
      const meLoadedRef = useRef(false)
      const meTaskRef = useRef(null) // resolve 成账户值(null = 未登录)
      // 登录流程的轮询回调拿着旧闭包,检查时要从 ref 读最新的本地技能列表
      const installedRef = useRef(installedList)
      installedRef.current = installedList
      useEffect(() => () => { prepSeq.current += 1 }, [])
      const mineOn = mine && Boolean(me?.user?.id) // 「我的发布」生效中:按作者过滤要用账户 id
      const pluginMineOn = pluginMine && Boolean(me?.user?.id) // 插件「我的发布」生效中(接口要带登录态)
      const listKey = `${debounced}\u0000${categoryId}\u0000${sort}\u0000${filter}\u0000${mineOn ? String(me.user.id) : ''}`
      // 列表请求参数:「我的发布」按作者过滤(这时不剔已安装——自己的技能多半本地也装着,剔了列表就是空的);
      // 平时把已安装的剔掉(宿主取回后剔,凑不满一页会接着翻页),列表里只剩还没装的
      const excludeInstalled = () => installedRef.current.map((skill) => skill.normalizedName)
      const listParams = (cursor) => ({
        query: debounced,
        categoryId: categoryId || undefined,
        sort,
        filter: filter === 'all' ? undefined : filter,
        ...(mineOn ? { ownerUserId: String(me.user.id) } : { exclude: excludeInstalled() }),
        ...(cursor ? { cursor } : {}),
        limit: PAGE_SIZE,
      })
      // 「全部」列表上一轮的结果 { key, listing }:从「我的发布」切回来时直接拿它顶上,不用再等站点
      const listingCache = useRef(null)
      // 首屏缓存:挂载时从 sessionStorage 读一次(坏数据丢弃,跨天保留兜底);命中时列表立刻 ready
      const marketCache = useRef((() => {
        try {
          const raw = sessionStorage.getItem(STORAGE_MARKET)
          if (!raw) return null
          const parsed = JSON.parse(raw)
          if (!parsed || parsed.v !== 3 || !Array.isArray(parsed.skills)) return null
          return {
            listing: { status: 'ready', skills: parsed.skills, nextCursor: parsed.nextCursor ?? null, totalCount: parsed.totalCount ?? 0, error: '' },
            installed: Array.isArray(parsed.installed) ? parsed.installed : [],
            day: typeof parsed.day === 'string' ? parsed.day : '',
          }
        } catch { return null }
      })())
      const flowKey = flow ? (flow.type === 'pair' ? `pair:${flow.code}` : `pay:${flow.orderNo}`) : ''
      const detailName = skillTarget?.name || ''
      const fileName = fileTarget?.name || ''

      const readMeCache = () => {
        try {
          const parsed = JSON.parse(sessionStorage.getItem(STORAGE_ME) || 'null')
          if (!parsed || typeof parsed !== 'object' || !parsed.user || !Number.isFinite(parsed.at) || Date.now() - parsed.at > ME_CACHE_TTL) return null
          return { user: parsed.user, expiresAt: parsed.expiresAt ?? null, loggedInAt: parsed.loggedInAt ?? null }
        } catch { return null }
      }
      const writeMeCache = (account) => {
        try {
          if (account && account.user) sessionStorage.setItem(STORAGE_ME, JSON.stringify({ at: Date.now(), user: account.user, expiresAt: account.expiresAt ?? null, loggedInAt: account.loggedInAt ?? null }))
          else sessionStorage.removeItem(STORAGE_ME)
        } catch { /* 存不下就算了 */ }
      }
      const reloadMe = () => api('me')
        .then((data) => { const account = data.user ? data : null; writeMeCache(account); setMe(account) })
        .catch(() => {})
      const loadInstalledVersions = (names) => api('installed-versions', { names })
        .then((data) => setInstalledVersions(data?.versions && typeof data.versions === 'object' ? data.versions : {}))
        .catch(() => setInstalledVersions({}))
      const loadInstalled = () => api('installed')
        .then((data) => {
          const skills = Array.isArray(data.skills) ? data.skills : []
          setInstalledList(skills)
          setInstalledNames(skills.map((skill) => skill.normalizedName))
          loadInstalledVersions(skills.filter((skill) => skill.managed).map((skill) => skill.normalizedName))
        })
        .catch(() => {})
        .finally(() => setInstalledReady(true))
      const loadPluginInstalled = () => api('plugin-installed')
        .then((data) => {
          const plugins = Array.isArray(data.plugins) ? data.plugins : []
          setPluginInstalledList(plugins
            .filter((plugin) => plugin && typeof plugin.name === 'string' && plugin.name !== '')
            .map((plugin) => ({
              name: plugin.name,
              spec: typeof plugin.spec === 'string' && plugin.spec ? plugin.spec : plugin.name,
              version: typeof plugin.version === 'string' ? plugin.version : '',
              enabled: plugin.enabled === true,
              updatable: plugin.updatable === true,
              removable: plugin.removable === true,
              official: plugin.official === true,
              description: typeof plugin.description === 'string' ? plugin.description : '',
              meta: plugin.meta && typeof plugin.meta === 'object' ? {
                title: plugin.meta.title ?? '',
                description: plugin.meta.description ?? '',
                icon: typeof plugin.meta.icon === 'string' ? plugin.meta.icon : '',
              } : {},
            })))
        })
        .catch(() => {})
        .finally(() => setPluginInstalledReady(true))
      const rememberPluginCatalog = (plugins) => {
        const map = pluginCatalogRef.current
        for (const plugin of (Array.isArray(plugins) ? plugins : [])) {
          if (!plugin || typeof plugin !== 'object') continue
          for (const key of [plugin.spec, plugin.name]) {
            if (typeof key === 'string' && key !== '') map.set(key, plugin)
          }
        }
      }
      const installedPluginRecord = (plugin) => {
        if (!plugin) return null
        const keys = [plugin.spec, plugin.name].filter((name) => typeof name === 'string' && name !== '')
        return pluginInstalledList.find((installed) => keys.includes(installed.name) || keys.includes(installed.spec)) || null
      }
      const isPluginInstalled = (plugin) => Boolean(installedPluginRecord(plugin))
      const catalogPluginFor = (installed) => {
        const map = pluginCatalogRef.current
        const keys = [installed?.name, installed?.spec].filter((name) => typeof name === 'string' && name !== '')
        for (const key of keys) {
          if (map.has(key)) return map.get(key)
        }
        return null
      }
      const pluginUpdateVersion = (plugin) => {
        const installed = installedPluginRecord(plugin)
        const latest = typeof plugin?.version === 'string' ? plugin.version.trim() : ''
        if (!installed || installed.updatable !== true || !installed.version || !latest) return null
        return comparePluginVersions(latest, installed.version) > 0 ? latest : null
      }

      const onInstalled = (result, title) => {
        const name = result?.normalizedName
        setNotice({
          kind: 'success',
          text: T(result?.status === 'updated' ? 'noticeUpdated' : 'noticeInstalled', { title, path: result?.path ?? '' }),
        })
        maybeAutoOpenStarGuide(result, installedNames.length)
        loadInstalled()
        setMe((prev) => (prev ? { ...prev } : prev)) // 重取购买列表
        if (detail && detail.name === name) setDetailTick((n) => n + 1)
      }

      const dismissFlow = () => { writeFlow(null); setFlow(null); setFlowState('idle'); setFlowError('') }

      const startPair = async (next = null) => {
        setFlowError('')
        setFlowState('starting')
        setFlow({ type: 'pair', code: '', loginUrl: '', startedAt: Date.now(), next, opened: true })
        try {
          const data = await api('pair-start')
          const entry = { type: 'pair', code: data.code, loginUrl: data.loginUrl, startedAt: Date.now(), next, opened: data.opened !== false }
          freshFlows.current.add(`pair:${data.code}`)
          writeFlow(entry)
          setFlow(entry)
          setFlowState('waiting')
        } catch (error) {
          setFlowError(error.code === 'NETWORK' ? T('errorNetwork') : error.message)
          setFlowState('error')
        }
      }

      // 充值 / 开通会员入口:没登录先走配对登录(登录后 next.type === 'pay' 自动打开弹窗);账户还没回来时先等它
      const openPay = (mode, tier = null, reason = null) => {
        setPayTier(tier)
        setPayReason(reason)
        const go = () => { setView({ mode: 'market' }); setPayOpen(mode) }
        const next = { type: 'pay', mode, tier, reason }
        if (meLoadedRef.current) {
          if (!me) startPair(next)
          else go()
          return
        }
        meTaskRef.current.then((account) => { if (!account) startPair(next); else go() })
      }
      // 付款成功:刷新账户(积分 / 会员状态)并提示;条幅与弹窗都已收起
      const onPaid = (kind) => {
        setPayOpen(null)
        setPayReason(null)
        reloadMe()
        setNotice({ kind: 'success', text: T(kind === 'member' ? 'paySuccessMember' : 'paySuccessPoints') })
      }
      // 二维码被 CSP 挡住时:在系统浏览器里打开站点支付页(宿主只放行站点地址)
      const openPayInBrowser = (url) => api('open-url', { url }).catch((error) => setNotice({ kind: 'error', text: error.code === 'NETWORK' ? T('errorNetwork') : error.message }))

      // 发布技能:没登录先走配对登录,登录后(next.type === 'publish')自动接着检查。页面刚打开账户信息还没回来时
      // 先让按钮转圈等它,再决定是去登录还是检查(不弹窗)
      const openPublish = () => {
        if (meLoadedRef.current) {
          if (!me) startPair({ type: 'publish' })
          else runPublishCheck()
          return
        }
        const seq = ++prepSeq.current
        setView({ mode: 'market' })
        setPublishPrep({ status: 'checking', checks: {} })
        meTaskRef.current.then((account) => {
          if (seq !== prepSeq.current) return
          setPublishPrep({ status: 'idle', checks: {} })
          if (!account) startPair({ type: 'publish' })
          else runPublishCheck()
        })
      }

      // 发布插件:没登录先走配对登录,登录后(next.type === 'plugin-publish')自动打开弹窗
      const openPluginPublish = () => {
        if (meLoadedRef.current) {
          if (!me) startPair({ type: 'plugin-publish' })
          else setPluginPublishOpen(true)
          return
        }
        const seq = ++prepSeq.current
        setPublishPrep({ status: 'checking', checks: {} })
        meTaskRef.current.then((account) => {
          if (seq !== prepSeq.current) return
          setPublishPrep({ status: 'idle', checks: {} })
          if (!account) startPair({ type: 'plugin-publish' })
          else setPluginPublishOpen(true)
        })
      }

      // 检查本地技能:按钮转圈期间不弹窗;检查完弹窗一打开就是最终列表。整体失败(宿主/网络不通)不弹窗,原因放提示条
      const runPublishCheck = () => {
        setView({ mode: 'market' })
        const seq = ++prepSeq.current
        const names = installedRef.current.map((skill) => skill.normalizedName)
        if (names.length === 0) { setPublishPrep({ status: 'idle', checks: {} }); setPublishOpen(true); return }
        setPublishPrep({ status: 'checking', checks: {} })
        api('publish-inspect-all', { names })
          .then((data) => {
            if (seq !== prepSeq.current) return
            setPublishPrep({ status: 'idle', checks: publishChecks(names, data.result?.results ?? {}, me?.user?.id) })
            setPublishOpen(true)
          })
          .catch((failure) => {
            if (seq !== prepSeq.current) return
            setPublishPrep({ status: 'idle', checks: {} })
            setNotice({ kind: 'error', text: failure?.code === 'NETWORK' ? T('errorNetwork') : T('errorGeneric', { error: failure?.message || T('publishFailed') }) })
          })
      }

      // 「我的发布」开关:开着时列表只看自己发布的技能,再点一次恢复。没登录先走配对登录(登录后 next.type === 'mine' 自动打开);
      // 账户还没回来时先等它,再决定是去登录还是直接打开
      const toggleMine = () => {
        if (mine) { setMine(false); return }
        if (meLoadedRef.current) {
          if (!me) startPair({ type: 'mine' })
          else setMine(true)
          return
        }
        meTaskRef.current.then((account) => { if (!account) startPair({ type: 'mine' }); else setMine(true) })
      }

      // 插件「我的发布」开关:与技能一致,没登录先走配对登录,登录后 next.type === 'plugin-mine' 自动打开
      const togglePluginMine = () => {
        if (pluginMine) { setPluginMine(false); return }
        const enable = () => { setPluginInstalledOnly(false); setPluginMine(true) }
        if (meLoadedRef.current) {
          if (!me) startPair({ type: 'plugin-mine' })
          else enable()
          return
        }
        meTaskRef.current.then((account) => { if (!account) startPair({ type: 'plugin-mine' }); else enable() })
      }

      const handleInstallError = async (error, skill) => {
        const next = { type: 'unlock', name: skill.normalizedName, title: skill.name, id: skill.id, price: skill.price }
        if (error.code === 'UNAUTHORIZED') { setMe(null); writeMeCache(null); await startPair(next); return }
        if (error.code === 'NEED_PURCHASE') {
          // 账户还没回来先等它,别把已登录用户送去配对登录;没登录先登录(登录后接着弹解锁确认)
          const account = meLoadedRef.current ? me : await meTaskRef.current
          if (!account) await startPair(next)
          else await openUnlock(skill)
          return
        }
        if (error.code === 'DOWNLOAD_LIMITED') {
          setNotice({ kind: 'warn', text: T('noticeLimit'), link: { kind: 'skill', name: skill.normalizedName } })
          openPay('member', 'GOLD', 'download_limit')
          return
        }
        setNotice({ kind: 'error', text: error.code === 'NETWORK' ? T('errorNetwork') : T('errorGeneric', { error: error.message }) })
      }

      // 付费未解锁:弹插件内的解锁确认(扣积分并安装,不跳官网);已安装列表的「更新」拿不到 id/价格,先补查详情
      const openUnlock = async (skill) => {
        const full = skill.id ? skill : await api('detail', { name: skill.normalizedName })
          .then((data) => ({ ...skill, id: data.detail?.id, price: data.detail?.price ?? skill.price, name: data.detail?.name ?? skill.name }))
          .catch(() => skill)
        setUnlockTarget(full)
      }
      // 登录前点的是付费技能的「N积分」:登录后先试装(会员覆盖的直接装上),没权限再弹解锁确认
      const unlockAfterLogin = (target) => {
        api('install', { name: target.name })
          .then((data) => onInstalled(data.result, target.title))
          .catch((error) => {
            if (error.code === 'NEED_PURCHASE') { setUnlockTarget({ normalizedName: target.name, name: target.title, id: target.id, price: target.price }); return }
            if (error.code === 'UNAUTHORIZED') { setMe(null); writeMeCache(null); startPair(target); return }
            setNotice({ kind: 'error', text: error.code === 'NETWORK' ? T('errorNetwork') : error.message })
          })
      }
      // 解锁成功:purchase 已扣积分并装好,刷新账户(余额)/购买清单/已安装目录
      const onPurchased = (data, skill) => {
        setUnlockTarget(null)
        setNotice({ kind: 'success', text: T('buyDone', { title: skill.name, path: data.result?.path ?? '' }) })
        maybeAutoOpenStarGuide(data.result, installedNames.length)
        loadInstalled()
        reloadMe()
      }
      const installSkill = async (skill) => {
        const name = skill.normalizedName
        if (busy.includes(name)) return
        setBusy((list) => [...list, name])
        try {
          const data = await api('install', { name, update: installedNames.includes(name) })
          onInstalled(data.result, skill.name)
        } catch (error) {
          await handleInstallError(error, skill)
        } finally {
          setBusy((list) => list.filter((item) => item !== name))
        }
      }

      const installPlugin = async (plugin) => {
        if (!plugin || typeof plugin.id !== 'string' || pluginBusy.includes(plugin.id)) return
        const title = plugin.title || plugin.name || ''
        setPluginBusy((list) => [...list, plugin.id])
        try {
          const data = await api('plugin-install', { id: plugin.id })
          const result = data.result || {}
          if (result.application === 'failed' || result.application === 'cancelled') {
            const detail = result.error?.message || result.error?.code || T('pluginLoadFailed')
            setNotice({ kind: 'error', text: T('pluginInstallFailed', { error: detail }) })
            return
          }
          setNotice({
            kind: 'success',
            text: T(result.application === 'restart-required' ? 'pluginInstallRestart' : 'pluginInstallDone', { title }),
          })
          loadPluginInstalled()
        } catch (error) {
          const detail = error.code === 'NETWORK'
            ? T('errorNetwork')
            : error.code === 'PLUGIN_MANAGER_UNAVAILABLE'
              ? T('pluginInstallUnavailable')
              : T('pluginInstallFailed', { error: error.message || T('pluginLoadFailed') })
          setNotice({ kind: 'error', text: detail })
        } finally {
          setPluginBusy((list) => list.filter((id) => id !== plugin.id))
        }
      }

      const updatePlugin = async (plugin) => {
        if (!plugin || typeof plugin.id !== 'string' || pluginBusy.includes(plugin.id)) return
        const title = plugin.title || plugin.name || ''
        setPluginBusy((list) => [...list, plugin.id])
        try {
          const data = await api('plugin-update', { id: plugin.id })
          const result = data.result || {}
          if (result.application === 'failed' || result.application === 'cancelled') {
            const detail = result.error?.message || result.error?.code || T('pluginLoadFailed')
            setNotice({ kind: 'error', text: T('pluginUpdateFailed', { error: detail }) })
            return
          }
          setNotice({
            kind: 'success',
            text: T(result.application === 'restart-required' ? 'pluginUpdateRestart' : 'pluginUpdateDone', { title }),
          })
          await loadPluginInstalled()
        } catch (error) {
          const detail = error.code === 'NETWORK'
            ? T('errorNetwork')
            : error.code === 'PLUGIN_MANAGER_UNAVAILABLE'
              ? T('pluginInstallUnavailable')
              : T('pluginUpdateFailed', { error: error.message || T('pluginLoadFailed') })
          setNotice({ kind: 'error', text: detail })
        } finally {
          setPluginBusy((list) => list.filter((id) => id !== plugin.id))
        }
      }

      const uninstallPlugin = async (plugin) => {
        if (!plugin || typeof plugin.id !== 'string' || pluginBusy.includes(plugin.id)) {
          return { ok: false, message: T('pluginLoadFailed') }
        }
        const title = plugin.title || plugin.name || ''
        setPluginBusy((list) => [...list, plugin.id])
        try {
          // 本机插件可能在站点目录里没有(id 为 local:<name> 或详情打不开),直接按宿主包名卸载
          const payload = plugin.local
            ? { name: plugin.name, spec: plugin.spec || plugin.name }
            : { id: plugin.id, ...(plugin.name ? { name: plugin.name } : {}), ...(plugin.spec ? { spec: plugin.spec } : {}) }
          const data = await api('plugin-uninstall', payload)
          const result = data.result || {}
          if (result.application === 'failed' || result.application === 'cancelled') {
            const detail = result.error?.message || result.error?.code || T('pluginLoadFailed')
            const message = T('pluginUninstallFailed', { error: detail })
            setNotice({ kind: 'error', text: message })
            return { ok: false, message }
          }
          setNotice({
            kind: 'success',
            text: T(result.application === 'restart-required' ? 'pluginUninstallRestart' : 'pluginUninstallDone', { title }),
          })
          await loadPluginInstalled()
          return { ok: true }
        } catch (error) {
          const message = error.code === 'NETWORK'
            ? T('errorNetwork')
            : error.code === 'PLUGIN_MANAGER_UNAVAILABLE'
              ? T('pluginInstallUnavailable')
              : T('pluginUninstallFailed', { error: error.message || T('pluginLoadFailed') })
          setNotice({ kind: 'error', text: message })
          return { ok: false, message }
        } finally {
          setPluginBusy((list) => list.filter((id) => id !== plugin.id))
        }
      }

      const openSite = async (kind, name) => {
        try { await api('open-external', kind === 'skill' ? { kind, name } : { kind }) } catch (error) {
          setNotice({ kind: 'error', text: error.code === 'NETWORK' ? T('errorNetwork') : T('errorGeneric', { error: error.message }) })
        }
      }

      const uninstallSkill = async (skill) => {
        const name = skill.normalizedName
        if (busy.includes(name)) return
        setBusy((list) => [...list, name])
        try {
          await api('uninstall', { name })
          setNotice({ kind: 'success', text: T('noticeUninstalled', { title: skill.title || name }) })
          loadInstalled()
          if (fileTarget && fileTarget.name === name) setFileTarget(null)
        } catch (error) {
          setNotice({ kind: 'error', text: error.code === 'NETWORK' ? T('errorNetwork') : T('errorGeneric', { error: error.message }) })
        } finally {
          setBusy((list) => list.filter((item) => item !== name))
        }
      }

      // 挂载:账户 / 分类 / 已安装
      useEffect(() => {
        let cancelled = false
        meLoadedRef.current = false
        const cachedMe = readMeCache()
        if (!cancelled && cachedMe) setMe(cachedMe) // 登录态/积分先显缓存,回来的是新数据再覆盖
        meTaskRef.current = api('me')
          .then((data) => { const account = data.user ? data : null; writeMeCache(account); if (!cancelled) setMe(account); return account })
          .catch(() => { if (!cancelled) setMe(null); return null })
          .finally(() => { if (!cancelled) meLoadedRef.current = true })
        api('categories').then((data) => { if (!cancelled) setCategories(Array.isArray(data.categories) ? data.categories : []) }).catch(() => {})
        api('plugin-categories').then((data) => { if (!cancelled) setPluginCategories(Array.isArray(data.categories) ? data.categories : []) }).catch(() => {})
        loadInstalled()
        loadPluginInstalled()
        return () => { cancelled = true }
      }, [])

      // 站点退出登录后,定时/回到前台时重新校验登录态,避免面板一直显示旧账号。
      useEffect(() => {
        if (typeof window === 'undefined') return undefined
        let stopped = false
        const check = () => {
          if (stopped || (typeof document !== 'undefined' && document.hidden)) return
          api('me')
            .then((data) => {
              if (stopped) return
              const account = data.user ? data : null
              writeMeCache(account)
              setMe(account)
            })
            .catch(() => {})
        }
        const timer = window.setInterval(check, 30000)
        const onFocus = () => check()
        const onVisible = () => { if (typeof document !== 'undefined' && !document.hidden) check() }
        window.addEventListener('focus', onFocus)
        if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible)
        return () => {
          stopped = true
          window.clearInterval(timer)
          window.removeEventListener('focus', onFocus)
          if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible)
        }
      }, [])

      // 登录后取购买列表(me 每次刷新都重取)
      useEffect(() => {
        if (!me) { setPurchases(null); return undefined }
        let cancelled = false
        api('purchases').then((data) => {
          if (cancelled) return
          setPurchases(new Set((Array.isArray(data.purchases) ? data.purchases : []).map((item) => item.normalizedName)))
        }).catch(() => { if (!cancelled) setPurchases(new Set()) })
        return () => { cancelled = true }
      }, [me])

      // 搜索防抖
      useEffect(() => {
        const timer = setTimeout(() => setDebounced(query.trim()), 300)
        return () => clearTimeout(timer)
      }, [query])

      // 插件搜索防抖
      useEffect(() => {
        const timer = setTimeout(() => setPluginDebounced(pluginQuery.trim()), 300)
        return () => clearTimeout(timer)
      }, [pluginQuery])

      // 市场列表(筛选变化整表重取)。从「我的发布」切回全部时,上一次的列表原样可用(已安装由渲染层隐藏):直接拿回来,不再等站点
      useEffect(() => {
        if (view.mode !== 'market') { listingCache.current = null; return undefined } // 离开市场页就作废:回来时(比如卸载完)要重取
        if (source !== 'skills') return undefined // 插件模式不重取技能列表,切回技能时缓存仍可用
        if (mine && !me) return undefined // 「我的发布」开着却没有账户:不按作者查,渲染层给登录提示
        if (!installedReady) return undefined // 已安装还没落地:等它,请求里要带上已安装名
        let cancelled = false
        const cacheKey = mineOn ? null : `${listKey}\u0000${reloadKey}` // 同一轮刷新、同一组筛选才算同一份
        const cached = cacheKey && listingCache.current?.key === cacheKey ? listingCache.current.listing : null
        // 首屏缓存:无条件浏览(默认排序、全部分类、无搜索)且已安装列表与缓存时一致 → 整份命中,不请求
        const unconditional = !mineOn && debounced === '' && categoryId === '' && filter === 'all' && sort === SORTS[0] && reloadKey === 0
        // 首屏缓存:无条件浏览(默认排序、全部分类、无搜索)且已安装列表与缓存时一致 → 整份命中,不再自动刷新;
        // 翻页会把后续页累加进这份缓存,只有标题行的刷新按钮才真实重取
        const cacheUsable = unconditional && marketCache.current && listing.status === 'idle'
          && JSON.stringify(marketCache.current.installed) === JSON.stringify(installedRef.current)
        const marketHit = cacheUsable ? marketCache.current.listing : null
        if (marketHit) {
          setListing(marketHit)
          return undefined
        }
        if (cached) { if (!marketHit) setListing({ ...cached, status: 'ready' }) } // 翻页到一半的状态收成 ready
        else {
          if (!marketHit) setListing({ status: 'loading', skills: [], nextCursor: null, totalCount: 0, error: '' })
          api('list', listParams())
            .then((data) => {
              if (cancelled) return
              const next = { status: 'ready', skills: Array.isArray(data.skills) ? data.skills : [], nextCursor: data.nextCursor ?? null, totalCount: data.totalCount ?? 0, error: '' }
              if (cacheKey) listingCache.current = { key: cacheKey, listing: next }
              if (unconditional) {
                try { sessionStorage.setItem(STORAGE_MARKET, JSON.stringify({ v: 3, day: marketDayKey(), skills: next.skills, nextCursor: next.nextCursor, totalCount: next.totalCount, installed: installedRef.current })) } catch {}
              }
              setListing(next)
            })
            .catch((error) => {
              if (cancelled) return
              setListing({ status: 'error', skills: [], nextCursor: null, totalCount: 0, error: error.code === 'NETWORK' ? T('errorNetwork') : error.message })
            })
        }
        return () => { cancelled = true }
      }, [listKey, view.mode === 'market', source, reloadKey, installedReady])

      // 「最近收录」只在无条件浏览(无搜索、全部分类、全部价格、默认排序)时出现;刷新按钮也重取
      const latestVisible = view.mode === 'market' && source === 'skills' && !mine && debounced === '' && categoryId === '' && filter === 'all' && sort === SORTS[0]
      const latestCacheRef = useRef(null) // 内存层:本次挂载里命中过就不用反复解析 sessionStorage
      useEffect(() => {
        if (!latestVisible || !installedReady) return undefined
        // reloadKey > 0 是用户点了刷新:绕过缓存强制重取;平时 1 小时内的缓存直接用
        const excluded = excludeInstalled()
        if (reloadKey === 0) {
          const hit = latestCacheRef.current ?? (() => {
            try {
              const raw = sessionStorage.getItem(STORAGE_LATEST)
              if (!raw) return null
              const parsed = JSON.parse(raw)
              if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.items) || Date.now() - parsed.at > LATEST_TTL) return null
              return parsed
            } catch { return null }
          })()
          latestCacheRef.current = hit
          if (hit && JSON.stringify(hit.installed) === JSON.stringify(excluded)) {
            setLatest({ status: 'ready', items: hit.items.slice(0, LATEST_PAGE), error: '' })
            return undefined
          }
        }
        let cancelled = false
        setLatest({ status: 'loading', items: [], error: '' })
        api('list', { sort: 'latest', limit: LATEST_FETCH, exclude: excluded }) // 已安装的不放进来
          .then((data) => {
            if (cancelled) return
            const items = (Array.isArray(data.skills) ? data.skills : []).slice(0, LATEST_PAGE)
            setLatest({ status: 'ready', items, error: '' })
            try { sessionStorage.setItem(STORAGE_LATEST, JSON.stringify({ v: 1, at: Date.now(), items, installed: excluded })) } catch {}
            latestCacheRef.current = { v: 1, at: Date.now(), items, installed: excluded }
          })
          .catch((error) => {
            if (cancelled) return
            setLatest({ status: 'error', items: [], error: error.code === 'NETWORK' ? T('errorNetwork') : error.message })
          })
        return () => { cancelled = true }
      }, [latestVisible, reloadKey, installedReady])

      // 插件列表:进入插件模式或筛选/搜索变化时整表重取;「我的发布」走 /api/user/me/plugins
      useEffect(() => {
        if (view.mode !== 'market' || source !== 'plugins') return undefined
        if (pluginMine && !me) return undefined // 开关开着却没有账户:渲染层给登录提示
        let cancelled = false
        setPluginListing({ status: 'loading', items: [], nextCursor: null, error: '' })
        const request = pluginMineOn
          ? api('plugin-mine')
          : api('plugins', {
            query: pluginDebounced,
            categoryId: pluginCategoryId || undefined,
            limit: PLUGIN_PAGE_SIZE,
          })
        request
          .then((data) => {
            if (cancelled) return
            const items = Array.isArray(data.plugins) ? data.plugins : []
            rememberPluginCatalog(items)
            setPluginListing({
              status: 'ready',
              items,
              nextCursor: pluginMineOn ? null : (data.nextCursor ?? null),
              error: '',
            })
          })
          .catch((error) => {
            if (cancelled) return
            if (error.code === 'UNAUTHORIZED') setMe(null)
            setPluginListing({ status: 'error', items: [], nextCursor: null, error: error.code === 'NETWORK' ? T('errorNetwork') : error.message })
          })
        return () => { cancelled = true }
      }, [view.mode === 'market', source, pluginMine, pluginMineOn, pluginDebounced, pluginCategoryId, reloadKey])

      // 插件「最近收录」:无条件浏览插件目录时展示,与技能「最近收录」同款 9 张卡(3 屏)
      const pluginLatestVisible = view.mode === 'market' && source === 'plugins' && !pluginMine && !pluginInstalledOnly && pluginDebounced === '' && pluginCategoryId === ''
      useEffect(() => {
        if (!pluginLatestVisible) return undefined
        let cancelled = false
        setPluginLatest({ status: 'loading', items: [], error: '' })
        api('plugins', { sort: 'latest', limit: LATEST_FETCH })
          .then((data) => {
            if (cancelled) return
            const items = (Array.isArray(data.plugins) ? data.plugins : []).slice(0, LATEST_PAGE)
            rememberPluginCatalog(items)
            setPluginLatest({ status: 'ready', items, error: '' })
          })
          .catch((error) => {
            if (cancelled) return
            setPluginLatest({ status: 'error', items: [], error: error.code === 'NETWORK' ? T('errorNetwork') : error.message })
          })
        return () => { cancelled = true }
      }, [pluginLatestVisible, reloadKey])

      // 进入已安装视图时重取
      useEffect(() => {
        if (view.mode === 'installed') loadInstalled()
      }, [view.mode === 'installed'])

      // 技能详情弹窗
      useEffect(() => {
        if (!skillTarget) return undefined
        const name = skillTarget.name
        let cancelled = false
        setDetail({ name, status: 'loading', data: null, error: '' })
        api('detail', { name })
          .then((data) => { if (!cancelled) setDetail({ name, status: 'ready', data: data.detail ?? null, error: '' }) })
          .catch((error) => { if (!cancelled) setDetail({ name, status: 'error', data: null, error: error.code === 'NETWORK' ? T('errorNetwork') : error.message }) })
        return () => { cancelled = true }
      }, [detailName, Boolean(skillTarget), detailTick])

      // SKILL.md 弹窗
      useEffect(() => {
        if (!fileTarget) return undefined
        const name = fileTarget.name
        let cancelled = false
        setFile({ name, status: 'loading', text: '', error: '' })
        api('skill-file', { name })
          .then((data) => { if (!cancelled) setFile({ name, status: 'ready', text: typeof data.text === 'string' ? data.text : '', error: '' }) })
          .catch((error) => { if (!cancelled) setFile({ name, status: 'error', text: '', error: error.code === 'NETWORK' ? T('errorNetwork') : error.message }) })
        return () => { cancelled = true }
      }, [fileName, Boolean(fileTarget)])

      // 配对登录:轮询直到 authorized / expired;窗口回到前台立刻查一次
      useEffect(() => {
        if (!flow || flow.type !== 'pair' || flowState !== 'waiting') return undefined
        let cancelled = false
        let timer = null
        let inFlight = false
        const code = flow.code
        const startedAt = Number(flow.startedAt) || Date.now()
        const tick = async () => {
          if (cancelled || inFlight) return
          if (Date.now() - startedAt > FLOW_TTL_MS) { writeFlow(null); setFlowState('expired'); return }
          inFlight = true
          let repeat = true
          try {
            const data = await api('pair-poll', { code })
            if (cancelled) return
            if (data.status === 'authorized') {
              repeat = false
              writeFlow(null)
              setFlowState('idle')
              setFlow(null)
              setMe(data.user ? { user: data.user, expiresAt: null, loggedInAt: Date.now() } : null)
              meLoadedRef.current = true
              setNotice({ kind: 'success', text: T('loginDone') })
              if (flow.next) {
                if (flow.next.type === 'publish' || flow.next.type === 'update') runPublishCheck()
                else if (flow.next.type === 'mine') setMine(true)
                else if (flow.next.type === 'pay') { setView({ mode: 'market' }); setPayTier(flow.next.tier || null); setPayReason(flow.next.reason || null); setPayOpen(flow.next.mode === 'member' ? 'member' : 'points') }
                else if (flow.next.type === 'unlock') unlockAfterLogin(flow.next)
              }
              api('me').then((fresh) => { if (!cancelled) setMe(fresh.user ? fresh : null) }).catch(() => {})
              return
            }
            if (data.status === 'expired') { repeat = false; writeFlow(null); setFlowState('expired') }
          } catch (error) {
            if (cancelled) return
            if (error.code !== 'NETWORK') { repeat = false; writeFlow(null); setFlowError(error.message); setFlowState('error') }
          } finally { inFlight = false }
          if (repeat && !cancelled) timer = setTimeout(tick, PAIR_TICK_MS)
        }
        const onFocus = () => { if (timer) { clearTimeout(timer); timer = null }; tick() }
        // 本次挂载里刚发起的等一小会儿再查;从 sessionStorage 恢复的(切 tab 回来)立刻查一次
        timer = setTimeout(tick, freshFlows.current.has(flowKey) ? 600 : 0)
        if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('focus', onFocus)
        return () => {
          cancelled = true
          if (timer) clearTimeout(timer)
          if (typeof window !== 'undefined' && window.removeEventListener) window.removeEventListener('focus', onFocus)
        }
      }, [flowKey, flowState])

      // 成功提示 6s 自动收起
      useEffect(() => {
        if (!notice || notice.kind !== 'success') return undefined
        const timer = setTimeout(() => setNotice(null), NOTICE_TTL_MS)
        return () => clearTimeout(timer)
      }, [notice])

      // 刷新:列表整表重取,账户与已安装目录也顺手对一遍
      const refresh = () => {
        if (source === 'plugins') {
          setReloadKey((n) => n + 1)
          api('plugin-categories').then((data) => setPluginCategories(Array.isArray(data.categories) ? data.categories : [])).catch(() => {})
          loadPluginInstalled()
          return
        }
        setReloadKey((n) => n + 1)
        reloadMe()
        loadInstalled()
      }

      const moreInFlight = useRef(false)
      const pluginMoreInFlight = useRef(false)
      // 翻到的页累加进首屏缓存(仅无条件浏览且已安装列表没变时);刷新按钮重取后缓存整份替换
      const accumulateMarketCache = (next) => {
        if (mineOn || debounced !== '' || categoryId !== '' || filter !== 'all' || sort !== SORTS[0] || reloadKey !== 0) return
        if (!marketCache.current || JSON.stringify(marketCache.current.installed) !== JSON.stringify(installedRef.current)) return
        try { sessionStorage.setItem(STORAGE_MARKET, JSON.stringify({ v: 3, day: marketDayKey(), skills: next.skills, nextCursor: next.nextCursor, totalCount: next.totalCount, installed: marketCache.current.installed })) } catch {}
        marketCache.current = { ...marketCache.current, listing: next }
      }
      // 「精选技能」标题行的刷新按钮:真实重取第一页,整份替换列表与缓存(之前翻页累加的页一并丢弃)
      const refreshFeatured = () => {
        if (listing.status === 'loading' || listing.status === 'more') return
        setListing((prev) => ({ ...prev, status: 'more' }))
        api('list', listParams())
          .then((data) => {
            const next = { status: 'ready', skills: Array.isArray(data.skills) ? data.skills : [], nextCursor: data.nextCursor ?? null, totalCount: data.totalCount ?? 0, error: '' }
            listingCache.current = null
            try { sessionStorage.setItem(STORAGE_MARKET, JSON.stringify({ v: 3, day: marketDayKey(), skills: next.skills, nextCursor: next.nextCursor, totalCount: next.totalCount, installed: installedRef.current })) } catch {}
            marketCache.current = { listing: next, installed: installedRef.current, day: marketDayKey() }
            setListing(next)
          })
          .catch((error) => {
            setListing((prev) => ({ ...prev, status: 'ready' }))
            setNotice({ kind: 'error', text: error.code === 'NETWORK' ? T('errorNetwork') : T('errorGeneric', { error: error.message }) })
          })
      }
      const loadMore = () => {
        if (moreInFlight.current || listing.status !== 'ready' || !listing.nextCursor) return
        const cursor = listing.nextCursor
        moreInFlight.current = true
        setListing((prev) => ({ ...prev, status: 'more' }))
        api('list', listParams(cursor))
          .then((data) => {
            // 翻页状态在请求期间只可能从 ready→more(单飞守卫),闭包里的 listing.skills 就是请求前的整份
            const next = {
              status: 'ready',
              skills: appendUnique(listing.skills, data.skills),
              nextCursor: data.nextCursor ?? null,
              totalCount: data.totalCount ?? listing.totalCount,
              error: '',
            }
            setListing(next)
            accumulateMarketCache(next)
          })
          .catch((error) => {
            setListing((prev) => ({ ...prev, status: 'ready' }))
            setNotice({ kind: 'error', text: error.code === 'NETWORK' ? T('errorNetwork') : T('errorGeneric', { error: error.message }) })
          })
          .finally(() => { moreInFlight.current = false })
      }
      const pluginLoadMore = () => {
        if (pluginMoreInFlight.current || pluginMine || pluginListing.status !== 'ready' || !pluginListing.nextCursor) return
        const cursor = pluginListing.nextCursor
        pluginMoreInFlight.current = true
        setPluginListing((prev) => ({ ...prev, status: 'more' }))
        api('plugins', {
          query: pluginDebounced,
          categoryId: pluginCategoryId || undefined,
          cursor,
          limit: PLUGIN_PAGE_SIZE,
        })
          .then((data) => {
            const incoming = Array.isArray(data.plugins) ? data.plugins : []
            rememberPluginCatalog(incoming)
            setPluginListing((prev) => {
              const seen = new Set(prev.items.map((plugin) => plugin.id))
              return {
                status: 'ready',
                items: [...prev.items, ...incoming.filter((plugin) => plugin && !seen.has(plugin.id))],
                nextCursor: data.nextCursor ?? null,
                error: '',
              }
            })
          })
          .catch((error) => {
            setPluginListing((prev) => ({ ...prev, status: 'ready' }))
            setNotice({ kind: 'error', text: error.code === 'NETWORK' ? T('errorNetwork') : T('errorGeneric', { error: error.message }) })
          })
          .finally(() => { pluginMoreInFlight.current = false })
      }

      // 滚到底自动取下一页:列表末尾放一个哨兵,进入视口(提前 240px)就加载。换了一批列表、翻了一页都重挂观察器——
      // 新观察器会立刻回调一次,首屏没铺满时能接着往下取;环境没有 IntersectionObserver 时退回「加载更多」按钮。
      const sentinelRef = useRef(null)
      const loadMoreRef = useRef(null)
      loadMoreRef.current = loadMore
      const hasMore = !!listing.nextCursor
      const marketVisible = view.mode === 'market'
      const autoPaging = typeof IntersectionObserver !== 'undefined'
      useEffect(() => {
        if (!hasMore || !marketVisible || !autoPaging) return undefined
        const observer = new IntersectionObserver((entries) => {
          if (entries.some((entry) => entry.isIntersecting)) loadMoreRef.current()
        }, { rootMargin: '240px 0px' })
        if (sentinelRef.current) observer.observe(sentinelRef.current)
        return () => observer.disconnect()
      }, [hasMore, marketVisible, autoPaging, listKey, reloadKey, listing.nextCursor, listing.skills.length])
      const pluginSentinelRef = useRef(null)
      const pluginLoadMoreRef = useRef(null)
      pluginLoadMoreRef.current = pluginLoadMore
      const pluginHasMore = !pluginInstalledOnly && !pluginMine && !!pluginListing.nextCursor
      const pluginVisible = view.mode === 'market' && source === 'plugins'
      useEffect(() => {
        if (!pluginHasMore || !pluginVisible || !autoPaging) return undefined
        const observer = new IntersectionObserver((entries) => {
          if (entries.some((entry) => entry.isIntersecting)) pluginLoadMoreRef.current()
        }, { rootMargin: '240px 0px' })
        if (pluginSentinelRef.current) observer.observe(pluginSentinelRef.current)
        return () => observer.disconnect()
      }, [pluginHasMore, pluginVisible, autoPaging, pluginDebounced, pluginCategoryId, reloadKey, pluginListing.nextCursor, pluginListing.items.length])

      // ── 渲染 ──
      // 未登录/购买清单还没回来时一律按「未购买」处理:付费技能显示「N积分」,点了先登录再弹解锁确认
      const cardView = (skill) => ({ busy: busy.includes(skill.normalizedName), installed: installedNames.includes(skill.normalizedName), purchased: purchases ? purchases.has(skill.normalizedName) : false })
      // 账户区钉在宿主 tab 行最右侧(见 AccountBar):登录前是「登录 SkillPie」按钮,登录后是会员 / 积分 / 头像昵称
      const accountBar = h(AccountBar, null,
        me
          ? h(AccountMenu, { user: me.user, onOpenSite: (kind) => openSite(kind || 'site'), onOpenPay: openPay, onOpenStar: openStarGuide, onNotice: setNotice, onRefresh: reloadMe })
          : h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', disabled: flowState === 'starting', onClick: () => startPair(null) }, T('login')))

      const flowStrip = (() => {
        if (!flow) return null
        // 付款弹窗开着时它自己就是付款界面,条幅只在弹窗关掉后充当「继续付款」入口
        if (flow.type === 'pay' && payOpen === flow.mode) return null
        if (flow.type === 'pair') {
          if (flowState === 'starting') return h('div', { className: 'dsh-skillhub-strip', role: 'status' }, SPINNER, h('span', { className: 'dsh-skillhub-strip-text' }, T('pairStarting')))
          if (flowState === 'waiting') {
            const nextText = { publish: T('pairWaitingForPublish'), update: T('pairWaitingForUpdate'), mine: T('pairWaitingForMine'), 'plugin-mine': T('pairWaitingForPluginMine') }
            const text = flow.next ? (nextText[flow.next.type] ?? T('pairWaitingWithNext', { title: flow.next.title })) : T('pairWaiting')
            return h('div', { className: 'dsh-skillhub-strip', role: 'status' },
              SPINNER,
              h('span', { className: 'dsh-skillhub-strip-text' }, text),
              flow.loginUrl ? h('a', { className: `dsh-skillhub-link${flow.opened ? '' : ' dsh-skillhub-link-strong'}`, href: flow.loginUrl, target: '_blank', rel: 'noreferrer noopener' }, T(flow.opened ? 'pairOpen' : 'pairNotOpened')) : null,
              h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', onClick: dismissFlow }, T('cancel')))
          }
          return h('div', { className: `dsh-skillhub-strip${flowState === 'error' ? ' dsh-skillhub-strip-error' : ' dsh-skillhub-strip-warn'}`, role: 'status' },
            h('span', { className: 'dsh-skillhub-strip-text' }, flowState === 'error' ? T('pairFailed', { error: flowError }) : T('pairExpired')),
            h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', onClick: () => startPair(flow.next) }, T('loginAgain')),
            h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-icon', 'aria-label': T('dismiss'), title: T('dismiss'), onClick: dismissFlow }, '×'))
        }
        // 付款进行中(弹窗被关掉了):条幅上留「继续付款」;轮询在弹窗里,条幅只负责入口与取消
        if (flow.type === 'pay') {
          const isMember = flow.mode === 'member'
          return h('div', { className: 'dsh-skillhub-strip', role: 'status' },
            SPINNER,
            h('span', { className: 'dsh-skillhub-strip-text' }, T('payStripWaiting', { title: T(isMember ? 'payMemberTitle' : 'payRechargeTitle') })),
            h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-primary', onClick: () => { setView({ mode: 'market' }); setPayOpen(isMember ? 'member' : 'points') } }, T('payResume')),
            h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', onClick: () => { api('order-cancel', { orderNo: flow.orderNo }).catch(() => {}); dismissFlow() } }, T('cancel')))
        }
        return null
      })()

      const noticeStrip = notice
        ? h('div', { className: `dsh-skillhub-strip dsh-skillhub-strip-${notice.kind}`, role: 'status' },
          h('span', { className: 'dsh-skillhub-strip-text' }, notice.text),
          notice.link ? h('a', { className: 'dsh-skillhub-link', href: '#', onClick: (event) => { event.preventDefault(); openSite(notice.link.kind, notice.link.name) } }, T('openSite')) : null,
          notice.kind === 'success' ? null : h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-icon', 'aria-label': T('dismiss'), title: T('dismiss'), onClick: () => setNotice(null) }, '×'))
        : null

      let body
      if (view.mode === 'installed') {
        body = h(InstalledList, { skills: installedList, busy, versions: installedVersions, onOpenFile: (skill) => setFileTarget({ name: skill.normalizedName }), onUpdate: (skill) => installSkill({ normalizedName: skill.normalizedName, name: skill.title || skill.normalizedName, id: installedVersions[skill.normalizedName]?.id, price: installedVersions[skill.normalizedName]?.price ?? 0, isFree: installedVersions[skill.normalizedName]?.isFree !== false }), onUninstall: uninstallSkill, onBack: () => setView({ mode: 'market' }) })
      } else {
        const pluginMode = false
        const refreshButton = h('button', {
          type: 'button',
          className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-icon',
          'aria-label': T('refresh'),
          title: T('refresh'),
          disabled: pluginMode ? (pluginListing.status === 'loading' || pluginListing.status === 'more') : (listing.status === 'loading' || listing.status === 'more'),
          onClick: refresh,
        }, ICON_REFRESH)
        const pluginTools = pluginMode ? [
          h('button', {
            key: 'installed',
            type: 'button',
            className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-plugin-installed-toggle',
            'aria-pressed': pluginInstalledOnly ? 'true' : 'false',
            title: T('installedTitle'),
            onClick: () => {
              const next = !pluginInstalledOnly
              setPluginInstalledOnly(next)
              if (next) { setPluginMine(false); loadPluginInstalled() }
            },
          }, T('installedTitle')),
          h('button', {
            key: 'mine',
            type: 'button',
            className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-plugin-mine-toggle',
            'aria-pressed': pluginMine ? 'true' : 'false',
            title: T(pluginMine ? 'pluginMineOnHint' : 'pluginMineHint'),
            onClick: togglePluginMine,
          }, T('pluginMine')),
          h('button', {
            key: 'publish',
            type: 'button',
            className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-primary',
            disabled: publishPrep.status === 'checking',
            'aria-busy': publishPrep.status === 'checking' ? 'true' : 'false',
            onClick: openPluginPublish,
          }, publishPrep.status === 'checking' ? SPINNER : T('pluginPublish')),
        ] : []
        const skillTools = pluginMode ? pluginTools : [
          h('div', { key: 'filters', className: 'dsh-skillhub-segment', role: 'group', 'aria-label': T('filterLabel') },
            FILTERS.map((item) => h('button', { key: item, type: 'button', className: 'dsh-skillhub-pill', 'aria-pressed': filter === item ? 'true' : 'false', onClick: () => setFilter(item) }, T(`filter${cap(item)}`)))),
          h('button', { key: 'installed', type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-skill-installed-toggle', title: T('installedTitle'), onClick: () => setView({ mode: 'installed' }) }, T('installedTitle')),
          h('button', { key: 'mine', type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', 'aria-pressed': mine ? 'true' : 'false', title: T(mine ? 'mineOnHint' : 'mineHint'), onClick: toggleMine }, T('mine')),
          h('button', { key: 'publish', type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-primary', disabled: flowState === 'starting' || publishPrep.status === 'checking', 'aria-busy': publishPrep.status === 'checking' ? 'true' : 'false', onClick: openPublish },
            publishPrep.status === 'checking' ? SPINNER : T('publish'),
            publishPrep.status === 'checking' ? T('publishCheckingAll') : null),
        ]
        const toolbar = h('div', { className: 'dsh-skillhub-toolbar', role: 'search' },
          h('div', { className: 'dsh-skillhub-searchbox' }, ICON_SEARCH,
            pluginMode
              ? h('input', { type: 'search', className: 'dsh-skillhub-search', value: pluginQuery, placeholder: T('searchPlaceholderPlugin'), 'aria-label': T('searchLabelPlugin'), onChange: (event) => setPluginQuery(event.target.value) })
              : h('input', { type: 'search', className: 'dsh-skillhub-search', value: query, placeholder: T('searchPlaceholder'), 'aria-label': T('searchLabel'), onChange: (event) => setQuery(event.target.value) })),
          // 刷新紧跟搜索框;搜索框吃掉工具条剩余宽度(不再放 spacer 与它分摊)
          refreshButton,
          ...skillTools)
        // 分类不用下拉,直接平铺在工具条下一行;站点给了计数就带在名字后面(通用技能(1.2k)),「全部」是各分类之和
        // 胶囊文字 = 分类名 + 半角括号的计数。括号单独放 span、标 lang="en" 并把西文字体排前面:
        // 在中文环境里系统会按中文标点渲染半角括号(两侧留白大、看着像全角),这样才是紧凑的西文括号
        const chipLabel = (name, n) => {
          const k = kCount(n)
          if (!k) return name
          const [open, close] = T('categoryCount', { name: '\u0000', n: '\u0001' }).split('\u0000')
          const [before, after] = (close || '').split('\u0001')
          return [
            name,
            h('span', { key: 'count', className: 'dsh-skillhub-chip-count', lang: 'en' }, `${before}${k}${after}`),
          ]
        }
        // 分类行:「全部」固定在左端不参与滚动,其余分类放在横向滚动条里(宽度不够时滑动,不换行);排序入口在行最右侧
        const sortBox = h('div', { className: 'dsh-skillhub-selectbox' },
          h('select', { className: 'dsh-skillhub-select', value: sort, 'aria-label': T('sortLabel'), onChange: (event) => setSort(event.target.value) },
            SORTS.map((item) => h('option', { key: item, value: item }, T(`sort${cap(item)}`)))),
          SELECT_CHEVRON)
        const skillCategoryRow = h('div', { className: 'dsh-skillhub-categories', role: 'group', 'aria-label': T('categoryLabel') },
          categories.length
            ? [
              h('button', { key: 'all', type: 'button', className: 'dsh-skillhub-chip dsh-skillhub-chip-all', 'aria-pressed': categoryId === '' ? 'true' : 'false', onClick: () => setCategoryId('') }, chipLabel(T('allCategories'), categories.reduce((sum, item) => sum + (Number(item.skillCount) || 0), 0))),
              h('div', { key: 'scroll', className: 'dsh-skillhub-category-scroll' },
                categories.map((item) => h('button', { key: item.id, type: 'button', className: 'dsh-skillhub-chip', 'aria-pressed': categoryId === item.id ? 'true' : 'false', onClick: () => setCategoryId(item.id) }, chipLabel(item.displayName || item.name, item.skillCount)))),
            ]
            : null,
          h('div', { className: 'dsh-skillhub-categories-end' }, sortBox))
        // 插件分类带上插件数量;不按价格/排序筛选,胶囊行不带右端排序,只做搜索 + 分类
        const pluginCategoryRow = pluginCategories.length
          ? h('div', { className: 'dsh-skillhub-categories', role: 'group', 'aria-label': T('categoryLabel') },
            [
              h('button', { key: 'all', type: 'button', className: 'dsh-skillhub-chip dsh-skillhub-chip-all', 'aria-pressed': pluginCategoryId === '' ? 'true' : 'false', onClick: () => setPluginCategoryId('') }, chipLabel(T('allCategories'), pluginCategories.reduce((sum, item) => sum + (Number(item.pluginCount) || 0), 0))),
              h('div', { key: 'scroll', className: 'dsh-skillhub-category-scroll' },
                pluginCategories.map((item) => h('button', { key: item.id, type: 'button', className: 'dsh-skillhub-chip', 'aria-pressed': pluginCategoryId === item.id ? 'true' : 'false', onClick: () => setPluginCategoryId(item.id) }, chipLabel(item.displayName || item.name, item.pluginCount)))),
            ])
          : null
        const categoryRow = pluginMode ? pluginCategoryRow : skillCategoryRow
        // 「最近收录」横向栏(只在无条件浏览时出现)
        const rail = latestVisible
          ? h(LatestRail, { latest, view: cardView, onOpen: (item) => setSkillTarget({ name: item.normalizedName }), onInstall: installSkill, onRetry: () => setReloadKey((n) => n + 1) })
          : null
        const pluginRail = pluginLatestVisible
          ? h(PluginLatestRail, { latest: pluginLatest, isInstalled: isPluginInstalled, updateVersionFor: pluginUpdateVersion, busy: pluginBusy, onOpen: setPluginTarget, onInstall: installPlugin, onUpdate: updatePlugin, onRetry: () => setReloadKey((n) => n + 1) })
          : null
        // 渲染时再按已安装过滤一次:刚装上的卡片立刻消失,列表不用整表重取;「我的发布」不剔
        const visibleSkills = mineOn ? listing.skills : listing.skills.filter((skill) => !installedNames.includes(skill.normalizedName))
        // 「已安装」模式:以宿主 pluginManager 为准,站点目录里有的优先用站点数据(标题/分类/README),
        // 站点里没有的直接用本机元数据构造卡片(离线/站点未收录也能看到和卸载)
        const pluginMatchesFilter = (plugin) => {
          if (!plugin) return false
          if (pluginDebounced) {
            const query = pluginDebounced.toLowerCase()
            const haystack = [
              plugin.title, plugin.name, plugin.spec, plugin.description, plugin.detail,
              plugin.categoryName, plugin.author,
            ].filter((text) => typeof text === 'string' && text !== '').join('\n').toLowerCase()
            if (!haystack.includes(query)) return false
          }
          if (pluginCategoryId && plugin.categoryId !== pluginCategoryId) return false
          return true
        }
        const installedPluginEntries = pluginInstalledOnly && pluginInstalledReady
          ? pluginInstalledList
            .map((installed) => catalogPluginFor(installed) || localPluginFromInstalled(installed))
            .filter(pluginMatchesFilter)
          : []
        const pluginMineEntries = pluginMineOn ? pluginListing.items.filter(pluginMatchesFilter) : []
        const visiblePlugins = pluginInstalledOnly ? installedPluginEntries : pluginMine ? pluginMineEntries : pluginListing.items
        const pluginCards = (items, busy) => h('ul', { className: 'dsh-skillhub-cards', 'aria-busy': busy ? 'true' : 'false' },
          items.map((plugin) => h(PluginCard, {
            key: plugin.id,
            plugin,
            installed: isPluginInstalled(plugin),
            updateVersion: pluginUpdateVersion(plugin),
            installing: pluginBusy.includes(plugin.id),
            updating: pluginBusy.includes(plugin.id),
            onOpen: setPluginTarget,
            onInstall: installPlugin,
            onUpdate: updatePlugin,
          })))

        let content
        if (pluginMode) {
          if (pluginInstalledOnly) {
            if (!pluginInstalledReady) content = h(State, { title: T('loading') }, SPINNER)
            else if (visiblePlugins.length === 0) {
              const scoped = pluginDebounced !== '' || pluginCategoryId !== ''
              content = h(State, { title: T('pluginInstalledEmpty'), hint: T(scoped ? 'pluginEmptyHint' : 'pluginInstalledEmptyHint') })
            } else {
              content = h('div', { className: 'dsh-skillhub-section' },
                h('div', { className: 'dsh-skillhub-list-head' }, T('pluginInstalledCount', { n: count(visiblePlugins.length) })),
                pluginCards(visiblePlugins, false),
                h('div', { className: 'dsh-skillhub-list-foot' }, T('endOfList')))
            }
          } else if (pluginMine && !me) {
            content = h(State, { title: T('pluginMineNeedLogin') })
          } else if (pluginListing.status === 'loading' || pluginListing.status === 'idle') content = h(State, { title: T('loading') }, SPINNER)
          else if (pluginListing.status === 'error') {
            content = h(State, { title: pluginListing.error, hint: T('errorNetwork') },
              h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', onClick: () => setReloadKey((n) => n + 1) }, T('retry')))
          } else if (visiblePlugins.length === 0 && !pluginHasMore) {
            const scoped = pluginDebounced !== '' || pluginCategoryId !== ''
            content = pluginMine
              ? h(State, { title: T('pluginMineEmptyTitle'), hint: T(scoped ? 'pluginEmptyHint' : 'pluginMineEmptyHint') })
              : h(State, { title: T('pluginEmptyTitle'), hint: scoped ? T('pluginEmptyHint') : T('pluginEmptyAll') })
          } else {
            content = h('div', { className: 'dsh-skillhub-section' },
              pluginLatestVisible ? null : h('div', { className: 'dsh-skillhub-list-head' }, T('pluginCount', { n: count(visiblePlugins.length) })),
              visiblePlugins.length
                ? pluginCards(visiblePlugins, pluginListing.status === 'more')
                : h(State, { title: T('loading') }, SPINNER),
              pluginHasMore
                ? (autoPaging
                  ? [
                    h('div', { key: 'sentinel', ref: pluginSentinelRef, className: 'dsh-skillhub-sentinel', 'aria-hidden': 'true' }),
                    pluginListing.status === 'more' ? h('div', { key: 'more', className: 'dsh-skillhub-list-foot' }, SPINNER, T('loading')) : null,
                  ]
                  : h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', disabled: pluginListing.status === 'more', onClick: pluginLoadMore }, T(pluginListing.status === 'more' ? 'loading' : 'loadMore')))
                : h('div', { className: 'dsh-skillhub-list-foot' }, T('endOfList')))
          }
        } else {
          if (listing.status === 'loading' || listing.status === 'idle') content = h(State, { title: T('loading') }, SPINNER)
          else if (listing.status === 'error') {
            content = h(State, { title: listing.error, hint: T('errorNetwork') },
              h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', onClick: () => setReloadKey((n) => n + 1) }, T('retry')))
          } else if (mine && !me) {
            // 开关开着但账户没了(登录失效):不按作者查,登录后接着看
            content = h(State, { title: T('mineNeedLogin') })
          } else if (visibleSkills.length === 0 && !hasMore) {
            // 空列表:「我的发布」还没发过 / 条件没匹配上;无条件浏览却空了,多半是能装的都装了
            const scoped = debounced !== '' || categoryId !== ''
            content = h(State, {
              title: T(mine ? 'mineEmptyTitle' : 'emptyTitle'),
              hint: T(mine ? 'mineEmptyHint' : scoped || installedNames.length === 0 ? 'emptyHint' : 'hiddenInstalledHint'),
            })
          } else {
            // 取回的一页全被剔掉(都是已安装)而还有下一页:先转圈,哨兵照常挂在列表末尾,进入视口就接着取
            content = h('div', { className: 'dsh-skillhub-section' },
              visibleSkills.length
                ? h('ul', { className: 'dsh-skillhub-cards', 'aria-busy': listing.status === 'more' ? 'true' : 'false' },
                  visibleSkills.map((skill) => h(SkillCard, { key: skill.normalizedName, skill, view: cardView(skill), onOpen: (item) => setSkillTarget({ name: item.normalizedName }), onInstall: installSkill })))
                : h(State, { title: T('loading') }, SPINNER),
              hasMore
                ? (autoPaging
                  ? [
                    h('div', { key: 'sentinel', ref: sentinelRef, className: 'dsh-skillhub-sentinel', 'aria-hidden': 'true' }),
                    listing.status === 'more' ? h('div', { key: 'more', className: 'dsh-skillhub-list-foot' }, SPINNER, T('loading')) : null,
                  ]
                  : h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm', disabled: listing.status === 'more', onClick: loadMore }, T(listing.status === 'more' ? 'loading' : 'loadMore')))
                : h('div', { className: 'dsh-skillhub-list-foot' }, T('endOfList')))
          }
        }
        // 分页列表在无条件浏览时冠以「精选技能」板块标题(与「最近收录」呼应;搜索/分类等条件下不冠名)
        body = [toolbar, categoryRow, pluginMode ? pluginRail : rail,
          ...(pluginMode && pluginLatestVisible ? [h('div', { key: 'plugin-featured-head', className: 'dsh-skillhub-featured-head' },
            h('h3', { className: 'dsh-skillhub-section-title' }, T('featuredPluginTitle')),
            h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-icon', 'aria-label': T('featuredPluginRefresh'), title: T('featuredPluginRefresh'), disabled: pluginListing.status === 'loading' || pluginListing.status === 'more', onClick: refresh }, ICON_REFRESH))] : []),
          ...(!pluginMode && latestVisible ? [h('div', { key: 'featured-head', className: 'dsh-skillhub-featured-head' },
            h('h3', { className: 'dsh-skillhub-section-title' }, T('featuredTitle')),
            h('button', { type: 'button', className: 'dsh-skillhub-button dsh-skillhub-button-sm dsh-skillhub-button-icon', 'aria-label': T('featuredRefresh'), title: T('featuredRefresh'), disabled: listing.status === 'loading' || listing.status === 'more', onClick: refreshFeatured }, ICON_REFRESH))] : []),
          content]
      }

      const publishDialog = publishOpen
        ? h(PublishDialog, {
          categories,
          skills: installedList,
          checks: publishPrep.checks,
          userId: me?.user?.id,
          onClose: () => setPublishOpen(false),
          onPublished: () => { setReloadKey((n) => n + 1); loadInstalled() },
          onNeedLogin: (updating) => { setPublishOpen(false); setMe(null); startPair({ type: updating ? 'update' : 'publish' }) },
          onOpenDetail: (name) => { if (name) setSkillTarget({ name }) },
        })

        : null
      // 充值 / 会员弹窗:flow 里有同 mode 的待付款订单就是「继续付款」(带上订单直接进付款页)
      const payDialog = payOpen
        ? h(PayDialog, {
          key: payOpen, // 充值 ↔ 会员切换要重新挂载,不沿用上一个弹窗的选档 / 订单状态
          mode: payOpen,
          initialTier: payTier,
          user: me?.user,
          resume: flow?.type === 'pay' && flow.mode === payOpen ? flow : null,
          onClose: () => { setPayOpen(null); setPayReason(null) },
          onPaid,
          onOpenExternal: openPayInBrowser,
          onFlowChange: (entry) => { writeFlow(entry); setFlow(entry) },
          reason: payReason,
        })
        : null
      // 解锁确认弹窗:「去充值」/「去开通」先关掉它再开付款弹窗(两个弹窗不同时开)
      const unlockDialog = unlockTarget
        ? h(UnlockDialog, {
          key: unlockTarget.normalizedName, // 换一个技能重新挂载,不沿用上一个的错误状态
          skill: unlockTarget,
          user: me?.user,
          onClose: () => setUnlockTarget(null),
          onDone: onPurchased,
          onRefresh: reloadMe,
          onNeedLogin: () => { const { normalizedName, name, id, price } = unlockTarget; setUnlockTarget(null); setMe(null); startPair({ type: 'unlock', name: normalizedName, title: name, id, price }) },
          onOpenPay: (mode, tier) => { setUnlockTarget(null); openPay(mode, tier || null, mode === 'member' ? 'unlock_member' : null) },
        })
        : null
      const pluginDialog = pluginTarget
        ? h(PluginDetailDialog, {
          key: pluginTarget.id,
          plugin: pluginTarget,
          installed: isPluginInstalled(pluginTarget),
          updateVersion: pluginUpdateVersion(pluginTarget),
          installing: pluginBusy.includes(pluginTarget.id),
          updating: pluginBusy.includes(pluginTarget.id),
          uninstalling: pluginBusy.includes(pluginTarget.id),
          onInstall: installPlugin,
          onUpdate: updatePlugin,
          onUninstall: uninstallPlugin,
          onClose: () => setPluginTarget(null),
        })
        : null
      const skillDialog = skillTarget
        ? h(SkillDetailDialog, {
          key: skillTarget.name,
          detail: detail && detail.name === skillTarget.name ? detail : { name: skillTarget.name, status: 'loading', data: null, error: '' },
          view: detail?.data ? cardView(detail.data) : { busy: false, installed: false, purchased: false },
          onClose: () => setSkillTarget(null),
          onInstall: installSkill,
          onOpenSite: openSite,
        })
        : null
      const fileDialog = fileTarget
        ? h(SkillFileDialog, {
          key: fileTarget.name,
          fileName: fileTarget.name,
          file,
          onClose: () => setFileTarget(null),
        })
        : null
      const pluginPublishDialog = pluginPublishOpen
        ? h(PluginPublishDialog, {
          categories: pluginCategories,
          onClose: () => setPluginPublishOpen(false),
          onPublished: () => { if (source === 'plugins') setReloadKey((n) => n + 1) },
          onNeedLogin: () => { setPluginPublishOpen(false); setMe(null); startPair({ type: 'plugin-publish' }) },
        })
        : null

      // 页面 = 页头(标题 + 账户区)+ 滚动体;弹窗挂在页面根上(不随滚动裁切)。
      // 市场视图:工具条 → 分类行 → 流程/提示条 → 最新发布 → 列表;其余视图自带头部行,提示条放在内容后面。
      // 市场视图:工具条/分类行钉在顶部不滚动,流程/提示条与内容区单独滚动;其余视图整体滚动。
      const inner = view.mode === 'market'
        ? (() => {
          const [marketToolbar, marketCategories, marketRail, marketFeaturedHead, marketContent] = body
          return {
            fill: true,
            pinned: [marketToolbar, marketCategories],
            scroll: [flowStrip, noticeStrip, marketRail, marketFeaturedHead, marketContent],
          }
        })()
        : { fill: false, pinned: [], scroll: [body, flowStrip, noticeStrip] }
      const containerClass = inner.fill ? 'dsh-skillhub dsh-skillhub--fill' : 'dsh-skillhub'
      return h('div', { className: 'dsh-skillhub-page' },
        h('header', { className: 'dsh-skillhub-head' },
          h('span', { className: 'dsh-skillhub-head-mark' }, h(SkillpieLogo, { size: 22 })),
          h('div', { className: 'dsh-skillhub-head-title' }, T('pageTitle')),
          h('div', { className: 'dsh-skillhub-head-subtitle' }, T('pageSubtitle')),
          accountBar),
        h('div', { className: inner.fill ? 'dsh-skillhub-body dsh-skillhub-body--fill' : 'dsh-skillhub-body' },
          h('div', { className: containerClass },
            ...inner.pinned,
            inner.fill
              ? h('div', { className: 'dsh-skillhub-scroll' }, ...inner.scroll)
              : inner.scroll,
            publishDialog, payDialog, unlockDialog, pluginDialog, skillDialog, fileDialog, pluginPublishDialog)))
    }

    return {
      name: NS,
      Page: SkillpieSection,
      inject: ['slots', 'locale', 'inputTriggers'],
      apply(ctx) {
        T = ctx.locale.bind(NS)
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-skillhub: dictionaries')
        ctx.effect(() => installStyles(typeof document !== 'undefined' ? document : { getElementById: () => ({}), createElement: () => ({}), head: { appendChild: () => {} } }), 'dsh-skillhub: styles')
        // 侧栏「技能市场」面板:main 是 keyed 槽(切走即卸载),panellist 供侧栏列表与收起态图标
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_KEY, locale: NS }, SkillpieSection))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_KEY,
          order: PANEL_ORDER,
          label: () => T('tabTitle'),
          locale: NS,
        }, SkillpieGlyph))
        // 斜杠菜单点开的快捷详情弹窗:挂全局浮层(对话页没有插件 tab 可依托)
        ctx.slots.inject(OVERLAY_SLOT, () => ctx.slots.register({
          name: OVERLAY_SLOT,
          id: 'dsh-skillhub-overlay',
          order: 25,
          locale: NS,
        }, SkillpieOverlayHost))
        // 「/」触发源:输入 /关键词 搜技能市场,候选排在宿主「技能」组(已安装)后面;
        // 点候选不往输入框插字,直接弹上面的快捷详情。旧宿主没有该服务就静默跳过。
        try {
          const triggers = ctx.get('inputTriggers')
          if (triggers && typeof triggers.registerSource === 'function') {
            ctx.effect(() => triggers.registerSource({
              trigger: '/',
              name: 'skillpie',
              order: 3, // 宿主「指令」0/1、「技能」2,市场组排最后
              showGroupTitle: false, // 组标题画不出来(slash.menu 字典归宿主),每组候选自带 section 行
              async candidates(_session, req) {
                const query = (req.query || '').trim()
                if (!query) return [] // 空查询不出市场候选(空态列表会淹没已安装技能)
                const exclude = await installedNames()
                if (req.signal.aborted) return []
                const data = await api('list', { query, limit: 6, exclude }, req.signal)
                return (Array.isArray(data.skills) ? data.skills : []).map((skill) => ({
                  name: skill.normalizedName,
                  label: skill.name,
                  description: skill.description || '',
                  section: T('slashGroup'),
                  value: skill.normalizedName,
                }))
              },
              onPick(pick) {
                if (pick.action !== 'pick') return undefined
                openSkillOverlay({ normalizedName: pick.candidate.value, name: pick.candidate.label || pick.candidate.name })
                return 'handled'
              },
            }), 'dsh-skillhub: slash source')
          }
        } catch { /* 没有 inputTriggers 服务(老宿主/桩)就只保留 tab */ }
      },
    }
  },
})
/**
 * dsh-tokenhub — Web client half (module-loader bundle).
 *
 * Registers:
 *   - sidebar.panellist icon "dsh-tokenhub" (opens the main view),
 *   - the "TokenBank" main view: account card (balance / earned / spent),
 *     sign-in (WeChat QR via browser pair-login / email + password for
 *     legacy users; first WeChat sign-in auto-creates the account), key
 *     deposits, recharge (WeChat Native QR shown inline in the account
 *     popup, then order polling), and auto-adds the free gateway into the model
 *     list after sign-in.
 *
 * All state comes from the host half's POST /dsh-tokenhub/api. The model
 * write goes through the same Remote namespaces the Models page uses
 * ('llm-pi-ai' providers table + TOKENBANK_API_KEY credential reference),
 * so nothing here touches configEditor.
 */
window.__ModuleLoader__.load({
  id: 'dsh-tokenhub',
  factory(require) {
    var FRIZON_WOFF = 'd09GRgABAAAAAAikAA8AAAAAC9wAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAABHUE9TAAAINAAAAG8AAACeKsEklU9TLzIAAAWUAAAAQwAAAGAwcC7YY21hcAAABdgAAABKAAAAXAEHAcdjdnQgAAAHgAAAABoAAAAaAWMGdGZwZ20AAAYkAAABAgAAAXMGWZw3Z2FzcAAACCwAAAAIAAAACAAAABBnbHlmAAABWAAAA44AAAXgzuTX0GhlYWQAAAUcAAAANgAAADYWICZJaGhlYQAABXQAAAAgAAAAJAgmA5tobXR4AAAFVAAAACAAAAAgFfoBRWxvY2EAAAUIAAAAEgAAABIGOQRKbWF4cAAABOgAAAAgAAAAIAIeAupuYW1lAAAHnAAAAHoAAADICesiAXBvc3QAAAgYAAAAEwAAACD/nwAycHJlcAAABygAAABVAAAAchZBl/l4nH2Uy28TVxTGz7ljz/jRQCa2SSqug4Yb20EB5+FMHKQ2iChAK6qyCApYxSCyKNAFsKKPP6AYsSldQCtV6q4uq7YCtU6USkSCmu6MqraAjEBI0CZigcSmmwx8d8ZRjCrF1s/3+JvxPecen/lIUJFILIsFilCGrteIBggfew7XqGtw8xx1UXSi1BKUFhSFJ0rzFCOTjAFonbjYxM1YO5s8Txa2MQbmqZcMrLvDdB/BMhDl3ZspiuBNsA3sBO+CEjgFPgUXwNfgKpgDv4OOco0MbN/RAIM16kXc0wjWXHNoODMy5o5mBzhlFPxIOTlnpFekkqbVy6nkBqEcmx/l8FqKvcj29WW9fy/x3K7yri09eG1B4O2rOsmk8xHb6S47Xc289V6/mkqn92a2HXg7yzYR+12qoEtxmmnvEemWUFuPolqIBj0KUdjvEaFQRo+iWK2gRzH/ggVB4CRicGiYU07KsZT+tEXFO8OXrj3gL1Z+EAvVUvV0FalRhUIVfyC0aHLdKsJaCOsqguwC2U0kshq8WtbQcMJJKduylRI/vrixgjzeNz+JVOus/yBLjK6um8XQgtEmhLQQaqXVgqkFs02IaCEStIdxK9ldO3U/gohrFMcfzCCOqqMN3U/8CNUTYoYWagarPo2JayHEb2AIEuwWbeWyrez/OL94w7uzKBa82eXrK1OCv/WOrfXvIcLo6/0Tuiqx3kFer9ts9c8oJFROWeoC9x+t37o9/ut4nU/z+ytT9frqzDzxZ+ZsezbWe/H/s60JrU6vpbe0YAXpDVxhv23RVoT/NI5QT1Tcn6ih4YJdsBMFg5VhpYqLz/9+zJGb186hI3e531vyPuD0lxdxYvXymWGJBiVI8WftNbYGaK2kjVrYGJTU3cSTbFG3/86BItgHDoET4GNwHlwBVfALqIOOMvzgLwRPgcBjHUa5ThPiPXJoCfgmEUHQA/rBOHgHHAYnwSegAr4C3wP8nm6DjjKGpw8DIUFfZzAwNOj7j4T/yFX/kfAfCf+R8B8J/5HwHwn/kfAfCf+R8B8J/5HwHwn/kb7/SOwYawYPU1If36QkbQJZMAb2ghnwITgHPgeXwXfgZ/Ab8I//J4InQB8/ht0yenhHJ0TBtyyY1da8KCY3FUYmhDuax1dTuccr0wcrs647Wzk4XTnuLpZmtk/mu7vzk9tnSnxMS223TB85k3b353fsH0ufpVelokR2AAAAAQAAAAgASgAFAD4ABAABAAAAAAAKAAACAAJgAAIAAQAAAAAAkwDWAQkBdgGtAf4C8AAAAAEAAAABAACeDqmmXw889QAbA+gAAAAA2YKodQAAAADZkDnt/7b/HAQoA+gAAAAGAAIAAAAAAAAA+gAAAw0ANwKrADcC9gAjAx4ANwMCACMDCAA3AyoAI3icY2BkYGB+8X8qQyyL8/9t/3exaDAARVAABwCtEwbIeJxjYGHqZJzAwMrAwtTFFMHAwOANoRnjGIyAEBUwInMUgIDhAIMjQwjzi/9TGWJZXBlOwNQwfmHaA1LCwAQA8JgLnQB4nGNgYGBiYGBgBmIRIMkIplkYPIA0DwMHUI6FwYnBlcGbwZ8h5P9/oKgjmOcH4f3f+383kFwP1MfDAAJcYJIVyGdhYAcA3O0MyAAAeJxdkD1OxDAQhcc4LOQGSBaSLSsUK6/oqVI4kVCaQCg8DT/SrkT2DkhpaFxwlqEzXS6GYJKNttjGM+/N6POzE4BrEuRt+BbiC5P4+0zgr38gB/nyvEkgnNZV70m8sjhzbKwNd9LpmmRRPwaLOup4v4261u9vW8qKufJgF/FWE3Sh5/MpGCpRHdsd4h1zsomTzZyITNgvhP1MYMAvL527RpO8acNDoMErKj0qY3RFYxto9Mog8tbqmJTrR3+1ZL7gzKs1N5cHSheoVAQY40FZQ0OMKvI7Fp1gPDEEnBrlYvBPTERZVEkM7TwarFGTYY01nBM93527pgsVJzW4+Qck6mvkAAB4nF2MsQ2AMBDEnAREKhoooECE+hmAAcIwDMFeUZpfjS9ooLN88hUQKo6AF1dpDA3UYGFmpCcCUVBbto9SPJmDnZXhNeGfVVr76qRAOu9ryg+O5wvhAAAAABQApwBRAMAAwQAAABT/lQAAArwAFAK8ABQAAHicdYw7CoNAFEWPXxCCC0jlBhRHJCD2giAKFhZWWogIkoCS/fuYTGETbnPu4d0H+LQ4WG6AxQMM24TSfuxQ8TTs3m48sZNhX/uKnpqRTn72LKx82Zk5GKQdnGx8eBOhSEh1Ssl9V5KJVRTaN7KsiXmJyf9/uQDEqRQFAAB4nGNgZgCD/3MYjBiwAAAqgwHRAAABAAH//wAPeJxjYGRgYOBiUGEwYmBycfMJYeDLSSzJY+BjYAGKM/z/zwCSZ8xOLcpj4ACxwJiFgQnIYwRiJgYDsEobhgAgDWT9T///gAEK/s+C0seB+CyYCdLLyMDMwMrADqQZgSQzVDHIZCaoHDOMDwAlnRCbAA=='
    var React = require('react')
    var ReactDOM = require('react-dom')
    var h = React.createElement
    var NS = 'dsh-tokenhub'
    var API = '/dsh-tokenhub/api'
    // 改名前存在 localStorage 里的记录(未完结订单等)迁到新键,只复制不删除旧键
    try {
      if (typeof localStorage !== 'undefined') {
        var LEGACY_LOCAL_KEYS = [
          ['dsh-tokenbank/pending-order', 'dsh-tokenhub/pending-order'],
          ['dsh-tokenbank/recharge-picked-index', 'dsh-tokenhub/recharge-picked-index'],
          ['dsh-tokenbank/first-bonus-claimed', 'dsh-tokenhub/first-bonus-claimed'],
        ]
        for (var lk = 0; lk < LEGACY_LOCAL_KEYS.length; lk++) {
          var oldKey = LEGACY_LOCAL_KEYS[lk][0], newKey = LEGACY_LOCAL_KEYS[lk][1]
          if (localStorage.getItem(newKey) == null) {
            var oldVal = localStorage.getItem(oldKey)
            if (oldVal != null) localStorage.setItem(newKey, oldVal)
          }
        }
      }
    } catch (eMigrate) { /* 迁移失败不影响使用 */ }

    var zh = {
      title: 'TokenBank',
      openPortal: '打开完整门户',
      openSite: '打开官网',
      messagesTitle: '消息列表',
      messagesEmpty: '暂无消息',
      messagesBack: '返回列表',
      messagesLoadFailed: '消息加载失败，请稍后重试。',
      messagesDetailTitle: '消息详情',
      messagesOpenLink: '查看详情链接',
      feedbackButton: '反馈',
      close: '关闭',
      feedbackTitle: '用户反馈',
      feedbackDesc: '遇到问题或有建议？告诉我们，帮助我们做得更好。',
      feedbackTypeLabel: '反馈类型',
      feedbackTypePlaceholder: '请选择反馈类型',
      feedbackTypeBug: '功能异常',
      feedbackTypeFeature: '产品建议',
      feedbackTypeExperience: '体验问题',
      feedbackTypeOther: '其他',
      feedbackContentLabel: '详细描述',
      feedbackContentPlaceholder: '请描述你遇到的问题或建议，例如操作步骤、期望结果与实际结果…',
      feedbackCount: '{count}/{max}',
      feedbackPrivacyHint: '提交时会自动附带你的账号信息（昵称、邮箱），便于我们定位问题并与你联系。',
      feedbackSubmit: '提交反馈',
      feedbackSuccessTitle: '感谢你的反馈！',
      feedbackSuccessDesc: '我们已收到你的反馈，会尽快跟进处理。',
      feedbackFailed: '提交失败，请稍后重试。',
      feedbackTooFrequent: '提交太频繁了，请稍后再试。',
      addFreeModels: '获取免费模型',
      getModels: '获取模型',
      freeModelsTip: '免费使用主流收费模型，点击后自动获取。',
      modelLinked: '已接入 {n} 个模型,点输入框上方的模型选择器即可切换使用',
      modelListUpdated: '模型列表已更新:当前 {n} 个可用模型',
      memberTag: '会员',
      sharedTag: '共享',
      memberOnlyToast: '切换模型失败：需要开通会员',
      memberOnlyToastDetail: '该模型为会员专享，且仅可使用充值本金；请先充值后再使用',
      reload: '刷新',
      recharge: '充值',
      rechargeTip: '全网最低价：￥10 ≈ 3846万 TOKEN，比官方与中转站省 10%~25%；微信扫码支付秒到账，充值本金永久有效，充值赠送暂不自动失效。',
      depositManage: '共享',
      depositGuide: '已打开模型设置,点卡片上的「一键共享」即可把 API Key 共享到 TokenBank',
      depositManageTip: '把你的 API Key 共享到 TokenBank，临时额度自动转移为永久额度保留使用。适用于周重置快到了还没用完等情况。',
      rechargePay: '立即获得TOKEN',
      rechargeDone: '充值成功,余额已到账',
      rechargePending: '尚未检测到支付结果,如已完成支付请稍后重试或刷新',
      orderTooManyPending: '待支付订单过多，请先完成支付或等订单过期后再试',
      orderCreateTooFrequent: '下单太频繁，请稍等一分钟再试',
      rechargeWaiting: '等待支付中…',
      rechargeCancel: '取消',
      rechargeQrTitle: '微信扫码支付 {amount}',
      rechargeQrHint: '打开微信「扫一扫」付款，支付完成后自动到账',
      rechargeQrLoading: '正在获取二维码…',
      rechargeQrFailed: '二维码获取失败，可重试或前往官网充值',
      rechargeQrRetry: '重试二维码',
      rechargeGoSite: '去官网充值',
      rechargeCreating: '正在创建订单…',
      rechargeExpired: '订单已过期或已关闭，请重新下单',
      rechargeQrUnavailable: '该订单无法扫码支付，请重新下单',
      rechargeCancelOrder: '放弃这笔订单，重新下单',
      composerEntry: 'TokenBank 账户',
      officialSite: 'TokenBank 官网',
      loading: '正在连接 TokenBank…',
      balance: '余额',
      totalEarned: '累计收益',
      totalSpent: '累计消费',
      depositCount: '共享密钥',
      loginTab: '登录',
      loginTitle: '登录 TokenBank',
      wechatButton: '微信登录',
      emailSwitch: '邮箱登录',
      orDivider: '或',
      pairWaiting: '已打开浏览器，请完成微信登录',
      pairWaitingSub: '登录成功后会自动回到这里',
      pairCancel: '取消',
      pairOpenFailed: '没能自动打开浏览器，请重试',
      pairClickLogin: '点击登录',
      pairLinkCopied: '登录链接已复制，请在浏览器中打开',
      pairLinkCopyFailed: '复制失败，请手动复制登录链接',
      pairStartFailed: '没能获取登录链接，请重试',
      pairCopyLink: '复制登录链接',
      pairCopied: '已复制，请粘贴到浏览器打开',
      pairExpired: '登录已超时，请重新打开登录面板',
      captchaNowRequired: '登录失败次数较多，请输入图片验证码后再试。',
      email: '邮箱',
      password: '密码',
      displayName: '昵称（可选）',
      code: '邮箱验证码',
      sendCode: '发送验证码',
      codeInvalid: '验证码无效或已过期,请重新发送',
      plusTagBlocked: '暂不支持带 + 别名的邮箱，请使用不含 + 的邮箱注册',
      baseEmailTaken: '该邮箱（含 + 别名变体）已注册，请直接登录',
      registerRateLimited: '当前网络注册过于频繁，请更换网络或稍后再试',
      codeSent: '已发送，请查收邮箱',
      captcha: '图形验证码',
      captchaCode: '输入图中字符',
      captchaRefresh: '换一张',
      savePassword: '在本机记住密码（用于静默续登）',
      register: '注册账号',
      freeToken: '免费模型',
      sharedModelsBadge: '共享模型',
      login: '立即登录',
      logout: '退出登录',
      deposits: '密钥共享',
      depositAdd: '共享闲置 Key 换收益',
      depositGroup: '分组',
      depositKeys: 'Key（每行一个）',
      depositSubmit: '共享',
      depositTitle: '共享凭证',
      depositIntro: '把你的 API Key 凭证共享到 TokenBank，临时额度自动转移为永久额度保留使用。',
      depositIntro1: '1. 周重置快到期但还没用完太浪费了，不如共享到平台换取永久余额（类似银行存款业务）',
      depositIntro2: '2. 余额充足时优先调用共享到平台的 API Key，加速平台Token池与余额的周转率（类似银行取款业务）',
      depositIntro3: '3. 转换为余额后，更换 TokenBank 自动提供的模型列表使用',
      depositIntro4: '4. TokenBank 余额不足时会取出自己的 API Key 继续使用',
      depositIntro5: '5. TokenBank 会自动路由，解决用量不足需要频繁切换模型的问题',
      depositGroup: '共享分组',
      depositRejected: 'Key 探活失败：无效凭证，或所属厂商不接受共享',
      depositEmpty: '还没有共享任何 Key',
      depositRemove: '撤销',
      depositStatBalance: '账户余额',
      depositStatEarned: '共享收益',
      depositStatKeys: '共享凭证',
      depositStatEarnedHint: '共享的 Key 被消耗，按 消耗金额×(1+共享利率) 返还到账户余额（含利息）',
      depositStatEarnedHintRate: '共享的 Key 被消耗，按 消耗金额×{rate} 返还到账户余额（含利息）',
      depositStatKeysHint: '个人共享数 / 平台共享总数',
      depositSubmitNow: '立即共享',
      recharge: '充值',
      rechargeAmount: '充值套餐',
      addModel: '添加到模型列表',
      modelAdded: '已添加到模型列表（TokenBank）',
      modelConflict: '模型列表已被他人修改，请到「设置 → 模型」手动确认',
      lowBalance: '检测到余额不足',
      goRecharge: '去充值',
      keyCopied: 'Key 已复制',
      error: '出错了',
      retry: '重试',
      freeModelsEntry: 'TokenBank 免费模型',
      authOverlayTitle: 'TokenBank 账号',
      lowBalanceTitle: '检测到余额不足，可能影响继续对话',
      lowBalanceRecharge: '去充值',
      dismiss: '知道了',
      settingsDeposit: '一键共享',
      depositToTokenbank: '共享到 TokenBank',
      depositCancel: '取消共享',
      depositCancelled: '已取消共享',
      depositPlaceholder: '粘贴要共享的 API Key',
      depositDone: '共享成功',
      notifyOk: '知道了',
      goSwitch: '去切换',
      probeFailed: '该 API Key 无法在上游正常使用',
      probeInconclusive: '上游探活未出结论,已放行共享',
      probeRejected: '{n} 个 Key 探活失败已被剔除',
      keyRequired: '请先粘贴至少一个 Key',
      groupRequired: '请先选择共享分组（分组列表加载失败时请重试）',
      connectedAs: 'TokenBank 已连接：{email}',
      depositHint: "一键共享：把你的 API Key 凭证共享到 TokenBank,临时额度自动转移为永久额度保留使用。适用于：",
      depositCase1: "1. 周重置快到期了还没用完,重置后白白浪费,不如卖给平台换取永久余额,类似银行的存款业务",
      depositCase2: "2. 跨模型厂商调用,转换为 TokenBank 余额后,更换 TokenBank 提供的模型厂商继续使用",
      depositCase3: "3. 共享的 API Key 优先被平台调用,被调用后获得一定的共享利息存进余额,类似银行的贷款业务",
      depositCase4: "4. 自己使用时如果 TokenBank 余额不足会取出自己的 API Key 继续使用",
      depositCase5: "5. TokenBank 会自动路由,解决您用量不足需要频繁切换模型的问题",
      learnMore: '了解 TokenBank →',
      dismissHint: '不再显示',
      notConnected: 'TokenBank 未登录',
      modelLink: '已有 Key？手动接入',
      modelLinkHint: '粘贴 TokenBank 访问密钥（tb-…）',
      modelLinkAdd: '接入',
      modelListCount: '已接入 {n} 个模型',
      trade: '交易',
      buy: '买入',
      tradingTitle: '交易 · 百万词元（MT）',
      tradingIntro: '按美元金额买入、按当前价折算获得词元（MT）；卖出按 MT 数量、以最新快照市价折回美元。',
      priceNow: '当前价格',
      perMillion: 'MT/$',
      nowPrice: '当前价',
      sellLabel: '卖出数量（MT）',
      sellAmountHint: '当前持仓 {max} MT；按卖出时市价折回美元',
      sellPlaceholder: '如 1000',
      colFee: '手续费',
      marketPriceBreakdown: '当前价',
      vsOpen: '较均价',
      todayOpen: '4小时前',
      todayHigh: '4小时高',
      todayLow: '4小时低',
      position: '当前持仓',
      pnl: '盈亏',
      avgBuyPrice: '买入均价',
      totalBought: '累计买入',
      totalSold: '累计卖出',
      realizedPnl: '累计盈亏',
      sell: '卖出',
      tradeRecords: '交易记录',
      marketTitle: '实时行情',
      priceFormula: '价格公示：当前价 ≈ {quote} MT/$（1 美元能换到的百万词元数，数值越大 = 词元越便宜）。价格随平台近期用量每分钟更新；买入按当前价获得词元，卖出按最新价折回美元。',
      k5min: '5 分钟蜡烛',
      ma30m: '30 分钟线',
      ma1h: '小时线',
      ma4h: '4小时线',
      buyAmount: '买入金额（$，按当前价折算词元）',
      sellAmount: '卖出数量（MT）',
      quickMax: '最大',
      maxBuyLots: '本次最多可买入 {n}（余额与单笔上限取小）',
      maxSellLots: '最多可卖 {n} MT',
      sellEstimate: '毛额 {g} · 手续费 {f} · 预计到账 {n}',
      lotLabel: '买入金额（$）',
      avgLine: '均价',
      buyPriceLine: '买入',
      totalAmount: '支付金额',
      gainTokens: '获得词元',
      lotInvalid: '请输入有效的买入金额。',
      buyCap: '超过可买上限 {max}。',
      buyMin: '单笔买入不低于 {min}。',
      quickAll: '全部',
      sellMin: '单笔卖出不低于 0.001 MT。',
      sellMax: '当前最多可卖 {max} MT。',
      buySubmit: '市价买入',
      sellSubmit: '市价卖出',
      buyDone: '买入成功',
      sellDone: '卖出成功',
      buyFail: '买入失败',
      sellFail: '卖出失败',
      sellNoSnapshot: '暂无价格快照，暂不能卖出。',
      sellBandBelow: '当前市价 {quote} MT/$ 已低于卖出价格带 {band}，卖出暂停中，请联系管理员调整。',
      sellBandAbove: '当前市价 {quote} MT/$ 已高于卖出价格带 {band}，卖出暂停中，请联系管理员调整。',
      platformPremiumBreaker: '平台当日卖出溢价额度已达上限，卖出已暂停，请稍后再试。',
      proceedsTooSmall: '卖出金额过小，折算后净额为零。',
      insufficientUsd: '账户余额不足。',
      tradingDisabledDetail: '平台暂未启用百万词元交易，开放后可在此买入与卖出。',
      colTime: '时间',
      colType: '类型',
      colAmount: '交易词元',
      colUsd: '交易金额',
      colPrice: '单价（MT/$）',
      colPnl: '盈亏',
      typeBuy: '买入',
      typeSell: '卖出',
      prevPage: '上一页',
      nextPage: '下一页',
      tradingClosed: '交易未开放',
      tradingCalibrating: '行情校准中，暂不可交易',
      buyClosed: '买入暂未开放',
      buyClosedDetail: '平台整改中，暂时关闭交易，卖出词元不受影响。',
      loadFail: '行情加载失败，点此重试',
      balanceRemainder: '持仓不足最低卖出数量，无法卖出',
      // 词元交易排行榜(交易弹窗右栏):本周 / 总榜按成交额,盈亏榜按总盈亏(已实现 + 浮盈);文案口径与门户一致
      lbTitle: '交易榜',
      lbWeek: '本周',
      lbAll: '总榜',
      lbPnl: '盈亏',
      lbRank: '实时排名',
      lbVolume: '成交额',
      lbTotalPnl: '总盈亏',
      lbPnlBreakdown: '已实现 {realized} · 浮动 {unrealized}',
      // 榜单行第二行「买 $x · 卖 $y」:窄栏放不下笔数,笔数只在榜外贴底行展示
      lbBuy: '买',
      lbSell: '卖',
      lbMe: '我',
      lbNotQualified: '本周还没有交易，买入或卖出一笔即可上榜',
      lbNotQualifiedAll: '还没有交易，买入或卖出一笔即可上榜',
      lbEmpty: '本周还没有人上榜',
      lbEmptyAll: '还没有人上榜',
      lbClosed: '排行榜暂未开放',
      lbLoading: '排行榜加载中…',
      lbLoadFail: '排行榜加载失败',
      editNicknameTitle: '点击修改昵称，回车保存',
      nicknameSaved: '昵称已更新',
    }
    var en = {
      title: 'TokenBank',
      openPortal: 'Open full portal',
      openSite: 'Open website',
      messagesTitle: 'Messages',
      messagesEmpty: 'No messages yet',
      messagesBack: 'Back to list',
      messagesLoadFailed: 'Failed to load messages. Please try again later.',
      messagesDetailTitle: 'Message detail',
      messagesOpenLink: 'Open related link',
      feedbackButton: 'Feedback',
      close: 'Close',
      feedbackTitle: 'User feedback',
      feedbackDesc: 'Hit a problem or have a suggestion? Tell us and help us improve.',
      feedbackTypeLabel: 'Feedback type',
      feedbackTypePlaceholder: 'Select a feedback type',
      feedbackTypeBug: 'Bug',
      feedbackTypeFeature: 'Feature request',
      feedbackTypeExperience: 'Experience issue',
      feedbackTypeOther: 'Other',
      feedbackContentLabel: 'Details',
      feedbackContentPlaceholder: 'Describe the problem or suggestion — the steps you took, what you expected, what happened…',
      feedbackCount: '{count}/{max}',
      feedbackPrivacyHint: 'Your account info (display name, email) is attached automatically so we can follow up.',
      feedbackSubmit: 'Submit feedback',
      feedbackSuccessTitle: 'Thanks for your feedback!',
      feedbackSuccessDesc: "We've received it and will follow up soon.",
      feedbackFailed: 'Submission failed. Please try again later.',
      feedbackTooFrequent: 'Too many submissions. Please try again later.',
      addFreeModels: 'Get free models',
      getModels: 'Get models',
      freeModelsTip: 'Use paid-tier models for free — one click links them, and every TokenBank model in the list is available.',
      rechargeTip: 'Best price anywhere: $1 for ¥6.50 — 10%~25% cheaper than official APIs and relays. Pay by WeChat QR code, credited instantly. Paid principal never expires; recharge bonus credit does not auto-expire.',
      modelLinked: '{n} models linked — open the model picker above the input to switch to them',
      modelListUpdated: 'Model list updated — {n} models available now',
      memberTag: 'VIP',
      sharedTag: 'Shared',
      memberOnlyToast: 'Model switch failed — membership required',
      memberOnlyToastDetail: 'This model is reserved for members and only paid principal can be used. Please top up first.',
      reload: 'Reload',
      recharge: 'Recharge',
      depositManage: 'Manage keys',
      depositGuide: 'Model settings opened — click "Manage keys" on a provider card to deposit your key',
      depositManageTip: 'Deposit your API key into TokenBank — remaining temporary quota transfers to permanent credit. Useful when the weekly reset is near.',
      rechargePay: 'Pay',
      rechargeDone: 'Recharge successful',
      rechargePending: 'No payment detected yet; if you already paid, retry or refresh later',
      orderTooManyPending: 'Too many unpaid orders — complete or wait for them to expire before starting another',
      orderCreateTooFrequent: 'Orders are being created too frequently — wait a minute and try again',
      rechargeWaiting: 'Waiting for payment…',
      rechargeCancel: 'Cancel',
      rechargeQrTitle: 'Scan with WeChat to pay {amount}',
      rechargeQrHint: 'Open WeChat → Scan, then pay. Your balance updates automatically once paid.',
      rechargeQrLoading: 'Loading QR code…',
      rechargeQrFailed: 'Could not load the QR code — retry or recharge on the website.',
      rechargeQrRetry: 'Retry QR code',
      rechargeGoSite: 'Recharge on website',
      rechargeCreating: 'Creating order…',
      rechargeExpired: 'Order expired or closed, please place a new order',
      rechargeQrUnavailable: "This order can't be paid by QR code. Please place a new order",
      rechargeCancelOrder: 'Abandon this order and place a new one',
      composerEntry: 'TokenBank account',
      officialSite: 'TokenBank website',
      loading: 'Connecting to TokenBank…',
      balance: 'Balance',
      totalEarned: 'Total earned',
      totalSpent: 'Total spent',
      depositCount: 'Deposited keys',
      loginTab: 'Sign in',
      loginTitle: 'Sign in to TokenBank',
      wechatButton: 'Sign in with WeChat',
      emailSwitch: 'Sign in with email',
      orDivider: 'or',
      pairWaiting: 'Browser opened — finish WeChat sign-in there',
      pairWaitingSub: 'You will be signed in here automatically',
      pairCancel: 'Cancel',
      pairOpenFailed: 'Could not open the browser — please try again',
      pairClickLogin: 'Click to sign in',
      pairLinkCopied: 'Sign-in link copied — open it in your browser',
      pairLinkCopyFailed: 'Copy failed — copy the sign-in link manually',
      pairStartFailed: 'Could not get a sign-in link — please try again',
      pairCopyLink: 'Copy sign-in link',
      pairCopied: 'Copied — paste it into your browser',
      pairExpired: 'Sign-in timed out — reopen the sign-in panel to try again',
      captchaNowRequired: 'Too many failed attempts — type the image code and try again.',
      email: 'Email',
      password: 'Password',
      displayName: 'Display name (optional)',
      code: 'Email code',
      sendCode: 'Send code',
      codeInvalid: 'Code invalid or expired — please resend',
      plusTagBlocked: 'Plus-addressing (+ aliases) is not supported — use an email without "+"',
      baseEmailTaken: 'This email (including + alias variants) is already registered — please sign in',
      registerRateLimited: 'Too many signups from this network — try a different network or later',
      codeSent: 'Sent — check your inbox',
      captcha: 'Captcha',
      captchaCode: 'Type the characters',
      captchaRefresh: 'New captcha',
      savePassword: 'Remember password on this machine (silent re-login)',
      register: 'Sign up',
      freeToken: 'FREE',
      sharedModelsBadge: 'SHARED',
      login: 'Sign in now',
      logout: 'Sign out',
      deposits: 'Key deposits',
      depositAdd: 'Deposit an idle key to earn',
      depositGroup: 'Group',
      depositRejected: 'Key failed the live probe: invalid credential, or its provider does not accept deposits',
      depositKeys: 'Keys (one per line)',
      depositSubmit: 'Deposit',
      depositTitle: 'Deposit Credential',
      depositIntro: 'Deposit your API key to TokenBank — remaining temporary quota converts to permanent credit.',
      depositIntro1: '1. Weekly-reset quota about to expire and still unused? Escrow it to the platform for permanent balance (like a bank deposit)',
      depositIntro2: '2. When balance is sufficient, escrowed API keys are called first, speeding up the platform token-pool and balance turnover (like a bank withdrawal)',
      depositIntro3: '3. Once converted to balance, switch among the model list TokenBank provides automatically',
      depositIntro4: '4. If your TokenBank balance runs out, your own key is withdrawn so you can keep going',
      depositIntro5: '5. TokenBank routes automatically — no more frequent model switching due to quota limits',
      depositGroup: 'Group',
      depositRejected: 'Key failed the live probe: invalid credential, or its provider does not accept deposits',
      depositEmpty: 'No deposited keys yet',
      depositRemove: 'Remove',
      depositStatBalance: 'Account balance',
      depositStatEarned: 'Escrow earnings',
      depositStatKeys: 'Hosted keys',
      depositStatEarnedHint: 'When your escrowed keys are consumed: amount×(1+escrow rate) is credited to your balance (interest included)',
      depositStatEarnedHintRate: 'When your escrowed keys are consumed: amount×{rate} is credited to your balance (interest included)',
      depositStatKeysHint: 'Yours / platform total',
      depositSubmitNow: 'Deposit now',
      recharge: 'Recharge',
      rechargeAmount: 'Package',
      addModel: 'Add to model list',
      modelAdded: 'Added to the model list (TokenBank)',
      modelConflict: 'The model list changed elsewhere; confirm in Settings → Models',
      lowBalance: 'Low balance detected',
      goRecharge: 'Recharge',
      keyCopied: 'Key copied',
      error: 'Something went wrong',
      retry: 'Retry',
      freeModelsEntry: 'TokenBank free models',
      authOverlayTitle: 'TokenBank account',
      lowBalanceTitle: 'Low balance detected — chat may stop working',
      lowBalanceRecharge: 'Recharge',
      dismiss: 'Got it',
      settingsDeposit: 'One-click deposit',
      depositToTokenbank: 'Deposit to TokenBank',
      depositCancel: 'Cancel deposit',
      depositCancelled: 'Deposit cancelled',
      depositPlaceholder: 'Paste the API key to deposit',
      depositDone: 'Deposited',
      keyRequired: 'Paste at least one key first',
      groupRequired: 'Pick a deposit group first (retry if the group list failed to load)',
      connectedAs: 'TokenBank connected: {email}',
      depositHint: "One-click deposit: host your API key credentials on TokenBank to convert temporary quota into permanent balance. Useful when:",
      depositCase1: "1. The weekly reset is close and quota remains unused — sell it to the platform for permanent balance (like a bank deposit)",
      depositCase2: "2. Cross-provider calls — convert to TokenBank balance and switch to the model providers TokenBank offers",
      depositCase3: "3. Deposited API keys are called by the platform first, earning deposit interest into your balance (like a bank loan)",
      depositCase4: "4. When your TokenBank balance runs short, your own API key is withdrawn and used directly",
      depositCase5: "5. TokenBank routes automatically, so you no longer need to switch models frequently due to insufficient usage",
      learnMore: 'About TokenBank →',
      dismissHint: "Don't show again",
      notConnected: 'TokenBank not signed in',
      modelLink: 'Have a key? Link manually',
      modelLinkHint: 'Paste your TokenBank access key (tb-…)',
      modelLinkAdd: 'Link',
      modelListCount: '{n} models linked',
      trade: 'Trade',
      buy: 'Buy',
      tradingTitle: 'Trade · Million-token (MT)',
      tradingIntro: 'Buy with a USD amount credited as tokens (MT) at the current price; sell any MT amount back to USD at the latest snapshot price.',
      priceNow: 'Current price',
      perMillion: 'MT / $',
      nowPrice: 'Current price',
      sellLabel: 'Amount to sell (MT)',
      sellAmountHint: 'Holdings {max} MT; converts to USD at the sell-time price',
      sellPlaceholder: 'e.g. 1000',
      colFee: 'Fee',
      marketPriceBreakdown: 'Current price',
      vsOpen: 'vs. avg',
      todayOpen: '4h ago',
      todayHigh: '4h high',
      todayLow: '4h low',
      position: 'Position',
      pnl: 'P&L',
      avgBuyPrice: 'Avg buy price',
      totalBought: 'Total bought',
      totalSold: 'Total sold',
      realizedPnl: 'Realized P&L',
      sell: 'Sell',
      tradeRecords: 'Records',
      marketTitle: 'Live market',
      priceFormula: 'Price board: current ≈ {quote} MT / $ (million tokens per US dollar); higher = tokens cheaper. Price updates every minute with recent platform usage; buys fill at the current price, sells convert back at the latest price.',
      k5min: '5-min candles',
      ma30m: '30-min MA',
      ma1h: '1-h MA',
      ma4h: '4-h MA',
      buyAmount: 'Amount to buy ($, converted at the current price)',
      sellLots: 'Sell MT amount',
      quickMax: 'Max',
      maxBuyLots: 'Up to {n} per order (balance and per-order cap, whichever is lower)',
      maxSellLots: 'Up to {n} MT',
      sellEstimate: 'Gross {g} · fee {f} · net ≈ {n}',
      lotLabel: 'Amount to buy ($)',
      avgLine: 'Avg',
      buyPriceLine: 'Avg buy',
      totalAmount: 'Amount to pay',
      gainTokens: 'You get',
      lotInvalid: 'Enter a valid buy amount.',
      buyCap: 'Exceeds the {max} buy limit.',
      buyMin: 'Each buy must be at least {min}.',
      quickAll: 'All',
      sellMin: 'Each sell must be at least 0.001 MT.',
      sellMax: 'You can sell up to {max} MT.',
      buySubmit: 'Market buy',
      sellSubmit: 'Market sell',
      buyDone: 'Buy order filled',
      sellDone: 'Sell order filled',
      buyFail: 'Buy failed',
      sellFail: 'Sell failed',
      sellNoSnapshot: 'No price snapshot yet; selling is unavailable.',
      sellBandBelow: 'The market price ({quote} MT / $) is below the sell price band ({band}); selling is paused until the band is adjusted.',
      sellBandAbove: 'The market price ({quote} MT / $) is above the sell price band ({band}); selling is paused until the band is adjusted.',
      platformPremiumBreaker: 'The platform daily sell premium budget is exhausted; selling is paused, please retry later.',
      proceedsTooSmall: 'The amount is too small: net proceeds round to zero.',
      insufficientUsd: 'Insufficient balance.',
      tradingDisabledDetail: 'Million-token trading is not enabled yet. You can trade here once it opens.',
      colTime: 'Time',
      colType: 'Type',
      colAmount: 'Traded tokens',
      colUsd: 'Trade amount',
      colPrice: 'Price (MT / $)',
      colPnl: 'PnL',
      typeBuy: 'Buy',
      typeSell: 'Sell',
      prevPage: 'Prev',
      nextPage: 'Next',
      tradingClosed: 'Trading unavailable',
      tradingCalibrating: 'Calibrating — trading paused',
      buyClosed: 'Buying temporarily closed',
      buyClosedDetail: 'The platform is under review. Buying is temporarily closed; selling tokens is unaffected.',
      loadFail: 'Failed to load market data — click to retry',
      balanceRemainder: 'Position is below the minimum sellable amount',
      // Trading leaderboard (right column of the trading sheet): week / all-time rank by volume, the P&L tab ranks by total P&L; wording mirrors the portal
      lbTitle: 'Leaderboard',
      lbWeek: 'This week',
      lbAll: 'All-time',
      lbPnl: 'P&L',
      lbRank: 'Live rank',
      lbVolume: 'Volume',
      lbTotalPnl: 'Total P&L',
      lbPnlBreakdown: 'Realized {realized} · Floating {unrealized}',
      lbBuy: 'Buy',
      lbSell: 'Sell',
      lbMe: 'Me',
      lbNotQualified: 'No trades this week yet — buy or sell once to make the list',
      lbNotQualifiedAll: 'No trades yet — buy or sell once to make the list',
      lbEmpty: 'No one on the board this week yet',
      lbEmptyAll: 'No one on the board yet',
      lbClosed: 'Leaderboard is not available right now',
      lbLoading: 'Loading leaderboard…',
      lbLoadFail: 'Failed to load leaderboard',
      editNicknameTitle: 'Click to edit nickname, Enter to save',
      nicknameSaved: 'Nickname updated',
    }

    var pageT = function (key) { return key }

    async function api(action, extra) {
      const response = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign(
          { action },
          extra || {},
        )),
      })
      const payload = await response.json()
      if (!payload || payload.ok !== true) {
        // 带上门户错误码(如 RATE_LIMITED),让调用方能按码给出专门文案
        const requestError = new Error((payload && payload.error) || 'request failed')
        requestError.code = payload && payload.code
        throw requestError
      }
      // status 响应带回会员身份;缓存到 tbStore,供模型菜单点击拦截做同步判断
      if (typeof payload.isMember === 'boolean') {
        // 会员模型仅可用充值本金；status 连同余额桶返回，缓存给模型菜单点击拦截使用
        var memberPatch = { isMember: payload.isMember, memberPaidBalanceNanoUSD: null }
        if (payload.account && typeof payload.account.paid_balance_nano_usd === 'number') {
          memberPatch.memberPaidBalanceNanoUSD = payload.account.paid_balance_nano_usd
        }
        tbStore.set(memberPatch)
      }
      return payload
    }

    /** nano-USD → "$1.234" (3 decimals is plenty for display). */
    function usd(nano) {
      const value = (Number(nano) || 0) / 1e9
      return '$' + value.toFixed(value >= 100 ? 2 : 3)
    }

    /** TokenBank 品牌图标:照官方 favicon.svg(web/public/favicon.svg)重绘;入口用大圆角实底(app 图标风)。 */
    function TokenBankLogo(props) {
      var size = props && props.size ? props.size : 16
      var round = props && props.round
      return h('svg', {
        viewBox: '0 0 64 64', width: size, height: size, 'aria-hidden': true,
        style: Object.assign({ display: 'block', flex: 'none' }, (props && props.style) || {}),
      },
        h('rect', { width: 64, height: 64, rx: round ? 21 : 16, fill: '#ff4f1f' }),
        h('g', { fill: '#f5f5f2', transform: round ? 'translate(0,-3.5)' : undefined },
          h('path', { d: 'M13.3 25.8L32 16.4L50.7 25.8V29.3H13.3Z' }),
          h('rect', { x: 13.3, y: 32.9, width: 12.9, height: 18.2, rx: 2.2 }),
          h('rect', { x: 37.8, y: 32.9, width: 12.9, height: 18.2, rx: 2.2 }),
          h('rect', { x: 13.3, y: 47.1, width: 37.3, height: 4, rx: 2 }),
        ),
      )
    }

    function CoinIcon(props) {
      var size = props && props.size ? props.size : 16
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7,
        'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        style: { display: 'block', flex: 'none' },
      },
        h('circle', { cx: 12, cy: 12, r: 9 }),
        h('path', { d: 'M8.5 8.5h7M12 8.5V16M9.5 13.5h5' }),
      )
    }

    var cardStyle = {
      border: '1px solid var(--dsw-alias-border-l1)',
      borderRadius: 10,
      background: 'var(--dsw-alias-bg-layer-1)',
      padding: '14px 16px',
      display: 'flex', flexDirection: 'column', gap: 10,
    }
    var inputStyle = {
      height: 30, padding: '0 10px', borderRadius: 7, fontSize: 13,
      border: '1px solid var(--dsw-alias-border-l1)',
      background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)',
      boxSizing: 'border-box', width: '100%',
    }
    var buttonStyle = {
      height: 30, padding: '0 14px', borderRadius: 7, fontSize: 13, cursor: 'pointer',
      border: '1px solid var(--dsw-alias-border-l1)',
      background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)',
    }
    var primaryButtonStyle = Object.assign({}, buttonStyle, {
      background: '#ff4f1f',
      borderColor: '#ff4f1f',
      color: '#ffffff',
      fontWeight: 600,
    })
    var labelStyle = { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' }
    // 弱化的文字链按钮：无框无底色，次级灰字
    var quietLinkStyleShared = {
      border: 'none', background: 'transparent', cursor: 'pointer', padding: '2px 4px',
      fontSize: 12, lineHeight: '20px', borderRadius: 6,
      color: 'var(--dsw-alias-label-secondary, #888)',
    }
    var errorStyle = {
      fontSize: 12, color: 'var(--dsw-alias-label-critical, #d03050)',
      whiteSpace: 'pre-wrap', wordBreak: 'break-all',
    }

    function Field(props) {
      return h('label', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
        h('span', { style: labelStyle }, props.label),
        props.children,
      )
    }

    /* ── model-list integration ─────────────────────────────────────────── */

    var MODEL_NS = 'llm-pi-ai'
    var MODEL_ROUTE = 'tokenbank'
    var KEY_REF = 'TOKENBANK_API_KEY'

    /* ── 模块②③共享:轻量 store + shell.overlay 弹层 ───────────────────── */

    var runtimeCtx = null // apply() 注入,overlay 里 addProviderToModels 用
    var tbStore = {
      state: { authOpen: false, authMode: 'login', lowBalanceSeq: 0 , notify: null, loggedIn: null, isMember: null, memberPaidBalanceNanoUSD: null, tradingOpen: false, tradeView: null, leaderboardEnabled: null, meName: '', meAvatar: '', messagesOpen: false, unreadCount: 0},
      listeners: [],
      get: function () { return tbStore.state },
      subscribe: function (fn) {
        tbStore.listeners.push(fn)
        return function () { tbStore.listeners = tbStore.listeners.filter(function (l) { return l !== fn }) }
      },
      set: function (patch) {
        tbStore.state = Object.assign({}, tbStore.state, patch)
        tbStore.listeners.slice().forEach(function (fn) { fn() })
      },
    }

    function useTbStore() {
      var snap = React.useState(tbStore.get)
      React.useEffect(function () {
        return tbStore.subscribe(function () { snap[1](tbStore.get()) })
      }, [])
      return snap[0]
    }

    // 标签高光扫过质感:白色斜向高光从左到右周期性扫过(keyframes 需样式表,注入一次)
    function ensureTagSheenStyle() {
      if (typeof document === 'undefined' || document.getElementById('tb-tag-sheen-style')) return
      var el = document.createElement('style')
      el.id = 'tb-tag-sheen-style'
      el.textContent = [
        '@keyframes tbSheen{0%{transform:translateX(-130%) skewX(-20deg)}60%,100%{transform:translateX(240%) skewX(-20deg)}}',
        '.tb-sheen-tag{position:relative;overflow:hidden}',
        '.tb-sheen-tag::after{content:"";position:absolute;top:0;left:0;width:45%;height:100%;pointer-events:none;background:linear-gradient(90deg,transparent,rgba(255,255,255,.65),transparent);animation:tbSheen 2.2s ease-in-out infinite}',
        '.tb-free-tag{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;border:1px solid #ff4f1f;border-radius:999px}',
      ].join('')
      document.head.appendChild(el)
    }

    /** 输入框工具行、模型选择器左侧的紧凑入口按钮(登录态:LOGO+余额;未登录:共享模型标签)。
     * 额度用尽告警已统一走站内信(信箱角标),此处不再轮询 key-quotas。 */
    function ComposerEntry() {
      var snap = useTbStore()
      var st = React.useState(null)
      React.useEffect(function () {
        var stopped = false
        api('status').then(function (data) {
          if (stopped) return
          st[1](data); tbStore.set({ loggedIn: Boolean(data.loggedIn), portalUrl: data.portalUrl })
          // 页面刚打开时模型标签是空的,借这次 status 顺手拉一次目录补标签
          if (data.loggedIn && data.accessKey) refreshMemberTag(data.accessKey)
        }).catch(function () {})
        return function () { stopped = true }
      }, [])
      // 登录态变化(弹窗登录/退出)时刷新余额展示
      React.useEffect(function () {
        var stopped = false
        if (!snap.loggedIn) return
        api('status').then(function (data) {
          if (!stopped) st[1](data)
        }).catch(function () {})
        return function () { stopped = true }
      }, [snap.loggedIn, snap.authOpen])
      // 登录态巡检:官网退出后及时把输入框入口切回未登录
      React.useEffect(function () {
        if (typeof window === 'undefined') return undefined
        var stopped = false
        function check() {
          if (stopped || (typeof document !== 'undefined' && document.hidden)) return
          api('status').then(function (data) {
            if (stopped) return
            st[1](data)
            tbStore.set({ loggedIn: Boolean(data.loggedIn), portalUrl: data.portalUrl })
            if (data.loggedIn && data.accessKey) refreshMemberTag(data.accessKey)
          }).catch(function () {})
        }
        var timer = window.setInterval(check, 30000)
        var onFocus = function () { check() }
        var onVisible = function () { if (typeof document !== 'undefined' && !document.hidden) check() }
        window.addEventListener('focus', onFocus)
        if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible)
        return function () {
          stopped = true
          window.clearInterval(timer)
          window.removeEventListener('focus', onFocus)
          if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible)
        }
      }, [])
      var flash = React.useState(false)
      var prev = React.useRef(false)
      React.useEffect(function () {
        if (!snap.loggedIn) { prev.current = false; return }
        // 仅「从未登录 → 登录」的跃迁触发一次;已标记过(本会话已提示)不再重亮
        if (!prev.current) {
          prev.current = true
          var seen = false
          try { seen = window.sessionStorage.getItem('tb-balance-flash-seen') === '1' } catch (e) {}
          if (!seen) {
            flash[1](true)
            try { window.sessionStorage.setItem('tb-balance-flash-seen', '1') } catch (e) {}
          }
        }
      }, [snap.loggedIn])
      var onClick = function (e) {
        flash[1](false)
        var rect = e && e.currentTarget && e.currentTarget.getBoundingClientRect()
        tbStore.set({
          authOpen: true, authMode: 'login',
          anchor: rect ? { right: rect.right, top: rect.top } : null,
        })
      }
      var data = st[0]
      var loggedIn = snap.loggedIn
      var bal = data && data.account && typeof data.account.balance_nano_usd === 'number'
        ? '$' + (data.account.balance_nano_usd / 1e9).toFixed(2) : null
      if (!loggedIn) ensureTagSheenStyle()
      // 点击入口按钮:打开账户弹窗(站内信入口在弹窗标题行右上角)
      var handleClick = function (e) {
        onClick(e)
      }
      return h('button', {
        type: 'button',
        id: 'tb-entry-btn',
        className: (flash[0] ? 'tb-balance-flash ' : '') + (snap.authOpen ? 'tb-entry-open' : ''),
        title: pageT('composerEntry'), 'aria-label': pageT('composerEntry'),
        onClick: handleClick,
        style: {
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5,
          height: 29, padding: '0 8px', borderRadius: 7, boxSizing: 'border-box',
          border: 'none', background: 'transparent',
          cursor: 'pointer', position: 'relative',
          marginRight: -6, // standardControls 容器 gap 12px,减半为 6px
          color: 'var(--dsw-alias-label-tertiary, #a0a3a8)', font: 'inherit',
          fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', fontSize: 13,
        },
      },
        loggedIn
          ? h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 5 } },
              h(TokenBankLogo, { size: 16, round: true }),
              bal ? h('span', { className: 'tb-entry-bal' }, bal) : null)
          : h('span', { className: 'tb-free-tag tb-sheen-tag', style: { fontSize: 11, lineHeight: '18px', padding: '0 8px', borderRadius: 999, color: '#fff', background: '#ff4f1f', fontWeight: 600, letterSpacing: 0.3 } }, pageT('sharedModelsBadge')),
      )
    }

    /** shell.overlay 轻提示:portal 到 document.body,压过设置页抽屉层级。 */
    function NotifyOverlay() {
      var snap = useTbStore()
      // 宿主风格:顶部居中深色胶囊,非阻塞,6s 自动消失,点击关闭
      React.useEffect(function () {
        if (!snap.notify) return
        var timer = window.setTimeout(function () { tbStore.set({ notify: null }) }, 6000)
        return function () { window.clearTimeout(timer) }
      }, [snap.notify && snap.notify.title, snap.notify && snap.notify.seq])
      if (!snap.notify || !ReactDOM || typeof ReactDOM.createPortal !== 'function') return null
      var n = snap.notify
      var ok = n.kind === 'success'
      var close = function () { tbStore.set({ notify: null }) }
      return ReactDOM.createPortal(
        h('div', {
          onClick: close,
          style: {
            position: 'fixed', top: 52, left: '50%', transform: 'translateX(-50%)', zIndex: 3000,
            display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer',
            maxWidth: '86vw', padding: '9px 16px', borderRadius: 10,
            background: 'rgba(30, 30, 32, 0.96)', color: '#f5f5f5',
            border: 'none',
            boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
            fontSize: 13, lineHeight: 1.5, pointerEvents: 'auto',
          },
        },
          h('span', { style: { flexShrink: 0, display: 'inline-flex' } },
            ok
              ? h('svg', { viewBox: '0 0 24 24', width: 15, height: 15, fill: 'none', stroke: '#34c759', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
                  h('circle', { cx: 12, cy: 12, r: 10 }), h('polyline', { points: '8 12.5 11 15.5 16 9.5' }))
              : h('svg', { viewBox: '0 0 24 24', width: 15, height: 15, fill: 'none', stroke: '#ffd60a', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
                  h('circle', { cx: 12, cy: 12, r: 10 }), h('line', { x1: 12, y1: 7.5, x2: 12, y2: 13 }), h('circle', { cx: 12, cy: 16.5, r: 0.5, fill: '#ffd60a' })),
          ),
          h('span', { style: { fontWeight: 600 } }, n.title),
          n.detail ? h('span', { style: { opacity: 0.75, fontSize: 12, whiteSpace: 'pre-wrap', wordBreak: 'break-all' } }, n.detail) : null,
        ),
        document.body,
      )
    }

    /** 打开宿主模型设置页:优先点侧栏设置触发按钮(内容文字「设置/Settings」),兜底模拟 settings.open 快捷键。 */
    function openSettingsPage() {
      // SettingsRoot 渲染在侧栏 foot 的 settingsArea 容器里(CSS modules 哈希保留可读名),点它第一个按钮
      var area = document.querySelector('[class*="settingsArea"]')
      if (area) {
        var b = area.querySelector('button, [role="button"]')
        if (b) {
          b.click()
          // 设置区首按钮弹的是账号菜单,再点「设置」行 → 再点设置侧栏的「模型」分区
          window.setTimeout(function () {
            var items = document.querySelectorAll('[role="menuitem"], [role="menu"] button')
            for (var k = 0; k < items.length; k++) {
              var row = items[k]
              var text = (row.textContent || '').trim()
              if (/^设置/.test(text) || /^Settings/.test(text)) {
                row.click()
                window.setTimeout(function () {
                  var navs = document.querySelectorAll('[class*="settings"] nav button, [class*="section"] button, [role="tab"], [role="menuitem"]')
                  for (var m = 0; m < navs.length; m++) {
                    var tab = navs[m]
                    var tt = (tab.textContent || '').trim()
                    if (/^模型$|^Models$/.test(tt)) { tab.click(); return }
                  }
                }, 80)
                return
              }
            }
          }, 60)
          return true
        }
      }
      try {
        var opts = { code: 'Comma', key: ',', bubbles: true, cancelable: true }
        window.dispatchEvent(new KeyboardEvent('keydown', Object.assign({}, opts, { metaKey: true, altKey: true })))
        window.dispatchEvent(new KeyboardEvent('keydown', Object.assign({}, opts, { ctrlKey: true, altKey: true })))
      } catch (e) { /* ignore */ }
      return false
    }

    var RECHARGE_PACKAGES = [2000, 5000, 10000, 30000, 50000]

    /** 弹窗内嵌充值:选套餐 → 下单(微信 Native) → 弹窗内展示二维码 → 轮询到账。 */
    /** 千分位整数。 */
    function thousand(n) {
      return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
    }
    /** 当前档位提示:按全站活跃用户日消耗中位数 $0.087/天 折算可用时长(2026-12-04 口径)。 */
    var RECHARGE_HINTS = { 2000: 76920000, 5000: 192300000, 10000: 384600000, 30000: 1154000000 }
    /** 档位充值升级专用通道提速文案:与门户会员 RPM/并发上限分档对齐。 */
    var RECHARGE_SPEEDUPS = { 2000: '2', 5000: '4', 10000: '6', 30000: '8', 50000: '10' }
    /** 首充赠 TOKEN 文案(每档位一次性,与后端 firstRechargeBonusTokens 对齐;¥20 无首充赠)。 */
    var FIRST_BONUS_LABELS = { 5000: '首充赠4,000万TOKEN', 10000: '首充赠1亿TOKEN', 30000: '首充赠4亿TOKEN' }
    /** 可用时长文案:天数向下取整到口语档位(一个月/三个月/半年/N 年半档),永不向上凑。 */
    function durationText(creditNano) {
      var months = (creditNano ? creditNano : 0) / 87000000 / 30
      if (months >= 15) {
        var years = Math.round(months / 6) / 2
        return years === Math.floor(years) ? cnNum(years) + '年' : cnNum(Math.floor(years)) + '年半'
      }
      if (months >= 4.5) return '半年'
      if (months >= 1.75) return '三个月'
      return '一个月'
    }
    /** 1~99 整数 → 中文数字(2 作「两」)。 */
    function cnNum(n) {
      var D = ['', '一', '两', '三', '四', '五', '六', '七', '八', '九']
      if (n < 10) return D[n]
      if (n < 20) return n === 10 ? '十' : '十' + D[n % 10]
      return D[Math.floor(n / 10)] + '十' + (n % 10 ? D[n % 10] : '')
    }
    /** 充值提示:返回 [前缀, 时长文案],时长由调用方单独着色。 */
    function rechargeHint(fen, creditNano) {
      var usd = (creditNano ? creditNano / 1e9 : (fen / 100 / 6.5)).toFixed(2)
      return ['获得 $' + usd + ' ≈ 用 ', durationText(creditNano || (fen / 100 / 6.5) * 1e9)]
    }

    /** 词元数 → "1.2亿"/"3.4万"/"5000"。 */
    function humanTokens(n) {
      var v = Number(n) || 0
      if (v >= 1e8) return (v / 1e8).toFixed(v >= 1e9 ? 0 : 1) + '亿'
      if (v >= 1e4) return (v / 1e4).toFixed(v >= 1e5 ? 0 : 1) + '万'
      return String(Math.round(v))
    }


    /* ── 微信付款二维码:支付网关返回 SVG 文本,这里按可信子集解析成 h() 虚拟节点 ──
     *  不走 innerHTML、不经 <img src=data:>(宿主 CSP 未知);只放行绘图标签与几何/填充属性,
     *  属性值不得含 url()/实体之类的活性语法,任何违规整体拒绝。 */
    var QR_SVG_MAX_LENGTH = 200000
    var QR_SVG_MAX_DEPTH = 64 // 真实二维码输出深度恒为 2,防深嵌套撑爆递归
    var QR_SVG_TAGS = { svg: 1, g: 1, path: 1, rect: 1, circle: 1, title: 1 }
    var QR_SVG_ATTRS = /^(viewBox|width|height|x|y|cx|cy|rx|ry|d|fill|fill-rule|fill-opacity|stroke|stroke-width|stroke-opacity|opacity|transform|shape-rendering|preserveAspectRatio|xmlns|version)$/
    var QR_SVG_TOKEN = /<([a-zA-Z][\w:-]*)((?:\s+[a-zA-Z][\w:-]*\s*=\s*"[^"<>]*")*)\s*(\/?)>|<\/([a-zA-Z][\w:-]*)\s*>/g
    var QR_SVG_ATTR = /([a-zA-Z][\w:-]*)\s*=\s*"([^"<>]*)"/g
    function svgAttrName(name) {
      return name.replace(/-([a-z])/g, function (_m, c) { return c.toUpperCase() })
    }
    function parseQrSvg(text) {
      if (typeof text !== 'string') return null
      var src = text.trim()
      if (!src.length || src.length > QR_SVG_MAX_LENGTH || !/^<svg[\s>]/.test(src) || !src.endsWith('</svg>')) return null
      var root = null
      var stack = []
      var pos = 0
      var match
      QR_SVG_TOKEN.lastIndex = 0
      while ((match = QR_SVG_TOKEN.exec(src))) {
        var gap = src.slice(pos, match.index)
        if (gap.trim()) {
          // 标签之间只允许空白(唯一例外:<title> 里的纯文本)
          var topText = stack[stack.length - 1]
          if (!topText || topText.tag !== 'title' || /[<>]/.test(gap)) return null
          topText.text += gap
        }
        if (match[4]) {
          var top = stack.pop()
          if (!top || top.tag !== match[4]) return null
          if (stack.length) stack[stack.length - 1].children.push(top)
          else if (root) return null
          else root = top
        } else {
          var tag = match[1].toLowerCase()
          if (!Object.prototype.hasOwnProperty.call(QR_SVG_TAGS, tag)) return null
          if (!stack.length && (root || tag !== 'svg')) return null
          if (stack.length && stack[stack.length - 1].tag === 'title') return null
          var attrs = {}
          var am
          QR_SVG_ATTR.lastIndex = 0
          while ((am = QR_SVG_ATTR.exec(match[2]))) {
            if (!QR_SVG_ATTRS.test(am[1])) return null
            if (am[1] === 'xmlns') { if (am[2] !== 'http://www.w3.org/2000/svg') return null }
            else if (/[&(){}:;<>\\]/.test(am[2])) return null
            attrs[svgAttrName(am[1])] = am[2]
          }
          var item = { tag: tag, attrs: attrs, children: [], text: '' }
          if (!match[3]) {
            if (stack.length >= QR_SVG_MAX_DEPTH) return null
            stack.push(item)
          }
          else if (stack.length) stack[stack.length - 1].children.push(item)
          else root = item
        }
        pos = match.index + match[0].length
      }
      if (stack.length || pos !== src.length || !root || root.tag !== 'svg') return null
      return qrSvgToVdom(root, 'qr')
    }
    function qrSvgToVdom(node, path) {
      var attrs = Object.assign({ key: path }, node.attrs)
      if (path === 'qr') {
        // 根节点撑满白色容器;模块颜色不继承主题,固定黑色保证任何主题下可识别
        attrs.width = '100%'
        attrs.height = '100%'
        attrs.style = { display: 'block', width: '100%', height: '100%', fill: '#000' }
      }
      if (node.tag === 'title') return h('title', attrs, node.text)
      return h(node.tag, attrs, node.children.map(function (kid, i) { return qrSvgToVdom(kid, path + '.' + i) }))
    }
    function sleep(ms) {
      return new Promise(function (r) { setTimeout(r, ms) })
    }
    var PENDING_ORDER_KEY = 'dsh-tokenhub/pending-order'
    var RECHARGE_POLL_MS = 3000
    var RECHARGE_WAIT_MS = 35 * 60 * 1000 // 订单有效期 30 分钟,留余量等服务端返回 expired

    var RECHARGE_PICKED_KEY = 'dsh-tokenhub/recharge-picked-index'
    function peekRechargePickIndex() {
      try { return parseInt(localStorage.getItem(RECHARGE_PICKED_KEY) || '0', 10) || 0 } catch (e8) { return 0 }
    }
    function bumpRechargePickIndex() {
      // 每次进入充值面板轮换一次默认档位:只在挂载 effect 里取号一次,
      // 存原始计数(不取模),实际档位列表以服务端返回为准(可能过滤掉某些档)
      var idx = peekRechargePickIndex()
      try { localStorage.setItem(RECHARGE_PICKED_KEY, String(idx + 1)) } catch (e8b) {}
      return idx
    }

    function InlineRecharge(props) {
      // 默认档位:每次进入轮换一次(渲染体只读计数,不递增;档位列表未回来前按 RECHARGE_PACKAGES 兜底)
      var picked = React.useState(RECHARGE_PACKAGES[peekRechargePickIndex() % RECHARGE_PACKAGES.length])
      var busy = React.useState(false)
      var err = React.useState('')
      var packs = React.useState(null) // [{fen, usd, tokens}]
      function pickedCredit(fen) {
        var list = packs && packs[0] || []
        for (var i = 0; i < list.length; i++) {
          if (list[i].fen === fen && typeof list[i].creditNano === 'number') return list[i].creditNano
        }
        return undefined
      }
      // 首充营销行:三档统一常驻展示;接口返回该档位 bonus 为 0(已首充)时整行
      // 加删除线(置灰),并把已领状态写入 localStorage,下次打开即时划线不闪现。
      var FIRST_BONUS_CLAIMED_KEY = 'dsh-tokenhub/first-bonus-claimed'
      function firstBonusClaimedFens() {
        try {
          var parsed = JSON.parse(localStorage.getItem(FIRST_BONUS_CLAIMED_KEY) || '[]')
          return Array.isArray(parsed) ? parsed : []
        } catch (e9) { return [] }
      }
      function markFirstBonusClaimed(fen) {
        var fens = firstBonusClaimedFens()
        if (fens.indexOf(fen) === -1) {
          fens.push(fen)
          try { localStorage.setItem(FIRST_BONUS_CLAIMED_KEY, JSON.stringify(fens)) } catch (e10) {}
        }
      }
      // 该档位首充是否已领:缓存即时判定;接口加载后以后端 bonus=0 为准并回写缓存
      function isFirstBonusClaimed(fen) {
        var list = packs && packs[0] || []
        for (var i = 0; i < list.length; i++) {
          if (list[i].fen === fen) {
            if (!(list[i].bonusNano > 0)) {
              markFirstBonusClaimed(fen)
              return true
            }
            return false
          }
        }
        return firstBonusClaimedFens().indexOf(fen) !== -1
      }
      function bonusLine(fen) {
        var label = FIRST_BONUS_LABELS[fen]
        if (!label) return null
        var claimed = isFirstBonusClaimed(fen)
        ensureTagSheenStyle()
        var color = claimed ? 'var(--dsw-alias-label-tertiary, #b8bcc2)' : '#ff4f1f'
        // 「首充赠」黑色弱化,突出后面的赠送数量
        var leadIdx = label.indexOf('赠')
        var lead = leadIdx >= 0 ? label.slice(0, leadIdx + 1) : ''
        var rest = leadIdx >= 0 ? label.slice(leadIdx + 1) : label
        return h('div', {
              style: {
                display: 'flex', alignItems: 'center', justifyContent: 'flex-start',
                gap: 4, fontSize: 12, lineHeight: '16px',
              },
            },
              h('span', {
                className: claimed ? undefined : 'tb-sheen-tag',
                style: {
                  background: color, color: '#fff', borderRadius: 4,
                  padding: '1px 5px', fontSize: 11, fontWeight: 700, flexShrink: 0,
                  lineHeight: '16px',
                },
              }, claimed ? '已领取' : '限时特惠'),
              claimed
                ? h('span', { style: { color: color, fontWeight: 600, lineHeight: '16px' } }, label)
                : [
                    h('span', { key: 'lead', style: { color: 'var(--dsw-alias-label-primary, #1a1a1a)', fontWeight: 600, lineHeight: '16px' } }, lead),
                    h('span', { key: 'rest', style: { color: color, fontWeight: 600, lineHeight: '16px' } }, rest),
                  ],
            )
      }
      function speedupLine(fen) {
        var speed = RECHARGE_SPEEDUPS[fen]
        if (!speed) return null
        return h('div', {
          'data-tb-recharge-speedup': '1',
          style: {
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            gap: 4, fontSize: 12, lineHeight: '18px',
          },
        },
          h('span', { style: { color: 'var(--dsw-alias-label-primary, #1a1a1a)', fontWeight: 600 } },
            '充值升级',
            h('span', { style: { color: '#ff4f1f', fontWeight: 700 } }, '专用'),
            '通道，享'),
          h('span', { style: { color: '#ff4f1f', fontWeight: 700 } }, speed + ' 倍提速'))
      }
      var loadPacks = function (pickIdx) {
        return Promise.all([api('recharge-config').catch(function () { return null }), api('wordcoin-market').catch(function () { return null })])
          .then(function (all) {
            var config = all[0] && all[0].config
            var market = all[1] && all[1].market
            var price = market && Number(market.price_nano_usd_per_wc) // nanoUSD / 词元
            var list = (config && Array.isArray(config.packages) ? config.packages : null)
            if (!list || !list.length || !price || price <= 0) return
            var mapped = list.map(function (pk) {
              return {
                fen: Number(pk.cny_fen),
                usd: Number(pk.credit_nano_usd || 0) / 1e9,
                tokens: (Number(pk.credit_nano_usd || 0) + Number(pk.bonus_nano_usd || 0)) / price,
                // 提示行口径=基础到账 credit(不含首充赠,与「获得 $15.38」文案一致)
                creditNano: Number(pk.credit_nano_usd || 0),
                bonusNano: Number(pk.bonus_nano_usd || 0),
                firstBonusTokens: Number(pk.first_bonus_tokens || 0),
              }
            }).filter(function (pk) { return pk.fen !== 50000 })
            packs[1](mapped)
            // 轮换档位按实际列表对齐:本次进入选中的档若被服务端过滤掉了,
            // 用同一计数对列表长度取模重新落档(第 5 次进入能回到第 1 档)
            var fens = mapped.map(function (pk) { return pk.fen })
            if (fens.length && fens.indexOf(picked[0]) < 0) picked[1](fens[pickIdx % fens.length])
          })
      }
      React.useEffect(function () {
        loadPacks(bumpRechargePickIndex()).catch(function () {})
      }, [])
      // ---- 微信扫码支付:下单后在弹窗内展示二维码,轮询订单状态直到到账 ----
      var qr = React.useState(null) // { orderNo, fen, nodes }:已取到二维码的订单
      var qrFailed = React.useState('') // 取码失败的订单号(非空时在套餐视图给出重试入口)
      var waiting = React.useState('') // 等待支付中的订单号(非空时切到二维码视图)
      var waitFen = React.useState(0) // 等待支付订单的金额(分);续查时由订单接口补齐,补齐前标题不显示金额
      // 可变实例句柄:标记取消/卸载,让进行中的轮询及时停下(不用 useRef,桩 React 不记忆 ref)
      var life = React.useState(function () { return { run: null, alive: true } })[0]
      function clearPendingOrder() {
        try { localStorage.removeItem(PENDING_ORDER_KEY) } catch (e5) {}
      }
      function orderStatus(res) {
        return (res && res.order && (res.order.status || res.order.state)) || ''
      }
      function isPaidStatus(status) {
        return status === 'paid' || status === 'settled' || status === 'success'
      }
      function isDeadStatus(status) {
        return status === 'failed' || status === 'expired' || status === 'closed'
      }
      function friendlyError(e) {
        // 下单限频拒绝原因在 msg 尾部（服务端以 "(reason=xxx)" 形式附带，见 index.js:731），
        // 映射为友好文案，未识别回退服务端原文。
        var msg = String((e && e.message) || e)
        if (/too_many_pending_orders/.test(msg)) msg = pageT('orderTooManyPending')
        else if (/order_create_too_frequent/.test(msg)) msg = pageT('orderCreateTooFrequent')
        return msg
      }
      var onPaid = async function () {
        clearPendingOrder()
        qr[1](null); waiting[1](''); qrFailed[1](''); err[1]('')
        await loadPacks(peekRechargePickIndex()) // 首充到账后刷新,隐藏对应档位营销行
        if (typeof props.onPaid === 'function') props.onPaid()
      }
      // 取码最多 3 次:服务端到支付网关偶发超时(回 502),稍后重试即可恢复
      var fetchQrNodes = async function (orderNo, run) {
        var lastErr = null
        for (var attempt = 0; attempt < 3; attempt++) {
          if (attempt > 0) await sleep(600 * attempt)
          if (run.cancelled || !life.alive) return null
          try {
            var res = await api('recharge-qrcode', { orderNo: orderNo })
            var nodes = parseQrSvg(res && res.svg)
            if (nodes) return nodes
            lastErr = new Error('invalid qrcode svg')
          } catch (e1) {
            if (e1 && /^QR_HTTP_4\d\d$/.test(String(e1.code)) && e1.code !== 'QR_HTTP_408' && e1.code !== 'QR_HTTP_429') { e1.nonRetryable = true; throw e1 }
            lastErr = e1
          }
        }
        throw lastErr || new Error('qrcode unavailable')
      }
      // 等待某订单支付:展示二维码并轮询,直到到账 / 失效 / 取消 / 超时
      var waitOrder = async function (orderNo, fen) {
        if (life.run) life.run.cancelled = true // 新 run 接管,旧 run 在下一检查点退出
        var run = { cancelled: false }
        life.run = run
        waitFen[1](fen > 0 ? fen : 0)
        waiting[1](orderNo); busy[1](true); err[1](''); qrFailed[1]('')
        try {
          var first = await api('recharge-order', { orderNo: orderNo }).catch(function () { return null })
          if (run.cancelled || !life.alive) return
          var s0 = orderStatus(first)
          if (!(fen > 0)) fen = Number(first && first.order && first.order.cny_fen) || 0
          waitFen[1](fen > 0 ? fen : 0)
          if (isPaidStatus(s0)) { await onPaid(); return }
          if (isDeadStatus(s0)) { clearPendingOrder(); err[1](pageT('rechargeExpired')); return }
          var nodes
          try {
            nodes = await fetchQrNodes(orderNo, run)
          } catch (e3) {
            if (run.cancelled || !life.alive) return
            if (e3 && e3.nonRetryable) {
              // 订单本身不可扫码(如旧版宿主按旧渠道建出的订单、订单已关闭):清掉续查标记,直接让用户重新下单
              clearPendingOrder(); qrFailed[1](''); err[1](pageT('rechargeQrUnavailable'))
              return
            }
            qrFailed[1](orderNo)
            err[1](pageT('rechargeQrFailed'))
            return
          }
          if (!nodes || run.cancelled || !life.alive) return
          qr[1]({ orderNo: orderNo, fen: fen || picked[0], nodes: nodes })
          var started = Date.now()
          var deadline = started + RECHARGE_WAIT_MS
          while (Date.now() < deadline) {
            // 前 2 分钟 3s 一查,之后退避到 10s(订单有效期 30 分钟)
            await sleep(Date.now() - started > 120000 ? 10000 : RECHARGE_POLL_MS)
            if (run.cancelled || !life.alive) return
            var res = await api('recharge-order', { orderNo: orderNo }).catch(function () { return null })
            if (run.cancelled || !life.alive) return
            var status = orderStatus(res)
            if (isPaidStatus(status)) { await onPaid(); return }
            if (isDeadStatus(status)) { clearPendingOrder(); err[1](pageT('rechargeExpired')); return }
          }
          err[1](pageT('rechargePending'))
        } catch (e2) {
          if (!run.cancelled && life.alive) err[1](friendlyError(e2))
        } finally {
          if (life.run === run) {
            life.run = null
            if (life.alive && !run.cancelled) { qr[1](null); waiting[1](''); busy[1](false); waitFen[1](0) }
          }
        }
      }
      // 重开弹窗/重载后:续查上次未完结的订单(下单时已写入 localStorage)
      React.useEffect(function () {
        life.alive = true
        var saved = null
        try { saved = localStorage.getItem(PENDING_ORDER_KEY) } catch (e6) {}
        if (saved) waitOrder(saved, 0).catch(function () {})
        return function () {
          life.alive = false // 关闭弹窗即停轮询,下次打开再续查
          if (life.run) life.run.cancelled = true
        }
      }, [])
      var pay = async function () {
        // 下单阶段就登记为当前 run:服务端同步向网关下单最长要等 20s,期间可取消
        var createRun = { cancelled: false }
        if (life.run) life.run.cancelled = true
        life.run = createRun
        busy[1](true); err[1]('')
        var orderNo
        var fen = 0
        try {
          // 支付方式由宿主固定为微信(pay_channel=wechat),这里只传金额
          var created = await api('recharge-create', { body: { cny_fen: picked[0] } })
          var od = created && (created.order || created)
          orderNo = created && (created.orderNo || od && (od.order_no || od.orderNo || od.no))
          if (!orderNo) throw new Error('no order no')
          fen = Number(od && od.cny_fen) || 0
        } catch (e2) {
          if (life.run === createRun) life.run = null
          busy[1](false)
          err[1](friendlyError(e2))
          return
        }
        if (createRun.cancelled || !life.alive) return // 已取消/弹窗已关:该单留给服务端过期,不进二维码视图
        try { localStorage.setItem(PENDING_ORDER_KEY, orderNo) } catch (e4) {}
        await waitOrder(orderNo, fen)
      }
      var cancelWaiting = function () {
        if (life.run) life.run.cancelled = true
        clearPendingOrder()
        qr[1](null); waiting[1](''); busy[1](false); err[1](''); waitFen[1](0)
      }
      var retryQr = function () {
        waitOrder(qrFailed[0], 0).catch(function () {})
      }
      var goSite = function () {
        api('open-external', { url: (tbStore.state.portalUrl || 'https://bank.skillpie.cn') + '/' }).catch(function () {})
      }
      var secondaryButtonStyle = Object.assign({}, buttonStyle, { justifyContent: 'center', flex: '1 1 0' })
      if (waiting[0]) {
        var qfen = waitFen[0]
        return h('div', {
          'data-tb-recharge': 'qr',
          style: { display: 'flex', flexDirection: 'column', gap: 8, padding: 0 },
        },
          h('div', { style: { fontWeight: 700, fontSize: 13, textAlign: 'center' } },
            pageT('rechargeQrTitle').replace(/\s*\{amount\}/, qfen > 0 ? ' ¥' + (qfen / 100).toFixed(2) : '')),
          // 二维码放白底盒子:黑码浅底不随深色主题反转(微信识别要求),四周留静区
          h('div', {
            'data-tb-recharge-qr': '1',
            style: {
              width: 168, height: 168, padding: 10, margin: '0 auto', boxSizing: 'border-box',
              background: '#fff', borderRadius: 8, border: '1px solid var(--dsw-alias-border-l2, #c9ccd1)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            },
          }, qr[0] && qr[0].nodes
            ? qr[0].nodes
            : h('div', { style: { fontSize: 12, color: '#888' } }, pageT('rechargeQrLoading'))),
          h('div', { style: { fontSize: 12, lineHeight: '18px', color: 'var(--dsw-alias-label-secondary, #888)', textAlign: 'center' } },
            pageT('rechargeQrHint')),
          h('button', { type: 'button', style: secondaryButtonStyle, onClick: cancelWaiting }, pageT('rechargeCancel')),
        )
      }
      return h('div', {
        style: { display: 'flex', flexDirection: 'column', gap: 8, padding: 0 },
      },
        // 首充营销行:随选中档位单行展示,已领档位置灰
        bonusLine(picked[0]),
        h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
          (packs[0] || [
            { fen: 2000 }, { fen: 5000 }, { fen: 10000 }, { fen: 30000 },
          ]).map(function (pk) {
            var label = '¥' + (pk.fen / 100)
            return h('button', {
              key: pk.fen, type: 'button',
              style: Object.assign({}, buttonStyle, {
                flex: '1 1 calc(50% - 6px)', justifyContent: 'center',
                fontWeight: picked[0] === pk.fen ? 700 : 400,
                borderColor: picked[0] === pk.fen ? '#ff4f1f' : 'var(--dsw-alias-border-l2, #c9ccd1)',
                color: picked[0] === pk.fen ? '#ff4f1f' : undefined,
              }),
              onClick: function () { picked[1](pk.fen) },
            }, label)
          })),
        speedupLine(picked[0]),
        err[0] && !busy[0] ? h('div', { style: errorStyle }, err[0]) : null,
        // 取码失败:原地重试,或去官网充值(不再打开外部收银台)
        qrFailed[0] && !busy[0]
          ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
              h('button', { type: 'button', style: secondaryButtonStyle, onClick: retryQr }, pageT('rechargeQrRetry')),
              h('button', { type: 'button', style: secondaryButtonStyle, onClick: goSite }, pageT('rechargeGoSite')),
              h('button', { type: 'button', style: Object.assign({}, quietLinkStyleShared, { alignSelf: 'center' }), onClick: cancelWaiting }, pageT('rechargeCancelOrder')),
            )
          : null,
        h('div', {
          style: {
            padding: 10, borderRadius: 8,
            border: '1px solid var(--dsw-alias-border-l1)',
            background: 'var(--dsw-alias-bg-layer-1, #f7f7f8)',
          },
        },
          h('div', { style: { fontWeight: 700, fontSize: 13, marginBottom: 6 } }, '价格对比'),
          h('div', { style: { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 } },
            (function () {
              // 三家统一按当前所选档位的 CNY 面额折算可买 TOKEN(各家单价不同):
              // TokenBank 用真实 credit(含赠送),OpenAI/Anthropic 与中转站按其 $ 单价换算
              var cny = picked[0] / 100
              // TokenBank 官方口径:¥100 = 3.8亿 TOKEN(RECHARGE_HINTS 锚点,与提示行一致)
              var tbTokens = RECHARGE_HINTS[picked[0]] || Math.round(cny * 3.846e6) // 兜底:¥1≈384.6万 TOKEN
              // 同样的人民币,其他厂商按其 $ 单价折算出美元,再按 TokenBank 单价折 TOKEN:
              // tokens = (cny / price_cny_per_usd) * (tbTokens / usd_of_this_pack)
              var usdOfPack = cny / 6.5
              var vendorTokens = (cny / 7.25) / usdOfPack * tbTokens   // $1=¥7.25
              var relayTokens = (cny / 7.8) / usdOfPack * tbTokens     // 中转站 $1≈¥7.8
              return [
                h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
                  h('span', { style: { display: 'flex', alignItems: 'center', gap: 4 } },
                    h('span', { style: { fontWeight: 700 } }, 'TokenBank'),
                    h('span', { style: { background: '#ff4f1f', color: '#fff', borderRadius: 4, padding: '1px 5px', fontSize: 11, fontWeight: 700 } }, '最优惠')),
                  h('span', null, humanTokens(tbTokens) + ' TOKEN')),
                h('div', { style: { display: 'flex', justifyContent: 'space-between' } },
                  h('span', null, 'OpenAI/Anthropic 等'),
                  h('span', null, humanTokens(vendorTokens) + ' TOKEN')),
                h('div', { style: { display: 'flex', justifyContent: 'space-between' } },
                  h('span', null, '国内中转站均价'),
                  h('span', null, humanTokens(relayTokens) + ' TOKEN')),
              ]
            })()),
          ),
        ensureTagSheenStyle(),
        h('button', {
          // 复用「限时特惠」标签的高光扫过效果(样式表由 ensureTagSheenStyle 注入)
          type: 'button', className: 'tb-sheen-tag',
          style: Object.assign({}, primaryButtonStyle, { justifyContent: 'center' }),
          disabled: busy[0], onClick: pay,
        }, busy[0] ? pageT(waiting[0] ? 'rechargeWaiting' : 'rechargeCreating') : (function () {
          // 按钮文案带出可获得的词元总量:基础词元用 RECHARGE_HINTS 锚点(固定口径,与提示行/价格对比一致;
          // 接口折算的 pk.tokens 随行情价波动不可靠),叠加首充赠,如「立即获得3.8亿TOKEN」「立即获得16亿TOKEN」
          var base = RECHARGE_HINTS[picked[0]]
          if (base == null) {
            var list0 = packs && packs[0] || []
            for (var j = 0; j < list0.length; j++) {
              if (list0[j].fen === picked[0] && list0[j].tokens > 0) { base = list0[j].tokens; break }
            }
          }
          if (base != null) {
            var fb = 0
            var list = packs && packs[0] || []
            for (var i = 0; i < list.length; i++) {
              if (list[i].fen === picked[0]) {
                // bonusNano=0 表示该档首充已领(营销行置灰口径一致),不再叠加首充赠
                fb = list[i].bonusNano > 0 ? (Number(list[i].firstBonusTokens) || 0) : 0
                break
              }
            }
            return '立即获得' + humanTokens(base + fb) + 'TOKEN'
          }
          return pageT('rechargePay')
        })()),
        // 下单中(尚未进入二维码视图)也可取消:停等并回到套餐视图
        busy[0] && !waiting[0] ? h('button', { type: 'button', style: secondaryButtonStyle, onClick: cancelWaiting }, pageT('rechargeCancel')) : null,
      )
    }

    function renderNotificationBody(body) {
      var text = String(body || '')
      var pattern = /<a\s+href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g
      var children = []
      var last = 0
      var m
      var key = 0
      while ((m = pattern.exec(text)) !== null) {
        if (m.index > last) children.push(text.slice(last, m.index))
        children.push(h('a', {
          href: m[1],
          target: '_blank', rel: 'noreferrer noopener',
          style: { color: '#ff4f1f', textDecoration: 'none', fontWeight: 600 },
          onClick: function (event) { event.stopPropagation() },
        }, m[2]))
        last = m.index + m[0].length
        key++
      }
      if (last < text.length) children.push(text.slice(last))
      return children.length ? children : text
    }

    /** 消息时间:固定 MM/dd HH:mm 口径,两位补零(不随语言变化)。 */
    function formatMessageTime(ms) {
      var d = new Date(Number(ms) || 0)
      var p = function (n) { return ('0' + n).slice(-2) }
      return p(d.getMonth() + 1) + '/' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes())
    }

    /** 消息列表标题:优先服务端标题;存量无标题行降级为正文纯文本前 24 字。 */
    function messageTitle(item) {
      if (item && item.title) return String(item.title)
      var text = String((item && item.body) || '').replace(/<a\s+href="[^"]*"[^>]*>([\s\S]*?)<\/a>/g, '$1').replace(/<[^>]+>/g, '')
      return text.length > 24 ? text.slice(0, 24) + '…' : text
    }

    /** 消息摘要:剥掉 <a> 标签取纯文本前 60 字,列表第二行用。 */
    function messageExcerpt(body) {
      var text = String(body || '').replace(/<a\s+href="[^"]*"[^>]*>([\s\S]*?)<\/a>/g, '$1').replace(/<[^>]+>/g, '')
      return text.length > 60 ? text.slice(0, 60) + '…' : text
    }

    /** 账户弹窗标题行右上角的站内信入口:信箱图标 + 未读角标(>99 显示 99+),
     * 挂载时拉一次未读数;点击打开消息列表弹窗。 */
    function MessagesButton() {
      // 未读数放在全局 store:详情页标已读时本地减 1,弹窗关闭时再与服务端对账
      var snap = useTbStore()
      var wasOpen = React.useRef(false)
      React.useEffect(function () {
        if (snap.messagesOpen) { wasOpen.current = true; return }
        if (wasOpen.current) wasOpen.current = false
        var stopped = false
        api('notifications-unread-count').then(function (res) {
          if (!stopped) tbStore.set({ unreadCount: Number(res && res.count) || 0 })
        }).catch(function () {})
        return function () { stopped = true }
      }, [snap.messagesOpen])
      var count = snap.unreadCount || 0
      return h('button', {
        type: 'button',
        title: pageT('messagesTitle'), 'aria-label': pageT('messagesTitle'),
        style: {
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5, alignSelf: 'center',
          height: 24, lineHeight: '24px', padding: 0, borderRadius: 6, border: 'none', background: 'transparent',
          font: 'inherit', cursor: 'pointer', color: 'var(--dsw-alias-label-secondary, #999)',
        },
        onClick: function (e) { e.stopPropagation(); tbStore.set({ messagesOpen: true }) },
      },
        h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', style: { display: 'block', flexShrink: 0 } },
          h('rect', { x: 3, y: 6, width: 18, height: 14, rx: 2 }),
          h('path', { d: 'M3 8l9 6 9-6' })),
        // 未读数放在信封右侧(同一行),不再叠在右上角
        count > 0 ? h('span', {
          style: {
            display: 'block', flexShrink: 0, minWidth: 18, height: 18, padding: '0 5px', borderRadius: 999, background: '#ff8a00', color: '#fff',
            fontSize: 11, fontWeight: 600, lineHeight: '18px', textAlign: 'center', boxSizing: 'border-box',
            fontVariantNumeric: 'tabular-nums',
          },
        }, count > 99 ? '99+' : count) : null,
      )
    }

    /** 用户反馈弹窗:收集反馈类型与详细描述,提交人身份由门户从会话补齐后推送飞书卡片。
     *  交互与官网 PortalFeedbackDialog 一致:类型必选、描述 1~2000 字、提交后展示成功态。 */
    function FeedbackModal(props) {
      var FEEDBACK_TYPES = ['bug', 'feature', 'experience', 'other']
      var FEEDBACK_MAX = 2000
      var typeText = React.useState('')
      var contentText = React.useState('')
      var busy = React.useState(false)
      var err = React.useState('')
      var done = React.useState(false)
      var trimmed = contentText[0].trim()
      var canSubmit = FEEDBACK_TYPES.indexOf(typeText[0]) >= 0 && trimmed.length > 0 && trimmed.length <= FEEDBACK_MAX
      var submit = async function () {
        if (!canSubmit || busy[0]) return
        busy[1](true); err[1]('')
        try {
          await api('feedback-submit', { type: typeText[0], content: trimmed })
          done[1](true)
        } catch (e) {
          // 门户限流返回 HTTP 429,数值错误码落在 429xxx
          var code = Number(e && e.code) || 0
          err[1](code >= 429000 && code < 430000 ? pageT('feedbackTooFrequent') : pageT('feedbackFailed'))
        } finally {
          busy[1](false)
        }
      }
      var labelStyle = { fontSize: 12, fontWeight: 600, marginBottom: 4 }
      var fieldStyle = {
        width: '100%', boxSizing: 'border-box', padding: '7px 9px', fontSize: 13, borderRadius: 8,
        border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-base)',
        color: 'var(--dsw-alias-label-primary)', font: 'inherit',
      }
      return h(TradeSubModal, { title: pageT('feedbackTitle'), onClose: props.onClose, width: 420 },
        done[0]
          ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
              h('div', { style: { fontSize: 13, lineHeight: 1.6, padding: '10px 12px', borderRadius: 8, background: 'rgba(34,160,74,0.10)', color: '#22a04a' } },
                h('div', { style: { fontWeight: 700 } }, pageT('feedbackSuccessTitle')),
                h('div', null, pageT('feedbackSuccessDesc'))),
              h('button', {
                type: 'button', onClick: props.onClose,
                style: Object.assign({}, primaryButtonStyle, { justifyContent: 'center', width: '100%' }),
              }, pageT('close')))
          : h('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
              h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary, #888)' } }, pageT('feedbackDesc')),
              h('div', null,
                h('div', { style: labelStyle }, pageT('feedbackTypeLabel')),
                h('select', {
                  value: typeText[0], disabled: busy[0], 'aria-label': pageT('feedbackTypeLabel'),
                  onChange: function (e) { typeText[1](e.target.value) },
                  style: Object.assign({}, fieldStyle, { height: 32, padding: '0 8px' }),
                },
                  [h('option', { value: '', key: '', disabled: true }, pageT('feedbackTypePlaceholder'))]
                    .concat(FEEDBACK_TYPES.map(function (t) {
                      return h('option', { value: t, key: t }, pageT('feedbackType' + t.charAt(0).toUpperCase() + t.slice(1)))
                    })))),
              h('div', null,
                h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' } },
                  h('span', { style: labelStyle }, pageT('feedbackContentLabel')),
                  h('span', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary, #888)', fontVariantNumeric: 'tabular-nums' } },
                    pageT('feedbackCount').replace('{count}', String(trimmed.length)).replace('{max}', String(FEEDBACK_MAX)))),
                h('textarea', {
                  value: contentText[0], disabled: busy[0], rows: 6, maxLength: FEEDBACK_MAX * 2,
                  placeholder: pageT('feedbackContentPlaceholder'), 'aria-label': pageT('feedbackContentLabel'),
                  onChange: function (e) { contentText[1](e.target.value) },
                  style: Object.assign({}, fieldStyle, { height: 'auto', resize: 'vertical', minHeight: 110, lineHeight: 1.6 }),
                })),
              err[0] ? h('div', { style: { fontSize: 12, color: '#d54941' } }, err[0]) : null,
              h('div', { style: { fontSize: 12, lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary, #888)' } }, pageT('feedbackPrivacyHint')),
              h('button', {
                type: 'button', disabled: !canSubmit || busy[0], onClick: submit,
                style: Object.assign({}, primaryButtonStyle, {
                  justifyContent: 'center', width: '100%',
                  opacity: canSubmit && !busy[0] ? 1 : 0.5, cursor: canSubmit && !busy[0] ? 'pointer' : 'default',
                }),
              }, busy[0] ? '…' : pageT('feedbackSubmit'))))
    }

    /** 消息列表弹窗:分页查看全部消息(含已读,时间倒序);点某封进详情并标记已读。
     * 材质与其他弹层一致;正文复用 renderNotificationBody 的 <a> 白名单渲染。 */
    function MessagesOverlay() {
      var snap = useTbStore()
      var items = React.useState([])
      var total = React.useState(0)
      var loading = React.useState(false)
      var err = React.useState('')
      var detail = React.useState(null)
      var feedbackOpen = React.useState(false)
      var listRef = React.useRef(null)
      var PAGE_SIZE = 10
      // 列表高度固定:卡片高度固定,列表区域内部滚动,滚到底部附近时追加下一页
      var loadMore = React.useCallback(function () {
        if (loading[0] || items[0].length >= total[0]) return
        var cursor = items[0].length
        loading[1](true)
        api('notifications-list', { page: Math.floor(cursor / PAGE_SIZE) + 1, page_size: PAGE_SIZE }).then(function (res) {
          var incoming = (res && res.items) || []
          total[1](Number(res && res.total) || 0)
          items[1](function (prev) {
            // 按游标去重:新增消息导致偏移时避免重复行
            var seen = {}
            prev.forEach(function (it) { seen[it.id] = true })
            return prev.concat(incoming.filter(function (it) { return !seen[it.id] }))
          })
        }).catch(function (e) {
          err[1](String((e && e.message) || e))
        }).then(function () {
          loading[1](false)
        })
      }, [loading[0], items[0], total[0]])
      React.useEffect(function () {
        if (!snap.messagesOpen) return
        // 每次打开重置为首页
        items[1]([]); total[1](0); detail[1](null); err[1]('')
        var stopped = false
        loading[1](true)
        api('notifications-list', { page: 1, page_size: PAGE_SIZE }).then(function (res) {
          if (stopped) return
          items[1]((res && res.items) || [])
          total[1](Number(res && res.total) || 0)
        }).catch(function (e) {
          if (!stopped) err[1](String((e && e.message) || e))
        }).then(function () {
          if (!stopped) loading[1](false)
        })
        return function () { stopped = true }
      }, [snap.messagesOpen])
      if (!snap.messagesOpen || !runtimeCtx) return null
      var close = function () { tbStore.set({ messagesOpen: false }) }
      var openDetail = function (item) {
        detail[1](item)
        if (!item.read) {
          // 本地先标已读(角标即时消失),服务端失败不回滚(下次打开会重试)
          var next = items[0].map(function (it) { return it.id === item.id ? Object.assign({}, it, { read: true }) : it })
          items[1](next)
          // 同步扣减信封角标(不低于 0)
          tbStore.set({ unreadCount: Math.max(0, (tbStore.state.unreadCount || 0) - 1) })
          api('notification-read', { id: item.id }).catch(function () {})
        }
      }
      var onListScroll = function (e) {
        var el = e.currentTarget
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 40) loadMore()
      }
      var muted = 'var(--dsw-alias-label-secondary, #888)'
      var rowStyle = {
        display: 'block', width: '100%', textAlign: 'left', padding: '8px 10px', boxSizing: 'border-box',
        borderRadius: 8, border: 'none', background: 'transparent', cursor: 'pointer', font: 'inherit',
        color: 'inherit',
      }
      var hintStyle = { textAlign: 'center', padding: '18px 0', color: muted, fontSize: 12 }
      var hasMore = items[0].length < total[0]
      // 显式构造 children 数组,不依赖可变参数/三元在宿主中的处理差异
      var listChildren = []
      if (err[0]) listChildren.push(h('div', { style: { fontSize: 12, color: '#d54941', marginBottom: 8 } }, pageT('messagesLoadFailed') + '（' + err[0] + '）'))
      if (loading[0] && items[0].length === 0) {
        listChildren.push(h('div', { style: hintStyle }, '…'))
      } else if (!loading[0] && items[0].length === 0) {
        listChildren.push(h('div', { style: hintStyle }, pageT('messagesEmpty')))
      } else {
        listChildren.push(h('div', null,
          items[0].map(function (item) {
            return h('button', {
              key: item.id, type: 'button', style: rowStyle,
              onClick: function () { openDetail(item) },
            },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
                h('span', {
                  style: {
                    flexShrink: 0, width: 6, height: 6, borderRadius: '50%',
                    background: item.read ? 'transparent' : '#ff8a00',
                  },
                }),
                h('span', {
                  style: {
                    flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    fontSize: 13, fontWeight: 700,
                    color: item.read ? muted : 'inherit',
                  },
                }, messageTitle(item)),
                h('span', { style: { flexShrink: 0, fontSize: 11, color: muted, fontVariantNumeric: 'tabular-nums' } },
                  formatMessageTime(item.created_at_ms))),
              h('div', { style: { marginTop: 2, marginLeft: 12, fontSize: 12, color: muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                messageExcerpt(item.body)))
          })))
        if (loading[0]) listChildren.push(h('div', { style: Object.assign({}, hintStyle, { padding: '10px 0' }) }, '…'))
      }
      return h(React.Fragment, null,
      h('div', { style: { position: 'fixed', inset: 0, zIndex: 2150 } },
        h('div', { style: { position: 'fixed', inset: 0, zIndex: -1, background: 'rgba(0,0,0,0.35)' }, onClick: close }),
        h('div', {
          style: {
            position: 'fixed', left: '50%', top: '50%', transform: 'translate(-50%, -50%)',
            width: 640, maxWidth: 'calc(100vw - 24px)', height: 400, maxHeight: 'calc(100vh - 24px)',
            display: 'flex', flexDirection: 'column',
            background: 'var(--dsw-menu-surface-fill)', backdropFilter: 'var(--dsw-menu-backdrop-filter)',
            WebkitBackdropFilter: 'var(--dsw-menu-backdrop-filter)',
            color: 'var(--dsw-alias-label-primary)',
            borderRadius: 'var(--dsw-radius-md, 10px)', padding: 16,
            border: '1px solid var(--dsw-alias-border-l1)',
            boxShadow: 'var(--dsw-elevation-prominent)',
            boxSizing: 'border-box',
          },
          onClick: function (e) { e.stopPropagation() },
        },
          h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, flexShrink: 0 } },
            detail[0]
              // 详情态：标题位置放「返回列表」按钮，与 Web 版消息弹窗保持一致
              ? h('button', {
                type: 'button', style: Object.assign({}, rowStyle, { color: '#ff4f1f', fontWeight: 600, padding: '4px 0', width: 'auto', fontSize: 14 }),
                onClick: function () { detail[1](null) },
              }, '← ' + pageT('messagesBack'))
              : h('span', { style: { fontWeight: 700, fontSize: 14 } }, pageT('messagesTitle')),
            // 关闭按钮左侧放「反馈」入口:点击进入反馈弹窗(与官网消息弹窗一致)
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 } },
              h('button', {
                type: 'button', title: pageT('feedbackButton'), 'aria-label': pageT('feedbackButton'),
                style: {
                  display: 'inline-flex', alignItems: 'center', gap: 4, height: 24, padding: '0 8px', borderRadius: 6,
                  border: '1px solid var(--dsw-alias-border-l1)', background: 'transparent', cursor: 'pointer',
                  font: 'inherit', fontSize: 12, lineHeight: '22px', color: 'var(--dsw-alias-label-primary)',
                },
                onClick: function (e) { e.stopPropagation(); feedbackOpen[1](true) },
              },
                h('svg', { viewBox: '0 0 24 24', width: 13, height: 13, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', style: { display: 'block', flexShrink: 0 } },
                  h('path', { d: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z' })),
                pageT('feedbackButton')),
              h('button', { type: 'button', style: { border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 16, lineHeight: 1, color: 'var(--dsw-alias-label-secondary, #888)', padding: 2 }, onClick: close }, '✕'))),
          detail[0]
            ? h('div', { style: { flex: 1, minHeight: 0, overflow: 'auto' } },
                h('div', { style: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 } },
                  h('span', { style: { fontWeight: 700, fontSize: 14, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                    messageTitle(detail[0])),
                  h('span', { style: { flexShrink: 0, fontSize: 11, color: muted, fontVariantNumeric: 'tabular-nums' } },
                    formatMessageTime(detail[0].created_at_ms))),
                h('div', { style: { fontSize: 13, lineHeight: 1.7, marginTop: 8, wordBreak: 'break-word', whiteSpace: 'pre-wrap' } },
                  renderNotificationBody(detail[0].body)),
                detail[0].link_url ? h('div', { style: { marginTop: 8 } },
                  h('a', { href: detail[0].link_url, target: '_blank', rel: 'noreferrer noopener', style: { color: '#ff4f1f', textDecoration: 'none', fontWeight: 600, fontSize: 12 } }, pageT('messagesOpenLink'))) : null)
            : h('div', {
                ref: listRef, onScroll: onListScroll, className: 'tb-msg-scroll',
                style: { flex: 1, minHeight: 0, overflowY: 'scroll', overscrollBehavior: 'contain', scrollbarGutter: 'stable' },
              }, listChildren),
          !detail[0] && items[0].length > 0 ? h('div', {
            style: { flexShrink: 0, marginTop: 8, textAlign: 'center', fontSize: 11, color: muted, fontVariantNumeric: 'tabular-nums' },
          }, hasMore ? (items[0].length + ' / ' + total[0]) : '') : null)),
      // 反馈弹窗叠在消息弹窗之上(TradeSubModal 的层级更高)
      feedbackOpen[0] ? h(FeedbackModal, { onClose: function () { feedbackOpen[1](false) } }) : null)
    }

    function SidebarCard() {
      var snap = useTbStore()
      var st = React.useState(null)
      var flash = React.useState(null)
      var sLogoutArm = React.useState(false)
      var sLogoutTimer = { ref: null }
      var freeModelsUsed = React.useState(false)
      // 登录态变化时同步一次性入口标记(退出已清 localStorage,重登后重新出现)
      React.useEffect(function () {
        if (!snap.loggedIn) return
        try {
          freeModelsUsed[1](window.localStorage.getItem('tb-free-models-used') === '1')
        } catch (e) {}
      }, [snap.loggedIn])
      var boxRef = React.useRef(null)
      React.useEffect(function () {
        var stopped = false
        api('status').then(function (data) {
          if (!stopped) { st[1](data); tbStore.set({ loggedIn: Boolean(data.loggedIn), portalUrl: data.portalUrl }) }
        }).catch(function () {})
        var timer = setInterval(function () {
          api('status').then(function (data) { if (!stopped) st[1](data) }).catch(function () {})
        }, 60000)
        return function () { stopped = true; clearInterval(timer) }
      }, [])
      // 登录态/弹窗开合变化时立即重拉 status,侧栏即时反映登录结果
      React.useEffect(function () {
        var stopped = false
        api('status').then(function (data) {
          if (!stopped) { st[1](data); tbStore.set({ loggedIn: Boolean(data.loggedIn), portalUrl: data.portalUrl }) }
        }).catch(function () {})
        return function () { stopped = true }
      }, [snap.loggedIn, snap.authOpen])
      var openPanel = function (mode, extra) {
        tbStore.set(Object.assign({ authOpen: true, authMode: mode || snap.authMode || 'login', anchor: null }, extra || {}))
      }
      // 找到宿主模型选择器触发按钮并点开(带重试:刚接入的 provider 需要等一拍渲染)
      var openModelSwitcher = function (tries) {
        var triggers = document.querySelectorAll('button[aria-haspopup="menu"]')
        for (var q = 0; q < triggers.length; q++) {
          var lb = triggers[q].getAttribute('aria-label') || ''
          if (/选择模型|Select model/.test(lb)) { triggers[q].click(); return }
        }
        if (tries > 0) window.setTimeout(function () { openModelSwitcher(tries - 1) }, 120)
      }
      var addModels = async function () {
        var d = data
        try {
          if (!d || !d.loggedIn) d = await api('status')
          if (!d || !d.loggedIn) { openPanel('login'); return }
          var models = await api('gateway-models', { accessKey: d.accessKey })
          var list = (models && models.models) || []
          await addProviderToModels(runtimeCtx, d.baseURL || d.portalUrl || 'https://bank.skillpie.cn', { accessKey: d.accessKey, list: list, protocol: models.protocol })
          flash[1]({ text: pageT('modelLinked').replace('{n}', String(list.length)), models: true })
          window.setTimeout(function () { flash[1](null) }, 3000)
          // 不等用户点「去切换」,直接弹模型菜单
          window.setTimeout(function () { openModelSwitcher(6) }, 120)
        } catch (err) {
          tbStore.set({ notify: { kind: 'error', title: String(err.message || err), detail: '' } })
        }
      }
      var data = st[0]
      var loggedIn = snap.loggedIn
      if (!runtimeCtx) return null
      var smallBtn = Object.assign({}, buttonStyle, { height: 24, padding: '0 8px', fontSize: 12 })
      // 弱化的文字链按钮:无框无底色,次级灰字,悬停才显主色
      var quietLinkStyle = quietLinkStyleShared
      return h('div', {
        ref: boxRef,
        // 整个长驻板块作为可点击区域:点击任意位置打开账户弹窗(共享等子按钮单独 stopPropagation)
        onClick: function () { openPanel('login') },
        style: {
          cursor: 'pointer',
          margin: '4px 10px 8px', display: 'flex', flexDirection: 'column', gap: 6, width: 'calc(100% - 20px)', boxSizing: 'border-box', alignSelf: 'stretch'
        },
      },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 4 } },
          h('span', {
            className: 'tb-wordmark',
            style: { fontFamily: "'Frizon','FrizonLocal',sans-serif", fontSize: 14, letterSpacing: 0.5, color: '#111111', position: 'relative', top: -1 },
          }, 'TOKENBANK'),
          loggedIn ? h('span', { style: { flex: 1 } }) : h('button', {
              type: 'button',
              style: { fontSize: 10, lineHeight: 1, padding: '3px 7px', borderRadius: 999, border: 'none', cursor: 'pointer', color: '#fff', background: '#ff4f1f', fontWeight: 600, letterSpacing: 0.3, marginLeft: 'auto' },
              onClick: function () { openPanel('login') },
            }, pageT('freeToken')),
          loggedIn ? h('span', { style: { fontSize: 13, fontWeight: 700, fontVariantNumeric: 'tabular-nums' } },
            data && data.account && typeof data.account.balance_nano_usd === 'number'
              ? '$' + (data.account.balance_nano_usd / 1e9).toFixed(2) : '—') : null),
        loggedIn && flash[0]
          ? h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary, #888)', textAlign: 'center' } }, flash[0].text)
          : null,
      )
    }

    /** 共享分组选项:portal-models 目录按 group_id 去重只取分组;目录为空降级 /groups。
     * 会员模型分组不接收用户共享,优先按服务端 member_model 判断（旧服务端才按名称兜底）。 */
    function fetchGroupOptions() {
      var isMemberModelGroup = function (group) {
        if (typeof group.member_model === 'boolean') return group.member_model
        return group.member_only === true
          || String(group.group_name == null ? '' : group.group_name).trim() === 'TokenBank'
      }
      var pick = function (id, label) { return { id: id, label: label } }
      return api('portal-models').then(function (res) {
        var catalog = (res && res.models) || []
        var seen = {}
        var list = []
        catalog.forEach(function (g) {
          if (!g || g.group_id == null || seen[g.group_id]) return
          seen[g.group_id] = true
          if (isMemberModelGroup(g)) return
          list.push(pick(g.group_id, String(g.group_name || ('分组 #' + g.group_id))))
        })
        if (!list.length) throw new Error('empty catalog')
        return list
      }).catch(function () {
        return api('groups').then(function (res) {
          return ((res && res.groups) || []).map(function (g) {
            return pick(g.id, String(g.name || ('分组 #' + g.id)))
          })
        })
      })
    }

    /** 原生分组选择菜单:锚点按钮下方弹出(设置页一键共享用,按钮是原生 DOM 不能走 React 状态)。 */
    function openGroupPicker(anchor, onPick) {
      if (anchor._tbGroupMenu && anchor._tbGroupMenu.parentElement) return
      var menu = document.createElement('div')
      menu.style.cssText = 'position:fixed;z-index:2200;min-width:150px;max-height:260px;overflow:auto;' +
        'background:var(--dsw-menu-surface-fill,#fff);color:var(--dsw-alias-label-primary,#111);' +
        'border:1px solid var(--dsw-alias-border-l1,#ddd);border-radius:8px;padding:4px;font-size:13px;' +
        'box-shadow:var(--dsw-elevation-prominent,0 8px 30px rgba(0,0,0,0.18));'
      var close = function () {
        anchor._tbGroupMenu = null
        if (menu.parentElement) menu.parentElement.removeChild(menu)
        document.removeEventListener('mousedown', onDoc, true)
        document.removeEventListener('keydown', onKey, true)
      }
      var onDoc = function (e) { if (!menu.contains(e.target) && e.target !== anchor) close() }
      var onKey = function (e) { if (e.key === 'Escape') close() }
      var add = function (label, id) {
        var b = document.createElement('button')
        b.type = 'button'
        b.textContent = label
        b.style.cssText = 'display:block;width:100%;text-align:left;border:none;background:transparent;cursor:pointer;padding:6px 10px;border-radius:6px;color:inherit;font-size:13px;white-space:nowrap;'
        b.addEventListener('mouseenter', function () { b.style.background = 'var(--dsw-alias-interactive-bg-subtle,#f0f0f0)' })
        b.addEventListener('mouseleave', function () { b.style.background = 'transparent' })
        b.addEventListener('click', function () { close(); if (id != null) onPick(id) })
        menu.appendChild(b)
      }
      var r = anchor.getBoundingClientRect()
      menu.style.left = Math.max(4, Math.round(r.left)) + 'px'
      menu.style.top = Math.round(r.bottom + 4) + 'px'
      anchor._tbGroupMenu = menu
      document.body.appendChild(menu)
      document.addEventListener('mousedown', onDoc, true)
      document.addEventListener('keydown', onKey, true)
      add('…', null) // 占位,列表到位后重建
      fetchGroupOptions().then(function (list) {
        if (!menu.parentElement) return
        while (menu.firstChild) menu.removeChild(menu.firstChild)
        if (!list.length) { add(pageT('depositGroup') + ': -', null); return }
        list.forEach(function (o) { add(o.label, o.id) })
      }).catch(function () {
        if (!menu.parentElement) return
        while (menu.firstChild) menu.removeChild(menu.firstChild)
        add(pageT('depositGroup') + ': -', null)
      })
    }

    /** 数量缩写:≥1亿→N亿(不足10保留1位小数),≥1万→N万,其余千分位(口径与门户总览页一致)。 */
    function tbCountText(n) {
      n = Number(n) || 0
      if (n >= 1e8) {
        var yi = n / 1e8
        return (yi >= 10 ? Math.round(yi) : Math.round(yi * 10) / 10) + '亿'
      }
      if (n >= 1e4) return Math.round(n / 1e4) + '万'
      return n.toLocaleString('en-US')
    }

    /** 全局共享弹窗:用户粘贴 API Key 共享(设置页「一键共享」不受影响)。 */
    function DepositOverlay() {
      var snap = useTbStore()
      var options = React.useState([]) // [{id, label}] 分组选择项(group_id 去重)
      var groupId = React.useState('')
      var keys = React.useState('')
      var busy = React.useState(false)
      var err = React.useState('')
      var stats = React.useState(null) // 顶部三卡片 {balanceNano, earnedNano, depositCount, platformCount, tokenText}
      React.useEffect(function () {
        if (!snap.depositOpen) return
        keys[1](''); err[1](''); busy[1](false)
        fetchGroupOptions().then(function (list) {
          options[1](list)
          if (list.length) groupId[1](String(list[0].id))
        }).catch(function () {})
        // 三卡片数据源:status(余额/共享收益/个人+平台共享数)+ wordcoin-market(≈Token 换算价)
        api('status').then(function (s) {
          if (!s || !s.loggedIn) return
          var acc = s.account || {}
          var next = {
            balanceNano: Number(acc.balance_nano_usd) || 0,
            earnedNano: Number(acc.total_earned_nano_usd) || 0,
            depositCount: Number(s.depositCount) || 0,
            platformCount: Number(s.platformCredentialCount) || 0,
            rateMicros: Number(s.depositRateMicros) || 0,
            tokenText: '',
          }
          stats[1](next)
          api('wordcoin-market').then(function (m) {
            var market = m && m.market
            if (!market) return
            // 门户口径:优先公式均价,退回现价;$/MT ÷1e3 → nanoUSD/token
            var nanoPerToken = Number(market.price_formula_avg_nano_usd) > 0
              ? Number(market.price_formula_avg_nano_usd)
              : Number(market.price_nano_usd_per_wc) / 1e3
            if (!(nanoPerToken > 0)) return
            stats[1](Object.assign({}, next, { tokenText: tbCountText(Math.round(next.balanceNano / nanoPerToken)) }))
          }).catch(function () {})
        }).catch(function () {})
      }, [snap.depositOpen])
      if (!snap.depositOpen || !runtimeCtx) return null
      var close = function () { tbStore.set({ depositOpen: false }) }
      var submit = async function () {
        var one = keys[0].trim()
        if (!one) { err[1](pageT('keyRequired')); return }
        if (!groupId[0]) { err[1](pageT('groupRequired')); return }
        var list = [one]
        busy[1](true); err[1]('')
        try {
          await api('deposits-add', { groupId: Number(groupId[0]), keys: list })
          busy[1](false)
          tbStore.set({ depositOpen: false, notify: { kind: 'success', title: pageT('depositDone'), detail: '' } })
        } catch (e) {
          busy[1](false)
          var msg = String(e.message || e)
          err[1](/validation|no_group_matched/i.test(msg) ? pageT('depositRejected') : msg)
        }
      }
      var inputStyle = {
        width: '100%', boxSizing: 'border-box', padding: '7px 9px', fontSize: 13,
        borderRadius: 8, border: '1px solid var(--dsw-alias-border-l1)',
        background: 'var(--dsw-alias-bg-layer-1, #f7f7f8)', color: 'inherit',
      }
      // 顶部三卡片(照门户总览页,无按钮):账户余额 / 共享收益 / 共享凭证
      var statCard = function (label, value, hint) {
        return h('div', {
          key: label, style: {
            minWidth: 0, border: '1px solid var(--dsw-alias-border-l1)',
            borderRadius: 10, background: 'var(--dsw-alias-bg-layer-1)', padding: '10px 12px',
          },
        },
          h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary, #888)' } }, label),
          h('div', { style: { fontSize: 16, fontWeight: 700, marginTop: 4, lineHeight: 1.3, whiteSpace: 'nowrap' } }, value),
          hint ? h('div', { style: { fontSize: 11, lineHeight: 1.5, color: 'var(--dsw-alias-label-secondary, #888)', marginTop: 4 } }, hint) : null)
      }
      var st = stats[0]
      // (1+共享利率)乘数:deposit_rate_micros 按门户口径 −1e6 为利率百分点(1050590→5.059%→×1.05059)
      var earnedHint = st && st.rateMicros > 1e6
        ? pageT('depositStatEarnedHintRate').replace('{rate}', (st.rateMicros / 1e6).toFixed(5).replace(/\.?0+$/, ''))
        : pageT('depositStatEarnedHint')
      return h('div', { style: { position: 'fixed', inset: 0, zIndex: 2100 } },
        h('div', { style: { position: 'fixed', inset: 0, zIndex: -1, background: 'rgba(0,0,0,0.35)' }, onClick: close }),
        h('div', {
          style: {
            position: 'fixed', left: '50%', top: '50%', transform: 'translate(-50%, -50%)',
            width: 640, maxWidth: 'calc(100vw - 24px)', maxHeight: '80vh', overflow: 'auto',
            background: 'var(--dsw-menu-surface-fill)', backdropFilter: 'var(--dsw-menu-backdrop-filter)',
            WebkitBackdropFilter: 'var(--dsw-menu-backdrop-filter)',
            color: 'var(--dsw-alias-label-primary)',
            borderRadius: 'var(--dsw-radius-md, 10px)', padding: 16,
            border: '1px solid var(--dsw-alias-border-l1)',
            boxShadow: 'var(--dsw-elevation-prominent)',
          },
        },
          h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 } },
            h('span', { style: { fontWeight: 700, fontSize: 14 } }, pageT('depositTitle')),
            h('button', { type: 'button', style: { border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 16, lineHeight: 1, color: 'var(--dsw-alias-label-secondary, #888)', padding: 2 }, onClick: close }, '✕')),
          st ? h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 10 } },
            statCard(pageT('depositStatBalance'), '$' + (st.balanceNano / 1e9).toFixed(6),
              st.tokenText ? '≈ ' + st.tokenText + ' Token' : ''),
            statCard(pageT('depositStatEarned'), '$' + (st.earnedNano / 1e9).toFixed(6), earnedHint),
            statCard(pageT('depositStatKeys'), st.depositCount + ' / ' + st.platformCount, pageT('depositStatKeysHint')),
          ) : null,
          // 表单行与三卡片同网格:select 占第 1 列(与账户余额卡等宽),input 占 2–3 列
          h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 } },
            h('select', {
              value: groupId[0], onChange: function (e) { groupId[1](e.target.value) },
              'aria-label': pageT('depositGroup'),
              style: Object.assign({}, inputStyle, { gridColumn: '1 / 2', minWidth: 0, paddingRight: 4 }),
            },
              options[0].map(function (o, i) { return h('option', { value: String(o.id), key: o.label + '#' + i }, o.label) })),
            h('input', {
              type: 'text', placeholder: pageT('depositPlaceholder'),
              value: keys[0], onChange: function (e) { keys[1](e.target.value) },
              style: Object.assign({}, inputStyle, { gridColumn: '2 / 4', minWidth: 0, fontFamily: 'monospace' }),
            })),
          err[0] ? h('div', { style: { fontSize: 12, color: '#d54941', marginTop: 6 } }, err[0]) : null,
          h('button', {
            type: 'button', disabled: busy[0],
            style: Object.assign({}, primaryButtonStyle, { justifyContent: 'center', width: '100%', marginTop: 10 }),
            onClick: submit,
          }, busy[0] ? '…' : pageT('depositSubmitNow')),
          h('div', { style: { fontSize: 12, lineHeight: 1.7, color: 'var(--dsw-alias-label-secondary, #888)', marginTop: 10 } },
            h('div', null, pageT('depositIntro')),
            h('div', null, pageT('depositIntro1')),
            h('div', null, pageT('depositIntro2')),
            h('div', null, pageT('depositIntro3')),
            h('div', null, pageT('depositIntro4')),
            h('div', { style: { marginBottom: 6 } }, pageT('depositIntro5')),
            h('div', { style: { textAlign: 'right' } },
              h('a', { href: (snap.portalUrl || 'https://bank.skillpie.cn') + '/', target: '_blank', rel: 'noreferrer', style: { color: '#ff4f1f', textDecoration: 'none', fontWeight: 600 } }, pageT('learnMore')))),
        ),
      )
    }

    /* ── 百万词元(TM)交易弹窗(参考 token-bank PortalWordCoinView) ────────── */

    // 美元金额体系（与官网 PortalWordCoinView 同口径）：买入按 $ 金额，
    // 金额 × 当前价 = 获得 MT；卖出按 MT 数量、扣后端实收费率。
    var TRADE_SELL_FEE_MICROS = 20000  // 卖出手续费兜底估算（2%），实际以后端 fee_micros 为准
    var TRADE_UNIT = 'MT'              // 展示单位（百万词元）
    var MIN_SELL_NANO_WC = 1e6         // 后端 MinSellNanoWC
    // 展示换算常数:1 MT = tradeWcPerMt 个 WC(后端 /wordcoin/market 的 wc_per_mt,默认 40 =
    // 开盘校准基准 $0.04/MT ÷ $0.001/WC)。对外统一 MT/$ = quote ÷ (wcPerMt×1e6),数值越大词元越便宜;
    // MT 数量 = nanoWC ÷ (wcPerMt×1e9)。内部价格空间仍是「词元价值」v = 1e12 ÷ quote(与官网走势图同口径)。
    var tradeWcPerMt = 40
    var TRADE_PRICE_UNIT = 'MT/$'
    var TRADE_CHART_CANDLES = 48       // K线固定最近 4 小时 = 48 根 5 分钟蜡烛(240 根 1 分钟桶)
    // 活性抖动:让报价看起来"有人在做市"。锚定最后一根蜡烛收盘价,
    // 每 1~10s 在 ±1.5% 内均匀随机移动,并夹进最近 5 根蜡烛的 hi/lo 区间;
    // 真实行情(60s 轮询)到达后归零回锚。仅作用于展示价,成交仍用真实 quote。
    var TRADE_JITTER_MIN_DELAY_MS = 1000
    var TRADE_JITTER_MAX_DELAY_MS = 10000
    var TRADE_JITTER_MAX_BAND = 0.015
    // 定点口径:1 MT = 1e9 nanoWC、1 USD = 1e9 nanoUSD;quote_micros = 词元/美元 ×1e6,
    // 内部价 v = 1e12 ÷ quote_micros(正值,数值越大=词元越值钱;展示时经 fmtMtPerUsd 换算为 MT/$)。
    function tradeFmt(n, d) { return (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }) }
    function tradeMt(nanoWc) { return tradeFmt((Number(nanoWc) || 0) / (tradeWcPerMt * 1e9), 2) }
    /** 词元价值空间 v(1e12÷quote) → MT/$ 数值。 */
    function tradeMtPerUsd(v) { return v > 0 ? 1e6 / (v * tradeWcPerMt) : 0 }
    /** 词元价值空间 v → MT/$ 文本(2 位小数)。 */
    function fmtMtPerUsd(v) { return v != null && v > 0 ? tradeFmt(tradeMtPerUsd(v), 2) : '—' }
    function tradeUsd(nanoUsd, d) { return '$' + tradeFmt((Number(nanoUsd) || 0) / 1e9, d == null ? 2 : d) }
    /** 盈亏榜金额：正 +$x.xx / 负 −$x.xx / 0 $0.00；正红负绿与账户页一致。 */
    function tradeSignedUsd(nanoUsd) {
      var v = Number(nanoUsd) || 0
      var sign = v > 0 ? '+' : v < 0 ? '−' : ''
      return sign + tradeUsd(Math.abs(v))
    }
    function tradePnlColor(nanoUsd) {
      var v = Number(nanoUsd) || 0
      return v > 0 ? '#d03050' : v < 0 ? '#22a04a' : 'var(--dsw-alias-label-secondary, #888)'
    }
    /** nanoUSD → 6 位小数美元（手续费/盈亏列用，与官网 formatNanoUSD6 一致）。 */
    function tradeUsd6(nanoUsd) {
      var v = (Number(nanoUsd) || 0) / 1e9
      var sign = v < 0 ? '-' : ''
      return sign + '$' + tradeFmt(Math.abs(v), 6)
    }
    /** 报价定点 → 内部「词元价值」数值（1e12 ÷ quote_micros），quote<=0 返回 null。 */
    function tradePx(quoteMicros) {
      var q = Number(quoteMicros) || 0
      return q > 0 ? 1e12 / q : null
    }
    /** nanoUSD/WC 定点 → 内部「词元价值」数值（÷1e3）。 */
    function tradeAvgPx(nanoUsdPerWc) {
      var v = Number(nanoUsdPerWc) || 0
      return v > 0 ? v / 1e3 : null
    }
    function tradeHhmm(ms) { var dt = new Date(Number(ms) || 0); return ('0' + dt.getHours()).slice(-2) + ':' + ('0' + dt.getMinutes()).slice(-2) }

    /** 1 分钟快照 → 5 分钟蜡烛 + 6/12/48 根一组均线(close 均值,画组内中位序号)。 */
    function buildTradeChart(market) {
      var hist = (market && Array.isArray(market.history) ? market.history : []).filter(function (p) { return p && Number(p.quote_micros) > 0 })
      if (!hist.length) return null
      var groups = {}
      for (var i = 0; i < hist.length; i++) {
        var p = hist[i]
        var key = Math.floor(p.bucket_start_ms / 300000)
        var price = 1e12 / Number(p.quote_micros)
        var g = groups[key]
        if (!g) groups[key] = { t: p.bucket_start_ms, o: price, c: price, minQ: Number(p.quote_micros), maxQ: Number(p.quote_micros) }
        else {
          g.c = price
          if (Number(p.quote_micros) < g.minQ) g.minQ = Number(p.quote_micros)
          if (Number(p.quote_micros) > g.maxQ) g.maxQ = Number(p.quote_micros)
        }
      }
      var candles = Object.keys(groups).sort(function (a, b) { return Number(a) - Number(b) }).map(function (k) {
        var g = groups[k]
        return { t: g.t, o: g.o, c: g.c, hi: 1e12 / g.minQ, lo: 1e12 / g.maxQ }
      })
      var vis = candles.slice(-TRADE_CHART_CANDLES)
      function maPoints(win) {
        var pts = []
        for (var s = 0; s + win <= vis.length; s += win) {
          var sum = 0
          for (var j = 0; j < win; j++) sum += vis[s + j].c
          pts.push({ x: s + Math.floor((win - 1) / 2), v: sum / win })
        }
        // 首尾预测性延长:沿端点两侧线段的斜率外推到窗口两端(非平延)
        if (pts.length >= 2) {
          var head = pts[0], head2 = pts[1]
          var slopeL = (head.v - head2.v) / (head.x - head2.x)
          var tail = pts[pts.length - 1], tail2 = pts[pts.length - 2]
          var slopeR = (tail.v - tail2.v) / (tail.x - tail2.x)
          pts = [{ x: 0, v: head.v + slopeL * (0 - head.x) }].concat(
            pts,
            [{ x: vis.length - 1, v: tail.v + slopeR * (vis.length - 1 - tail.x) }])
        }
        return pts
      }
      return {
        candles: vis,
        mas: [
          { pts: maPoints(6), color: '#3b82f6' },
          { pts: maPoints(12), color: '#a855f7' },
        ],
      }
    }

    /** SVG K线:红涨绿跌 + 均线 + 当前价虚线(右端标签)。 */
    function TradeChart(props) {
      var chart = props.chart
      var cur = props.cur
      var avgBuy = props.avgBuy
      // 画布按容器实际像素量出来:图表铺满容器(上下不留空),文字按真实像素显示、不随 viewBox 缩放。
      // 拿不到尺寸时(浏览器外的单测桩、首帧)退回固定画布 1000×250 等比缩放。hooks 必须在提前 return 之前调用。
      var svgRef = React.useRef(null)
      var sizeSt = React.useState(null)
      React.useEffect(function () {
        var el = svgRef.current
        if (!el || typeof ResizeObserver !== 'function') return
        var ro = new ResizeObserver(function (entries) {
          var rect = entries[0] && entries[0].contentRect
          if (!rect) return
          var next = rect.width > 0 && rect.height > 0 ? { w: Math.round(rect.width), h: Math.round(rect.height) } : null
          sizeSt[1](function (prev) { return prev && next && prev.w === next.w && prev.h === next.h ? prev : next })
        })
        ro.observe(el)
        return function () { ro.disconnect() }
      }, [])
      if (!chart || !chart.candles.length) return null
      var candles = chart.candles
      var size = sizeSt[0]
      var W = size ? size.w : 1000, H = size ? size.h : 250, padL = 72, padR = 92, padT = 6, padB = 22 // 字号统一 +2(m02111),左右下留白随之放宽
      var lo = Infinity, hi = -Infinity
      for (var i = 0; i < candles.length; i++) {
        if (candles[i].lo < lo) lo = candles[i].lo
        if (candles[i].hi > hi) hi = candles[i].hi
      }
      if (cur != null && cur > 0) { if (cur < lo) lo = cur; if (cur > hi) hi = cur }
      if (avgBuy != null && avgBuy > 0) { if (avgBuy < lo) lo = avgBuy; if (avgBuy > hi) hi = avgBuy }
      // 4 小时窗口均价(收盘均值)灰线
      var avg = 0
      for (var ai = 0; ai < candles.length; ai++) avg += candles[ai].c
      avg = candles.length ? avg / candles.length : 0
      if (avg > 0) { if (avg < lo) lo = avg; if (avg > hi) hi = avg }
      if (!(hi > lo)) { hi = lo + 1; lo = lo - 1 }
      var span = (hi - lo) * 0.03 // 上下只留 3% 余量:走势尽量占满图表高度(用户要求用足上下空间,m02091)
      lo -= span; hi += span
      var plotW = W - padL - padR, plotH = H - padT - padB
      var y = function (v) { return padT + (hi - v) / (hi - lo) * plotH }
      var step = plotW / candles.length
      var x = function (i) { return padL + (i + 0.5) * step }
      var bodyW = Math.max(2, step * 0.55)
      var parts = []
      // y 轴刻度(4 条)
      var ticks = 4
      for (var ti = 0; ti <= ticks; ti++) {
        var v = lo + (hi - lo) * ti / ticks
        var ty = y(v)
        parts.push(h('line', { key: 'gl' + ti, x1: padL, x2: W - padR, y1: ty, y2: ty, stroke: 'var(--dsw-alias-border-l1, #e5e7eb)', 'stroke-width': 1 }))
        parts.push(h('text', { key: 'yl' + ti, x: padL - 6, y: ty + 4, 'text-anchor': 'end', 'font-size': 17, fill: 'var(--dsw-alias-label-secondary, #888)' }, fmtMtPerUsd(v)))
      }
      // 蜡烛:红涨绿跌
      for (var ci = 0; ci < candles.length; ci++) {
        var cd = candles[ci]
        // 与官网口径统一:close 相对上一根收盘涨红跌绿,平盘灰(首根按自身 open 比)
        var prevC = ci > 0 ? candles[ci - 1].c : cd.o
        var up = cd.c > prevC
        var color = cd.c === prevC ? '#9ca3af' : up ? '#d03050' : '#22a04a'
        var cx = x(ci)
        parts.push(h('line', { key: 'wl' + ci, x1: cx, x2: cx, y1: y(cd.hi), y2: y(cd.lo), stroke: color, 'stroke-width': 1.2 }))
        var yTop = y(Math.max(cd.o, cd.c)), yBot = y(Math.min(cd.o, cd.c))
        parts.push(h('rect', {
          key: 'cb' + ci, x: cx - bodyW / 2, y: yTop, width: bodyW,
          height: Math.max(1.5, yBot - yTop), fill: color,
        }))
      }
      // 均线折线
      chart.mas.forEach(function (ma, mi) {
        if (!ma.pts.length) return
        var px = ma.pts.map(function (pt) { return x(pt.x) })
        var py = ma.pts.map(function (pt) { return y(pt.v) })
        var d = 'M' + px[0].toFixed(1) + ' ' + py[0].toFixed(1)
        for (var si = 0; si < px.length - 1; si++) {
          var p0 = si > 0 ? si - 1 : 0, p3 = si + 2 < px.length ? si + 2 : si + 1
          var c1x = px[si] + (px[p3] - px[p0]) / 6, c1y = py[si] + (py[p3] - py[p0]) / 6
          var c2x = px[si + 1] - (px[p3] - px[p0]) / 6, c2y = py[si + 1] - (py[p3] - py[p0]) / 6
          d += ' C' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ' ' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ' ' + px[si + 1].toFixed(1) + ' ' + py[si + 1].toFixed(1)
        }
        parts.push(h('path', { key: 'ma' + mi, d: d, fill: 'none', stroke: ma.color, 'stroke-width': 1.6 }))
      })
      // 当前价横线 + 右端标签
      if (cur != null && cur > 0) {
        var cy = y(cur)
        parts.push(h('line', { key: 'curl', x1: padL, x2: W - padR + 4, y1: cy, y2: cy, stroke: '#ff4f1f', 'stroke-width': 1.2, 'stroke-dasharray': '5 4' }))
        parts.push(h('text', { key: 'curt', x: W - padR + 8, y: cy + 4, 'font-size': 17, fill: '#ff4f1f' }, fmtMtPerUsd(cur)))
      }
      // 买入价线(蓝)
      if (avgBuy != null && avgBuy > 0) {
        var by = y(avgBuy)
        parts.push(h('line', { key: 'buyline', x1: padL, x2: W - padR, y1: by, y2: by, stroke: '#3b82f6', 'stroke-width': 1, 'stroke-dasharray': '6 4' }))
        parts.push(h('text', { key: 'buylinet', x: padL + 4, y: by + 14, 'font-size': 15, fill: '#3b82f6' }, pageT('buyPriceLine') + ' ' + fmtMtPerUsd(avgBuy)))
      }
      // 均价中线(灰)
      if (avg > 0) {
        var ay = y(avg)
        parts.push(h('line', { key: 'avgl', x1: padL, x2: W - padR, y1: ay, y2: ay, stroke: 'var(--dsw-alias-label-secondary, #9ca3af)', 'stroke-width': 1, 'stroke-dasharray': '2 3' }))
        parts.push(h('text', { key: 'avgt', x: padL + 4, y: ay - 4, 'font-size': 15, fill: 'var(--dsw-alias-label-secondary, #9ca3af)' }, pageT('avgLine') + ' ' + fmtMtPerUsd(avg)))
      }
      // x 轴整点刻度(每小时一根,参考官网;刻度自轴线向上突出)
      var seenHours = {}
      parts.push(h('line', { key: 'xaxis', x1: padL, x2: W - padR, y1: H - padB, y2: H - padB, stroke: 'var(--dsw-alias-border-l1, #d1d5db)', 'stroke-width': 1 }))
      for (var xi = 0; xi < candles.length; xi++) {
        var dt = new Date(candles[xi].t)
        if (dt.getMinutes() >= 5) continue
        var hh = ('0' + dt.getHours()).slice(-2) + ':00'
        if (seenHours[hh]) continue
        seenHours[hh] = true
        parts.push(h('line', { key: 'xt' + xi, x1: x(xi), x2: x(xi), y1: H - padB, y2: H - padB - 7, stroke: 'var(--dsw-alias-border-l2, #9ca3af)', 'stroke-width': 1.5 }))
        parts.push(h('text', { key: 'xl' + xi, x: x(xi), y: H - 8, 'text-anchor': 'middle', 'font-size': 17, fill: 'var(--dsw-alias-label-secondary, #888)' }, hh))
      }
      // height: 100%:父级有确定高度时图表撑满父级(等比缩放,留白居中);父级高度自适应时按 viewBox 宽高比回落
      // svg 绝对定位铺满外层容器:弹窗高度是「由内容撑开」的,普通 height:100% 在这条链上解析不出来,
      // 容器被拉伸变高时 svg 仍按固有比例只占上半截,下半截空着(看起来像图表下内边距很大,m02102)
      return h('svg', { ref: svgRef, viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'xMidYMid meet', style: { position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' } }, parts)
    }

    function TradeSubModal(props) {
      return h('div', { style: { position: 'fixed', inset: 0, zIndex: 2210 } },
        h('div', { style: { position: 'fixed', inset: 0, zIndex: -1, background: 'rgba(0,0,0,0.35)' }, onClick: props.onClose }),
        h('div', {
          className: 'tb-trade-sheet',
          style: {
            position: 'fixed', left: '50%', top: '50%', transform: 'translate(-50%, -50%)',
            width: props.width || 360, maxWidth: 'calc(100vw - 24px)', maxHeight: '78vh', overflow: 'auto',
            background: 'var(--dsw-menu-surface-fill)', backdropFilter: 'var(--dsw-menu-backdrop-filter)',
            WebkitBackdropFilter: 'var(--dsw-menu-backdrop-filter)',
            color: 'var(--dsw-alias-label-primary)',
            borderRadius: 'var(--dsw-radius-md, 10px)', padding: 16,
            border: '1px solid var(--dsw-alias-border-l1)',
            boxShadow: 'var(--dsw-elevation-prominent)',
          },
        },
          h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 } },
            h('span', { style: { fontWeight: 700, fontSize: 14 } }, props.title),
            h('button', { type: 'button', style: { border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 16, lineHeight: 1, color: 'var(--dsw-alias-label-secondary, #888)', padding: 2 }, onClick: props.onClose }, '✕')),
          props.children,
        ),
      )
    }

    /** 交易拒绝原因映射:门户 403 返回 `data.reason`,直接取 e.message 只会得到
     *  "Access is forbidden"。按 reason 翻译成具体原因,未识别回退服务端原文。 */
    function tradeErrorMessage(e) {
      var data = e && e.data || {}
      var reason = typeof data.reason === 'string' ? data.reason : ''
      var quoteMicros = Number(data.quote_micros) || 0
      var minQ = Number(data.min_quote_micros) || 0
      var maxQ = Number(data.max_quote_micros) || 0
      var fmtPx = function (q) { return q > 0 ? tradeFmt(q / (tradeWcPerMt * 1e6), 2) : '—' }
      switch (reason) {
        case 'price_band_breaker': {
          // micros 侧 [minQ, maxQ] 在 MT/$ 侧是 [minQ/(wcPerMt×1e6), maxQ/(wcPerMt×1e6)]。
          var band = fmtPx(minQ) + '–' + fmtPx(maxQ) + ' ' + TRADE_PRICE_UNIT
          var quote = fmtPx(quoteMicros)
          // quote 高于上界 ⇒ 词元比允许的最便宜还便宜 ⇒ MT/$ 冲破上沿。
          if (quoteMicros > maxQ) return pageT('sellBandBelow').replace('{quote}', quote).replace('{band}', band)
          if (quoteMicros < minQ) return pageT('sellBandAbove').replace('{quote}', quote).replace('{band}', band)
          return String(e && e.message || e)
        }
        case 'platform_premium_breaker': return pageT('platformPremiumBreaker')
        case 'no_market_snapshot': return pageT('sellNoSnapshot')
        case 'proceeds_round_to_zero': return pageT('proceedsTooSmall')
        case 'insufficient_wc_balance': return pageT('sellMax').replace('{max}', tradeMt(Number(data.balance_nano_wc) || 0))
        case 'insufficient_usd_balance': return pageT('insufficientUsd')
        case 'trading_disabled': return pageT('tradingDisabledDetail')
        case 'buy_disabled': return pageT('buyClosedDetail')
        case 'calibrating': return pageT('tradingCalibrating')
        default: return String(e && e.message || e)
      }
    }

    /** 买入:按美元金额市价买入,获得词元 = 金额 × 当前价(MT)。支持 25%/50%/75%/最大 快捷。 */
    function TradeBuyPanel(props) {
      var market = props.market, account = props.account
      var amountText = React.useState('')
      var busy = React.useState(false)
      var err = React.useState('')
      var quote = market ? Number(market.quote_micros) || 0 : 0
      var price = tradePx(quote) // 内部词元价值空间
      var usdBalance = Number(props.usdBalance) || 0
      var maxBuy = account && account.limits && Number(account.limits.max_buy_nano_usd) || Infinity
      // 缺省 true 兼容尚未返回 buy_open 的旧后端；新后端 false 时仅关闭买入。
      var buyOpen = !(account && account.limits && account.limits.buy_open === false)
      var MIN_BUY = 1e7 // $0.01，与后端 MinBuyNanoUSD 一致
      var budget = Math.min(isFinite(maxBuy) ? maxBuy : Infinity, usdBalance > 0 ? usdBalance : Infinity)
      if (!isFinite(budget)) budget = 0
      var amountNano = Math.round((Number(amountText[0]) || 0) * 1e9)
      var gainMt = amountNano > 0 && quote > 0 ? Math.floor((amountNano * quote * 1000) / 1e9) : null
      var buyErr = ''
      if (amountText[0].trim() !== '') {
        if (!(amountNano > 0)) buyErr = pageT('lotInvalid')
        else if (amountNano > budget) buyErr = pageT('buyCap').replace('{max}', tradeUsd(budget))
        else if (amountNano < MIN_BUY) buyErr = pageT('buyMin').replace('{min}', tradeUsd(MIN_BUY))
      }
      var setPct = function (pct) {
        var step = 1e7 // 取整到分
        var b = Math.floor(budget / step) * step
        var v = Math.floor((b * pct) / 100 / step) * step
        if (v >= MIN_BUY) amountText[1]((v / 1e9).toFixed(2))
      }
      var submit = async function () {
        if (!buyOpen) { err[1](pageT('buyClosedDetail')); return }
        if (!(amountNano >= MIN_BUY) || buyErr !== '') { err[1](buyErr || pageT('lotInvalid')); return }
        busy[1](true); err[1]('')
        try {
          await api('wordcoin-buy', { amount_nano_usd: amountNano })
          busy[1](false)
          tbStore.set({ notify: { kind: 'success', title: pageT('buyDone'), detail: '' } })
          props.onDone()
        } catch (e) {
          busy[1](false)
          tbStore.set({ notify: { kind: 'error', title: pageT('buyFail'), detail: tradeErrorMessage(e) } })
        }
      }
      return h(TradeSubModal, { title: pageT('trade') + ' · ' + pageT('buySubmit'), onClose: props.onClose },
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
          h('div', { style: { fontSize: 13 } }, price != null ? pageT('nowPrice') + ' ' + fmtMtPerUsd(price) + ' ' + TRADE_PRICE_UNIT : '—'),
          budget >= MIN_BUY ? h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary, #888)' } }, pageT('maxBuyLots').replace('{n}', tradeUsd(budget))) : null,
          h('div', { style: { fontSize: 13, fontWeight: 600 } }, pageT('lotLabel')),
          h('input', {
            type: 'number', min: 0.01, step: 0.01, value: amountText[0],
            onChange: function (e) { amountText[1](e.target.value) },
            style: inputStyle,
          }),
          h('div', { style: { display: 'flex', gap: 6 } },
            [25, 50, 75].map(function (n) {
              return h('button', {
                key: n, type: 'button', style: Object.assign({}, buttonStyle, { flex: 1, justifyContent: 'center', fontSize: 12, height: 26 }),
                onClick: function () { setPct(n) },
              }, n + '%')
            }),
            h('button', {
              type: 'button', disabled: !(budget >= MIN_BUY),
              style: Object.assign({}, buttonStyle, { flex: 1, justifyContent: 'center', fontSize: 12, height: 26, opacity: budget >= MIN_BUY ? 1 : 0.5 }),
              onClick: function () { setPct(100) },
            }, pageT('quickMax')),
          ),
          amountNano > 0 ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--dsw-alias-label-secondary, #888)' } },
            h('div', { style: { display: 'flex', justifyContent: 'space-between' } },
              h('span', null, pageT('totalAmount')), h('span', { style: { fontVariantNumeric: 'tabular-nums' } }, tradeUsd(amountNano))),
            h('div', { style: { display: 'flex', justifyContent: 'space-between', color: 'var(--dsw-alias-label-primary, #333)', fontWeight: 700 } },
              h('span', null, pageT('gainTokens')), h('span', { style: { fontVariantNumeric: 'tabular-nums' } }, gainMt != null ? tradeMt(gainMt) + ' ' + TRADE_UNIT : '—'))) : null,
          (buyErr !== '' || err[0]) ? h('div', { style: errorStyle }, buyErr !== '' ? buyErr : err[0]) : null,
          h('button', {
            type: 'button', disabled: busy[0] || !(amountNano >= MIN_BUY) || buyErr !== '',
            style: Object.assign({}, primaryButtonStyle, { justifyContent: 'center', width: '100%' }),
            onClick: submit,
          }, busy[0] ? '…' : pageT('buySubmit')),
        ),
      )
    }

    /** 卖出:按 MT 数量市价卖出,手续费率取后端 fee_micros(无则兜底 2%)。 */
    function TradeSellPanel(props) {
      var market = props.market, account = props.account
      var amountText = React.useState('')
      var busy = React.useState(false)
      var err = React.useState('')
      var quote = market ? Number(market.quote_micros) || 0 : 0
      var price = account && Number(account.price_nano_usd_per_wc) > 0
        ? Number(account.price_nano_usd_per_wc)
        : (quote > 0 ? Math.floor(1e15 / quote) : 0)
      var priceText = tradePx(quote)
      var feeMicros = account && account.limits && Number(account.limits.sell_fee_micros) > 0
        ? Number(account.limits.sell_fee_micros) : TRADE_SELL_FEE_MICROS
      var balanceWc = account ? Number(account.balance_nano_wc) || 0 : 0
      var amount = Math.round((Number(String(amountText[0]).trim()) || 0) * tradeWcPerMt * 1e9)
      // 提示按 2 位小数展示，容差 0.01 MT(= 0.01 × wcPerMt × 1e9 nanoWC)；成交时钳到真实余额。
      // 余额 17.3755 MT 展示为 17.38，用户照着输入不能被判超卖。
      var over = amount - balanceWc
      var sellError = amount > 0 && amount < MIN_SELL_NANO_WC ? pageT('sellMin')
        : over > 0.01 * tradeWcPerMt * 1e9 ? pageT('sellMax').replace('{max}', tradeMt(balanceWc))
        : ''
      var sellAmount = Math.min(amount, balanceWc)
      // 「全部」按 2 位小数回填可能向下舍入(余额 17.3749 → 17.37)，少卖零头会留下
      // 展示为 0.00 MT 的尘埃持仓，成本均价因此不归零。输入落在余额的半个显示单位
      // (0.005 MT)以内即视为清仓，按真实余额全额卖出。
      var halfUnit = 0.005 * tradeWcPerMt * 1e9
      if (balanceWc - sellAmount >= 0 && balanceWc - sellAmount <= halfUnit) sellAmount = balanceWc
      var gross = sellAmount > 0 && price > 0 ? Math.floor(sellAmount * price / 1e9) : 0
      var fee = gross > 0 ? Math.floor(gross * feeMicros / 1e6) : 0
      var net = gross - fee
      var submit = async function () {
        if (sellError) { err[1](sellError); return }
        if (!(sellAmount >= MIN_SELL_NANO_WC)) { err[1](pageT('sellMin')); return }
        busy[1](true); err[1]('')
        try {
          await api('wordcoin-sell', { amountNanoWC: sellAmount })
          busy[1](false)
          tbStore.set({ notify: { kind: 'success', title: pageT('sellDone'), detail: '' } })
          props.onDone()
        } catch (e) {
          busy[1](false)
          tbStore.set({ notify: { kind: 'error', title: pageT('sellFail'), detail: tradeErrorMessage(e) } })
        }
      }
      var fill = function (percent) {
        var v = percent >= 100 ? balanceWc / (tradeWcPerMt * 1e9) : balanceWc / (tradeWcPerMt * 1e9) * percent / 100
        amountText[1](v.toFixed(2))
      }
      return h(TradeSubModal, { title: pageT('trade') + ' · ' + pageT('sellSubmit'), onClose: props.onClose },
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
          h('div', { style: { fontSize: 13 } }, priceText != null ? pageT('nowPrice') + ' ' + fmtMtPerUsd(priceText) + ' ' + TRADE_PRICE_UNIT : '—'),
          h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary, #888)' } },
            pageT('sellAmountHint').replace('{max}', tradeMt(balanceWc))),
          h('div', { style: { fontSize: 13, fontWeight: 600 } }, pageT('sellLabel')),
          h('input', {
            type: 'text', inputMode: 'decimal', placeholder: pageT('sellPlaceholder'),
            value: amountText[0],
            onChange: function (e) { amountText[1](e.target.value) },
            style: inputStyle,
          }),
          h('div', { style: { display: 'flex', gap: 6 } },
            [25, 50, 75].map(function (pct) {
              return h('button', {
                key: pct, type: 'button', style: Object.assign({}, buttonStyle, { flex: 1, justifyContent: 'center', fontSize: 12, height: 26 }),
                onClick: function () { fill(pct) },
              }, pct + '%')
            }),
            h('button', {
              type: 'button', disabled: !(balanceWc > 0),
              style: Object.assign({}, buttonStyle, { flex: 1, justifyContent: 'center', fontSize: 12, height: 26, opacity: balanceWc > 0 ? 1 : 0.5 }),
              onClick: function () { fill(100) },
            }, pageT('quickAll')),
          ),
          gross > 0 ? h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary, #888)' } },
            pageT('sellEstimate').replace('{g}', tradeUsd6(gross)).replace('{f}', tradeUsd6(fee)).replace('{n}', tradeUsd6(net))) : null,
          sellError ? h('div', { style: errorStyle }, sellError) : (err[0] ? h('div', { style: errorStyle }, err[0]) : null),
          h('button', {
            type: 'button', disabled: busy[0] || !!sellError || !(sellAmount >= MIN_SELL_NANO_WC),
            style: Object.assign({}, primaryButtonStyle, { justifyContent: 'center', width: '100%' }),
            onClick: submit,
          }, busy[0] ? '…' : pageT('sellSubmit')),
        ),
      )
    }

    /** 交易记录:wc_buy/wc_sell 流水,20 条/页,可翻页。 */
    function TradeLedgerPanel(props) {
      var page = React.useState(1)
      var ledger = React.useState(null) // WordCoinLedgerPage
      var err = React.useState('')
      React.useEffect(function () {
        var stopped = false
        api('wordcoin-ledger', { page: page[0], pageSize: 10 }).then(function (res) {
          if (!stopped) ledger[1](res && res.ledger)
        }).catch(function (e) { if (!stopped) err[1](String(e.message || e)) })
        return function () { stopped = true }
      }, [page[0]])
      var entries = (ledger[0] && ledger[0].entries) || []
      var total = ledger[0] && Number(ledger[0].total) || 0
      var pages = Math.max(1, Math.ceil(total / 10))
      var cellStyle = { fontSize: 12, padding: '6px 8px', borderBottom: '1px solid var(--dsw-alias-border-l1)', whiteSpace: 'nowrap' }
      return h(TradeSubModal, { title: pageT('tradeRecords'), width: 640, onClose: props.onClose },
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
          err[0] ? h('div', { style: errorStyle }, err[0]) : null,
          h('div', { className: 'tb-trade-scroll', style: { overflowX: 'auto', WebkitOverflowScrolling: 'touch' } },
          h('table', { style: { width: '100%', borderCollapse: 'collapse', minWidth: 560 } },
            h('thead', null, h('tr', null,
              [pageT('colTime'), pageT('colType'), pageT('colAmount'), pageT('colUsd'), pageT('colFee'), pageT('colPrice'), pageT('colPnl')].map(function (label) {
                return h('th', { key: label, style: Object.assign({}, cellStyle, { textAlign: 'left', color: 'var(--dsw-alias-label-secondary, #888)', fontWeight: 600 }) }, label)
              }))),
            h('tbody', null, entries.length ? entries.map(function (en) {
              var buy = en.kind === 'wc_buy'
              var amount = Number(en.amount_nano_wc) || 0
              var price = tradePx(en.quote_micros)
              // 盈亏由后端回放移动加权均价得出（净得美元 − 成本），清仓后历史行依然有效。
              var pnl = !buy && Number(en.realized_pnl_nano_usd) ? Number(en.realized_pnl_nano_usd) : null
              var fee = Number(en.fee_nano_usd) || 0
              return h('tr', { key: en.id },
                h('td', { style: cellStyle }, tradeHhmm(en.created_at_ms)),
                h('td', { style: cellStyle }, buy ? pageT('typeBuy') : pageT('typeSell')),
                // 颜色与符号跟类型走:买入红+、卖出绿−(不依赖服务端金额符号)
                h('td', { style: Object.assign({}, cellStyle, { color: buy ? '#d03050' : '#22a04a', fontWeight: 600 }) },
                  (buy ? '+' : '−') + tradeMt(Math.abs(amount)) + ' ' + TRADE_UNIT),
                h('td', { style: cellStyle }, en.usd_leg_nano_usd ? tradeUsd6(Math.abs(Number(en.usd_leg_nano_usd))) : '—'),
                h('td', { style: cellStyle }, fee > 0 ? tradeUsd6(fee) : '—'),
                h('td', { style: cellStyle }, price != null ? fmtMtPerUsd(price) + ' ' + TRADE_PRICE_UNIT : '—'),
                h('td', { style: Object.assign({}, cellStyle, pnl != null ? { color: pnl > 0 ? '#d03050' : pnl < 0 ? '#22a04a' : 'inherit', fontWeight: 600 } : null) },
                  pnl != null ? (pnl > 0 ? '+' : pnl < 0 ? '−' : '') + tradeUsd6(Math.abs(pnl)) : '—'),
              )
            }) : h('tr', null, h('td', { style: Object.assign({}, cellStyle, { textAlign: 'center' }), colSpan: 7 }, '—'))),
          ),
          ),
          h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8 } },
            h('span', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary, #888)' } }, page[0] + ' / ' + pages),
            h('button', {
              type: 'button', disabled: page[0] <= 1,
              style: Object.assign({}, buttonStyle, { height: 26, fontSize: 12, opacity: page[0] <= 1 ? 0.5 : 1 }),
              onClick: function () { page[1](page[0] - 1) },
            }, pageT('prevPage')),
            h('button', {
              type: 'button', disabled: page[0] >= pages,
              style: Object.assign({}, buttonStyle, { height: 26, fontSize: 12, opacity: page[0] >= pages ? 0.5 : 1 }),
              onClick: function () { page[1](page[0] + 1) },
            }, pageT('nextPage')),
          ),
        ),
      )
    }

    /** 排行榜头像占位色(avatar_color 0–7)与前三名徽标色:亮 / 暗各一份,与门户 tokens.css 同色相,
     *  保证插件与门户同色;颜色走样式表(lbToneCss,由 apply 注入),布局走内联样式。 */
    var LB_AVATAR_TONES = [
      ['#c8431c', '#ff8a5e'], ['#9a6710', '#f0c24a'], ['#178a4c', '#6fd99a'], ['#0e7f7a', '#5fd4c4'],
      ['#2563eb', '#7ca6ff'], ['#6d2fd6', '#c48afc'], ['#c21e6a', '#ff8ac0'], ['#556070', '#aab2bd'],
    ]
    var LB_RANK_TONES = [['#9a6b12', '#f0c24a'], ['#6b7280', '#c0c7d1'], ['#95552a', '#d9925e']]
    var LB_MAX_ROWS = 50
    // 榜单行固定高,列表区最多露出 8 行(滚动区上下各 4px 内边距),其余滚动
    var LB_ROW_HEIGHT = 46
    var LB_VISIBLE_ROWS = 8
    var LB_LIST_MAX_HEIGHT = LB_VISIBLE_ROWS * LB_ROW_HEIGHT + 8
    /** 底栏固定高度(上下内边距 10 + 12 + 一行 46):无论贴底「我」行还是未上榜提示都占同样高,
     *  保证 切 Tab / 加载中 / 榜内外 之间右栏高度不变,弹窗不跳动。 */
    var LB_FOOT_MIN_HEIGHT = LB_ROW_HEIGHT + 22
    // 「我」所在行 / 贴底行底色:蓝 12%,亮暗主题均可读
    var LB_ME_BG = 'rgba(59,130,246,0.12)'

    /** 占位圆 / 徽标样式表:底色 = 本色 16% 透明(8 位 hex),暗色主题(body[data-ds-dark-theme])换亮色。 */
    function lbToneCss() {
      var base = '.tb-lb-avatar{display:inline-flex;align-items:center;justify-content:center;flex:none;width:28px;height:28px;border-radius:50%;overflow:hidden;font-size:13px;font-weight:600;line-height:1;user-select:none}' +
        '.tb-lb-avatar img{display:block;width:100%;height:100%;object-fit:cover}' +
        '.tb-lb-rank{display:inline-flex;align-items:center;justify-content:center;flex:none;width:24px;height:24px;border-radius:50%;font-size:12px;font-weight:700;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary,#888)}'
      var toneRules = function (prefix, tones) {
        return tones.map(function (tone, i) {
          return '.' + prefix + i + '{color:' + tone[0] + ';background:' + tone[0] + '29}' +
            'body[data-ds-dark-theme] .' + prefix + i + '{color:' + tone[1] + ';background:' + tone[1] + '2e}'
        }).join('')
      }
      return base + toneRules('tb-lb-avatar-', LB_AVATAR_TONES) + toneRules('tb-lb-rank-', LB_RANK_TONES)
    }

    /** 头像 28px:有 http(s) 头像地址用图,否则「昵称首字 + 色板底色」占位圆(avatar_color 越界回落 0 号色)。 */
    function lbAvatar(entry) {
      var name = String(entry.name == null ? '' : entry.name)
      var color = Number(entry.avatar_color)
      var tone = Number.isInteger(color) ? ((color % 8) + 8) % 8 : 0
      var url = typeof entry.avatar_url === 'string' && /^https?:\/\//i.test(entry.avatar_url) ? entry.avatar_url : ''
      return h('span', {
        className: 'tb-lb-avatar tb-lb-avatar-' + tone, 'data-lb-avatar': url ? 'image' : 'initial',
        style: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none', width: 28, height: 28, borderRadius: '50%', overflow: 'hidden', fontSize: 13, fontWeight: 600, lineHeight: 1, userSelect: 'none' },
      }, url ? h('img', { src: url, alt: '', style: { display: 'block', width: '100%', height: '100%', objectFit: 'cover' } }) : (Array.from(name.trim())[0] || '?'))
    }

    /** 名次:前三名金 / 银 / 铜徽标,其余灰字数字。 */
    function lbRank(rank) {
      var n = Number(rank) || 0
      return h('span', {
        className: 'tb-lb-rank' + (n >= 1 && n <= 3 ? ' tb-lb-rank-' + n : ''),
        style: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none', width: 24, height: 24, borderRadius: '50%', fontSize: 12, fontWeight: 700, fontVariantNumeric: 'tabular-nums' },
      }, n > 0 ? String(n) : '—')
    }

    /** 榜单行(固定高,紧凑):名次 / 头像 / 两行文本——第一行「昵称 …… 成交额」、第二行「买 $x · 卖 $y」;「我」所在行底色高亮 + 标签。
     *  成交额并进第一行、不单独占一列,排行榜栏收窄到 260px 时第二行也不会被截断。 */
    function TradeLeaderboardRow(props) {
      var entry = props.entry
      var isMe = !!props.isMe
      var showTag = isMe && props.meTag !== false // 底栏贴底的「我」行不带「我」标签(props.meTag === false),只保留底色高亮
      var showPnl = !!props.showPnl
      return h('div', {
        role: 'listitem', 'data-lb-row': '1', 'data-lb-me': isMe ? '1' : '0',
        style: { display: 'flex', alignItems: 'center', gap: 8, height: LB_ROW_HEIGHT, boxSizing: 'border-box', padding: '6px 8px', borderRadius: 8, background: isMe ? LB_ME_BG : 'transparent' },
      },
        lbRank(entry.rank),
        lbAvatar(entry),
        h('div', { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 } },
            h('span', { style: { flex: '1 1 auto', minWidth: 0, fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, String(entry.name == null ? '' : entry.name)),
            showTag ? h('span', { 'data-lb-tag': 'me', style: { flex: 'none', fontSize: 10, lineHeight: 1, fontWeight: 600, padding: '3px 6px', borderRadius: 999, background: '#3b82f6', color: '#fff' } }, pageT('lbMe')) : null,
            h('span', { 'data-lb-volume': '1', style: { flex: 'none', fontSize: 13, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: showPnl ? tradePnlColor(entry.total_pnl_nano_usd) : undefined } },
              showPnl ? tradeSignedUsd(entry.total_pnl_nano_usd) : tradeUsd(entry.volume_nano_usd))),
          h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary, #888)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } },
            showPnl
              ? pageT('lbPnlBreakdown').replace('{realized}', tradeSignedUsd(entry.realized_pnl_nano_usd)).replace('{unrealized}', tradeSignedUsd(entry.unrealized_pnl_nano_usd))
              : pageT('lbBuy') + ' ' + tradeUsd(entry.buy_nano_usd) + ' · ' + pageT('lbSell') + ' ' + tradeUsd(entry.sell_nano_usd))))
    }

    /** 词元交易排行榜(盈亏 / 本周 / 总榜):盈亏榜按总盈亏(已实现 + 浮盈)排名,本周与总榜按成交额排名,内嵌在交易弹窗右栏(不开子弹窗),
     *  挂载与切 Tab 各请求一次,不轮询;列表区自身滚动,头部与底栏固定。
     *  接口返回 enabled:false 时提示已关闭,并收起整个排行榜栏(下次打开交易弹窗时恢复可再探测)。
     *  我有名次时底栏固定贴底「我」行(与列表行同样式;榜内也贴底,列表滚动时始终能看到自己),在 50 名外时列表底部再加省略号分隔。
     *  头部列名 / 列表区(固定 8 行高)/ 底栏(固定高)在 加载 / 出错 / 空榜 各态下高度都不变,切 Tab 时弹窗不跳动。 */
    function TradeLeaderboardPanel() {
      var periodSt = React.useState('pnl')
      var dataSt = React.useState(null)
      var errSt = React.useState('')
      var seqSt = React.useState(0) // 重试计数,只用于重新触发 effect
      var period = periodSt[0]
      var all = period !== 'week'
      var pnlMode = period === 'pnl'
      React.useEffect(function () {
        var stopped = false
        errSt[1]('')
        api('wordcoin-leaderboard', { period: period }).then(function (res) {
          if (stopped) return
          var board = res && res.leaderboard
          if (board && board.enabled === false) tbStore.set({ leaderboardEnabled: false })
          dataSt[1](board && typeof board === 'object' ? board : null)
        }).catch(function (e) { if (!stopped) errSt[1](tradeErrorMessage(e)) })
        return function () { stopped = true }
      }, [period, seqSt[0]])

      var data = dataSt[0]
      // 只展示与当前 Tab 同期的榜:切 Tab 后旧榜立刻让位给加载态,不会挂在 新 Tab 下
      var board = data && (data.period == null || data.period === period) ? data : null
      var err = errSt[0]
      var me = board && board.me && typeof board.me === 'object' ? board.me : null
      var closed = !!(board && board.enabled === false)
      var loading = !closed && !err && !board
      var entries = !loading && !err && board && Array.isArray(board.entries) ? board.entries.slice(0, LB_MAX_ROWS) : []
      var meOnBoard = !!(me && me.qualified && (me.on_board || entries.some(function (entry) { return entry.is_me === true })))
      var meOffBoard = me && me.qualified && !meOnBoard && me.rank != null ? me : null // 在榜外:列表底部省略号
      var mePinned = me && me.qualified && me.rank != null ? me : null // 有名次就在底栏贴底展示「我」(榜内 / 榜外都展示)
      var secondary = { color: 'var(--dsw-alias-label-secondary, #888)' }
      // 加载 / 出错 / 空榜:在固定高度的滚动区里垂直居中
      var center = { height: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '28px 0', textAlign: 'center', fontSize: 13 }
      var tab = function (key, next) {
        var active = period === next
        return h('button', {
          type: 'button', 'data-lb-tab': next, 'aria-pressed': active, disabled: active,
          style: Object.assign({ height: 26, padding: '0 14px', borderRadius: 6, fontSize: 12, border: 'none', cursor: active ? 'default' : 'pointer' },
            active ? { background: '#3b82f6', color: '#fff', fontWeight: 600 } : { background: 'transparent', color: secondary.color }),
          onClick: function () { if (!active) periodSt[1](next) },
        }, pageT(key))
      }

      var body
      if (closed) {
        body = h('div', { 'data-lb-closed': '1', style: center }, pageT('lbClosed'))
      } else if (loading) {
        body = h('div', { 'data-lb-loading': '1', style: center }, pageT('lbLoading'))
      } else if (err) {
        body = h('div', { 'data-lb-error': '1', style: Object.assign({}, center, { gap: 10, padding: '24px 0' }) },
          h('div', { style: errorStyle }, pageT('lbLoadFail') + '：' + err),
          h('button', { type: 'button', style: Object.assign({}, buttonStyle, { height: 28, fontSize: 12 }), onClick: function () { seqSt[1](seqSt[0] + 1) } }, pageT('retry')))
      } else if (!entries.length) {
        body = h('div', { 'data-lb-empty': '1', style: center }, pageT(all ? 'lbEmptyAll' : 'lbEmpty'))
      } else {
        body = h('div', { role: 'list', 'data-lb-rows': String(entries.length) },
          entries.map(function (entry) {
            return h(TradeLeaderboardRow, { key: entry.rank, entry: entry, showPnl: pnlMode, isMe: entry.is_me === true || (meOnBoard && Number(me.rank) === Number(entry.rank)) })
          }),
          meOffBoard ? h('div', { 'data-lb-ellipsis': '1', style: { textAlign: 'center', color: secondary.color, fontSize: 14, lineHeight: 1.2, letterSpacing: 4, padding: '2px 0 4px', userSelect: 'none' } }, '···') : null)
      }

      // 三段固定:头部(标题 / Tab / 列名) / 列表滚动区(最多露出 8 行) / 底栏(贴底的「我」/ 未上榜提示)
      return h('div', { className: 'tb-trade-lb-body', style: { display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 } },
        h('div', { 'data-lb-head': '1', style: { flex: 'none', padding: '12px 14px 6px', borderBottom: '1px solid var(--dsw-alias-border-l1)' } },
          h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
            h('span', { style: { fontSize: 13, fontWeight: 700 } }, pageT('lbTitle')),
            h('div', { style: { display: 'inline-flex', padding: 2, borderRadius: 8, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1))' } },
              tab('lbPnl', 'pnl'), tab('lbWeek', 'week'), tab('lbAll', 'all'))),
          !closed
            ? h('div', { 'data-lb-columns': '1', style: Object.assign({ display: 'flex', justifyContent: 'space-between', marginTop: 6, padding: '0 8px', fontSize: 11 }, secondary) },
              h('span', {}, pageT('lbRank')), h('span', {}, pageT(pnlMode ? 'lbTotalPnl' : 'lbVolume')))
            : null),
        // 固定 8 行的高度(加载 / 出错 / 空榜也占同样高,切 Tab 时右栏不塌缩);内容超出就滚动;弹窗较矮时允许收缩(同样滚动)
        h('div', { 'data-lb-scroll': '1', style: { flex: '0 1 auto', minHeight: 0, height: closed ? 'auto' : LB_LIST_MAX_HEIGHT, overflowY: 'auto', padding: '4px 6px' } }, body),
        !closed ? h('div', { 'data-lb-foot': '1', style: { flex: 'none', display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: LB_FOOT_MIN_HEIGHT, boxSizing: 'border-box', gap: 8, padding: '10px 6px 12px', borderTop: '1px solid var(--dsw-alias-border-l1)' } },
          // 底栏左右内边距与列表滚动区一致(6px),贴底行与榜内各行左缘对齐
          mePinned ? h('div', { 'data-lb-pinned': '1', 'data-lb-pinned-on-board': meOnBoard ? '1' : '0', style: { padding: 0 } },
            // 「我」直接复用列表行组件,样式与榜内各行完全一致(底色高亮 + 「我」标签);榜内也贴底,列表滚动时始终能看到自己的位置。
            // 昵称 / 头像优先用接口 me 里的字段;旧后端不下发时回落到账号面板带过来的昵称与头像(/me),昵称再回落到「我」。
            h(TradeLeaderboardRow, {
              isMe: true, meTag: false, showPnl: pnlMode,
              entry: {
                rank: mePinned.rank,
                name: mePinned.name || tbStore.state.meName || pageT('lbMe'),
                avatar_url: mePinned.avatar_url || tbStore.state.meAvatar, // 旧后端不下发 me.avatar_url 时用账号面板的 /me 头像
                avatar_color: mePinned.avatar_color,
                volume_nano_usd: mePinned.volume_nano_usd,
                buy_nano_usd: mePinned.buy_nano_usd,
                sell_nano_usd: mePinned.sell_nano_usd,
                total_pnl_nano_usd: mePinned.total_pnl_nano_usd,
                realized_pnl_nano_usd: mePinned.realized_pnl_nano_usd,
                unrealized_pnl_nano_usd: mePinned.unrealized_pnl_nano_usd,
              },
            })) : null,
          board && !closed && !err && !(me && me.qualified)
            ? h('div', { 'data-lb-hint': 'not-qualified', style: Object.assign({ fontSize: 12, lineHeight: 1.5 }, secondary) }, pageT(all ? 'lbNotQualifiedAll' : 'lbNotQualified'))
            : null) : null)
    }

    /** 交易弹窗主体:打开时挂载,拉行情/持仓/余额,60s 轮询行情。
     *  布局:弹窗高度由内容决定(最高 88vh / 760px),头部固定,主体左栏(价格 / 持仓 / 行情,超高自身滚动)、
     *  右栏(交易排行榜,列表最多露出 8 行、超出滚动);买入 / 卖出 / 交易记录仍是子弹窗。 */
    function TradePanel() {
      var snap = useTbStore()
      var data = React.useState(null) // {market, account, status}
      var loadErr = React.useState(false)
      var jitterPrice = React.useState(null) // 展示层抖动价(1e12 报价格式),null=用真实价
      var view = snap.tradeView || null
      var load = React.useCallback(async function () {
        try {
          var results = await Promise.all([
            api('wordcoin-market', { buckets: TRADE_CHART_CANDLES * 5 }),
            api('wordcoin-account'),
            api('status'),
          ])
          var mk = results[0] && results[0].market
          if (mk && Number(mk.wc_per_mt) > 0) tradeWcPerMt = Number(mk.wc_per_mt)
          data[1]({ market: mk, account: results[1] && results[1].account, status: results[2] })
          loadErr[1](false)
        } catch (e) {
          loadErr[1](true)
        }
      }, [])
      React.useEffect(function () {
        var stopped = false
        load()
        var timer = window.setInterval(function () { if (!stopped) load() }, 60000)
        return function () { stopped = true; window.clearInterval(timer) }
      }, [load])
      // 活性抖动:行情每次刷新(成功或失败)重排一次定时器;真实数据到达即归零回锚。
      React.useEffect(function () {
        var chart = data[0] ? buildTradeChart(data[0].market) : null
        if (!chart || !chart.candles.length) return undefined
        var vis = chart.candles.slice(-5)
        var anchor = vis[vis.length - 1].c
        var lo = vis[0].lo, hi = vis[0].hi
        for (var i = 1; i < vis.length; i++) {
          if (vis[i].lo > lo) lo = vis[i].lo
          if (vis[i].hi < hi) hi = vis[i].hi
        }
        if (!(lo <= hi)) { lo = anchor * 0.997; hi = anchor * 1.003 }
        jitterPrice[1](null)
        var timer = null
        var arm = function () {
          timer = window.setTimeout(tick, TRADE_JITTER_MIN_DELAY_MS + Math.floor(Math.random() * (TRADE_JITTER_MAX_DELAY_MS - TRADE_JITTER_MIN_DELAY_MS)))
        }
        var tick = function () {
          if (document.visibilityState !== 'hidden') {
            var p = anchor + anchor * TRADE_JITTER_MAX_BAND * (Math.random() * 2 - 1)
            if (p < lo) p = lo
            if (p > hi) p = hi
            jitterPrice[1](p)
          }
          arm()
        }
        arm()
        return function () { window.clearTimeout(timer) }
      }, [data[0]])
      var close = function () { tbStore.set({ tradingOpen: false, tradeView: null }) }
      if (!snap.tradingOpen) return null
      var market = data[0] && data[0].market
      var account = data[0] && data[0].account
      var quote = market ? Number(market.quote_micros) : 0
      var curPrice = tradePx(quote)
      if (curPrice != null && jitterPrice[0] != null) curPrice = jitterPrice[0]
      // 较4小时前:取 4 小时窗口内最早蜡烛的开盘价
      var chartC = buildTradeChart(market)
      var openPrice = chartC && chartC.candles.length ? chartC.candles[0].o : null
      // 较均价基准:窗口收盘均价(与灰虚线同值)
      var avgBase = null
      if (chartC && chartC.candles.length) {
        var cSum = 0
        for (var ai = 0; ai < chartC.candles.length; ai++) cSum += chartC.candles[ai].c
        avgBase = cSum / chartC.candles.length
      }
      // 4 小时窗口内极值
      var hiPrice = null, loPrice = null
      if (chartC) for (var ci = 0; ci < chartC.candles.length; ci++) {
        if (hiPrice == null || chartC.candles[ci].hi > hiPrice) hiPrice = chartC.candles[ci].hi
        if (loPrice == null || chartC.candles[ci].lo < loPrice) loPrice = chartC.candles[ci].lo
      }
      var chg = curPrice != null && avgBase ? (curPrice - avgBase) / avgBase * 100 : null
      var up = chg != null && chg >= 0
      var tradingEnabled = !!(market && market.trading && market.trading.enabled)
      var tradingOpen = !!(account && account.limits && account.limits.trading_open) || (market && market.trading && market.trading.sample_gate_pass)
      var buyOpen = tradingOpen && !(account && account.limits && account.limits.buy_open === false)
      var usdBalance = data[0] && data[0].status && data[0].status.account && Number(data[0].status.account.balance_nano_usd) || 0
      var balanceWc = account ? Number(account.balance_nano_wc) || 0 : 0
      // 盈亏按美元口径展示：市值 − 成本（与官网一致），正红负绿。
      var pnlUsd = account ? Number(account.pnl_nano_usd) || 0 : 0
      var pnlPct = account ? Number(account.pnl_percent_micros) / 1e4 : null
      var avgBuy = account ? tradeAvgPx(account.avg_buy_price_nano_usd_per_wc) : null
      var realized = account ? Number(account.realized_pnl_nano_usd) || 0 : null
      var pnlColor = pnlUsd > 0 ? '#d03050' : pnlUsd < 0 ? '#22a04a' : 'var(--dsw-alias-label-secondary, #888)'
      var realizedColor = realized > 0 ? '#d03050' : realized < 0 ? '#22a04a' : 'var(--dsw-alias-label-secondary, #888)'
      var statRow = function (label, value, valueStyle) {
        return h('div', { key: label, style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 } },
          h('span', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary, #888)' } }, label),
          h('span', { style: Object.assign({ fontSize: 13, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }, valueStyle || null) }, value))
      }
      var tradeCard = {
        border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 10,
        background: 'var(--dsw-alias-bg-layer-1)', padding: '12px 16px',
      }
      return h('div', { style: { position: 'fixed', inset: 0, zIndex: 2200 } },
        h('div', { style: { position: 'fixed', inset: 0, zIndex: -1, background: 'rgba(0,0,0,0.35)' }, onClick: close }),
        h('div', {
          className: 'tb-trade-sheet',
          style: {
            position: 'fixed', left: '50%', top: '50%', transform: 'translate(-50%, -50%)',
            width: 980, maxWidth: 'calc(100vw - 24px)', height: 'auto', maxHeight: 'min(88vh, 760px)', boxSizing: 'border-box',
            display: 'flex', flexDirection: 'column', overflow: 'hidden',
            background: 'var(--dsw-menu-surface-fill)', backdropFilter: 'var(--dsw-menu-backdrop-filter)',
            WebkitBackdropFilter: 'var(--dsw-menu-backdrop-filter)',
            color: 'var(--dsw-alias-label-primary)',
            borderRadius: 'var(--dsw-radius-md, 10px)', padding: 18,
            border: '1px solid var(--dsw-alias-border-l1)',
            boxShadow: 'var(--dsw-elevation-prominent)',
          },
        },
          // 头部(标题 / 说明 / 停牌提示)固定,不随主体滚动
          h('div', { style: { flex: 'none' } },
            h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 } },
              h('span', { style: { fontWeight: 700, fontSize: 15 } }, pageT('tradingTitle')),
              h('button', { type: 'button', style: { border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 16, lineHeight: 1, color: 'var(--dsw-alias-label-secondary, #888)', padding: 2 }, onClick: close }, '✕')),
            h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary, #888)', marginBottom: 12 } }, pageT('tradingIntro')),
            !tradingEnabled ? h('div', { style: { marginBottom: 10, padding: '8px 12px', borderRadius: 8, fontSize: 12, background: 'rgba(208,48,80,0.08)', color: '#d03050' } }, pageT('tradingClosed'))
              : !tradingOpen ? h('div', { style: { marginBottom: 10, padding: '8px 12px', borderRadius: 8, fontSize: 12, background: 'rgba(178,106,0,0.08)', color: '#b26a00' } }, pageT('tradingCalibrating'))
              : !buyOpen ? h('div', { style: { marginBottom: 10, padding: '8px 12px', borderRadius: 8, fontSize: 12, background: 'rgba(178,106,0,0.08)', color: '#b26a00' } }, pageT('buyClosedDetail'))
              : null),
          // 主体:左栏(价格 / 持仓 左右两卡 + 下面的实时行情) + 右栏(交易排行榜,300px);排行榜关闭后只剩左栏,占满整行
          h('div', {
            className: 'tb-trade-body',
            style: { display: 'grid', gridTemplateColumns: snap.leaderboardEnabled === false ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) 260px', gridTemplateRows: 'minmax(0, 1fr)', gap: 12, flex: '1 1 auto', minHeight: 0 },
          },
            // 左栏:上排(价格 / 持仓 恒定左右并排、各占一半,卡片内文字自己折行;只有 ≤760px 窄屏规则才叠成上下)+ 下面的实时行情卡(右栏更高时占满剩余高度);内容超高时左栏自身滚动
            h('div', {
              className: 'tb-trade-col tb-trade-main',
              style: { minWidth: 0, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 },
            },
              h('div', { className: 'tb-trade-top', style: { display: 'flex', gap: 12 } },
                h('div', { style: Object.assign({}, tradeCard, { flex: '1 1 0', minWidth: 0 }) },
                  // 标题行右侧放「买入 / 卖出」(持仓卡右侧放「交易记录」):两张卡的下部不再有按钮行,右侧统计块有足够宽度(卡片 min-width 为 0,内容挤出卡片会被裁掉)
                  h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 } },
                    h('span', { style: { fontSize: 13, fontWeight: 700 } }, pageT('priceNow')),
                    h('div', { style: { display: 'flex', gap: 6, flex: 'none' } },
                      h('button', {
                        type: 'button', disabled: !tradingEnabled || !buyOpen,
                        style: Object.assign({}, primaryButtonStyle, { height: 26, padding: '0 12px', fontSize: 12, whiteSpace: 'nowrap', opacity: tradingEnabled && buyOpen ? 1 : 0.5 }),
                        onClick: function () { tbStore.set({ tradeView: 'buy' }) },
                      }, pageT('buy')),
                      h('button', {
                        type: 'button', disabled: !tradingEnabled,
                        style: Object.assign({}, buttonStyle, { height: 26, padding: '0 12px', fontSize: 12, whiteSpace: 'nowrap', opacity: tradingEnabled ? 1 : 0.5 }),
                        onClick: function () { tbStore.set({ tradeView: 'sell' }) },
                      }, pageT('sell')))),
                  // 价格行:左侧大号现价 + 单位,最右侧「较均价 ±x.xx%」(涨红跌绿,与官网一致)
                  h('div', { style: { display: 'flex', alignItems: 'baseline', gap: 6 } },
                    h('span', { style: { fontSize: 30, fontWeight: 700, fontVariantNumeric: 'tabular-nums' } }, curPrice != null ? fmtMtPerUsd(curPrice) : '—'),
                    h('span', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary, #888)' } }, TRADE_PRICE_UNIT),
                    h('span', { style: { flex: 1 } }),
                    h('span', { style: { fontSize: 13, color: chg == null ? 'var(--dsw-alias-label-secondary, #888)' : (up ? '#d03050' : '#22a04a'), fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } },
                      chg != null ? pageT('vsOpen') + ' ' + (up ? '+' : '') + tradeFmt(chg, 2) + '%' : '—')),
                  h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 12 } },
                    // MT/$ 口径:数值越大词元越便宜,「高」= 词元价值空间的最小值(loPrice),与纵轴上小下大一致。
                    [ [pageT('todayOpen'), openPrice], [pageT('todayHigh'), loPrice], [pageT('todayLow'), hiPrice] ].map(function (pair) {
                      return h('div', { key: pair[0] },
                        h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary, #888)', marginBottom: 2 } }, pair[0]),
                        h('div', { style: { fontSize: 13, fontVariantNumeric: 'tabular-nums' } }, pair[1] != null ? fmtMtPerUsd(pair[1]) + ' ' + TRADE_PRICE_UNIT : '—'))
                    })),
                ),
                h('div', { style: Object.assign({}, tradeCard, { flex: '1 1 0', minWidth: 0 }) },
                  // 标题行右侧放「交易记录」(买入 / 卖出在价格卡标题行):下面只剩 余额 / 盈亏 与右侧统计块并排
                  h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 } },
                    h('span', { style: { fontSize: 13, fontWeight: 700 } }, pageT('position')),
                    h('button', {
                      type: 'button', style: Object.assign({}, buttonStyle, { height: 26, padding: '0 12px', fontSize: 12, whiteSpace: 'nowrap', flex: 'none' }),
                      onClick: function () { tbStore.set({ tradeView: 'ledger' }) },
                    }, pageT('tradeRecords'))),
                  // 余额 / 盈亏 / 买卖按钮 与右侧统计块并排;统计块最小宽度取自身内容(不写死 160),窄卡片里尽量不外溢
                  h('div', { className: 'tb-trade-actions', style: { display: 'flex', alignItems: 'flex-end', gap: 12 } },
                    h('div', { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 } },
                      h('div', { style: { fontSize: 26, fontWeight: 700, fontVariantNumeric: 'tabular-nums' } },
                        tradeMt(balanceWc), h('span', { style: { fontSize: 13, fontWeight: 400, marginLeft: 4, color: 'var(--dsw-alias-label-secondary, #888)' } }, TRADE_UNIT)),
                      // 与官网一致：始终带符号（零值显示 +$0.00），美元走 6 位小数避免小额盈亏被截断。
                      h('div', { style: { fontSize: 13, color: pnlColor, fontWeight: 600 } },
                        pageT('pnl') + ' ' + (pnlUsd < 0 ? '-' : '+') + tradeUsd6(Math.abs(pnlUsd)),
                        pnlPct != null ? ' (' + (pnlPct < 0 ? '-' : '+') + tradeFmt(Math.abs(pnlPct), 2) + '%)' : ''),
                      // 买入均价紧跟在盈亏下方(与余额 / 盈亏同属持仓信息),右侧统计块只留累计买入 / 累计卖出 / 累计盈亏
                      h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary, #888)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } },
                        pageT('avgBuyPrice') + ' ' + fmtMtPerUsd(avgBuy) + ' ' + TRADE_PRICE_UNIT)),
                    h('div', { className: 'tb-trade-stats', style: { display: 'flex', flexDirection: 'column', gap: 6 } },
                      // 累计买卖直接用后端汇总的美元腿（同一笔买入/卖出实付实收，含手续费）
                      statRow(pageT('totalBought'), tradeUsd(account ? Number(account.total_bought_nano_usd) || 0 : 0)),
                      statRow(pageT('totalSold'), tradeUsd(account ? Number(account.total_sold_nano_usd) || 0 : 0)),
                      statRow(pageT('realizedPnl'), realized != null ? (realized > 0 ? '+' : realized < 0 ? '−' : '') + tradeUsd(Math.abs(realized)) : '—', { color: realizedColor })),
                  ),
                ),
              ),
              // 实时行情卡:flex: 1 占满左栏剩余高度,图表随卡片等比拉伸到可用区域(不变形)
              h('div', { style: Object.assign({}, tradeCard, { flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column' }) },
                h('div', { style: { fontSize: 13, fontWeight: 700, marginBottom: 6 } }, pageT('marketTitle')),
                h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary, #888)', lineHeight: 1.6, marginBottom: 8 } },
                  pageT('priceFormula').replace('{quote}', curPrice != null ? fmtMtPerUsd(curPrice) : '—')),
                loadErr[0] ? h('button', { type: 'button', style: Object.assign({}, buttonStyle, { height: 26, fontSize: 12 }), onClick: load }, pageT('loadFail')) : null,
                h('div', { style: { display: 'flex', alignItems: 'baseline', gap: 8, margin: '6px 0 8px' } },
                  h('span', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary, #888)' } }, pageT('marketPriceBreakdown') + ' ' + TRADE_PRICE_UNIT),
                  h('span', { style: { fontSize: 22, fontWeight: 700, fontVariantNumeric: 'tabular-nums' } }, curPrice != null ? fmtMtPerUsd(curPrice) : '—'),
                  h('span', { style: { flex: 1 } }),
                  [[pageT('k5min'), '#6b7280'], [pageT('ma30m'), '#3b82f6'], [pageT('ma1h'), '#a855f7']].map(function (item) {
                    return h('span', { key: item[0], style: { display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: 'var(--dsw-alias-label-secondary, #888)', marginLeft: 10 } },
                      h('span', { style: { width: 8, height: 8, borderRadius: '50%', background: item[1], display: 'inline-block' } }), item[0])
                  })),
                h('div', { style: { position: 'relative', flex: '1 1 auto', minHeight: 0, aspectRatio: '4 / 1' } }, h(TradeChart, { chart: buildTradeChart(market), cur: curPrice, avgBuy: avgBuy })),
              )),
            // 排行榜右栏:接口返回 enabled:false 后整栏收起(下次打开交易弹窗恢复可再探测)
            snap.leaderboardEnabled === false ? null : h('div', {
              className: 'tb-trade-col tb-trade-lb',
              style: Object.assign({}, tradeCard, { display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, padding: 0, overflow: 'hidden' }),
            }, h(TradeLeaderboardPanel)),
          ),
          view === 'buy' && market ? h(TradeBuyPanel, {
            market: market, account: account, usdBalance: usdBalance,
            onClose: function () { tbStore.set({ tradeView: null }) },
            onDone: function () { tbStore.set({ tradeView: null }); load() },
          }) : null,
          view === 'sell' && market ? h(TradeSellPanel, {
            market: market, account: account,
            onClose: function () { tbStore.set({ tradeView: null }) },
            onDone: function () { tbStore.set({ tradeView: null }); load() },
          }) : null,
          view === 'ledger' ? h(TradeLedgerPanel, {
            account: account,
            onClose: function () { tbStore.set({ tradeView: null }) },
          }) : null,
        ),
      )
    }

    /** 全局交易弹窗入口:只在 tradingOpen 时挂载 TradePanel(数据随开关重置)。 */
    function TradingOverlay() {
      var snap = useTbStore()
      if (!snap.tradingOpen || !runtimeCtx) return null
      return h(TradePanel, {})
    }

    /** 登录成功后的统一收尾：关闭弹窗、刷新登录态、同步模型。 */
    async function finishAuth() {
      tbStore.set({ authOpen: false })
      try {
        var me = await api('status').catch(function () { return null })
        if (me) tbStore.set({ loggedIn: Boolean(me.loggedIn), portalUrl: me.portalUrl })
        // 登录后仅此一处同步模型(原先 BalancePill/ComposerEntry 的登录跃迁同步已合并到这里);
        // 成功后记录数量基线,菜单里点「模型」行时的数量变化提示以此为准
        var res = await syncModelsFromGateway()
        if (res) {
          modelSyncState.lastCount = res.count
          tbStore.set({ notify: { kind: 'success', title: pageT('modelLinked').replace('{n}', String(res.count)), detail: '' } })
        }
      } catch { /* 面板里会提示模型接入状态 */ }
    }

    /** shell.overlay 账户/注册弹窗:登录态展示余额与快捷操作,未登录展示表单。 */
    // 由邮箱地址推断其服务商网页版收件箱入口(发码后自动跳转用)
    function mailHomeUrl(addr) {
      var domain = String(addr || '').split('@')[1] || ''
      domain = domain.toLowerCase()
      var map = {
        'qq.com': 'https://mail.qq.com', 'foxmail.com': 'https://mail.qq.com',
        '163.com': 'https://mail.163.com', '126.com': 'https://mail.126.com',
        'gmail.com': 'https://mail.google.com', 'googlemail.com': 'https://mail.google.com',
        'outlook.com': 'https://outlook.live.com', 'hotmail.com': 'https://outlook.live.com', 'live.com': 'https://outlook.live.com',
        'icloud.com': 'https://www.icloud.com/mail',
        'sina.com': 'https://mail.sina.com.cn', 'sohu.com': 'https://mail.sohu.com',
        'aliyun.com': 'https://mail.aliyun.com', 'yeah.net': 'https://mail.yeah.net',
        '139.com': 'https://mail.10086.cn',
      }
      if (map[domain]) return map[domain]
      return domain ? 'https://mail.' + domain : ''
    }

    function EntryOverlay() {
      var snap = useTbStore()
      var st = React.useState(null)
      var innerToast = React.useState(null)
      var balanceGain = React.useState(null) // { amount } 余额旁 +$x 浮现动画,8s 自动消失
      React.useEffect(function () {
      }, [snap.authOpen])
      React.useEffect(function () {
        if (!snap.authOpen) return
        var stopped = false
        api('status').then(function (data) {
          if (!stopped) { st[1](data); tbStore.set({ loggedIn: Boolean(data.loggedIn), portalUrl: data.portalUrl }) }
        }).catch(function () {})
        return function () { stopped = true }
      }, [snap.authOpen])
      // 模型目录不再后台轮询:点模型菜单里的「模型」行进入列表时立即同步(见 apply 里的 onModelTriggerClick)
      var close = function () { tbStore.set({ authOpen: false, startRecharge: false }) }
      // 账户/登录弹窗按 Esc 关闭：登录弹窗没有关闭按钮。hook 必须放在下面的条件返回之前
      React.useEffect(function () {
        var onKey = function (e) { if (e.key === 'Escape') close() }
        window.addEventListener('keydown', onKey)
        return function () { window.removeEventListener('keydown', onKey) }
      }, [])
      if (!snap.authOpen || !runtimeCtx) return null
      var data = st[0]
      var portal = (data && data.portalUrl) || 'https://bank.skillpie.cn'
      var anchor = snap.anchor || { right: window.innerWidth - 16, top: window.innerHeight - 80 }
      var panelWidth = 256
      var panelMaxHeight = 420
      // 未登录：不弹窗，只在入口按钮上方浮一个小卡片提示「已打开浏览器」，登录成功由配对轮询自动收尾（见 AuthCard）
      if (!(snap.loggedIn === true || (data && data.loggedIn))) {
        return h('div', {
          role: 'status', 'aria-live': 'polite',
          style: {
            position: 'fixed', width: 260, maxWidth: 'calc(100vw - 16px)',
            right: Math.max(8, window.innerWidth - anchor.right), top: Math.max(8, anchor.top - 150),
            background: 'var(--dsw-menu-surface-fill)', color: 'var(--dsw-alias-label-primary)',
            backdropFilter: 'var(--dsh-menu-backdrop-filter)', WebkitBackdropFilter: 'var(--dsh-menu-backdrop-filter)',
            borderRadius: 'var(--dsw-radius-md, 10px)', border: '1px solid var(--dsw-alias-border-l1)',
            boxShadow: 'var(--dsw-elevation-prominent)', zIndex: 1999,
          },
        }, h(AuthCard, { onAuthed: finishAuth, onClose: close }))
      }

      return h('div', { style: { position: 'fixed', inset: 0, zIndex: 1999 } },
        h('div', { style: { position: 'fixed', inset: 0, zIndex: -1 }, onClick: close }),
        h('div', {
          style: {
            position: 'fixed', width: panelWidth, maxWidth: 'calc(100vw - 16px)',
            right: Math.max(8, window.innerWidth - anchor.right),
            bottom: Math.max(8, window.innerHeight - anchor.top + 8),
            maxHeight: panelMaxHeight, overflow: 'auto',
            /* 与模型选择器菜单(MenuSurface)完全一致的材质 */
            background: 'var(--dsw-menu-surface-fill)',
            backdropFilter: 'var(--dsw-menu-backdrop-filter)',
            WebkitBackdropFilter: 'var(--dsw-menu-backdrop-filter)',
            color: 'var(--dsw-alias-label-primary)',
            borderRadius: 'var(--dsw-radius-md, 10px)', padding: 14,
            border: 0,
            '--dsw-elevation-stroke-color': 'var(--dsw-alias-border-l1)',
            boxShadow: 'var(--dsw-elevation-prominent)',
            border: '1px solid var(--dsw-alias-border-l1)',
          },
          onClick: function (e) { e.stopPropagation() },
        },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 5, marginBottom: 10 } },
            h(TokenBankLogo, { size: 16, style: { position: 'relative', top: -1 } }),
            h('a', {
              href: portal, target: '_blank', rel: 'noopener noreferrer',
              style: { display: 'inline-flex', alignItems: 'center', cursor: 'pointer', textDecoration: 'none' },
              'aria-label': 'TokenBank',
            }, h('span', { className: 'tb-wordmark', style: { fontFamily: "'Frizon','FrizonLocal',sans-serif", fontSize: 17, fontWeight: 400, letterSpacing: 0.5, lineHeight: 1, color: '#111111', position: 'relative', top: -1, left: -1 } }, 'TOKENBANK')),
            h('span', { style: { flex: 1 } }),
            h(MessagesButton, null),
          ),
          data && data.loggedIn
            ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },

                                h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
                  h('div', { style: { position: 'relative', display: 'inline-block', fontSize: 16, fontWeight: 700, fontVariantNumeric: 'tabular-nums' } },
                    data.account && typeof data.account.balance_nano_usd === 'number'
                      ? '$' + (data.account.balance_nano_usd / 1e9).toFixed(2) : '—',
                    balanceGain[0] ? h('span', {
                      key: 'gain-' + balanceGain[0].ts,
                      style: {
                        position: 'absolute', left: '100%', top: 0, marginLeft: 6, whiteSpace: 'nowrap',
                        fontSize: 12, fontWeight: 700, color: '#d03050', pointerEvents: 'none',
                        animation: 'tb-balance-gain 1s ease-out both',
                      },
                    }, '+' + balanceGain[0].amount) : null),
                  h('span', { style: { display: 'inline-flex', gap: 6 } },
                    data && data.loggedIn ? h('button', {
                      type: 'button', 'aria-label': pageT('depositManageTip'),
                      style: Object.assign({}, buttonStyle, { height: 26, padding: '0 12px', fontSize: 12, borderColor: 'var(--dsw-alias-border-l2, #c9ccd1)', marginLeft: 'auto' }),
                      onClick: function () {
                        tbStore.set({ authOpen: false, depositOpen: true })
                      },
                    }, pageT('depositManage')) : null,
                    h('button', {
                      type: 'button',
                      style: Object.assign({}, primaryButtonStyle, { height: 26, padding: '0 12px', fontSize: 12, justifyContent: 'center' }),
                      // 打开交易弹窗时重置排行榜入口:上次探测到 enabled:false 只在本次会话内生效
                      onClick: function () { tbStore.set({ authOpen: false, tradingOpen: true, tradeView: null, leaderboardEnabled: null, meName: (data.user && (data.user.display_name || data.user.name)) || '', meAvatar: (data.user && data.user.avatar_url) || '' }) },
                    }, pageT('trade')),
                  ),
                ),
                h(InlineRecharge, {
                  onPaid: async function () {
                    var before = data.account && typeof data.account.balance_nano_usd === 'number' ? data.account.balance_nano_usd : null
                    var fresh = await api('status').catch(function () { return null })
                    var gain = null
                    if (fresh) {
                      st[1](fresh); tbStore.set({ loggedIn: Boolean(fresh.loggedIn), portalUrl: fresh.portalUrl })
                      if (before != null && fresh.account && fresh.account.balance_nano_usd > before) gain = ((fresh.account.balance_nano_usd - before) / 1e9).toFixed(2)
                    }
                    if (gain) {
                      balanceGain[1]({ amount: gain, ts: Date.now() })
                      window.setTimeout(function () { balanceGain[1](null) }, 8000)
                    }
                    tbStore.set({ notify: { kind: 'success', title: pageT('rechargeDone'), detail: '' } })
                  },
                }),
                innerToast[0] ? h('div', {
                  style: {
                    display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px',
                    borderRadius: 8, background: 'var(--dsw-alias-bg-layer-1, #f7f7f8)', fontSize: 13,
                  },
                },
                  h('span', { style: { color: innerToast[0].error ? '#d03050' : '#22a04a', fontWeight: 700 } }, innerToast[0].error ? '✕' : '✓'),
                  h('span', { style: { flex: 1 } }, innerToast[0].text),
                  (!innerToast[0].error && innerToast[0].kind === 'models') ? h('button', {
                    type: 'button', style: Object.assign({}, buttonStyle, { height: 24, padding: '0 10px', fontSize: 12 }),
                    onClick: function () {
                      innerToast[1](null)
                      tbStore.set({ authOpen: false })
                      window.setTimeout(function () {
                        var triggers = document.querySelectorAll('button[aria-haspopup="menu"]')
                        for (var q = 0; q < triggers.length; q++) {
                          var lb = triggers[q].getAttribute('aria-label') || ''
                          if (/选择模型|Select model/.test(lb)) { triggers[q].click(); return }
                        }
                      }, 80)
                    },
                  }, pageT('goSwitch')) : null,
                ) : null,
              )
            // 未登录分支已在上方以居中登录弹窗返回，这里只剩已登录的账户内容
            : null,
        ),
      )
    }

    /** 模块③:余额不足引导横幅(shell.overlay,30s 轮询 host watcher)。 */
    function LowBalanceOverlay() {
      var snap = useTbStore()
      var event = React.useState(null)
      var hiddenSeq = React.useState(null)

      React.useEffect(function () {
        var stopped = false
        async function tick() {
          try {
            var data = await api('low-balance')
            if (!stopped && data && data.event) event[1](data.event)
          } catch { /* 面板未登录等情况 */ }
        }
        tick()
        var timer = setInterval(tick, 30000)
        return function () { stopped = true; clearInterval(timer) }
      }, [])

      if (!event[0]) return null
      if (hiddenSeq[0] === event[0].seq) return null
      var portalUrl = (runtimeCtx && tbStore.state.portalUrl) || 'https://bank.skillpie.cn'
      return h('div', {
        style: {
          position: 'fixed', left: '50%', transform: 'translateX(-50%)', top: 12, zIndex: 2000,
          background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)',
          border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 10,
          boxShadow: '0 8px 30px rgba(0,0,0,0.18)', padding: '10px 14px',
          display: 'flex', alignItems: 'center', gap: 10, maxWidth: '86vw',
        },
      },
        h(CoinIcon, { size: 16 }),
        h('span', { style: { fontSize: 13 } }, pageT('lowBalanceTitle')),
        h('a', {
          href: portalUrl, target: '_blank', rel: 'noopener noreferrer',
          style: { fontSize: 13, color: 'var(--dsw-alias-label-link, #2563eb)', textDecoration: 'underline' },
        }, pageT('lowBalanceRecharge')),
        h('button', {
          type: 'button', style: buttonStyle,
          onClick: function () { hiddenSeq[1](event[0].seq) },
        }, pageT('dismiss')),
      )
    }

    /** 模块④:设置→模型页各 provider 卡片内的「共享到 TokenBank」(provider-card keyed 槽)。 */
    function DepositSlot(props) {
      var entry = props.provider || {}
      var isTokenbank = entry.provider === 'tokenbank' || entry.id === 'tokenbank' || entry.settingsNs === MODEL_NS && entry.provider === 'tokenbank'
      if (isTokenbank) return null // TokenBank 自己的卡片不需要自共享入口
      if (!props.configured) return null // 未配置的 provider 没有可共享的 Key
      var snap = useTbStore()
      if (snap.loggedIn === false) return null // 未登录 TokenBank 门户:共享无从谈起,不显示按钮

      var busy = React.useState(false)
      var deposited = React.useState(null) // null=未知,{depositId,status}

      var anchorRef = React.useRef(null)

      var credentialRef = React.useCallback(function () {
        // DSH 约定引用:大写路由 + _API_KEY(与 ui-settings-models deriveKeyRef 一致)
        return String(entry.provider).toUpperCase().replace(/[^A-Z0-9]+/g, '_') + '_API_KEY'
      }, [])

      React.useEffect(function () {
        var stopped = false
        api('deposit-state', { ref: credentialRef() }).then(function (data) {
          if (!stopped) deposited[1](data.deposited ? { depositId: data.depositId, status: data.status || 'active' } : null)
        }).catch(function () { if (!stopped) deposited[1](null) })
        return function () { stopped = true }
      }, [])

      var submit = React.useCallback(async function (groupId) {
        busy[1](true)
        try {
          var body = { ref: credentialRef() }
          if (groupId != null) body.groupId = Number(groupId) // 不带时服务端逐分组探活自动选
          var res = await api('deposit-configured', body)
          if (res && res.deposited === false) {
            // 服务端探活失败:Key 打不通上游,拒绝共享
            var detail = res.probe && (res.probe.detail || res.probe.reason)
            tbStore.set({ notify: { kind: 'error', title: pageT('probeFailed'), detail: detail ? String(detail) : '' } })
          } else {
            deposited[1]({ depositId: null, status: 'active' })
            var ok = pageT('depositDone')
            if (res.probe && res.probe.outcome === 'inconclusive') ok += '(' + pageT('probeInconclusive') + ')'
            if (res.result && res.result.deposits) ok += '\n' + pageT('modelListCount').replace('{n}', String(res.result.deposits))
            tbStore.set({ notify: { kind: 'success', title: ok, detail: '' } })
          }
        } catch (err) {
          tbStore.set({ notify: { kind: 'error', title: pageT('probeFailed'), detail: String(err.message || err) } })
        }
        busy[1](false)
      }, [])

      var cancel = React.useCallback(async function () {
        busy[1](true)
        try {
          var state = depositedRef.current
          if (!state || state.depositId == null) {
            // 状态未知时按掩码兜底查一次再取消共享
            var st = await api('deposit-state', { ref: credentialRef() })
            if (st.deposited && st.depositId != null) state = { depositId: st.depositId, status: st.status || 'active' }
          }
          if (!state || state.depositId == null) throw new Error(pageT('depositDone'))
          await api('deposits-status', { id: state.depositId, enabled: false })
          deposited[1]({ depositId: state.depositId, status: 'disabled' })
          tbStore.set({ notify: { kind: 'success', title: pageT('depositCancelled'), detail: '' } })
        } catch (err) {
          tbStore.set({ notify: { kind: 'error', title: pageT('depositCancel'), detail: String(err.message || err) } })
        }
        busy[1](false)
      }, [])

      // 余额不足被错误规则自动取消共享后，用户充值完可在这里一键恢复
      var depositAgain = React.useCallback(async function () {
        busy[1](true)
        try {
          var state = depositedRef.current
          if (!state || state.depositId == null) {
            var st = await api('deposit-state', { ref: credentialRef() })
            if (st.deposited && st.depositId != null) state = { depositId: st.depositId, status: st.status || 'active' }
          }
          if (!state || state.depositId == null) throw new Error(pageT('depositDone'))
          await api('deposits-status', { id: state.depositId, enabled: true })
          deposited[1]({ depositId: state.depositId, status: 'active' })
          tbStore.set({ notify: { kind: 'success', title: pageT('depositDone'), detail: '' } })
        } catch (err) {
          tbStore.set({ notify: { kind: 'error', title: pageT('depositSubmitNow'), detail: String(err.message || err) } })
        }
        busy[1](false)
      }, [])

      // 槽位渲染在卡片正文;按钮以「原生 DOM 节点」搬进行头操作区(编辑/删除左边)。
      // 关键:不能用 React 管理的节点搬运——React 重渲染按旧位置回收会抛
      // NotFoundError 并卸载整个模型区块(设置页整页空白的根因);原生节点
      // 不参与 reconciliation,怎么搬都安全。
      var busyRef = React.useRef(false)
      React.useEffect(function () { busyRef.current = busy[0] }, [busy[0]])

      React.useEffect(function () {
        var anchor = anchorRef.current
        if (!anchor) return undefined
        var host = anchor.closest('li')
        var observer = null
        var btn = document.createElement('button')
        btn.type = 'button'
        btn.addEventListener('click', function () {
          var state = depositedRef.current
          if (state == null) openGroupPicker(btn, function (gid) { submit(gid) })
          else if (state.status === 'disabled') depositAgain()
          else cancel()
        })
        var sync = function () {
          var state = depositedRef.current
          btn.disabled = busyRef.current
          btn.textContent = busyRef.current ? '…'
            : (state == null ? pageT('settingsDeposit')
              : state.status === 'disabled' ? pageT('depositSubmitNow') : pageT('depositCancel'))
          // 与编辑/删除按钮同款样式:直接复用 CSS Modules 类名
          var actions = btn.parentElement
          if (!actions) return
          var others = Array.prototype.filter.call(actions.querySelectorAll('button'), function (b) { return b !== btn })
          if (!others.length) return
          // 常规态取第一个(编辑),共享中取最后一个(取消共享,红色危险样式)
          var src = state != null && state.status !== 'disabled' ? others[others.length - 1] : others[0]
          if (src && src.className) { btn.className = src.className; btn.style.cssText = '' }
        }
        var place = function () {
          if (!anchor.isConnected) return
          var actions = host && host.querySelector('[class*="rowActions"]')
          if (!actions) return
          if (btn.parentElement === actions) return
          try {
            actions.insertBefore(btn, actions.firstChild)
            sync()
          } catch (e) { /* DOM 抢占竞态,下一轮 observer 自愈 */ }
        }
        anchor._syncDepositButton = sync
        sync()
        place()
        if (host && typeof MutationObserver === 'function') {
          observer = new MutationObserver(function () {
            // 稳态纯早退:按钮已在目标操作区就什么都不做
            var actions = host.querySelector('[class*="rowActions"]')
            if (!actions || btn.parentElement === actions) return
            place()
          })
          observer.observe(host, { childList: true, subtree: true })
        }
        return function () {
          if (observer) observer.disconnect()
          if (btn.parentElement) btn.parentElement.removeChild(btn)
        }
        // submit/cancel 是 useCallback([]) 稳定引用;depositedRef 定义于下方但 effect 运行时已就绪
      }, [])

      var isDeposited = deposited[0] != null
      var depositStatus = deposited[0] ? deposited[0].status : null
      var depositedRef = React.useRef(null)
      depositedRef.current = deposited[0]
      React.useEffect(function () {
        if (anchorRef.current && anchorRef.current._syncDepositButton) {
          anchorRef.current._syncDepositButton()
        }
      }, [isDeposited, depositStatus, busy[0]])

      // React 侧只渲染一个隐形锚点(真实按钮由上面的 effect 原生创建搬运)
      return h('span', { ref: anchorRef, style: { display: 'none' } })
    }

    function DepositHint() {
      var snap = useTbStore()
      var portal = (tbStore.get().portalUrl) || 'https://bank.skillpie.cn'
      var hintClosed = React.useState(false)
      // 初始值取当前登录态:挂载时已登录不算「登录跃迁」,避免误清关闭标记
      var prevLogin = React.useRef(Boolean(snap.loggedIn))
      React.useEffect(function () {
        if (!snap.loggedIn) { prevLogin.current = false; return }
        if (!prevLogin.current) {
          // 真正的「未登录 → 登录」跃迁:重新展示提示
          prevLogin.current = true
          try { window.sessionStorage.removeItem('tb-deposit-hint-closed') } catch (e) {}
          hintClosed[1](false)
        }
      }, [snap.loggedIn])
      React.useEffect(function () {
        try { if (window.sessionStorage.getItem('tb-deposit-hint-closed') === '1') hintClosed[1](true) } catch (e) {}
      }, [])
      if (hintClosed[0]) return null
      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 4, marginTop: 8, padding: '8px 12px', borderRadius: 10, background: 'var(--dsw-alias-interactive-bg-subtle, transparent)', border: '0.5px solid var(--dsw-alias-border-l3)' } },
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 12, lineHeight: '18px', color: 'var(--dsw-alias-label-secondary)' } },
          h('span', null, pageT('depositHint')),
          h('span', null, pageT('depositCase1')),
          h('span', null, pageT('depositCase2')),
          h('span', null, pageT('depositCase3')),
          h('span', null, pageT('depositCase4')),
          h('span', null, pageT('depositCase5')),
        ),
        h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' } },
          h('a', {
            href: portal, target: '_blank', rel: 'noreferrer',
            style: { fontSize: 12, color: 'var(--dsw-alias-label-link, var(--dsw-alias-label-primary))', textDecoration: 'none' },
          }, pageT('learnMore')),
          h('button', {
            type: 'button', title: pageT('dismissHint'), 'aria-label': pageT('dismissHint'),
            style: { border: 'none', background: 'transparent', cursor: 'pointer', padding: 2, display: 'inline-flex', alignItems: 'center', color: 'var(--dsw-alias-label-tertiary, #a0a3a8)' },
            onClick: function () {
              hintClosed[1](true)
              try { window.sessionStorage.setItem('tb-deposit-hint-closed', '1') } catch (e) {}
            },
          },
            h('svg', { viewBox: '0 0 24 24', width: 14, height: 14, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round' },
              h('path', { d: 'M18 6 6 18' }), h('path', { d: 'm6 6 12 12' })),
          ),
        ),
      )
    }

    function FooterStatus() {
      var status = React.useState(null)

      React.useEffect(function () {
        var stopped = false
        async function tick() {
          try {
            var data = await api('status')
            if (!stopped) {
              status[1](data)
              tbStore.set({ loggedIn: Boolean(data.loggedIn), portalUrl: data.portalUrl })
            }
          } catch { /* host 暂不可达 */ }
        }
        tick()
        var timer = setInterval(tick, 60000)
        return function () { stopped = true; clearInterval(timer) }
      }, [])

      if (!status[0]) return null
      var data = status[0]
      return h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } },
        h('span', {
          style: {
            width: 8, height: 8, borderRadius: '50%',
            background: data.loggedIn ? 'var(--dsw-alias-label-success, #2e7d32)' : 'var(--dsw-alias-label-warning, #b26a00)',
            display: 'inline-block', flex: 'none',
          },
        }),
        data.loggedIn ? pageT('connectedAs').replace('{email}', String(data.email || '')) : pageT('notConnected'),
      )
    }


    /**
     * 读 llm-pi-ai 命名空间的当前视图。settings.describe().namespaces 运行时是
     * **数组**(每项 { ns, value, revision, … };官方 ui-settings-models 用 Map 按 ns 取),
     * 之前按字符串下标取恒为 undefined → revision 一直是 undefined(等于无条件写)。
     */
    async function readModelNamespaceView(ctx) {
      const describe = await ctx.remote.settings.describe()
      const list = Array.isArray(describe?.namespaces) ? describe.namespaces : []
      const view = list.find(function (v) { return v && v.ns === MODEL_NS })
      return view && typeof view.revision === 'number' ? view : null
    }

    /** 只比较我们自己写入的字段(value 是「解析后」的值,可能带 schema 默认字段,不能整体 JSON 比)。 */
    function sameProviderProfile(a, b) {
      if (!a || !b) return false
      return a.displayName === b.displayName
        && a.apiKeyEnv === b.apiKeyEnv
        && a.api === b.api
        && a.baseURL === b.baseURL
        && JSON.stringify(a.models || []) === JSON.stringify(b.models || [])
    }

    /* ── 模型标签 ──────────────────────────────────────────────────────────
     * 会员专享分组的模型对非会员「可见、不可用」(网关返回 403 引导充值)。宿主模型
     * 选择器不给自定义 provider 开模型徽标(llm-pi-ai 的 profile 没有 badge 字段),但
     * 模型名外层留了稳定钩子 span[data-provider-id][data-model-id](触发器、根菜单
     * 当前值、选项行三处都有)。这里按模型 id 生成 ::after 规则,在模型名后补一枚
     * 小标签:会员用橙色「会员」,普通共享模型用蓝色「共享」,不占槽位、不替换宿主
     * 渲染。文案随界面语言变化时重写。 */
    var memberModelIds = []
    var sharedModelIds = []
    var memberTagCss = null // 已写入 <style> 的文本;null = 尚未写入
    var memberTagStyleEl = null
    var memberTagRequested = false // 本次页面加载是否已主动拉过目录

    /** CSS 字符串转义(反斜杠与双引号)。 */
    function cssString(value) {
      return '"' + String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"'
    }

    /** 模型标签样式:会员与共享模型各一条规则;对应分组为空或没有文案时省略。 */
    function buildModelTagCss(memberIds, sharedIds, memberLabel, sharedLabel) {
      var base = ';display:inline-block;flex:none;margin-left:4px;padding:0 6px;border-radius:999px'
        + ';font-size:11px;line-height:16px;font-style:normal;letter-spacing:0;text-align:center'
        + ';white-space:nowrap;vertical-align:baseline;position:relative;top:-0.05em'
      function rule(ids, label, color, background, weight) {
        var list = (ids || []).filter(function (id, i) {
          return typeof id === 'string' && id !== '' && ids.indexOf(id) === i
        })
        if (list.length === 0 || !label) return ''
        var selectors = list.map(function (id) {
          // 输入框下方的当前模型(触发器,模型名 span 在 *triggerLabel 容器里)不显示
          // 标签:常驻展示太吵,标签只留在模型菜单里
          return 'span[data-provider-id=' + cssString(MODEL_ROUTE) + '][data-model-id=' + cssString(id) + ']'
            + ':not([class*=triggerLabel]):not([class*=triggerLabel] *)::after'
        })
        return selectors.join(',')
          + '{content:' + cssString(label) + base + ';font-weight:' + weight + ';color:' + color + ';background:' + background + '}'
      }
      return [
        rule(memberIds, memberLabel, '#fff', '#ff4f1f', 600),
        rule(sharedIds, sharedLabel, 'var(--dsw-alias-state-business-primary,#2563eb)', 'var(--dsw-alias-state-business-tertiary,#e8f1ff)', 500),
      ].filter(Boolean).join('\n')
    }

    /** 把会员/共享模型集合写进 <style>;文本没变就不碰 DOM。 */
    function renderMemberTag() {
      var css = buildModelTagCss(memberModelIds, sharedModelIds, pageT('memberTag'), pageT('sharedTag'))
      if (css === memberTagCss) return
      memberTagCss = css
      if (memberTagStyleEl) memberTagStyleEl.textContent = css
    }

    /** 记录本次模型目录里的会员/共享模型:门户目录用 memberOnly/shared 明确标记,
     *  /v1/models 回落列表没有分类信息,不猜标签。 */
    function setMemberModels(list) {
      var memberIds = []
      var sharedIds = []
      var items = Array.isArray(list) ? list : []
      for (var i = 0; i < items.length; i++) {
        var item = items[i]
        var id = typeof item === 'string' ? item : (item && typeof item === 'object' ? item.id : '')
        if (typeof id !== 'string' || id === '' || memberIds.includes(id) || sharedIds.includes(id)) continue
        if (item && typeof item === 'object' && item.memberOnly === true) memberIds.push(id)
        else if (item && typeof item === 'object' && item.shared === true) sharedIds.push(id)
      }
      memberModelIds = memberIds
      sharedModelIds = sharedIds
      renderMemberTag()
    }

    /** 页面刚打开时标签是空的(目录同步由点击模型选择器/登录触发)。登录态下主动拉一次
     *  目录,只更新标签、不写 credentials/settings;没拉到就等下一次模型同步。 */
    async function refreshMemberTag(accessKey) {
      if (memberTagRequested) return
      memberTagRequested = true
      try {
        var models = await api('gateway-models', { accessKey: accessKey })
        setMemberModels(Array.isArray(models) ? models : ((models && (models.models || models.list)) || []))
      } catch (e) {
        memberTagRequested = false // 允许下次挂载再试
      }
    }

    /* ── 凭据写入去重 ──────────────────────────────────────────────────────
     * credentials.set 即使值未变也会重写并广播 credentials/reference-updated,宿主
     * ModelDirectoryResolver 收到后立刻 catalog.refresh()(菜单会闪一下「正在刷新
     * 模型列表…」)。点「模型」行每次都查目录,但 accessKey 通常没变,这里按
     * FNV-1a 64 位指纹(持久化在 localStorage,只用于去重)+ credentials.describe
     * 确认引用仍配置后跳过写入;换号/重新登录导致指纹变化、或引用被删掉时才写。 */
    var CREDENTIAL_FINGERPRINT_KEY = 'tb-credential-fingerprint'
    var lastStoredAccessKey = null

    function accessKeyFingerprint(accessKey) {
      try {
        // 同步计算(不依赖安全上下文里的 crypto.subtle,也不拖慢每次同步)
        var hash = 0xcbf29ce484222325n
        var prime = 0x100000001b3n
        var mask = 0xffffffffffffffffn
        for (var i = 0; i < accessKey.length; i++) {
          hash ^= BigInt(accessKey.charCodeAt(i))
          hash = (hash * prime) & mask
        }
        return hash.toString(16)
      } catch (e) { /* 没有 BigInt 的环境退回按本页内存去重 */ }
      return null
    }

    function readStoredFingerprint() {
      try {
        if (typeof window !== 'undefined' && window.localStorage) return window.localStorage.getItem(CREDENTIAL_FINGERPRINT_KEY)
      } catch (e) {}
      return null
    }

    function writeStoredFingerprint(fingerprint) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) window.localStorage.setItem(CREDENTIAL_FINGERPRINT_KEY, fingerprint)
      } catch (e) {}
    }

    async function storeAccessKeyIfNeeded(ctx, accessKey) {
      var fingerprint = accessKeyFingerprint(accessKey)
      var known = lastStoredAccessKey === accessKey
        || (fingerprint !== null && readStoredFingerprint() === fingerprint)
      if (known) {
        if (!(ctx.remote.credentials && typeof ctx.remote.credentials.describe === 'function')) return
        try {
          var response = await ctx.remote.credentials.describe([KEY_REF])
          // 兼容两种 remote 返回形态:直接返回记录表,或 RemoteResult { ok, value }
          var info = response && response.ok === true && response.value ? response.value : response
          if (info && info[KEY_REF] && info[KEY_REF].configured) {
            lastStoredAccessKey = accessKey
            return
          }
        } catch (e) { /* describe 失败时按需写入 */ }
      }
      // typed gateway 契约:credentials/set 就是两个位置参数 (ref, value)
      // (packages/api/remotes/lib/client.js zod: parameter_0=ref, parameter_1=value)
      const stored = await ctx.remote.credentials.set(KEY_REF, accessKey)
      if (stored && stored.ok === false) throw new Error(stored.error?.message || 'failed to store key')
      lastStoredAccessKey = accessKey
      if (fingerprint) writeStoredFingerprint(fingerprint)
    }

    /**
     * OpenAI SDK 只在 baseURL 后追加 `/chat/completions` 或 `/responses`，
     * 而 TokenBank 网关路由统一带 `/v1`；Anthropic SDK 自己追加 `/v1/messages`，
     * 所以只有 Anthropic 协议直接使用门户根地址。
     */
    function modelProviderBaseURL(baseURL, api) {
      const normalized = String(baseURL || '').trim().replace(/\/+$/, '')
      if (api === 'anthropic-messages' || /\/v1$/.test(normalized)) return normalized
      return normalized + '/v1'
    }

    /**
     * Mirror CustomProviderCard: store the credential reference, then set
     * providers.tokenbank fenced on the revision we just read. 与已存 profile
     * 完全一致时跳过 settings 写入(避免每次点击选择器都 bump revision 并触发
     * 一次宿主模型目录刷新)。Returns { ok, changed, count, conflict? }.
     */
    async function addProviderToModels(ctx, baseURL, models) {
      if (!models.accessKey) throw new Error('credentials.set: empty access key (gateway-models response lost the key field?)')
      // 模型标签跟随最新目录,不依赖 settings 是否真的写入(页面刷新后首次同步 profile
      // 往往没变,但标签样式是空的,必须补)。memberOnly/shared 只进标签,不进 provider entries。
      setMemberModels(models.list)
      // 凭据未变化时不重复写(避免宿主模型目录刷新造成菜单闪烁);引用被删掉时会补写。
      await storeAccessKeyIfNeeded(ctx, models.accessKey)

      const entries = (models.list || []).map(function (item) {
        if (typeof item === 'string') return { id: item }
        const entry = { id: item.id }
        // 别名一律留空 = 显示名与模型 id 一致(用户要求;display_name 不再下发)
        if (Array.isArray(item.input) && item.input.length > 0) entry.input = item.input
        // 推理档位:{off:null,low:'low',high:'high',...} → profile 的 reasoningEfforts
        if (item.reasoningEfforts && Object.keys(item.reasoningEfforts).length > 0) entry.reasoningEfforts = item.reasoningEfforts
        if (item.contextWindow) entry.contextWindow = item.contextWindow
        if (item.maxTokens) entry.maxTokens = item.maxTokens
        return entry
      })
      // 分组渠道协议(claude→anthropic-messages);未知仍按 openai-completions
      const api = models.protocol === 'anthropic-messages' || models.protocol === 'openai-responses'
        ? models.protocol
        : 'openai-completions'
      const profile = {
        displayName: 'TokenBank',
        apiKeyEnv: KEY_REF,
        api,
        baseURL: modelProviderBaseURL(baseURL, api),
        models: entries,
      }
      const existing = await readModelNamespaceView(ctx)
      const current = existing ? existing.value?.providers?.[MODEL_ROUTE] : undefined
      if (sameProviderProfile(current, profile)) return { ok: true, changed: false, count: entries.length }
      const response = await ctx.remote.settings.mutate(MODEL_NS,
        [{ op: 'set', path: ['providers', MODEL_ROUTE], value: profile }], existing ? existing.revision : undefined)
      if (response && response.ok === false) {
        if (response.error?.code === 'settings/conflict') return { ok: false, conflict: true }
        throw new Error(response.error?.message || 'settings write refused')
      }
      return { ok: true, changed: true, count: entries.length }
    }

    /**
     * 拉一次网关模型目录并写入 provider(status → gateway-models → addProviderToModels)。
     * 未登录(status 无 accessKey)返回 null。返回 { count, changed, conflict }。
     * 登录流程、手动「获取模型」、点击选择器三条路径共用。
     */
    async function syncModelsFromGateway() {
      if (!runtimeCtx || !runtimeCtx.remote || !runtimeCtx.remote.settings) return null
      const fresh = await api('status')
      if (!fresh || !fresh.accessKey) return null
      const models = await api('gateway-models', { accessKey: fresh.accessKey })
      const list = Array.isArray(models) ? models : (models?.models || models?.list || [])
      const res = await addProviderToModels(runtimeCtx, fresh.baseURL || fresh.portalUrl || 'https://bank.skillpie.cn',
        { accessKey: fresh.accessKey, list: list, protocol: models && models.protocol })
      return { count: list.length, changed: Boolean(res && res.changed), conflict: Boolean(res && res.conflict) }
    }

    /* ── 点击模型菜单里的「模型」二级入口 → 立即同步一次 ───────────────────
     * 一级触发器(打开根菜单)不同步;只有点根菜单里的「模型」行(进入模型列表)
     * 才立即拉最新目录,每次点击都查,不做节流。宿主 ModelDirectoryResolver 订阅
     * settings/document-updated 等事件后会 catalog.refresh(),已打开的列表会原地补齐。 */
    var MODEL_ROW_RE = /^(模型|Model|モデル|modelo|Modèle|Modell|Модель|Modelo)$/
    var modelSyncState = { lastCount: null, inflight: false }

    function onModelTriggerClick(ev) {
      try {
        var target = ev && ev.target
        var el = target && typeof target.closest === 'function' ? target.closest('button[role="menuitem"]') : null
        if (!el) return
        // 只认模型菜单根面板里的「模型」行:第一个 span(cellLabel)文案精确匹配;
        // 「推理等级」、团队协作等其它行,以及一级触发器本身都不触发
        var labelSpan = el.querySelector('span')
        var rowText = labelSpan ? (labelSpan.textContent || '').trim() : ''
        if (!MODEL_ROW_RE.test(rowText)) return
        // 未登录态点击:一个请求都不发(本地登录态由各组件挂载/登录流程写入 tbStore)
        var snap = tbStore.get()
        if (!snap || !snap.loggedIn) return
        if (modelSyncState.inflight) return // 上一笔查询在途时不再叠加
        modelSyncState.inflight = true
        syncModelsFromGateway().then(function (res) {
          modelSyncState.inflight = false
          if (!res) return // 未登录:不记时间,登录后首次点击照常同步
          var prev = modelSyncState.lastCount
          modelSyncState.lastCount = res.count
          // 静默刷新;仅模型数量变化时提示(首次由登录流程提示,这里 prev 为 null 不弹)
          if (prev != null && prev !== res.count) {
            tbStore.set({ notify: { kind: 'success', title: pageT('modelListUpdated').replace('{n}', String(res.count)), detail: '' } })
          }
        }).catch(function (e) {
          modelSyncState.inflight = false
          console.warn('[dsh-tokenhub] click sync models failed:', String(e && e.message || e))
        })
      } catch (e) { /* document 监听器内异常不能冒泡到宿主 */ }
    }

    /* ── 非会员点击会员专享模型:阻止切换并弹提示 ─────────────────────────
     * 模型菜单行是 button[role="menuitemradio"],其模型名 span 带
     * data-provider-id/data-model-id。捕获阶段拦下点击:当前选中的模型保持不变,
     * 键盘 Enter/Space 触发的原生 click 也会走到这里。 */
    function onMemberModelClick(ev) {
      try {
        var target = ev && ev.target
        if (!target || typeof target.closest !== 'function') return
        var row = target.closest('button[role="menuitemradio"]')
        if (!row) return
        var label = row.querySelector('span[data-provider-id="' + MODEL_ROUTE + '"][data-model-id]')
        if (!label) return
        var modelId = label.getAttribute('data-model-id')
        if (!modelId || memberModelIds.indexOf(modelId) === -1) return
        var memberState = tbStore.get()
        var paidBalanceKnown = memberState.memberPaidBalanceNanoUSD !== null && memberState.memberPaidBalanceNanoUSD !== undefined
        var hasPaidBalance = !paidBalanceKnown || memberState.memberPaidBalanceNanoUSD > 0
        if (memberState.isMember === true && hasPaidBalance) return
        ev.preventDefault()
        ev.stopPropagation()
        if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation()
        tbStore.set({ notify: { kind: 'error', title: pageT('memberOnlyToast'), detail: pageT('memberOnlyToastDetail') } })
      } catch (e) { /* document 监听器内异常不能冒泡到宿主 */ }
    }

    /** 退出登录:从模型列表移除 TokenBank provider(尽力而为,失败不阻塞登出)。 */
    async function removeProviderFromModels(ctx) {
      setMemberModels([]) // provider 都移除了,会员/共享标签一并清掉
      try {
        const existing = await readModelNamespaceView(ctx)
        const revision = existing ? existing.revision : undefined
        const response = await ctx.remote.settings.mutate(MODEL_NS,
          [{ op: 'unset', path: ['providers', MODEL_ROUTE] }], revision)
        if (response && response.ok === false) {
          // 目标不存在(settings/target-missing 之类)视为已删除
          console.warn('[dsh-tokenhub] remove provider:', response.error?.code || response.error?.message)
        }
      } catch (e) {
        console.warn('[dsh-tokenhub] remove provider failed:', String(e && e.message || e))
      }
    }

    /* ── auth forms ─────────────────────────────────────────────────────── */

    /** 剪贴板兜底：webview 没有 navigator.clipboard 权限时用临时 textarea + execCommand 复制。返回是否成功。 */
    function fallbackCopy(text) {
      var ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      var ok = false
      try { ok = document.execCommand('copy') === true } catch (e) { /* 尽力而为 */ }
      try { document.body.removeChild(ta) } catch (e2) { /* 节点可能已被宿主移除 */ }
      return ok
    }

    /** 复制文本：优先 navigator.clipboard，失败/不可用时退回 execCommand。返回 Promise<boolean>。 */
    function copyText(text) {
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          var p = navigator.clipboard.writeText(text)
          if (p && typeof p.then === 'function') {
            return p.then(function () { return true }, function () {
              try { return fallbackCopy(text) } catch (e) { return false }
            })
          }
          return Promise.resolve(true)
        }
      } catch (e) { /* 退回 execCommand */ }
      try { return Promise.resolve(fallbackCopy(text)) } catch (e2) { return Promise.resolve(false) }
    }

    /** 登录等待卡片：微信登录必须在系统浏览器里完成（微信授权页的 CSP 不允许在 iframe 内回跳），
     *  所以这里只做三件事：申请配对码 → 尝试用系统浏览器打开官网登录页(带 ?pair=<code>) → 轮询配对结果。
     *  有些电脑不会自动跳转到浏览器：底部常驻等宽「点击登录」按钮，点击后再次尝试打开并复制登录链接 +
     *  toast 提示，用户也能手动把链接粘贴到任意浏览器完成登录。 */
    function AuthCard(props) {
      var t = pageT
      var onAuthed = props.onAuthed
      var portalUrl = String(tbStore.state.portalUrl || 'https://bank.skillpie.cn').replace(/\/+$/, '')

      var pairCode = React.useState('')
      var pairLoginUrl = React.useState('')
      var failed = React.useState('') // '' | 'start' | 'expired'
      var attempt = React.useState(0)
      var pairUrl = pairCode[0] ? (pairLoginUrl[0] || portalUrl + '/?pair=' + pairCode[0]) : ''

      var startAnother = function () {
        pairCode[1]('')
        failed[1]('')
        attempt[1](attempt[0] + 1)
      }

      // 申请配对码并尝试自动打开浏览器（重试时重新申请一个）
      React.useEffect(function () {
        var stopped = false
        pairCode[1]('')
        failed[1]('')
        api('pair-start').then(function (started) {
          if (stopped) return
          if (!started || !started.code) { failed[1]('start'); return }
          pairCode[1](started.code)
          pairLoginUrl[1](started.loginUrl || '')
          // 自动打开只是尽力而为：失败不拦流程，底部「点击登录」可以再次打开并复制链接
          return api('open-external', { url: started.loginUrl || (portalUrl + '/?pair=' + started.code) }).then(function (res) {
            if (!stopped && res && res.ok === false) { /* 交给「点击登录」兜底 */ }
          }).catch(function () {})
        }).catch(function () { if (!stopped) failed[1]('start') })
        return function () { stopped = true }
      }, [portalUrl, attempt[0]])

      // 轮询配对结果：拿到会话后走统一的登录后流程；失败/超时后停止轮询
      React.useEffect(function () {
        if (!pairCode[0] || failed[0]) return
        var stopped = false
        var timer = null
        var tick = async function () {
          if (stopped) return
          try {
            var res = await api('pair-poll', { code: pairCode[0] })
            if (stopped) return
            if (res && res.status === 'confirmed') { pairCode[1](''); await onAuthed(); return }
            if (res && (res.status === 'expired' || res.status === 'unknown')) { failed[1]('expired'); return }
          } catch (err) { /* 网络抖动：下一轮再试 */ }
          if (!stopped && !failed[0]) timer = window.setTimeout(tick, 2000)
        }
        timer = window.setTimeout(tick, 1500)
        return function () { stopped = true; if (timer) window.clearTimeout(timer) }
      }, [pairCode[0], failed[0]])

      var boxStyle = { width: '100%', boxSizing: 'border-box', padding: '14px 14px 12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textAlign: 'center' }
      var fullButtonStyle = Object.assign({}, primaryButtonStyle, {
        width: '100%', boxSizing: 'border-box', justifyContent: 'center', display: 'inline-flex', alignItems: 'center',
      })
      // 点击登录：再试一次系统浏览器，同时把登录链接复制到剪贴板并 toast（有些电脑不会自动跳浏览器）
      var clickLogin = function () {
        if (!pairUrl) return
        copyText(pairUrl).then(function (ok) {
          tbStore.set({
            notify: {
              kind: ok ? 'success' : 'error',
              title: ok ? pageT('pairLinkCopied') : pageT('pairLinkCopyFailed'),
              detail: ok ? '' : pairUrl,
              seq: Date.now(),
            },
          })
        })
        api('open-external', { url: pairUrl }).catch(function () {})
      }
      if (failed[0]) {
        return h('div', { style: boxStyle },
          h('div', { style: errorStyle }, t(failed[0] === 'expired' ? 'pairExpired' : 'pairStartFailed')),
          h('button', { type: 'button', style: fullButtonStyle, onClick: startAnother }, t('retry')),
          h('button', { type: 'button', style: quietLinkStyleShared, onClick: props.onClose }, t('pairCancel')),
        )
      }
      return h('div', { style: boxStyle },
        h('div', { style: { width: 22, height: 22, border: '2px solid var(--dsw-alias-border-l1)', borderTopColor: '#ff4f1f', borderRadius: '50%', animation: 'tb-spin 0.9s linear infinite' } }),
        h('div', { style: { fontSize: 13, fontWeight: 600 } }, t('pairWaiting')),
        h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, t('pairWaitingSub')),
        h('button', { type: 'button', style: quietLinkStyleShared, onClick: props.onClose }, t('pairCancel')),
        h('button', {
          type: 'button',
          style: Object.assign({}, fullButtonStyle, { opacity: pairUrl ? 1 : 0.5, cursor: pairUrl ? 'pointer' : 'default' }),
          disabled: !pairUrl,
          onClick: clickLogin,
        }, t('pairClickLogin')),
      )
    }


    /* ── logged-in cards ────────────────────────────────────────────────── */

    /** 侧栏主视图:完整门户网页内嵌(dsh-skillhub 模式),工具栏带刷新与外链。 */
    function EmbeddedPortal() {
      var loadedState = React.useState(false)
      var loaded = loadedState[0], setLoaded = loadedState[1]
      var tickState = React.useState(0)
      var tick = tickState[0], setTick = tickState[1]
      var portal = tbStore.state.portalUrl || 'https://bank.skillpie.cn'
      var reload = React.useCallback(function () {
        setLoaded(false)
        setTick(function (v) { return v + 1 })
      }, [])
      return h('div', {
        style: {
          height: '100%', minHeight: 0, boxSizing: 'border-box',
          background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)',
          display: 'flex', flexDirection: 'column',
        },
      },
        h('div', {
          style: {
            display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px',
            borderBottom: '1px solid var(--dsw-alias-border-l1)',
          },
        },
          h(CoinIcon, { size: 16 }),
          h('span', { style: { fontSize: 13, fontWeight: 600 } }, pageT('title')),
          h('span', { style: { flex: 1 } }),
          h('button', {
            type: 'button', onClick: reload, title: pageT('reload'), 'aria-label': pageT('reload'),
            style: {
              display: 'inline-flex', alignItems: 'center', gap: 6, height: 26, padding: '0 10px',
              borderRadius: 7, border: '1px solid var(--dsw-alias-border-l1)', cursor: 'pointer',
              background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)', fontSize: 12,
            },
          }, pageT('reload')),
          h('a', {
            href: portal, target: '_blank', rel: 'noopener noreferrer',
            style: {
              display: 'inline-flex', alignItems: 'center', height: 26, padding: '0 10px',
              borderRadius: 7, border: '1px solid var(--dsw-alias-border-l1)',
              background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)',
              fontSize: 12, textDecoration: 'none',
            },
          }, pageT('openPortal')),
        ),
        h('div', { style: { position: 'relative', flex: 1, minHeight: 0, background: '#ffffff' } },
          !loaded ? h('div', {
            style: {
              position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--dsw-alias-label-secondary)', fontSize: 13, background: 'var(--dsw-alias-bg-base)',
            },
          }, pageT('loading')) : null,
          h('iframe', {
            key: tick,
            src: portal,
            title: pageT('title'),
            onLoad: function () { setLoaded(true) },
            style: {
              position: 'absolute', inset: 0, width: '100%', height: '100%',
              border: 'none', display: loaded ? 'block' : 'none',
            },
            allow: 'clipboard-write',
          }),
        ),
      )
    }

    /* ── module ─────────────────────────────────────────────────────────── */

    // ======================================================================
    // 注入在 factory(require) 内,可用 factory 的 require 取 react;
    // ======================================================================
    return {
      name: 'dsh-tokenhub',
      // 'remote' 是宿主服务名(remote.settings/remote.credentials 挂在它下面);
      // 只写子路径会报 cannot get property "remote" without inject
      inject: ['slots', 'locale', 'remote', 'remote.settings', 'remote.credentials'],
      apply: function (ctx) {
      // Frizon 子集字体(@font-face);颜色用 currentColor,暗色模式自动反白
      if (typeof document !== 'undefined' && document.head) {
        var wmCss = document.createElement('style')
        wmCss.textContent = "@font-face{font-family:'FrizonLocal';src:url(data:font/woff;base64," + FRIZON_WOFF + ") format('woff')}body[data-ds-dark-theme] .tb-wordmark{color:#ffffff!important}.tb-wordmark{transition:color .15s ease}a:hover .tb-wordmark{color:#2f6bff!important}"
        document.head.appendChild(wmCss)
        // 余额 pill 登录闪烁 5s 提示可点击
        var flashCss = document.createElement('style')
        flashCss.textContent = '@keyframes tb-spin{to{transform:rotate(360deg)}}.tb-balance-flash{color:#ff7a3d!important;box-shadow:inset 0 0 0 1px #ff7a3d}#tb-entry-btn{border-radius:var(--dsw-radius-sm, 8px)}#tb-entry-btn:hover,#tb-entry-btn.tb-balance-open{background:var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,.08))!important;color:var(--dsw-alias-label-secondary, #888)!important}'
        document.head.appendChild(flashCss)
        ctx.effect(function () {
          return function () { if (flashCss.parentNode) flashCss.parentNode.removeChild(flashCss) }
        }, 'dsh-tokenhub: balance flash style')
        // 入口按钮 hover 形态:灰底 + 箭头反转(与模型选择器 hover 一致)
        var entryCss = document.createElement('style')
        entryCss.textContent = '@keyframes tb-balance-gain{0%{opacity:0;transform:translateY(4px)}25%{opacity:1;transform:translateY(0)}75%{opacity:1}100%{opacity:0;transform:translateY(-6px)}}' + '.tb-entry-open .tb-entry-chevron{transition:transform .15s ease;transform:rotate(180deg)}' + '.tb-nick:hover .tb-nick-pen{opacity:1}' + '.tb-nick-pen{color:#ff4f1f}' + '.tb-msg-scroll::-webkit-scrollbar{width:8px}' + '.tb-msg-scroll::-webkit-scrollbar-thumb{background:var(--dsw-alias-border-l2,#c9ccd1);border-radius:999px;border:2px solid transparent;background-clip:padding-box}' + '.tb-msg-scroll::-webkit-scrollbar-thumb:hover{background:var(--dsw-alias-label-secondary,#888);background-clip:padding-box;border:2px solid transparent}' + '.tb-msg-scroll{scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l2,#c9ccd1) transparent}' + '@media (max-width:600px){.tb-entry-bal{display:none!important}}' + '@media (max-width:640px){.tb-trade-sheet{max-width:calc(100vw - 16px)!important;padding:14px!important}}' + '@media (max-width:760px){.tb-trade-sheet{height:auto!important;max-height:88vh;overflow:auto!important}}'
        document.head.appendChild(entryCss)
        ctx.effect(function () {
          return function () { if (entryCss.parentNode) entryCss.parentNode.removeChild(entryCss) }
        }, 'dsh-tokenhub: entry hover style')
        // 模型标签样式:文本由模型目录同步结果驱动(见 setMemberModels),dispose 时移除
        var memberTagStyle = document.createElement('style')
        memberTagStyle.id = 'tb-member-tag-style'
        memberTagStyle.textContent = memberTagCss || ''
        document.head.appendChild(memberTagStyle)
        memberTagStyleEl = memberTagStyle
        ctx.effect(function () {
          return function () {
            memberTagStyleEl = null
            if (memberTagStyle.parentNode) memberTagStyle.parentNode.removeChild(memberTagStyle)
          }
        }, 'dsh-tokenhub: member tag style')

      }
      ctx.effect(function () {
          return ctx.locale.register(NS, { zh: zh, en: en })
        }, 'dsh-tokenhub: dictionaries')

        pageT = (ctx.locale && typeof ctx.locale.bind === 'function')
          ? ctx.locale.bind(NS)
          : function (key) { return (zh[key] != null ? zh[key] : (en[key] != null ? en[key] : key)) }

        // 界面语言切换 → 「会员」标签文案重写(词典登记与语言切换都会通知)。
        if (ctx.locale && typeof ctx.locale.subscribe === 'function') {
          ctx.effect(function () { return ctx.locale.subscribe(renderMemberTag) }, 'dsh-tokenhub: member tag locale')
        }

        /* ── 模块②③④:选择器入口 + 弹层 + 设置页共享/状态 ── */
        runtimeCtx = ctx

        // 点击模型菜单根面板的「模型」行进入列表(捕获阶段)→ 立即同步一次最新模型目录;
        // 一级触发器(打开根菜单)不同步。宿主订阅 settings/document-updated 后会原地刷新已打开的菜单。
        // dispose 时移除监听。
        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
          document.addEventListener('click', onModelTriggerClick, true)
          document.addEventListener('click', onMemberModelClick, true)
          ctx.effect(function () {
            return function () {
              modelSyncState.inflight = false
              document.removeEventListener('click', onModelTriggerClick, true)
              document.removeEventListener('click', onMemberModelClick, true)
            }
          }, 'dsh-tokenhub: model picker click sync')
        }

        // 输入框工具行、模型选择器左侧的紧凑入口按钮(弹账户/注册窗;登录态展示 LOGO+余额)
        ctx.slots.inject('conversation.input.right', function () {
          return ctx.slots.register({
            name: 'conversation.input.right',
            id: 'dsh-tokenhub-entry',
            order: 0,
            locale: NS,
          }, ComposerEntry)
        })

        // 同一个槽只 inject 一次:多次 inject 会互相覆盖(之前 auth 注册被
        // lowbalance 顶掉,菜单点击后弹窗不渲染)。三个 overlay 一次注册齐。
        ctx.slots.inject('shell.overlay', function () {
          ctx.slots.register({
            name: 'shell.overlay',
            id: 'dsh-tokenhub-notify',
            locale: NS,
            inject: function () { return {} },
          }, NotifyOverlay)
          ctx.slots.register({
            name: 'shell.overlay',
            id: 'dsh-tokenhub-auth',
            locale: NS,
          }, EntryOverlay)
          ctx.slots.register({
            name: 'shell.overlay',
            id: 'dsh-tokenhub-lowbalance',
            locale: NS,
          }, LowBalanceOverlay)
          ctx.slots.register({
            name: 'shell.overlay',
            id: 'dsh-tokenhub-trading',
            locale: NS,
          }, TradingOverlay)
          ctx.slots.register({
            name: 'shell.overlay',
            id: 'dsh-tokenhub-messages',
            locale: NS,
          }, MessagesOverlay)
          return ctx.slots.register({
            name: 'shell.overlay',
            id: 'dsh-tokenhub-deposit',
            locale: NS,
          }, DepositOverlay)
        })

        ctx.slots.inject('settings.models.provider-card', function () {
          return ctx.slots.register({
            name: 'settings.models.provider-card',
            key: MODEL_NS,
            locale: NS,
          }, DepositSlot)
        })

        ctx.slots.inject('settings.models.footer', function () {
          ctx.slots.register({
            name: 'settings.models.footer',
            id: 'dsh-tokenhub-hint',
            order: 89,
            locale: NS,
          }, DepositHint)
        })
        // 调试句柄:无头验证/排障用,直接驱动全局状态(弹窗等);rechargePanel/parseQrSvg 供冒烟测试单独渲染充值面板
        if (typeof window !== 'undefined') window.__TB__ = { openDeposit: function () { tbStore.set({ depositOpen: true }) }, store: tbStore, rechargePanel: InlineRecharge, parseQrSvg: parseQrSvg }
      },
    }
  },
})
/**
 * dsh-wecoup 客户端半：左侧栏「查券助手」面板。
 * 多租户形态：绑定（skillpie 微信登录 + ClawBot 扫码）在网页端完成，
 * 面板展示全部已绑定 bot（含绑定的 skillpie 账号）、运行状态、欢迎语和解绑入口。
 */
window.__ModuleLoader__.load({
  id: "dsh-wecoup",
  factory: (require) => {
    const React = require("react");
    const h = React.createElement;
    const exports = {};
    const NS = "dsh-wecoup";
    const API = "/dsh-wecoup/api";
    const PANEL = "coupons";
    const POLL_MS = 3000;
    const POLL_LOGIN_MS = 1500;
    const MAX_WELCOME = 500;

    const zh = {
      sidebarLabel: "查券助手",
      title: "微小券",
      subtitle: "微信列表里的神券管家",
      heroTitle1: "微信列表里的",
      heroTitle2: "神券",
      heroTitle3: "管家",
      heroSubtitlePrefix: "微信登录后绑定你的 ",
      heroSubtitleSuffix: "，商品链接、淘口令直接查券，商品名获取全网搜索链接；下单自动攒积分，满 100 积分可兑换到微信零钱。",
      heroH1Title: "发链接/口令直接查券",
      heroH1Desc: "淘宝、京东的商品链接、淘口令直接回优惠和返利积分；发商品名则给出全网搜索链接。",
      heroH2Title: "下单自动攒积分",
      heroH2Desc: "订单自动同步，返利积分记入账户；满 100 积分（1 元）即可兑换到微信零钱。",
      heroH3Title: "官网搜商品、领优惠",
      heroH3Desc: "网页端聚合搜索淘宝、京东好物，无需登录也能搜索比价；登录后可查看订单和积分、一键复制领券链接。",
      demo2User: "https://jingfen.jd.com/detail/SF4Y9K0lkonRYta5DqgKRYta51Ctl4_327oyi5Tn5K4hsNLK1.html 帮看看有券吗",
      demo2Bot: "维达（Vinda）抽纸3层100抽 软抽面巾纸擦手纸 餐巾纸抽卫生纸 湿水不易破 细韧 3层 100抽*24包\n★【付  费】26.6园\n★【优  惠】满1减1.4\n★【约  返】14积分\nfù置口令：！K80giA4TnITgnTdE！ MF5681\n---------------------------\n打开链接进入京东领券下単，下単后自动得积分～\n兑换积分发送【兑换】",
      demo3User: "蓝牙耳机",
      demo3Bot: "为你找到「蓝牙耳机」\n点击查看→https://wecoup.skillpie.cn/search?q=%E8%93%9D%E7%89%99%E8%80%B3%E6%9C%BA",
      demo4User: "￥AbCd1234￥ 帮看看这个有券吗",
      demo4Bot: "蓝月亮洗衣液 2kg*2瓶\n★【付  费】39.9园\n★【优  惠】满50减10\n★【约  返】68积分\nfù置口令：￥XyZ98765￥\n---------------------------\n复製口令打开 tɑo寳 领券下単，下単后自动得积分～\n兑换积分发送【兑换】",
      demo4Order: "🛍️ 新订单提醒 · 已付款\n淘宝 · 蓝月亮洗衣液 2kg*2瓶\n实付：¥39.90\n获得：68 积分\n订单号：5127976045236098831",
      demo5User: "兑换",
      demo5Bot: "💰 我的积分\n\n可兑换：8888\n已付款：560\n待结算：410\n已兑换：900\n\n最近订单：https://wecoup.skillpie.cn/o.8yf8",
      phoneWechatPay: "微信支付",
      phoneOrdersTitle: "我的订单",
      phoneOrdersCount: "共 4 笔",
      phoneOrderRedeemable: "可兑换",
      phoneOrderPaid: "已付款",
      phoneOrderPending: "待结算",
      phoneOrderRedeemed: "已兑换",
      phoneOrder1: "象印保温杯 316不锈钢 480ml",
      phoneOrder2: "蓝月亮洗衣液 4斤大瓶装",
      phoneOrder3: "心相印厨房纸巾 3层75抽*6卷",
      phoneOrder4: "倍思蓝牙耳机 主动降噪款",
      phoneTagReceived: "已付款",
      phoneTagPending: "待结算",
      phoneTagSettled: "已结算",
      phoneRedeemPlaceholder: "兑换积分数（可兑 8888）",
      phoneRedeemBtn: "兑换到微信零钱",
      phoneRedeemHint: "满 100 积分（1 元）可兑换",
      phoneRedeemSubmitting: "提交中…",
      phoneRedeemToast: "🎉 提现已提交！\n88.88 元已转到微信零钱，注意查收",
      phonePayTitle: "零钱入账提醒",
      phonePaySub: "已存入微信零钱",
      phonePayDetail1: "付款方",
      phonePayDetail1Value: "微小券",
      phonePayDetail2: "入账方式",
      phonePayDetail2Value: "商家转账到零钱",
      phonePayDetail3: "到账时间",
      phonePayDetail3Value: "刚刚",
      close: "关闭",
      phoneQuickStartTitle: "快速入门",
      phoneCopyOpenTaobao: "打开淘宝领券下单",
      phoneCopyTag: "复制",
      phoneQuick1: "：发送淘口令查隐藏优惠券",
      phoneQuick2: "：发送商品名，获取全网搜索链接",
      phoneQuick3: "：发送「兑换」查看积分账单",
      phoneQuick4: "：在订单页点击「兑换到微信零钱」",
      phoneQuick5: "：兑换成功后积分自动到账微信零钱",
      phoneQuick7: "：发送京东商品链接查优惠券",
      phoneInputPlaceholder: "可按住 转文字",
      phonePreviewLabel: "微信对话示例",
      loginModalTitle: "登录微小券",
      loginCopying: "正在复制登录链接…",
      loginCopiedHint: "已尝试在浏览器中打开登录页，登录链接也已复制到剪贴板。",
      loginCopyFailedHint: "自动复制失败，请手动选择下方链接复制到浏览器打开。",
      copyLoginLink: "复制链接",
      openLoginPage: "打开登录页",
      loginModalNote: "如果浏览器没有自动打开，请点击「打开登录页」；仍不可用时可复制上面的链接到浏览器地址栏；登录后回到官网首页按提示绑定微信 ClawBot。",
      loginTitle: "登录微小券",
      loginSub: "电脑微信已登录可一键快登，新微信自动注册 SkillPie 账号",
      wxLogin: "登录微小券",
      loginStep1Title: "① 登录",
      loginStep1Desc: "微信一键授权",
      loginStep2Title: "② 绑定",
      loginStep2Desc: "微信扫码绑定机器人",
      loginStep3Title: "③ 查券",
      loginStep3Desc: "复制商品链接发给机器人",
      platformTpwd: "淘口令",
      platformSearch: "商品名查券",
      platformRedeem: "积分兑零钱",
      pointsTitle: "我的积分",
      pointsHint: "100 积分 = 1 元，在官网兑换到微信零钱",
      pointsHintShort: "100 积分 = 1 元，满 100 积分可兑换",
      submitting: "提交中…",
      ordersSync: "淘宝 / 京东订单自动同步",
      ordersEmptyHint: "通过机器人查券下单后，会自动同步到这里",
      recommendTitle: "好物推荐",
      recommendSub: "精选优惠好物",
      recommendLoading: "正在挑选好物…",
      recommendEmpty: "暂时没有推荐商品",
      recommendBoardLabel: "榜单",
      recommendBoardShishi: "实时人气",
      recommendBoardQuantian: "全天销量",
      recommendBoardXiaoshi: "两小时榜",
      recommendBoardGaoyongjin: "超高积分",
      recommendBoardJdHot: "京东热销",
      recommendBoardJdJingfen: "京粉精选",
      searchPlaceholder: "搜淘宝 / 京东商品，或粘贴链接 / 淘口令",
      searchLabel: "搜索淘宝、京东商品或粘贴链接",
      searchButton: "搜全网",
      searchTitle: "搜全网",
      searchFor: "「{q}」的搜索结果",
      searchLoading: "正在搜全网商品…",
      searchEmpty: "没找到相关优惠，换个关键词试试",
      searchFailed: "搜索失败：",
      searchBack: "← 返回好物推荐",
      searchCaseBack: "← 返回首页",
      searchCaseKicker: "微小券 · 全网优惠搜索",
      searchCaseTitle: "为你找到「蓝牙耳机」",
      searchCaseSub: "来自淘宝、京东的优惠好物，券后价和预估返利都帮你标好了",
      searchCaseCount: "共为你找到 8 件优惠好物 · 淘宝 4 / 京东 4",
      searchCaseDeal: "券后价",
      searchCaseChipDeal: "好价",
      searchCaseChipCoupon: "优惠券",
      searchCaseChipRebate: "预估返利",
      copyTpwd: "复制口令",
      copyLink: "复制链接",
      getCoupon: "立即领券",
      copied: "已复制，请发给微信 ClawBot 再下单",
      copyFailed: "复制失败，请长按选择复制",
      monthlySales: "月销 {n}",
      rebateEstimate: "约返 {n} 积分",
      pointsValue: "{n}积分",
      redeemBtn: "兑换到微信零钱",
      redeemPlaceholder: "兑换积分数（100 的整数倍）",
      redeemAll: "全部兑换",
      redeemNeedAuth: "需在微信内打开官网开启「自动到账」后，才能在这里直接兑换到微信零钱",
      redeemNeedOpenid: "未绑定微信支付，暂不能兑换",
      redeemInvalid: "请输入 100 的整数倍积分数",
      redeemTooMuch: "可兑换积分不足",
      redeemFailed: "兑换失败：",
      ptRedeemable: "可兑换",
      ptPaid: "已付款",
      ptPending: "待结算",
      ptRedeemed: "已兑换",
      pointsUnit: "积分",
      guidesTitle: "快捷指令",
      guidesIntro: "给 微信 ClawBot 发这些消息",
      guidesIntroPrefix: "给 ",
      guidesBotName: "微信 ClawBot",
      guidesIntroSuffix: " 发这些消息",
      guidesHide: "隐藏快捷指令",
      guidePoints: "积分",
      guidePointsDesc: "查看积分与最近账单",
      guideWithdraw: "提现",
      guideWithdrawDesc: "获取提现链接，一键兑换到微信零钱",
      guideLink: "商品链接 / 口令",
      guideLinkDesc: "自助查券，下单攒积分",
      guideSearch: "搜商品",
      guideSearchDesc: "如「纸巾」，帮你搜全网优惠商品",
      ordersTitle: "我的订单",
      platformTaobao: "淘宝",
      platformJd: "京东",
      ordersEmpty: "还没有订单记录",
      ordersCount: "共 {n} 笔",
      overviewEmpty: "加载中…",
      enterSite: "进入官网",
      logout: "退出登录",
      unbindMenu: "解绑机器人",
      unbinding: "解绑中…",
      loading: "正在连接服务端…",
      hostError: "服务端接口不可用：",
      bindTitle: "绑定新的微信 ClawBot",
      bindIntro: "在网页端完成两步：先用微信登录 SkillPie 账号，再扫码绑定 ClawBot。每个账号绑定一台机器人。",
      openBind: "打开绑定页",
      bindNote: "绑定页会先让你登录 SkillPie（新微信自动注册），登录后再出现 ClawBot 绑定二维码。",
      noBots: "还没有任何绑定的机器人。点上面的「打开绑定页」完成登录和扫码。",
      loginActive: "有账号正在网页端扫码绑定（不显示二维码，扫码在绑定页完成）",
      accountLabel: "SkillPie 账号",
      accountNone: "—",
      botId: "机器人 ID",
      boundUser: "绑定用户",
      endpoint: "接入点",
      boundAt: "绑定时间",
      monitorOn: "监听中",
      monitorPaused: "已暂停",
      monitorOff: "未运行",
      statInbound: "已收消息",
      statOutbound: "已回复",
      statPolls: "轮询次数",
      statUsers: "已欢迎用户",
      lastError: "最近错误：",
      resendWelcome: "重发欢迎语",
      unbind: "解除绑定",
      unbindConfirm: "确认解除绑定？清掉服务端登录态后该账号需要重新扫码，欢迎语会随 bot 记录删除。",
      confirmUnbind: "确认解绑",
      proactiveNote: "微信限制：机器人只能回复最近给它发过消息的用户；用户发来的第一条消息会收到欢迎语。",
      settingsTitle: "欢迎语",
      settingsIntro: "该机器人：新用户发来的第一条消息会收到这段文字；非文字消息也会收到它。",
      welcomeLabel: "欢迎语内容",
      save: "保存",
      saved: "已保存",
      logsTitle: "运行日志",
      logsEmpty: "还没有日志",
      chars: "字",
      actionFailed: "操作失败：",
      welcomeSent: "欢迎语已重发",
      welcomeQueued: "暂时发不出去：用户先给机器人发一条消息即可收到欢迎语",
    };
    const en = {
      sidebarLabel: "Coupons",
      title: "WeCoupons",
      subtitle: "Coupon butler in your WeChat list",
      heroTitle1: "Your WeChat",
      heroTitle2: "coupon",
      heroTitle3: "butler",
      heroSubtitlePrefix: "Sign in with WeChat and link your ",
      heroSubtitleSuffix: " — product links and share codes return coupons directly, while product names get an all-site search link; orders earn points, and 100 points can be redeemed to your WeChat wallet.",
      heroH1Title: "Find coupons by link or share code",
      heroH1Desc: "Taobao and JD product links and share codes return deals and rebate points directly; product names get an all-site search link.",
      heroH2Title: "Earn points automatically",
      heroH2Desc: "Orders sync automatically and rebate points land in your account; 100 points (¥1) can be redeemed to your WeChat wallet.",
      heroH3Title: "Search products on the website",
      heroH3Desc: "Search Taobao and JD deals on the web without signing in; sign in to view your orders and points and copy coupon links in one click.",
      demo2User: "https://jingfen.jd.com/detail/SF4Y9K0lkonRYta5DqgKRYta51Ctl4_327oyi5Tn5K4hsNLK1.html any coupons?",
      demo2Bot: "Vinda facial tissues, 3-ply, 100 pulls × 24 packs\n★【Price】26.6\n★【Deal】1 off 1.4\n★【Points】~14 pts\nfù置口令：！K80giA4TnITgnTdE！ MF5681\n---------------------------\nOpen the link to claim the JD coupon and order; points follow automatically~\nSend 【兑换】 to redeem points",
      demo3User: "Bluetooth earbuds",
      demo3Bot: "Found for you: 「Bluetooth earbuds」\nTap to view → https://wecoup.skillpie.cn/search?q=Bluetooth%20earbuds",
      demo4User: "￥AbCd1234￥ any coupons for this?",
      demo4Bot: "Laundry detergent 2kg * 2\n★【Price】39.9\n★【Deal】50 off 10\n★【Points】~68 pts\nCode: ￥XyZ98765￥\n---------------------------\nOpen Taobao with the code to claim the coupon and earn points~\nSend 【兑换】 to redeem points",
      demo4Order: "🛍️ New order · Paid\nTaobao · Laundry detergent 2kg * 2\nPaid: ¥39.90\nEarned: 68 pts\nOrder #: 5127976045236098831",
      demo5User: "Redeem",
      demo5Bot: "💰 My points\n\nRedeemable: 8888\nPaid: 560\nPending: 410\nRedeemed: 900\n\nRecent orders: https://wecoup.skillpie.cn/o.8yf8",
      phoneWechatPay: "WeChat Pay",
      phoneOrdersTitle: "My orders",
      phoneOrdersCount: "4 orders",
      phoneOrderRedeemable: "Redeemable",
      phoneOrderPaid: "Paid",
      phoneOrderPending: "Pending",
      phoneOrderRedeemed: "Redeemed",
      phoneOrder1: "Zojirushi insulated cup 316 480ml",
      phoneOrder2: "Blue Moon laundry detergent 2kg",
      phoneOrder3: "Hearttex kitchen tissues 6 rolls",
      phoneOrder4: "Baseus ANC Bluetooth earbuds",
      phoneTagReceived: "Paid",
      phoneTagPending: "Pending",
      phoneTagSettled: "Settled",
      phoneRedeemPlaceholder: "Points (8888 available)",
      phoneRedeemBtn: "Redeem to WeChat",
      phoneRedeemHint: "100 points (¥1) minimum",
      phoneRedeemSubmitting: "Submitting…",
      phoneRedeemToast: "🎉 Withdrawal submitted!\n¥88.88 has been sent to your WeChat wallet",
      phonePayTitle: "Wallet deposit notice",
      phonePaySub: "Deposited to WeChat wallet",
      phonePayDetail1: "From",
      phonePayDetail1Value: "WeCoupons",
      phonePayDetail2: "Method",
      phonePayDetail2Value: "Merchant transfer",
      phonePayDetail3: "Time",
      phonePayDetail3Value: "Just now",
      phoneQuickStartTitle: "Quick start",
      phoneCopyOpenTaobao: "Open Taobao to claim & order",
      phoneCopyTag: "Copy",
      phoneQuick1: ": send a Taobao share code to find hidden coupons",
      phoneQuick2: ": send a product name to get an all-site search link",
      phoneQuick3: ": send \"兑换\" to view your points bill",
      phoneQuick4: ": tap \"Redeem to WeChat\" on the orders page",
      phoneQuick5: ": redeemed points are deposited to your WeChat wallet",
      phoneQuick7: ": send a JD product link to find coupons",
      phoneInputPlaceholder: "Hold to talk",
      phonePreviewLabel: "WeChat chat preview",
      close: "Close",
      loginModalTitle: "Sign in to WeCoupons",
      loginCopying: "Copying sign-in link…",
      loginCopiedHint: "Tried to open the sign-in page in your browser; the link was also copied to the clipboard.",
      loginCopyFailedHint: "Automatic copy failed. Select the link below and copy it to your browser.",
      copyLoginLink: "Copy link",
      openLoginPage: "Open sign-in page",
      loginModalNote: "If the button does not open a window, paste the link above into your browser. After signing in, follow the prompts on the homepage to bind WeChat ClawBot.",
      loginTitle: "Sign in to WeCoupons",
      loginSub: "Use WeChat on your computer for quick sign-in; new WeChat users get a SkillPie account automatically",
      wxLogin: "Log in to Weixiaoquan",
      loginStep1Title: "① Sign in",
      loginStep1Desc: "WeChat one-click authorization",
      loginStep2Title: "② Bind",
      loginStep2Desc: "Scan to bind the bot",
      loginStep3Title: "③ Search",
      loginStep3Desc: "Send product links to the bot",
      platformTpwd: "Share codes",
      platformSearch: "Search by name",
      platformRedeem: "Points to wallet",
      pointsTitle: "My points",
      pointsHint: "100 points = ¥1, redeem to your WeChat wallet on the website",
      pointsHintShort: "100 points = ¥1 · 100+ redeemable",
      submitting: "Submitting…",
      ordersSync: "Taobao / JD orders sync automatically",
      ordersEmptyHint: "Orders placed through the bot will appear here automatically",
      recommendTitle: "Featured picks",
      recommendSub: "Coupons and deals selected for you",
      recommendLoading: "Picking deals…",
      recommendEmpty: "No recommendations yet",
      recommendBoardLabel: "Board",
      recommendBoardShishi: "Live popularity",
      recommendBoardQuantian: "Full-day sales",
      recommendBoardXiaoshi: "2-hour sales",
      recommendBoardGaoyongjin: "Top points",
      recommendBoardJdHot: "JD trending",
      recommendBoardJdJingfen: "Jingfen picks",
      searchPlaceholder: "Search Taobao / JD, or paste a link / code",
      searchLabel: "Search Taobao and JD products, or paste a link",
      searchButton: "Search",
      searchTitle: "Search",
      searchFor: "Results for “{q}”",
      searchLoading: "Searching Taobao and JD…",
      searchEmpty: "No deals found. Try another search.",
      searchFailed: "Search failed: ",
      searchBack: "← Back to featured picks",
      searchCaseBack: "← Back to home",
      searchCaseKicker: "WeCoupons · all-site deals",
      searchCaseTitle: "Found for you: 「Bluetooth earbuds」",
      searchCaseSub: "Deals from Taobao and JD, with coupon prices and estimated points already worked out",
      searchCaseCount: "8 deals found · Taobao 4 / JD 4",
      searchCaseDeal: "Coupon price",
      searchCaseChipDeal: "Deals",
      searchCaseChipCoupon: "Coupons",
      searchCaseChipRebate: "Est. points",
      copyTpwd: "Copy code",
      copyLink: "Copy link",
      getCoupon: "Get coupon",
      copied: "Copied. Send it to WeChat ClawBot before ordering.",
      copyFailed: "Copy failed, select and copy manually",
      monthlySales: "{n} sold",
      rebateEstimate: "~{n} pts back",
      pointsValue: "{n} pts",
      redeemBtn: "Redeem to WeChat wallet",
      redeemPlaceholder: "Points to redeem (multiples of 100)",
      redeemAll: "Redeem all",
      redeemNeedAuth: "Enable auto-receipt on the website inside WeChat first to redeem here",
      redeemNeedOpenid: "WeChat Pay is not bound yet, cannot redeem",
      redeemInvalid: "Enter a multiple of 100 points",
      redeemTooMuch: "Not enough redeemable points",
      redeemFailed: "Redeem failed: ",
      ptRedeemable: "Redeemable",
      ptPaid: "Paid",
      ptPending: "Pending",
      ptRedeemed: "Redeemed",
      pointsUnit: "pts",
      guidesTitle: "Quick commands",
      guidesIntro: "Send these to WeChat ClawBot",
      guidesIntroPrefix: "Send these to ",
      guidesBotName: "WeChat ClawBot",
      guidesIntroSuffix: "",
      guidesHide: "Hide quick commands",
      guidePoints: "Points",
      guidePointsDesc: "Check points and recent bills",
      guideWithdraw: "Withdraw",
      guideWithdrawDesc: "Get a link to redeem to your WeChat wallet",
      guideLink: "Product link / code",
      guideLinkDesc: "Find coupons and earn points automatically",
      guideSearch: "Search product",
      guideSearchDesc: "e.g. \"tissue\" — find deals across shops",
      ordersTitle: "My orders",
      platformTaobao: "Taobao",
      platformJd: "JD",
      ordersEmpty: "No orders yet",
      ordersCount: "{n} orders",
      overviewEmpty: "Loading…",
      enterSite: "Open website",
      logout: "Sign out",
      unbindMenu: "Unbind bot",
      unbinding: "Unbinding…",
      loading: "Connecting to server…",
      hostError: "Server API unavailable: ",
      bindTitle: "Bind a new WeChat ClawBot",
      bindIntro: "Two steps on the web page: sign in with WeChat (SkillPie account), then scan to bind a ClawBot. One bot per account.",
      openBind: "Open binding page",
      bindNote: "The binding page first asks you to sign in to SkillPie (new WeChat users are registered automatically), then shows the ClawBot QR code.",
      noBots: "No bots bound yet. Use \"Open binding page\" above to sign in and scan.",
      loginActive: "Someone is binding on the web page right now (the QR code only shows there)",
      accountLabel: "SkillPie account",
      accountNone: "—",
      botId: "Bot ID",
      boundUser: "Bound user",
      endpoint: "Endpoint",
      boundAt: "Bound at",
      monitorOn: "Listening",
      monitorPaused: "Paused",
      monitorOff: "Stopped",
      statInbound: "Received",
      statOutbound: "Replied",
      statPolls: "Polls",
      statUsers: "Welcomed users",
      lastError: "Last error: ",
      resendWelcome: "Resend welcome",
      unbind: "Unbind",
      unbindConfirm: "Unbind this bot? Server-side credentials are cleared and the account has to scan again. The welcome text is removed with the bot record.",
      confirmUnbind: "Confirm unbind",
      proactiveNote: "WeChat restriction: the bot can only reply to users who messaged it recently. The first message from a user gets the welcome text below.",
      settingsTitle: "Welcome message",
      settingsIntro: "For this bot: sent on a user's first message; non-text messages get it too.",
      welcomeLabel: "Welcome text",
      save: "Save",
      saved: "Saved",
      logsTitle: "Logs",
      logsEmpty: "No logs yet",
      chars: " chars",
      actionFailed: "Action failed: ",
      welcomeSent: "Welcome message resent",
      welcomeQueued: "Cannot deliver right now: it will be sent once the user messages the bot",
    };

    const css = `
.cpn-page{position:relative;box-sizing:border-box;height:100%;max-height:100%;overflow:hidden;padding:0;max-width:none;display:flex;flex-direction:column;gap:0;color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--cpn-green) 4%,var(--dsw-alias-bg-base));--cpn-green:var(--dsw-alias-state-success-primary);--cpn-green-deep:color-mix(in srgb,var(--dsw-alias-state-success-primary) 80%,var(--dsw-alias-label-primary));--cpn-green-soft:color-mix(in srgb,var(--dsw-alias-state-success-primary) 9%,transparent);--cpn-card-shadow:0 12px 40px color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent)}
.cpn-bg{position:absolute;inset:0;z-index:0;overflow:hidden;pointer-events:none}
.cpn-bg::before{content:'';position:absolute;inset:0;background-image:linear-gradient(color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent) 1px,transparent 1px),linear-gradient(90deg,color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent) 1px,transparent 1px);background-size:56px 56px;-webkit-mask-image:radial-gradient(ellipse 90% 70% at 50% 0%,black 30%,transparent 75%);mask-image:radial-gradient(ellipse 90% 70% at 50% 0%,black 30%,transparent 75%)}
.cpn-orb{position:absolute;border-radius:50%;filter:blur(72px)}
.cpnOrbA{width:44rem;height:44rem;top:-16rem;left:-12rem;background:color-mix(in srgb,var(--cpn-green) 16%,transparent)}
.cpnOrbB{width:30rem;height:30rem;top:-8rem;right:-10rem;background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 10%,transparent)}
@media (prefers-reduced-motion: no-preference){
  .cpn-orb{animation:cpnBgDrift 16s ease-in-out infinite alternate}
  .cpnOrbB{animation-duration:22s;animation-delay:-6s}
  @keyframes cpnBgDrift{from{transform:translate(0,0)}to{transform:translate(4rem,2rem)}}
}
.cpn-head{position:relative;top:0;z-index:20;background:color-mix(in srgb,var(--dsw-alias-bg-base) 62%,transparent);-webkit-backdrop-filter:blur(14px) saturate(1.4);backdrop-filter:blur(14px) saturate(1.4);display:grid;grid-template-columns:minmax(0,1fr) minmax(0,460px) minmax(0,1fr);align-items:center;gap:10px;padding:14px 20px 12px;border-bottom:1px solid var(--dsw-alias-border-l1);flex:0 0 auto;margin:0}
.cpn-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-gutter:stable;position:relative;z-index:1}
.cpn-scrollHome{display:flex;flex-direction:column;overflow-y:hidden}
.cpn-scrollHome>.cpn-main{flex:1 1 auto;min-height:0}
.cpn-mainHome>.cpn-homeGrid{flex:1 1 auto;min-height:0}
.cpn-mainHome .cpn-recommendCard{min-height:0;overflow:hidden}
.cpn-mainHome .cpn-recommendViewport{flex:1 1 auto;min-height:0}
.cpn-mainHome .cpn-homeRight{min-height:0}
.cpn-mainHome .cpn-homeRight>.cpn-card{min-height:0}
.cpn-mainHome .cpn-homeRight>.cpn-card:not(:last-child){flex:0 0 auto}
.cpn-mainHome .cpn-homeRight>.cpn-card:last-child{flex:1 1 auto;overflow:hidden}
.cpn-mainHome .cpn-orders{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-gutter:stable;padding-right:4px;scrollbar-width:thin}
.cpn-mainHome .cpn-orders::-webkit-scrollbar{width:6px}
.cpn-mainHome .cpn-orders::-webkit-scrollbar-thumb{background:var(--dsw-alias-border-l2);border-radius:999px}
@media (max-height:700px){
.cpn-mainHome .cpn-card{padding:16px 20px}
.cpn-mainHome .cpn-recommendCard{padding:16px 20px 12px}
.cpn-mainHome .cpn-homeGrid{gap:12px}
.cpn-mainHome .cpn-homeRight{gap:12px}
.cpn-mainHome .cpn-cardHead{margin-bottom:6px}
.cpn-mainHome .cpn-pointsGrid{margin-top:6px}
.cpn-mainHome .cpn-redeemRow{margin-top:8px}
.cpn-mainHome .cpn-guide{gap:6px;margin-top:6px}
.cpn-mainHome .cpn-guideClose{top:10px;right:10px}
}
[data-sidebar-drawer] .cpn-head{padding-inline-start:max(20px, var(--dsh-frame-leading-clearance, 0px))}
.cpn-headMark{display:inline-flex;flex:none;color:var(--dsw-alias-state-business-primary)}
.cpn-headTitle{font-size:15px;line-height:20px;font-weight:600;color:var(--dsw-alias-label-primary);margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cpn-headSubtitle{font-size:12px;line-height:20px;color:var(--dsw-alias-label-secondary);margin:0;white-space:nowrap}
.cpn-headBrand{display:flex;align-items:center;gap:10px;grid-column:1;justify-self:start;min-width:0}
.cpn-headLogin{grid-column:3;justify-self:end;position:relative;overflow:hidden;flex:none;border:0;border-radius:10px;padding:7px 14px;font-size:13px;font-weight:600;line-height:20px;cursor:pointer;font-family:inherit;background:var(--cpn-green);color:var(--dsw-alias-label-primary-foreground);box-shadow:0 4px 12px color-mix(in srgb,var(--cpn-green) 24%,transparent)}
.cpn-headLogin::after{content:"";position:absolute;top:-30%;bottom:-30%;left:0;width:66%;background:linear-gradient(100deg,transparent 0%,color-mix(in srgb,white 6%,transparent) 18%,color-mix(in srgb,white 20%,transparent) 36%,color-mix(in srgb,white 40%,transparent) 50%,color-mix(in srgb,white 20%,transparent) 64%,color-mix(in srgb,white 6%,transparent) 82%,transparent 100%);filter:blur(3px);transform:translateX(-160%) skewX(-14deg);pointer-events:none;animation:cpnLoginShine 7.5s ease-in-out infinite}
@keyframes cpnLoginShine{0%,45%{transform:translateX(-160%) skewX(-14deg)}100%{transform:translateX(300%) skewX(-14deg)}}
@media (prefers-reduced-motion: reduce){.cpn-headLogin::after{animation:none;display:none}}
.cpn-headLogin:hover{background:var(--cpn-green-deep)}
.cpn-headSearch{display:flex;align-items:center;grid-column:2;justify-self:center;width:100%;max-width:460px;min-width:0;margin:0}
.cpn-headSearchInput{flex:1 1 auto;min-width:0;height:34px;box-sizing:border-box;padding:0 14px;border:1px solid var(--dsw-alias-border-l1);border-right:0;border-radius:999px 0 0 999px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:13px;font-family:inherit;outline:none}
.cpn-headSearchInput:focus{border-color:var(--cpn-green);box-shadow:0 0 0 2px var(--cpn-green-soft)}
.cpn-headSearchInput::placeholder{color:var(--dsw-alias-label-secondary)}
.cpn-headSearchBtn{flex:none;height:34px;padding:0 16px;border:0;border-radius:0 999px 999px 0;background:var(--cpn-green);color:var(--dsw-alias-label-primary-foreground);font-size:13px;font-weight:600;cursor:pointer;font-family:inherit}
.cpn-headSearchBtn:hover{background:var(--cpn-green-deep)}
.cpn-head>.cpn-account{grid-column:3;justify-self:end;margin-left:0}
@media (max-width:960px){.cpn-headSubtitle{display:none}}
@media (max-width:700px){.cpn-head{grid-template-columns:auto minmax(0,1fr) auto}.cpn-headSearch{max-width:none}}
.cpn-account{margin-left:auto;position:relative;display:inline-flex;align-items:center}
.cpn-accountTrigger{display:inline-flex;align-items:center;gap:8px;max-width:180px;height:28px;padding:0 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:transparent;color:var(--dsw-alias-label-primary);font-size:12px;cursor:pointer;font-family:inherit}
.cpn-accountTrigger:hover,.cpn-accountTrigger[aria-expanded="true"]{background:var(--dsw-alias-interactive-bg-hover)}
.cpn-avatar{width:20px;height:20px;flex:none;border-radius:50%;object-fit:cover}
.cpnAvatarFallback{display:inline-flex;align-items:center;justify-content:center;font-size:10px;line-height:1;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-3)}
.cpn-accountName{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cpn-accountChevron{flex:none;color:var(--dsw-alias-label-secondary);transition:transform .12s}
.cpn-accountTrigger[aria-expanded="true"] .cpn-accountChevron{transform:rotate(180deg)}
.cpn-menu{position:absolute;top:calc(100% + 6px);right:0;z-index:100;min-width:144px;padding:4px;display:flex;flex-direction:column;border:0;border-radius:var(--dsw-radius-lg);background:var(--dsw-menu-surface-fill,var(--dsw-alias-bg-overlay));backdrop-filter:var(--dsw-menu-backdrop-filter,none);box-shadow:var(--dsw-elevation-prominent,0 0 0 .5px var(--dsw-alias-border-l1),0 4px 16px rgba(0,0,0,.08))}
.cpn-menuItem{display:flex;align-items:center;gap:6px;width:100%;min-height:34px;padding:6px 8px;border:0;border-radius:var(--dsw-radius-md);background:transparent;cursor:pointer;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary);text-align:left;font-family:inherit}
@media (hover:hover){.cpn-menuItem:hover{background:var(--dsw-alias-interactive-bg-hover)}}
.cpn-card{box-sizing:border-box;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:20px;padding:28px 24px;box-shadow:var(--cpn-card-shadow);display:flex;flex-direction:column;min-width:0}
.cpn-cardHead{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:10px;flex-wrap:wrap}
.cpn-guideCard{position:relative}
.cpn-guideCard>.cpn-cardHead{padding-right:26px}
.cpn-guideClose{position:absolute;top:16px;right:16px;width:24px;height:24px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:16px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;font-family:inherit}
.cpn-guideClose:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.cpn-cardTitle{margin:0;font-size:17px;font-weight:600;line-height:1.4;color:var(--dsw-alias-label-primary);white-space:nowrap}
.cpn-cardSub{margin:0;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.5}
.cpn-cardSub strong{font-weight:700;color:var(--dsw-alias-label-primary)}
.cpn-main{position:relative;z-index:1;width:min(100%,1348px);margin:0 auto;box-sizing:border-box;padding:16px 24px 24px;display:flex;flex-direction:column;gap:18px;container-type:inline-size;container-name:cpnMain}
.cpn-landing{width:100%;max-width:956px;margin:0 auto;display:grid;grid-template-columns:minmax(0,520px) 400px;justify-content:center;gap:36px;align-items:center;align-content:center;min-height:calc(100vh - 142px);padding:8px 0 24px}
.cpn-hero{display:grid;gap:20px;min-width:0}
.cpn-slogan{margin:0;font-size:clamp(32px,3.8vw,48px);font-weight:600;line-height:1.2;letter-spacing:.01em;color:var(--dsw-alias-label-primary)}
.cpn-slogan em{font-style:normal;color:var(--cpn-green)}
.cpn-heroSubtitle{margin:0;color:var(--dsw-alias-label-secondary);font-size:15px;line-height:1.8;max-width:34em}
.cpn-heroSubtitle strong{color:var(--cpn-green);font-weight:600}
.cpn-highlights{margin:4px 0 0;padding:0;list-style:none;display:grid;gap:18px}
.cpn-highlights li{display:flex;gap:14px;align-items:flex-start}
.cpn-hlIcon{width:40px;height:40px;flex:none;border-radius:12px;display:flex;align-items:center;justify-content:center;background:var(--cpn-green-soft);color:var(--cpn-green);font-size:16px}
.cpn-hlTitle{font-weight:600;font-size:15px;color:var(--dsw-alias-label-primary)}
.cpn-hlDesc{color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.6;margin-top:2px}
.cpn-phoneStage{width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;min-width:0}
.cpn-phone{position:relative;width:292px;max-width:100%;height:560px;box-sizing:border-box;padding:9px;border-radius:44px;background:color-mix(in srgb,black 88%,transparent);box-shadow:0 24px 54px color-mix(in srgb,black 22%,transparent),inset 0 0 0 2px color-mix(in srgb,white 18%,transparent)}
.cpn-phone::before{content:"";position:absolute;top:14px;left:50%;transform:translateX(-50%);width:88px;height:23px;border-radius:999px;background:color-mix(in srgb,black 90%,transparent);z-index:3}
.cpn-phoneScreen{width:100%;height:100%;display:flex;flex-direction:column;overflow:hidden;border-radius:36px;background:white;color:color-mix(in srgb,black 82%,white)}
.cpn-phoneStatus{flex:none;display:flex;align-items:center;justify-content:space-between;height:38px;box-sizing:border-box;padding:12px 20px 0;font-size:11px;font-weight:700}
.cpn-phoneStatusRight{display:flex;align-items:center;gap:4px;font-size:10px;letter-spacing:.2px}
.cpn-phoneNav{flex:none;display:grid;grid-template-columns:36px 1fr 36px;align-items:center;padding:4px 10px 9px;border-bottom:1px solid color-mix(in srgb,black 7%,white)}
.cpn-phoneBack{font-size:22px;line-height:1;color:color-mix(in srgb,black 75%,white);padding-left:2px}
.cpn-phoneNavTitle{display:flex;align-items:center;justify-content:center;gap:4px;font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cpn-phoneAi{flex:none;display:inline-flex;align-items:center;padding:1px 4px;border-radius:4px;background:color-mix(in srgb,black 33%,white);color:white;font-size:9px;font-weight:600;line-height:1.35}
.cpn-phoneGear{text-align:right;font-size:17px;opacity:.7}
.cpn-phoneChat{flex:1 1 auto;min-height:0;overflow:hidden;padding:0;background:color-mix(in srgb,black 3%,white)}
.cpn-demoTrack{display:flex;height:100%;transition:transform .32s ease;will-change:transform}
.cpn-demoChat{flex:0 0 100%;min-width:0;height:100%;box-sizing:border-box;padding:12px 11px 10px;display:grid;align-content:end;gap:10px;position:relative}
.cpn-phoneInput{flex:none;display:flex;align-items:center;gap:8px;padding:8px 12px 14px;background:color-mix(in srgb,black 3%,white);border-top:1px solid color-mix(in srgb,black 6%,white)}
.cpn-phoneVoice,.cpn-phoneFace,.cpn-phonePlus{width:26px;height:26px;flex:none;border-radius:50%;border:1.5px solid color-mix(in srgb,black 60%,white);display:flex;align-items:center;justify-content:center;font-size:15px;line-height:1;color:color-mix(in srgb,black 65%,white)}
.cpn-phonePlaceholder{flex:1;height:30px;border-radius:8px;background:white;display:flex;align-items:center;justify-content:center;font-size:11px;color:color-mix(in srgb,black 38%,white);white-space:nowrap}
.cpn-quickStart{margin:0;text-align:center;font-size:13px;line-height:1.65;color:var(--dsw-alias-label-secondary);max-width:320px}
.cpn-quickStart strong{color:var(--cpn-green);font-weight:600}
.cpn-demoNav{display:flex;align-items:center;justify-content:center;gap:10px}
.cpn-demoDots{display:flex;align-items:center;gap:6px}
.cpn-demoDot{width:7px;height:7px;padding:0;border:0;border-radius:999px;background:var(--dsw-alias-border-l2);cursor:pointer;transition:width .18s ease,background .18s ease}
.cpn-demoDot.active{width:18px;background:var(--cpn-green)}
.cpn-bubble{max-width:88%;padding:8px 10px;border-radius:10px;font-size:12px;line-height:1.55;position:relative;white-space:pre-line;word-break:break-word}
.cpn-bubbleUser{justify-self:end;background:color-mix(in srgb,var(--cpn-green) 34%,white);color:color-mix(in srgb,black 82%,white);border-bottom-right-radius:3px}
.cpn-bubbleBot{justify-self:start;background:white;color:color-mix(in srgb,black 82%,white);box-shadow:0 1px 2px color-mix(in srgb,black 8%,transparent);border-bottom-left-radius:3px}
.cpn-bubbleLink{color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 80%,black)}
.cpn-bubbleTextCopy{animation:cpnTextSelect 5s ease-in-out infinite;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.cpn-selHandle{position:absolute;width:2px;height:18px;background:var(--cpn-green);border-radius:2px;opacity:0;animation:cpnSelHandle 5s ease-in-out infinite;z-index:4}
.cpn-selHandle::before{content:"";position:absolute;left:-4px;width:10px;height:10px;border-radius:50%;background:var(--cpn-green)}
.cpn-selStart{left:-5px;top:-4px}
.cpn-selStart::before{top:-4px}
.cpn-selEnd{right:-5px;bottom:-4px}
.cpn-selEnd::before{bottom:-4px}
.cpn-bubbleLinkGuide .cpn-bubbleLink{padding:1px 2px;margin:0 -2px;border-radius:3px;animation:cpnLinkHighlight 5s ease-in-out infinite}
.cpn-copyGuide{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:3}
.cpn-linkFinger{position:absolute;left:82%;top:96%;font-size:24px;line-height:1;opacity:0;animation:cpnLinkFinger 5s ease-in-out infinite}
.cpn-linkRipple{position:absolute;left:56%;top:84%;width:30px;height:30px;margin:-15px;border-radius:50%;border:2px solid var(--cpn-green);opacity:0;animation:cpnLinkRipple 5s ease-out infinite}
.cpn-guideFinger{position:absolute;left:82%;top:96%;font-size:24px;line-height:1;opacity:0;animation:cpnGuideFinger 5s ease-in-out infinite}
.cpn-guideRipple{position:absolute;left:44%;top:75%;width:26px;height:26px;margin:-13px;border-radius:50%;border:2px solid var(--cpn-green);opacity:0;animation:cpnGuideRipple 5s ease-out infinite}
.cpn-guidePopup{position:absolute;left:46%;top:57%;padding:4px 12px;border-radius:7px;background:#1f2937;color:#fff;font-size:11px;font-weight:500;opacity:0;transform:translateY(4px);animation:cpnGuidePopup 5s ease-in-out infinite;box-shadow:0 2px 6px rgba(0,0,0,.2)}
.cpn-guideHint{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);padding:4px 12px;border-radius:999px;background:var(--cpn-green);color:#fff;font-size:11px;font-weight:600;white-space:nowrap;opacity:0;animation:cpnGuideHint 5s ease-in-out infinite}
@keyframes cpnGuideFinger{0%,6%{left:82%;top:96%;opacity:0;transform:scale(1)}12%{opacity:1;left:76%;top:90%}30%{left:44%;top:75%;transform:scale(1)}40%{left:42%;top:74%;transform:scale(.88)}52%{left:42%;top:74%;transform:scale(.88)}64%{left:44%;top:76%;transform:scale(1)}78%{left:62%;top:88%;opacity:1}88%,100%{left:76%;top:96%;opacity:0}}
@keyframes cpnTextSelect{0%,40%{background-color:transparent;color:inherit}44%,70%{background-color:color-mix(in srgb,var(--cpn-green) 28%,white);color:color-mix(in srgb,var(--cpn-green) 52%,#1f2937)}76%,100%{background-color:transparent;color:inherit}}
@keyframes cpnSelHandle{0%,40%{opacity:0}44%,70%{opacity:1}76%,100%{opacity:0}}
@keyframes cpnLinkFinger{0%,6%{left:82%;top:96%;opacity:0;transform:scale(1)}12%{opacity:1;left:76%;top:90%}35%{left:56%;top:84%;transform:scale(1)}44%,52%{left:55%;top:83%;transform:scale(.84)}62%{left:56%;top:84%;transform:scale(1)}76%{left:70%;top:92%;opacity:1}88%,100%{left:82%;top:96%;opacity:0}}
@keyframes cpnLinkRipple{0%,42%{opacity:0;transform:scale(.4)}48%{opacity:.8;transform:scale(.8)}64%{opacity:0;transform:scale(1.8)}100%{opacity:0}}
@keyframes cpnLinkHighlight{0%,42%{background-color:transparent}48%,66%{background-color:color-mix(in srgb,var(--cpn-green) 32%,white)}72%,100%{background-color:transparent}}
@keyframes cpnOrderFinger{0%,8%{left:76%;bottom:2%;opacity:0;transform:scale(1)}16%{left:70%;bottom:8%;opacity:1}34%{left:51%;bottom:6px;transform:scale(1)}42%,50%{left:50%;bottom:2px;transform:scale(.84)}60%{left:51%;bottom:6px;transform:scale(1)}74%{left:68%;bottom:8%;opacity:1}86%,100%{left:76%;bottom:2%;opacity:0}}
@keyframes cpnOrderRipple{0%,40%{opacity:0;transform:scale(.4)}46%{opacity:.8;transform:scale(.9)}62%{opacity:0;transform:scale(1.9)}100%{opacity:0}}
@keyframes cpnBtnPress{0%,40%{transform:scale(1)}48%{transform:scale(.95)}60%,100%{transform:scale(1)}}
@keyframes cpnOrderToast{0%,44%{opacity:0;transform:translateY(-40%) scale(.92)}52%{opacity:1;transform:translateY(-50%) scale(1)}100%{opacity:1;transform:translateY(-50%) scale(1)}}
@keyframes cpnGuideRipple{0%,30%{opacity:0;transform:scale(.4)}40%{opacity:.7;transform:scale(.8)}55%{opacity:0;transform:scale(1.6)}100%{opacity:0}}
@keyframes cpnGuidePopup{0%,38%{opacity:0;transform:translateY(4px)}44%,68%{opacity:1;transform:translateY(0)}76%,100%{opacity:0}}
@keyframes cpnGuideHint{0%,48%{opacity:0;transform:translateX(-50%) translateY(6px)}56%,86%{opacity:1;transform:translateX(-50%) translateY(0)}94%,100%{opacity:0;transform:translateX(-50%) translateY(0)}}
/* 第一个案例：查券回复后，先出现「正在输入」，再弹出新订单提醒 */
.cpn-firstSlide .cpn-bubbleTextCopy,.cpn-firstSlide .cpn-selHandle,.cpn-firstSlide .cpn-guideFinger,.cpn-firstSlide .cpn-guideRipple,.cpn-firstSlide .cpn-guidePopup,.cpn-firstSlide .cpn-guideHint{animation-iteration-count:1}
.cpn-orderTyping{justify-self:start;display:flex;align-items:center;gap:4px;padding:10px 12px;border-radius:10px;border-bottom-left-radius:3px;background:white;box-shadow:0 1px 2px color-mix(in srgb,black 8%,transparent);opacity:0;animation:cpnOrderTypingShow 10s ease both}
.cpn-orderTyping i{display:block;width:5px;height:5px;border-radius:50%;background:color-mix(in srgb,black 42%,white);animation:cpnOrderTypingDot 1.2s ease-in-out infinite}
.cpn-orderTyping i:nth-child(2){animation-delay:.16s}
.cpn-orderTyping i:nth-child(3){animation-delay:.32s}
.cpn-orderNotice{opacity:0;animation:cpnOrderNoticeIn 10s cubic-bezier(.22,.9,.32,1.08) both}
@keyframes cpnOrderTypingShow{0%,50%{opacity:0}52%,66%{opacity:1}70%,100%{opacity:0}}
@keyframes cpnOrderTypingDot{0%,60%,100%{opacity:.35;transform:translateY(0)}30%{opacity:1;transform:translateY(-3px)}}
@keyframes cpnOrderNoticeIn{0%,68%{opacity:0;transform:translateY(10px) scale(.97)}73%{opacity:1;transform:translateY(-2px) scale(1.01)}77%,100%{opacity:1;transform:translateY(0) scale(1)}}
.cpn-demoPage{align-content:stretch;align-items:stretch;gap:0;padding:0}
.cpn-miniPage{display:flex;flex-direction:column;height:100%;box-sizing:border-box;padding:10px 9px;gap:7px;position:relative;color:color-mix(in srgb,black 82%,white)}
.cpn-miniHead{display:flex;align-items:center;justify-content:space-between;font-size:11px;font-weight:700}
.cpn-miniHead span:last-child{font-size:10px;font-weight:400;color:color-mix(in srgb,black 45%,white)}
.cpn-miniStats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}
.cpn-miniStat{background:white;border-radius:8px;padding:6px 1px;text-align:center;font-size:9px;line-height:1.3;color:color-mix(in srgb,black 45%,white)}
.cpn-miniStat b{display:block;font-size:12px;color:color-mix(in srgb,black 82%,white)}
.cpn-miniList{background:white;border-radius:9px;padding:2px 8px;display:grid}
.cpn-miniRow{display:flex;align-items:center;gap:5px;min-width:0;padding:5px 0;border-top:1px solid color-mix(in srgb,black 6%,white);font-size:9px}
.cpn-miniRow:first-child{border-top:0}
.cpn-miniTag{flex:none;padding:1px 4px;border-radius:4px;background:var(--cpn-green-soft);color:var(--cpn-green-deep);font-size:8px;white-space:nowrap}
.cpn-miniTitle{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}
.cpn-miniPts{flex:none;font-weight:700;color:color-mix(in srgb,var(--cpn-green) 75%,black)}
.cpn-miniHint{margin-top:auto;font-size:9px;color:color-mix(in srgb,black 45%,white);text-align:center}
.cpn-miniRedeem{display:flex;align-items:center}
.cpn-miniBtn{flex:1;text-align:center;background:var(--cpn-green);color:white;border-radius:7px;padding:8px 8px;font-size:10px;font-weight:600;white-space:nowrap;position:relative;z-index:1}
.cpn-miniBtnPress{animation:cpnBtnPress 5s ease-in-out infinite}
.cpn-miniRipple{position:absolute;left:50%;bottom:25px;width:30px;height:30px;margin:0 0 -15px -15px;border-radius:50%;border:2px solid var(--cpn-green);opacity:0;animation:cpnOrderRipple 5s ease-out infinite;z-index:2}
.cpn-miniFinger{position:absolute;left:76%;bottom:2%;font-size:24px;line-height:1;opacity:0;animation:cpnOrderFinger 5s ease-in-out infinite;z-index:3}
.cpn-miniToastShow{animation:cpnOrderToast 5s ease infinite;z-index:4}
.cpn-miniToast{position:absolute;left:14px;right:14px;top:48%;transform:translateY(-50%);background:color-mix(in srgb,black 78%,transparent);color:white;border-radius:10px;padding:10px 12px;font-size:11px;line-height:1.55;text-align:center;white-space:pre-line;box-shadow:0 10px 24px color-mix(in srgb,black 25%,transparent)}
.cpn-wxPay{display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;box-sizing:border-box;padding:16px 14px;text-align:center}
.cpn-wxPayBadge{width:42px;height:42px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--cpn-green);color:white;font-size:22px;font-weight:700}
.cpn-wxPayTitle{margin-top:10px;font-size:13px;font-weight:600}
.cpn-wxPayAmount{margin-top:6px;font-size:28px;font-weight:700;letter-spacing:-.02em;color:color-mix(in srgb,black 82%,white)}
.cpn-wxPaySub{margin-top:2px;font-size:11px;color:color-mix(in srgb,black 50%,white)}
.cpn-wxPayCard{width:100%;margin-top:14px;background:white;border-radius:10px;padding:8px 10px;box-sizing:border-box;display:grid;gap:6px}
.cpn-wxPayRow{display:flex;align-items:center;justify-content:space-between;font-size:10px;color:color-mix(in srgb,black 45%,white)}
.cpn-wxPayRow strong{font-weight:600;color:color-mix(in srgb,black 78%,white)}
.cpn-demoSearch{display:flex;flex-direction:column;height:100%;box-sizing:border-box;padding:9px 9px 11px;gap:6px;color:color-mix(in srgb,black 82%,white);background:linear-gradient(165deg,color-mix(in srgb,var(--cpn-green) 10%,white),white 52%)}
.cpn-demoSearchBack{align-self:flex-start;font-size:8px;line-height:1.2;color:color-mix(in srgb,black 45%,white)}
.cpn-demoSearchHero{display:flex;flex-direction:column;gap:3px;padding:8px 9px 9px;border:1px solid color-mix(in srgb,var(--cpn-green) 18%,white);border-radius:11px;background:linear-gradient(135deg,color-mix(in srgb,var(--cpn-green) 18%,white),white 72%);box-shadow:0 3px 10px color-mix(in srgb,var(--cpn-green) 10%,transparent)}
.cpn-demoSearchKicker{display:flex;align-items:center;gap:4px;font-size:7px;font-weight:700;letter-spacing:.02em;color:var(--cpn-green-deep)}
.cpn-demoSearchKicker::before{content:"";width:5px;height:5px;border-radius:50%;background:var(--cpn-green);flex:none}
.cpn-demoSearchTitle{font-size:15px;line-height:1.3;font-weight:800;letter-spacing:-.02em;color:color-mix(in srgb,black 92%,white);overflow-wrap:anywhere}
.cpn-demoSearchSub{font-size:7.5px;line-height:1.5;color:color-mix(in srgb,black 55%,white)}
.cpn-demoSearchChips{display:flex;flex-wrap:wrap;gap:3px}
.cpn-demoSearchChips span{padding:1.5px 5px;border-radius:999px;background:color-mix(in srgb,var(--cpn-green) 12%,white);color:var(--cpn-green-deep);font-size:7px;font-weight:600}
.cpn-demoSearchCount{font-size:8px;line-height:1.3;color:color-mix(in srgb,black 55%,white);margin:1px 1px 0}
.cpn-demoSearchList{display:grid;gap:5px;min-height:0;overflow:hidden}
.cpn-demoSearchItem{display:grid;grid-template-columns:41px minmax(0,1fr);gap:6px;align-items:start;padding:6px;border:1px solid color-mix(in srgb,var(--cpn-green) 10%,white);border-radius:9px;background:white;box-shadow:0 2px 7px rgba(10,40,20,.05)}
.cpn-demoSearchThumb{width:41px;height:41px;border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:20px;background:linear-gradient(135deg,#e8f8ee,#f9fdf9)}
.cpn-demoSearchInfo{min-width:0;display:grid;gap:2px}
.cpn-demoSearchName{font-size:8.5px;line-height:1.35;font-weight:600;color:color-mix(in srgb,black 82%,white);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.cpn-demoSearchBase{display:flex;align-items:center;gap:3px;font-size:7px}
.cpn-demoSearchTag{flex:none;padding:1px 4px;border-radius:4px;font-size:6.5px;font-weight:600;background:#fff2e6;color:#bf6418}
.cpn-demoSearchTag.jd{background:#ffebeb;color:#c2403d}
.cpn-demoSearchDeal{color:#b45309;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cpn-demoSearchRow{display:flex;align-items:baseline;gap:3px;font-size:12px;line-height:1.2;font-weight:800;color:var(--cpn-green-deep)}
.cpn-demoSearchRow s{font-size:7px;font-weight:400;color:color-mix(in srgb,black 42%,white)}
.cpn-demoSearchPts{margin-left:auto;font-size:7.5px;font-weight:600;color:#07864c;white-space:nowrap}
.cpn-loginOverlay{position:fixed;inset:0;z-index:1100;padding:24px;background:color-mix(in srgb,black 45%,transparent);display:flex;align-items:center;justify-content:center}
.cpn-loginModal{position:relative;width:min(100%,460px);box-sizing:border-box;padding:24px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:20px;box-shadow:0 20px 60px color-mix(in srgb,black 30%,transparent);color:var(--dsw-alias-label-primary)}
.cpn-loginModalClose{position:absolute;top:12px;right:14px;width:30px;height:30px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:22px;line-height:1;cursor:pointer}
.cpn-loginModalClose:hover{background:var(--dsw-alias-interactive-bg-hover)}
.cpn-loginModalTitle{margin:0 0 8px;font-size:17px;font-weight:600}
.cpn-loginModalText{margin:0 0 14px;font-size:13px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.cpn-loginUrl{box-sizing:border-box;width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;line-height:1.5;word-break:break-all;user-select:all;color:var(--dsw-alias-label-primary);margin-bottom:14px}
.cpn-loginModalActions{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}
.cpn-loginModalNote{margin:12px 0 0;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.cpn-homeGrid{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:18px;align-items:stretch}
.cpn-homeRight{display:flex;flex-direction:column;gap:18px;min-width:0}
.cpn-homeRight>.cpn-card:last-child{flex:1 1 auto}
.cpn-pointsGrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:10px}
.cpn-point{border:0;background:var(--cpn-green-soft);border-radius:12px;padding:10px 4px;text-align:center;display:flex;flex-direction:column;gap:2px}
.cpnPointValue{font-size:18px;font-weight:700;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums;line-height:1.35}
.cpnPointLabel{font-size:12px;color:var(--dsw-alias-label-secondary);line-height:1.4;white-space:nowrap}
.cpn-redeemRow{display:flex;gap:10px;align-items:center;margin-top:14px}
.cpn-redeemInput{flex:1;min-width:0;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border-radius:10px;padding:10px 12px;font-size:14px;font-family:inherit;outline:none}
.cpn-redeemInput:focus{border-color:var(--dsw-alias-state-success-primary)}
.cpn-redeemInput:disabled{opacity:.6}
.cpn-btn{appearance:none;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-primary);border-radius:12px;padding:10px 14px;font-size:14px;cursor:pointer;font-family:inherit;white-space:nowrap}
.cpn-btn:hover{background:var(--dsw-alias-interactive-bg-hover)}
.cpn-btn[disabled]{opacity:.5;cursor:default}
.cpnBtnPrimary{background:var(--cpn-green);border-color:transparent;color:var(--dsw-alias-label-primary-foreground);font-weight:600;box-shadow:0 6px 20px color-mix(in srgb,var(--cpn-green) 30%,transparent)}
.cpnBtnPrimary:hover{background:var(--cpn-green-deep)}
.cpnBtnPrimary[disabled]{background:var(--cpn-green-soft);color:var(--dsw-alias-label-secondary);box-shadow:none;opacity:1;cursor:not-allowed}
.cpn-cardNote{margin:8px 0 0;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.cpn-guide{display:grid;grid-template-columns:1fr;gap:10px;margin-top:10px}
.cpn-guideItem{display:flex;align-items:center;gap:10px;font-size:13px;color:var(--dsw-alias-label-secondary)}
.cpn-guideChip{flex:none;font-family:inherit;font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary);background:var(--cpn-green-soft);border-radius:8px;padding:4px 10px}
.cpn-orders{display:grid;align-content:start}
.cpn-order{display:flex;align-items:center;gap:8px;min-width:0;padding:10px 0;border-top:1px solid var(--dsw-alias-border-l1)}
.cpn-order:first-child{border-top:0;padding-top:4px}
.cpn-orderTitle{flex:1;min-width:0;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cpn-orderPoints{flex:none;font-size:13px;font-weight:700;color:var(--cpn-green-deep);white-space:nowrap;font-variant-numeric:tabular-nums}
.cpn-platform{flex:none;font-size:11px;padding:2px 6px;border-radius:6px;line-height:1.3;white-space:nowrap;font-weight:600;display:inline-block}
.cpnPlatform-taobao{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 16%,transparent);color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 82%,var(--dsw-alias-label-primary))}
.cpnPlatform-jd{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 14%,transparent);color:var(--dsw-alias-state-error-primary)}
.cpn-stage{flex:none;font-size:11px;padding:2px 7px;border-radius:999px;display:inline-block;white-space:nowrap;line-height:1.4}
.cpnStage-ok{background:var(--cpn-green-soft);color:var(--cpn-green-deep)}
.cpnStage-wait{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 14%,transparent);color:var(--dsw-alias-state-warn-primary)}
.cpnStage-pending{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 12%,transparent);color:var(--dsw-alias-state-business-primary)}
.cpnStage-invalid{background:color-mix(in srgb,var(--dsw-alias-label-tertiary) 14%,transparent);color:var(--dsw-alias-label-tertiary)}
.cpn-orderEmpty{padding:26px 0;text-align:center;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.7}
.cpn-sk{display:block;height:14px;border-radius:6px;background:linear-gradient(90deg,var(--dsw-alias-bg-layer-2) 25%,color-mix(in srgb,var(--dsw-alias-bg-layer-2) 55%,var(--dsw-alias-bg-layer-1)) 37%,var(--dsw-alias-bg-layer-2) 63%);background-size:400% 100%;animation:cpnSkShimmer 1.4s ease infinite}
@keyframes cpnSkShimmer{0%{background-position:100% 0}100%{background-position:0 0}}
.cpnSkNum{display:inline-block;width:34px;height:22px;vertical-align:middle}
.cpn-orderSk{display:flex;align-items:center;gap:8px;min-width:0;padding:10px 0;border-top:1px solid var(--dsw-alias-border-l1)}
.cpn-orderSk:first-child{border-top:0;padding-top:4px}
.cpnSkBadge{width:36px;height:18px;flex:none}
.cpnSkStage{width:44px;height:18px;flex:none}
.cpnSkTitle{flex:1;min-width:0}
.cpnSkPoints{width:48px;flex:none}
.cpn-recommendCard{min-width:0;padding:22px 22px 18px;display:flex;flex-direction:column}
.cpn-recommendHead{align-items:center}
.cpn-recommendTitleBlock{display:flex;flex-direction:column;min-width:0}
.cpn-recommendTools{display:flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:wrap;min-width:0}
.cpn-recommendSeg{display:inline-flex;align-items:center;gap:2px;padding:3px;border:1px solid var(--dsw-alias-border-l2);border-radius:999px;background:var(--dsw-alias-bg-secondary);max-width:100%;overflow-x:auto;scrollbar-width:none}
.cpn-recommendSeg::-webkit-scrollbar{display:none}
.cpn-recommendSegBtn{flex:none;font:inherit;font-size:12px;line-height:1.4;color:var(--dsw-alias-label-secondary);background:transparent;border:0;border-radius:999px;padding:5px 8px;cursor:pointer;white-space:nowrap}
.cpn-recommendSegBtn:hover{color:var(--dsw-alias-label-primary)}
.cpn-recommendSegBtnActive{color:#fff;background:var(--cpn-green);font-weight:600}
.cpn-recommendViewport{overflow:hidden}
.cpn-recommendTrack{display:flex;transition:transform .5s ease;will-change:transform}
.cpn-recommendSlide{flex:0 0 100%;min-width:0}
.cpn-recommendGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:stretch}
.cpn-searchCard{padding:22px}
.cpn-searchHead{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}
.cpn-searchTitleBlock{display:flex;flex-direction:column;gap:4px;min-width:0}
.cpn-searchBack{align-self:flex-start;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-size:12px;cursor:pointer;padding:0;font-family:inherit}
.cpn-searchBack:hover{color:var(--cpn-green-deep)}
.cpn-searchGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:stretch}
@container cpnMain (max-width:760px){.cpn-searchGrid{grid-template-columns:1fr}}
.cpn-recommendDots{display:flex;justify-content:center;align-items:center;gap:6px;height:18px;padding-top:8px;box-sizing:content-box}
.cpn-recommendDot{width:6px;height:6px;border:0;padding:0;border-radius:999px;background:var(--dsw-alias-border-l2);cursor:pointer;flex:none;transition:width .25s ease,background .25s ease}
.cpn-recommendDotActive{width:18px;background:var(--cpn-green)}
.cpn-promoItem{display:grid;grid-template-columns:68px minmax(0,1fr);gap:9px;padding:10px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:color-mix(in srgb,var(--cpn-green) 4%,var(--dsw-alias-bg-layer-1));min-width:0}
.cpn-promoClickable{cursor:pointer}
.cpn-promoClickable:hover{border-color:color-mix(in srgb,var(--cpn-green) 40%,var(--dsw-alias-border-l1))}
.cpn-promoSide{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0}
.cpn-promoThumb{width:68px;height:68px;border-radius:10px;flex:none;object-fit:cover;background:var(--cpn-green-soft);display:flex;align-items:center;justify-content:center;font-size:22px;overflow:hidden}
img.cpn-promoThumb{cursor:zoom-in}
.cpn-promoPts{color:var(--dsw-alias-state-warn-primary);font-size:11px;text-align:center;line-height:1.2;white-space:nowrap}
.cpn-promoMain{min-width:0}
.cpn-promoTitle{font-size:13px;font-weight:600;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.cpn-promoPlatform{display:inline-block;font-size:11px;font-weight:600;padding:0 4px;border-radius:4px;margin-right:4px;line-height:16px;vertical-align:1px}
.cpn-promoPrice{margin-top:5px;font-size:12px;color:var(--dsw-alias-label-secondary);display:flex;flex-wrap:wrap;gap:6px;align-items:baseline}
.cpn-promoAfter{color:var(--cpn-green-deep);font-weight:700;font-size:15px}
.cpn-promoOrig{text-decoration:line-through}
.cpn-promoTag{border-radius:6px;padding:1px 6px;background:var(--cpn-green-soft);color:var(--cpn-green-deep);font-size:11px}
.cpn-promptSales{margin-left:auto;color:var(--dsw-alias-label-secondary);font-size:11px;white-space:nowrap}
.cpn-promoActions{display:flex;gap:6px;flex-wrap:nowrap;margin-top:7px}
.cpn-promoActions button,.cpn-promoActions a{flex:1 1 0;min-width:0;box-sizing:border-box;padding:5px 4px;border-radius:8px;font-size:12px;line-height:1.3;white-space:nowrap;text-align:center;cursor:pointer;font-family:inherit;text-decoration:none;overflow:hidden;text-overflow:ellipsis}
.cpn-promoCopy{background:var(--cpn-green);color:var(--dsw-alias-label-primary-foreground);border:0;font-weight:600}
.cpn-promoLink{border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-primary);background:transparent;display:inline-flex;align-items:center;justify-content:center}
.cpn-promoLoading,.cpn-promoEmpty{padding:36px 0;text-align:center;color:var(--dsw-alias-label-secondary);font-size:13px}
.cpn-imgViewer{position:fixed;inset:0;z-index:1000;padding:24px;background:color-mix(in srgb,black 78%,transparent);display:flex;align-items:center;justify-content:center;cursor:zoom-out}
.cpn-imgViewerImg{max-width:min(92vw,760px);max-height:88vh;width:auto;height:auto;border-radius:12px;background:var(--dsw-alias-bg-layer-1);object-fit:contain;box-shadow:0 20px 60px color-mix(in srgb,black 35%,transparent);cursor:default}
.cpn-imgViewerClose{position:absolute;top:16px;right:20px;width:38px;height:38px;border:0;border-radius:50%;background:color-mix(in srgb,white 16%,transparent);color:white;font-size:26px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}
.cpn-empty{padding:12px;text-align:center;color:var(--dsw-alias-label-tertiary);font-size:12px;border:1px dashed var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm)}
.cpn-banner{padding:10px 12px;border-radius:var(--dsw-radius-sm);font-size:13px;line-height:1.5}
.cpn-bannerErr{background:var(--dsw-alias-state-error-tertiary);color:var(--dsw-alias-state-error-primary)}
.cpn-bannerWarn{background:var(--dsw-alias-state-warn-tertiary);color:var(--dsw-alias-state-warn-primary)}
.cpn-bannerOk{background:var(--dsw-alias-state-success-tertiary);color:var(--dsw-alias-state-success-primary)}
.cpn-muted{color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.6;margin:0}
.cpn-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
@container cpnMain (max-width:1000px){.cpn-homeGrid{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.cpn-recommendGrid{grid-template-columns:1fr}.cpn-landing{grid-template-columns:minmax(0,1fr) 260px;gap:20px;max-width:100%;min-height:calc(100vh - 142px);padding:8px 0 24px;align-items:center}.cpn-hero{gap:16px}.cpn-slogan{font-size:clamp(26px,3.4vw,36px)}.cpn-heroSubtitle{font-size:13px;line-height:1.75}.cpn-highlights{gap:14px}.cpn-hlIcon{width:34px;height:34px;border-radius:10px;font-size:14px}.cpn-hlTitle{font-size:14px}.cpn-hlDesc{font-size:12px;line-height:1.55}.cpn-phone{width:260px;height:500px;border-radius:40px;padding:8px}.cpn-phoneScreen{border-radius:32px}.cpn-phone::before{top:12px;width:78px;height:20px}.cpn-phoneStatus{height:34px;padding:10px 16px 0;font-size:10px}.cpn-phoneNav{padding:4px 8px 7px}.cpn-phoneNavTitle{font-size:12px}.cpn-phoneBack,.cpn-phoneGear{font-size:14px}.cpn-demoChat{padding:10px 9px 8px}.cpn-bubble{font-size:11px;line-height:1.5;padding:7px 9px}.cpn-phoneInput{padding:6px 9px 10px;gap:6px}.cpn-phonePlaceholder{height:26px;font-size:10px}.cpn-phoneVoice,.cpn-phoneFace,.cpn-phonePlus{width:22px;height:22px;font-size:12px}}
@container cpnMain (max-width:640px){.cpn-card{padding:22px 18px}.cpn-recommendCard{padding:18px 18px 16px}.cpn-homeGrid{grid-template-columns:minmax(0,1fr)}.cpn-recommendCard{order:1}.cpn-homeRight{order:2}}

.cpn-glyphEye{transform-box:fill-box;transform-origin:center;animation:cpnGlyphEyeBlink 4.4s ease-in-out infinite}
@keyframes cpnGlyphEyeBlink{0%,90%,100%{transform:scale(1,1)}93%,96.5%{transform:scale(1.2,.16)}}
@media (prefers-reduced-motion:reduce){.cpn-glyphEye{animation:none}}
`;

    let T = (key) => key;
    /** 取文案：宿主 locale 不可用时退回内置中文表。 */
    function t(key) {
      const text = T(key);
      return text === key ? zh[key] || key : text;
    }

    function installStyles(ctx) {
      ctx.effect(
        () => {
          const style = document.createElement("style");
          style.setAttribute("data-plugin-css", "dsh-wecoup/client.css");
          style.textContent = css;
          document.head.appendChild(style);
          return () => style.remove();
        },
        "dsh-wecoup: styles",
      );
    }

    function api(body) {
      return fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
        .then((response) => response.json())
        .then((payload) => {
          if (!payload || payload.ok !== true) {
            throw new Error((payload && payload.error) || `request failed: ${body.action}`);
          }
          return payload;
        });
    }

    // 面板切走后会卸载重挂：先用上次 /me 确认过的账号垫一个首页，数据回来再校准。
    const ACCOUNTS_HINT_KEY = "dsh-wecoup.accounts";

    function readAccountsHint() {
      try {
        const parsed = JSON.parse(sessionStorage.getItem(ACCOUNTS_HINT_KEY) || "null");
        return Array.isArray(parsed) ? parsed.filter((account) => account && account.userId) : [];
      } catch {
        return [];
      }
    }

    function writeAccountsHint(accounts) {
      try {
        if (Array.isArray(accounts) && accounts.length) sessionStorage.setItem(ACCOUNTS_HINT_KEY, JSON.stringify(accounts));
        else sessionStorage.removeItem(ACCOUNTS_HINT_KEY);
      } catch {}
    }

    // 好物推荐按账号 + 榜单缓存；Tab 切走重挂时先用缓存，避免每次切回都重新 loading。
    // v2：插件 host 旧版曾把每个榜都按默认 shishi 返回并写进缓存，换前缀丢弃这批错榜数据。
    const RECOMMEND_HINT_PREFIX = "dsh-wecoup.recommend.v2";
    const RECOMMEND_HINT_TTL_MS = 30 * 60 * 1000;
    const GUIDE_HIDDEN_KEY = "dsh-wecoup.guideHidden";

    function readGuideHidden() {
      try {
        return localStorage.getItem(GUIDE_HIDDEN_KEY) === "1";
      } catch {
        return false;
      }
    }

    function writeGuideHidden(hidden) {
      try {
        if (hidden) localStorage.setItem(GUIDE_HIDDEN_KEY, "1");
        else localStorage.removeItem(GUIDE_HIDDEN_KEY);
      } catch {}
    }

    const recommendHintMemory = new Map();

    function recommendHintKey(userId, board) {
      return `${RECOMMEND_HINT_PREFIX}:${userId || ""}:${board || ""}`;
    }

    function readRecommendHint(userId, board) {
      const key = recommendHintKey(userId, board);
      const memory = recommendHintMemory.get(key);
      if (memory && Array.isArray(memory.items) && memory.items.length) return memory;
      try {
        const parsed = JSON.parse(sessionStorage.getItem(key) || "null");
        if (parsed && Array.isArray(parsed.items) && parsed.items.length) {
          recommendHintMemory.set(key, parsed);
          return parsed;
        }
      } catch {}
      return null;
    }

    function writeRecommendHint(userId, board, items) {
      if (!Array.isArray(items) || !items.length) return;
      const value = { at: Date.now(), items: items.slice(0, 40) };
      const key = recommendHintKey(userId, board);
      recommendHintMemory.set(key, value);
      try { sessionStorage.setItem(key, JSON.stringify(value)); } catch {}
    }

    function fmtTime(ms) {
      if (!ms) return "—";
      try {
        return new Date(ms).toLocaleString();
      } catch {
        return String(ms);
      }
    }

    /* ── 侧栏图标（与 icon.svg 同款：票券 + ClawBot 双眼） ─────────── */

    const GLYPH_TICKET = "M8.5 5H27a5 5 0 0 1 5 5v4.2a3 3 0 0 0 0 6V23a5 5 0 0 1-5 5h-8.5C15.8 30.8 11 32.7 5 33.5c2.8-2 4.7-3.7 5.5-5.5H8.5a5 5 0 0 1-5-5v-2.8a3 3 0 0 0 0-6V10a5 5 0 0 1 5-5Z";

    function Glyph(props) {
      const size = (props && props.size) || 18;
      return h(
        "svg",
        { width: size, height: size, viewBox: "0 0 36 36", fill: "none", "aria-hidden": true },
        h("path", { d: GLYPH_TICKET, fill: "#E14948" }),
        h("path", { d: GLYPH_TICKET, stroke: "#B22222", strokeWidth: 2.2, strokeLinejoin: "round" }),
        h("circle", { cx: 14.8, cy: 14, r: 1.45, fill: "#FFFFFF", className: "cpn-glyphEye" }),
        h("circle", { cx: 20.7, cy: 14, r: 1.45, fill: "#FFFFFF", className: "cpn-glyphEye" }),
      );
    }

    /* ── 页头账户下拉（头像 + 昵称 → 进入官网；插件没有独立登录态，账号来自官网绑定） ── */

    function AccountMenu({ account }) {
      const [open, setOpen] = React.useState(false);
      const rootRef = React.useRef(null);
      const name = account.displayName || account.username || account.userId;
      React.useEffect(() => {
        if (!open) return;
        const onDown = (event) => {
          if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
        };
        const onKey = (event) => {
          if (event.key === "Escape") setOpen(false);
        };
        document.addEventListener("pointerdown", onDown);
        document.addEventListener("keydown", onKey);
        return () => {
          document.removeEventListener("pointerdown", onDown);
          document.removeEventListener("keydown", onKey);
        };
      }, [open]);
      const avatar = /^https?:\/\//i.test(account.avatarUrl || "")
        ? h("img", { className: "cpn-avatar", src: account.avatarUrl, alt: "", referrerPolicy: "no-referrer" })
        : h("span", { className: "cpn-avatar cpnAvatarFallback", "aria-hidden": true }, Array.from(name)[0] || "?");
      return h(
        "div",
        { className: "cpn-account", ref: rootRef },
        h(
          "button",
          { type: "button", className: "cpn-accountTrigger", title: name, "aria-haspopup": "menu", "aria-expanded": open, onClick: () => setOpen(!open) },
          avatar,
          h("span", { className: "cpn-accountName" }, name),
          h("svg", { className: "cpn-accountChevron", width: 12, height: 12, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", "stroke-width": 1.5, "aria-hidden": true }, h("path", { d: "m4 6 4 4 4-4" })),
        ),
        open
          ? h(
              "div",
              { className: "cpn-menu", role: "menu" },
              h("button", { type: "button", className: "cpn-menuItem", role: "menuitem", onClick: () => { setOpen(false); window.open("https://wecoup.skillpie.cn/", "_blank", "noopener"); } }, t("enterSite")),
            )
          : null,
      );
    }

    /* 官网同款 Logo：ClawBot 红票券（红气泡、白眼、无嘴），仅用于页头。 */
    function BrandLogo({ size = 22 }) {
      const id = "dsh-wecoup-logo";
      return h(
        "svg",
        { width: size, height: size, viewBox: "0 0 1024 1024", "aria-hidden": true, style: { display: "block", flex: "none" } },
        h(
          "defs",
          null,
          h(
            "linearGradient",
            { id: `${id}-bg`, x1: 120, y1: 60, x2: 930, y2: 980, gradientUnits: "userSpaceOnUse" },
            h("stop", { offset: 0, stopColor: "#5ADFA6" }),
            h("stop", { offset: 0.48, stopColor: "#20C787" }),
            h("stop", { offset: 1, stopColor: "#0EA56E" }),
          ),
          h(
            "radialGradient",
            { id: `${id}-glow`, cx: 0, cy: 0, r: 1, gradientUnits: "userSpaceOnUse", gradientTransform: "translate(200 130) rotate(38) scale(660 600)" },
            h("stop", { offset: 0, stopColor: "#C9FFE2", stopOpacity: 0.32 }),
            h("stop", { offset: 1, stopColor: "#C9FFE2", stopOpacity: 0 }),
          ),
          h(
            "filter",
            { id: `${id}-shadow`, x: "-15%", y: "-15%", width: "130%", height: "150%" },
            h("feDropShadow", { dx: 0, dy: 22, stdDeviation: 22, floodColor: "#0A5137", floodOpacity: 0.34 }),
          ),
          h(
            "mask",
            { id: `${id}-bubble`, maskUnits: "userSpaceOnUse", x: 0, y: 0, width: 1024, height: 1024 },
            h("rect", { x: 186, y: 216, width: 652, height: 518, rx: 118, fill: "#fff" }),
            h("path", { d: "M300 700C286 760 250 808 184 846C300 844 392 812 468 734Z", fill: "#fff" }),
            h("circle", { cx: 186, cy: 438, r: 46, fill: "#000" }),
            h("circle", { cx: 838, cy: 438, r: 46, fill: "#000" }),
          ),
        ),
        h("rect", { width: 1024, height: 1024, rx: 232, fill: `url(#${id}-bg)` }),
        h("rect", { width: 1024, height: 1024, rx: 232, fill: `url(#${id}-glow)` }),
        h(
          "g",
          { transform: "rotate(-4 512 512)" },
          h(
            "g",
            { filter: `url(#${id}-shadow)` },
            h(
              "g",
              { mask: `url(#${id}-bubble)` },
              h("rect", { x: 186, y: 216, width: 652, height: 518, rx: 118, fill: "#E14948" }),
              h("path", { d: "M300 700C286 760 250 808 184 846C300 844 392 812 468 734Z", fill: "#E14948" }),
            ),
          ),
          h("circle", { cx: 366, cy: 404, r: 31, fill: "#FFFFFF" }),
          h("circle", { cx: 488, cy: 404, r: 31, fill: "#FFFFFF" }),
          h(
            "g",
            { fill: "#FFF8E9", opacity: 0.5 },
            [300, 344, 388, 432, 476, 520, 564, 608, 652].map((cy) => h("circle", { key: cy, cx: 653, cy, r: 8 })),
          ),
          h(
            "g",
            { fill: "none", stroke: "#FFF8E9", strokeWidth: 21, strokeLinecap: "round", strokeLinejoin: "round" },
            h("path", { d: "M707 380L746 446L785 380" }),
            h("path", { d: "M746 446V544" }),
            h("path", { d: "M712 474H780" }),
            h("path", { d: "M712 508H780" }),
          ),
        ),
      );
    }

    /* ── 小部件 ───────────────────────────────────────────────────── */

    function Pill({ kind, children }) {
      return h("span", { className: `cpn-pill${kind ? ` cpn-pill${kind}` : ""}` }, children);
    }

    function Banner({ kind, children }) {
      return h("div", { className: `cpn-banner cpn-banner${kind}`, role: kind === "Err" ? "alert" : undefined }, children);
    }

    function Btn(props) {
      const { variant, ...rest } = props;
      return h("button", { type: "button", ...rest, className: `cpn-btn${variant ? ` cpnBtn${variant}` : ""}` });
    }

    function Stat({ label, value }) {
      return h("div", { className: "cpn-stat" }, h("div", { className: "cpnStatValue" }, value), h("div", { className: "cpnStatLabel" }, label));
    }

    function useStatus() {
      const [data, setData] = React.useState(() => ({ status: null, logs: [], accounts: readAccountsHint(), bindUrl: "", error: "", loading: true }));
      const delayRef = React.useRef(POLL_MS);
      React.useEffect(() => {
        let cancelled = false;
        let timer = 0;
        async function run() {
          try {
            const [statusRes, logsRes, meRes] = await Promise.all([api({ action: "status" }), api({ action: "logs" }), api({ action: "me" }).catch(() => ({}))]);
            if (cancelled) return;
            const logins = (statusRes.status && statusRes.status.logins) || [];
            delayRef.current = logins.length ? POLL_LOGIN_MS : POLL_MS;
            if (Array.isArray(meRes.accounts)) writeAccountsHint(meRes.accounts);
            setData((prev) => ({
              ...prev,
              status: statusRes.status,
              logs: logsRes.logs || [],
              accounts: Array.isArray(meRes.accounts) ? meRes.accounts : prev.accounts,
              bindUrl: prev.bindUrl,
              error: "",
              loading: false,
            }));
          } catch (error) {
            if (cancelled) return;
            setData((prev) => ({ ...prev, error: String((error && error.message) || error), loading: false }));
          }
          timer = setTimeout(run, delayRef.current);
        }
        run();
        api({ action: "info" })
          .then((res) => setData((prev) => ({ ...prev, bindUrl: res.bindUrl || "" })))
          .catch(() => {});
        return () => {
          cancelled = true;
          clearTimeout(timer);
        };
      }, []);
      return {
        data,
        update(patch) {
          setData((prev) => ({ ...prev, ...patch }));
        },
      };
    }

    /* ── 单个已绑定 bot 卡片 ──────────────────────────────────────── */

    function accountText(account) {
      if (!account) return t("accountNone");
      return account.displayName || account.username || account.userId || t("accountNone");
    }

    function BotCard({ bot, busy, draft, onDraft, onResend, onUnbind, onSave }) {
      const monitor = bot.monitor || {};
      const runtime = bot.runtime || {};
      const now = Date.now();
      const monitorKind = !monitor.running ? "Err" : monitor.pausedUntil > now ? "Warn" : "Ok";
      const monitorText = !monitor.running ? t("monitorOff") : monitor.pausedUntil > now ? t("monitorPaused") : t("monitorOn");
      return h(
        "section",
        { className: "cpn-card", "aria-labelledby": `cpn-bot-${bot.botId}` },
        h(
          "div",
          { className: "cpn-row cpn-between" },
          h("h3", { id: `cpn-bot-${bot.botId}`, className: "cpn-cardTitle" }, accountText(bot.account)),
          h(Pill, { kind: monitorKind }, monitorText),
        ),
        h(
          "dl",
          { className: "cpn-kv" },
          h("dt", null, t("accountLabel")),
          h("dd", { className: "cpn-mono" }, bot.account ? `${bot.account.username || ""} (${bot.account.userId || ""})` : t("accountNone")),
          h("dt", null, t("botId")),
          h("dd", { className: "cpn-mono" }, bot.botId),
          h("dt", null, t("endpoint")),
          h("dd", { className: "cpn-mono" }, (bot.identity && bot.identity.baseUrl) || "—"),
          h("dt", null, t("boundAt")),
          h("dd", null, fmtTime(bot.identity && bot.identity.boundAt)),
        ),
        h(
          "div",
          { className: "cpn-stats" },
          h(Stat, { label: t("statInbound"), value: runtime.inbound ?? 0 }),
          h(Stat, { label: t("statOutbound"), value: runtime.outbound ?? 0 }),
          h(Stat, { label: t("statPolls"), value: monitor.polls ?? 0 }),
          h(Stat, { label: t("statUsers"), value: runtime.knownUsers ?? 0 }),
        ),
        monitor.lastError && h(Banner, { kind: "Warn" }, t("lastError") + monitor.lastError),
        h("p", { className: "cpn-muted" }, t("proactiveNote")),

      );
    }

    /* ── 官网首页同款卡片：好物推荐 / 我的积分 / 快捷指令 / 我的订单 ────── */

    async function copyToClipboard(text) {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
          return true;
        }
      } catch {}
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.cssText = "position:fixed;opacity:0;left:-9999px";
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand("copy");
        ta.remove();
        return ok;
      } catch {
        return false;
      }
    }

    function promoImageUrl(item) {
      const raw = String((item && item.image) || "");
      return /^\/\//.test(raw) ? "https:" + raw : raw;
    }

    function PromoItem({ item, onToast, onZoom, onItemClick }) {
      const platform = item.platform === "jd" ? "jd" : "taobao";
      const platformName = platform === "jd" ? t("platformJd") : t("platformTaobao");
      const rawImg = promoImageUrl(item);
      const hasImg = /^https?:\/\//i.test(rawImg);
      const img = hasImg
        ? h("img", { className: "cpn-promoThumb", src: rawImg, alt: "", loading: "lazy", referrerPolicy: "no-referrer" })
        : h("div", { className: "cpn-promoThumb", "aria-hidden": true }, "🛍️");
      const after = item.afterPrice != null ? Number(item.afterPrice) : null;
      const orig = item.price != null ? Number(item.price) : null;
      const price = after != null ? after : orig;
      const priceNode = price != null ? h("span", { className: "cpn-promoAfter" }, `¥${price.toFixed(2)}`) : null;
      const origNode = orig != null && after != null && orig > after ? h("span", { className: "cpn-promoOrig" }, `¥${orig.toFixed(2)}`) : null;
      const coupon = Number(item.couponDenom) > 0
        ? h("span", { className: "cpn-promoTag" }, item.couponThreshold ? `满${Number(item.couponThreshold)}减${Number(item.couponDenom)}` : `${Number(item.couponDenom)}元券`)
        : null;
      const sales = Number(item.volume) > 0
        ? t("monthlySales").replace("{n}", String(Number(item.volume)))
        : item.annualVol ? t("monthlySales").replace("{n}", String(item.annualVol)) : "";
      const pts = Number(item.rebatePoints) > 0
        ? h("span", { className: "cpn-promoPts" }, t("rebateEstimate").replace("{n}", String(Number(item.rebatePoints))))
        : null;
      const doCopy = (text) =>
        copyToClipboard(text).then((ok) => {
          if (onToast) onToast({ kind: ok ? "Ok" : "Err", text: ok ? t("copied") : t("copyFailed") });
        });
      const actions = [];
      if (item.tpwd) actions.push(h("button", { type: "button", key: "tpwd", className: "cpn-promoCopy", onClick: () => doCopy(item.tpwd) }, t("copyTpwd")));
      if (item.couponUrl) actions.push(h("a", { key: "coupon", className: "cpn-promoLink", href: item.couponUrl, target: "_blank", rel: "noopener noreferrer" }, t("getCoupon")));
      if (item.linkUrl) actions.push(h("button", { type: "button", key: "link", className: "cpn-promoCopy", onClick: () => doCopy(item.linkUrl) }, t("copyLink")));
      const href = item.couponUrl || item.linkUrl || "";
      const linkable = /^https?:\/\//i.test(href);
      return h(
        "div",
        {
          className: `cpn-promoItem${linkable ? " cpn-promoClickable" : ""}`,
          onClick: (event) => {
            if (onItemClick) onItemClick(item);
            const target = event.target;
            if (!target || !target.closest) return;
            if (target.closest("button,a")) return;
            if (target.closest("img.cpn-promoThumb")) {
              if (hasImg && onZoom) onZoom(rawImg);
              return;
            }
            if (linkable) window.open(href, "_blank", "noopener,noreferrer");
          },
        },
        h("div", { className: "cpn-promoSide" }, img, pts),
        h(
          "div",
          { className: "cpn-promoMain" },
          h("div", { className: "cpn-promoTitle" }, h("span", { className: `cpn-promoPlatform cpnPlatform-${platform}` }, platformName), item.title || "商品"),
          h("div", { className: "cpn-promoPrice" }, priceNode, origNode, coupon, sales ? h("span", { className: "cpn-promptSales" }, sales) : null),
          actions.length ? h("div", { className: "cpn-promoActions" }, ...actions) : null,
        ),
      );
    }

    function RecommendCard({ items, loading, onToast, board = "shishi", onBoardChange, onItemClick }) {
      const list = Array.isArray(items) ? items.filter(Boolean).slice(0, 40) : [];
      const cardRef = React.useRef(null);
      const [perPage, setPerPage] = React.useState(10);
      const boardOptions = [
        ["shishi", "recommendBoardShishi"],
        ["quantian", "recommendBoardQuantian"],
        ["xiaoshi", "recommendBoardXiaoshi"],
        ["gaoyongjin", "recommendBoardGaoyongjin"],
        ["jd_hot", "recommendBoardJdHot"],
        ["jd_jingfen", "recommendBoardJdJingfen"],
      ];
      React.useEffect(() => {
        const el = cardRef.current;
        if (!el || typeof ResizeObserver === "undefined") return undefined;
        const update = () => {
          const next = el.clientWidth > 0 && el.clientWidth < 560 ? 5 : 10;
          setPerPage((prev) => (prev === next ? prev : next));
        };
        update();
        const observer = new ResizeObserver(update);
        observer.observe(el);
        return () => observer.disconnect();
      }, []);
      const pages = [];
      for (let i = 0; i < list.length; i += perPage) pages.push(list.slice(i, i + perPage));
      const pageCount = pages.length;
      const [page, setPage] = React.useState(0);
      const [paused, setPaused] = React.useState(false);
      const [zoom, setZoom] = React.useState(null);
      React.useEffect(() => {
        if (paused || pageCount < 2) return undefined;
        const timer = setInterval(() => setPage((p) => (p + 1) % pageCount), 5000);
        return () => clearInterval(timer);
      }, [paused, pageCount]);
      React.useEffect(() => {
        if (page >= pageCount) setPage(0);
      }, [page, pageCount]);
      React.useEffect(() => {
        if (!zoom) return undefined;
        const onKey = (event) => {
          if (event.key === "Escape") setZoom(null);
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
      }, [zoom]);
      const card = h(
        "section",
        {
          ref: cardRef,
          className: "cpn-card cpn-recommendCard",
          onMouseEnter: () => setPaused(true),
          onMouseLeave: () => setPaused(false),
        },
        h(
          "div",
          { className: "cpn-cardHead cpn-recommendHead" },
          h(
            "div",
            { className: "cpn-recommendTitleBlock" },
            h("h2", { className: "cpn-cardTitle" }, t("recommendTitle")),
            h("span", { className: "cpn-cardSub" }, t("recommendSub")),
          ),
          h(
            "div",
            { className: "cpn-recommendTools" },
            h(
              "div",
              {
                className: "cpn-recommendSeg",
                role: "tablist",
                "aria-label": t("recommendBoardLabel"),
              },
              ...boardOptions.map(([value, key]) =>
                h(
                  "button",
                  {
                    key: value,
                    type: "button",
                    role: "tab",
                    "aria-selected": board === value,
                    className: "cpn-recommendSegBtn" + (board === value ? " cpn-recommendSegBtnActive" : ""),
                    onClick: () => onBoardChange && onBoardChange(value),
                  },
                  t(key),
                ),
              ),
            ),
          ),
        ),
        pageCount === 0
          ? h("div", { className: loading ? "cpn-promoLoading" : "cpn-promoEmpty" }, loading ? t("recommendLoading") : t("recommendEmpty"))
          : h(
              React.Fragment,
              null,
              h(
                "div",
                { className: "cpn-recommendViewport" },
                h(
                  "div",
                  { className: "cpn-recommendTrack", style: { transform: `translateX(-${page * 100}%)` } },
                  ...pages.map((group, gi) =>
                    h(
                      "div",
                      { className: "cpn-recommendSlide", key: `slide-${gi}` },
                      h(
                        "div",
                        { className: "cpn-recommendGrid" },
                        ...group.map((it, ii) => h(PromoItem, { key: `${it.id || it.title || "item"}-${ii}`, item: it, onToast, onZoom: setZoom, onItemClick: onItemClick && ((x) => onItemClick(x, "recommend")) })),
                      ),
                    ),
                  ),
                ),
              ),
              pageCount > 1
                ? h(
                    "div",
                    { className: "cpn-recommendDots" },
                    ...pages.map((_, i) =>
                      h("button", {
                        type: "button",
                        key: `dot-${i}`,
                        className: `cpn-recommendDot${i === page ? " cpn-recommendDotActive" : ""}`,
                        "aria-label": `第 ${i + 1} 页`,
                        onClick: () => setPage(i),
                      }),
                    ),
                  )
                : null,
            ),
      );
      if (!zoom) return card;
      return h(
        React.Fragment,
        null,
        card,
        h(
          "div",
          { className: "cpn-imgViewer", onClick: (event) => { if (event.target === event.currentTarget) setZoom(null); } },
          h("img", { className: "cpn-imgViewerImg", src: zoom, alt: "" }),
          h("button", { type: "button", className: "cpn-imgViewerClose", "aria-label": "关闭", onClick: () => setZoom(null) }, "×"),
        ),
      );
    }

    function SearchResults({ query, loading, items, error, onBack, onToast, onItemClick }) {
      const list = Array.isArray(items) ? items.filter(Boolean) : [];
      const [zoom, setZoom] = React.useState(null);
      React.useEffect(() => {
        if (!zoom) return undefined;
        const onKey = (event) => { if (event.key === "Escape") setZoom(null); };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
      }, [zoom]);
      const card = h(
        "section",
        { className: "cpn-card cpn-searchCard" },
        h(
          "div",
          { className: "cpn-searchHead" },
          h(
            "div",
            { className: "cpn-searchTitleBlock" },
            h("button", { type: "button", className: "cpn-searchBack", onClick: onBack }, t("searchBack")),
            h("h2", { className: "cpn-cardTitle" }, t("searchTitle")),
            h("p", { className: "cpn-cardSub" }, t("searchFor").replace("{q}", query)),
          ),
        ),
        loading
          ? h("div", { className: "cpn-promoLoading" }, t("searchLoading"))
          : error
            ? h("div", { className: "cpn-promoEmpty" }, t("searchFailed") + error)
            : list.length === 0
              ? h("div", { className: "cpn-promoEmpty" }, t("searchEmpty"))
              : h(
                  "div",
                  { className: "cpn-searchGrid" },
                  ...list.map((it, i) => h(PromoItem, { key: `${it.id || it.title || "item"}-${i}`, item: it, onToast, onZoom: setZoom, onItemClick: onItemClick && ((x) => onItemClick(x, "search")) })),
                ),
      );
      if (!zoom) return card;
      return h(
        React.Fragment,
        null,
        card,
        h(
          "div",
          { className: "cpn-imgViewer", onClick: (event) => { if (event.target === event.currentTarget) setZoom(null); } },
          h("img", { className: "cpn-imgViewerImg", src: zoom, alt: "" }),
          h("button", { type: "button", className: "cpn-imgViewerClose", "aria-label": "关闭", onClick: () => setZoom(null) }, "×"),
        ),
      );
    }

    function PointsCard({ summary, account, onRedeemed, loading }) {
      const s = summary || {};
      const redeemable = Number(s.redeemable ?? 0);
      const [auth, setAuth] = React.useState(null);
      const [amount, setAmount] = React.useState("");
      const [busy, setBusy] = React.useState(false);
      const [note, setNote] = React.useState(null);
      const userId = account && account.userId ? account.userId : "";
      React.useEffect(() => {
        if (!userId) return;
        let alive = true;
        api({ action: "redeem/info", userId })
          .then((res) => { if (alive) setAuth(res.wxAuth || null); })
          .catch(() => {});
        return () => { alive = false; };
      }, [userId]);
      const cells = [
        [t("ptPaid"), s.paid],
        [t("ptPending"), s.pending],
        [t("ptRedeemable"), s.redeemable],
        [t("ptRedeemed"), s.redeemed],
      ];
      const active = Boolean(auth && auth.state === "active");
      const maxAll = Math.floor(redeemable / 100) * 100;
      const disabled = busy || !active || maxAll < 100;
      function submit(points) {
        const n = Number(points);
        if (!Number.isFinite(n) || n < 100 || n % 100 !== 0) { setNote({ kind: "Err", text: t("redeemInvalid") }); return; }
        if (n > redeemable) { setNote({ kind: "Err", text: t("redeemTooMuch") }); return; }
        setBusy(true);
        setNote(null);
        api({ action: "redeem", userId, points: n, displayName: (account && account.displayName) || "", username: (account && account.username) || "" })
          .then((res) => {
            setNote({ kind: "Ok", text: res.message || t("redeemBtn") });
            setAmount("");
            if (onRedeemed) onRedeemed();
          })
          .catch((error) => setNote({ kind: "Err", text: t("redeemFailed") + String((error && error.message) || error) }))
          .finally(() => setBusy(false));
      }
      return h(
        "section",
        { className: "cpn-card" },
        h(
          "div",
          { className: "cpn-cardHead" },
          h("h2", { className: "cpn-cardTitle" }, t("pointsTitle")),
          h("span", { className: "cpn-cardSub" }, t("pointsHintShort")),
        ),
        h(
          "div",
          { className: "cpn-pointsGrid" },
          ...cells.map(([label, value], index) =>
            h(
              "div",
              { className: "cpn-point", key: `${label}-${index}` },
              h("div", { className: "cpnPointValue" }, loading ? h("span", { className: "cpn-sk cpnSkNum" }) : (value ?? 0)),
              h("div", { className: "cpnPointLabel" }, label),
            ),
          ),
        ),
        h(
          "div",
          { className: "cpn-redeemRow" },
          h("input", {
            className: "cpn-redeemInput",
            inputMode: "numeric",
            pattern: "[0-9]*",
            autoComplete: "off",
            disabled: !active || busy,
            placeholder: active ? `兑换积分数（可兑 ${redeemable}）` : t("redeemPlaceholder"),
            value: amount,
            onChange: (event) => setAmount(String(event.target.value || "").replace(/\D/g, "")),
          }),
          h("button", { type: "button", className: "cpn-btn cpnBtnPrimary", disabled: disabled || !amount, onClick: () => submit(amount) }, busy ? t("submitting") : t("redeemBtn")),
        ),
        auth && !active ? h("p", { className: "cpn-cardNote" }, auth.hasOpenid === false ? t("redeemNeedOpenid") : t("redeemNeedAuth")) : null,
        note && h(Banner, { kind: note.kind }, note.text),
      );
    }

    function GuideCard({ onClose }) {
      const rows = [
        [t("guidePoints"), t("guidePointsDesc")],
        [t("guideWithdraw"), t("guideWithdrawDesc")],
        [t("guideLink"), t("guideLinkDesc")],
        [t("guideSearch"), t("guideSearchDesc")],
      ];
      return h(
        "section",
        { className: "cpn-card cpn-guideCard" },
        h(
          "div",
          { className: "cpn-cardHead" },
          h("h2", { className: "cpn-cardTitle" }, t("guidesTitle")),
          h("span", { className: "cpn-cardSub" }, t("guidesIntroPrefix"), h("strong", null, t("guidesBotName")), t("guidesIntroSuffix")),
        ),
        h("button", {
          type: "button",
          className: "cpn-guideClose",
          "aria-label": t("guidesHide"),
          title: t("guidesHide"),
          onClick: onClose,
        }, "×"),
        h(
          "div",
          { className: "cpn-guide" },
          ...rows.map(([chip, desc], index) =>
            h("div", { className: "cpn-guideItem", key: `guide-${index}` }, h("code", { className: "cpn-guideChip" }, chip), h("span", null, desc)),
          ),
        ),
      );
    }

    function OrdersCard({ orders }) {
      const list = Array.isArray(orders) ? orders : null;
      const headSub = list && list.length ? t("ordersCount").replace("{n}", String(list.length)) : t("ordersSync");
      return h(
        "section",
        { className: "cpn-card" },
        h(
          "div",
          { className: "cpn-cardHead" },
          h("h2", { className: "cpn-cardTitle" }, t("ordersTitle")),
          h("span", { className: "cpn-cardSub" }, headSub),
        ),
        list === null
          ? h(
              "div",
              { className: "cpn-orders" },
              ...Array.from({ length: 4 }, (_, i) =>
                h(
                  "div",
                  { className: "cpn-orderSk", key: `sk-${i}` },
                  h("span", { className: "cpn-sk cpnSkBadge" }),
                  h("span", { className: "cpn-sk cpnSkStage" }),
                  h("span", { className: "cpn-sk cpnSkTitle" }),
                  h("span", { className: "cpn-sk cpnSkPoints" }),
                ),
              ),
            )
          : list.length === 0
            ? h("div", { className: "cpn-orderEmpty" }, t("ordersEmpty"), h("br"), t("ordersEmptyHint"))
            : h(
                "div",
                { className: "cpn-orders" },
                ...list.map((o) => {
                  const platform = o.platform === "jd" ? "jd" : "taobao";
                  const platformName = platform === "jd" ? t("platformJd") : t("platformTaobao");
                  const rawTime = o.payTime || o.createdAt;
                  const date = rawTime ? new Date(rawTime) : null;
                  const dateText = date && !isNaN(date) ? `${date.getMonth() + 1}月${date.getDate()}日` : "";
                  const metaTitle = `${platformName} · ${dateText}${o.price != null ? ` · 付款 ¥${Number(o.price).toFixed(2)}` : ""}`;
                  const pts = Number(o.rebatePoints) > 0 ? t("pointsValue").replace("{n}", String(Number(o.rebatePoints))) : "—";
                  const tone = ["ok", "wait", "pending", "invalid"].includes(o.tone) ? o.tone : "pending";
                  return h(
                    "div",
                    { className: "cpn-order", key: o.id, title: metaTitle },
                    h("span", { className: `cpn-platform cpnPlatform-${platform}` }, platformName),
                    h("span", { className: `cpn-stage cpnStage-${tone}` }, o.stage || ""),
                    h("span", { className: "cpn-orderTitle" }, o.title || ""),
                    h("span", { className: "cpn-orderPoints" }, pts),
                  );
                }),
              ),
      );
    }

    /* ── 未登录首页（复刻官网首页） ─────────────────────────────── */

    function Landing() {
      const [demoIndex, setDemoIndex] = React.useState(0);
      const [demoPaused, setDemoPaused] = React.useState(false);
      const demoSlides = [
        { kind: "chat", user: "demo4User", bot: "demo4Bot", hint: "phoneQuick1", copyGuide: true, duration: 10000, orderNotice: "demo4Order" },
        { kind: "chat", user: "demo3User", bot: "demo3Bot", hint: "phoneQuick2", linkGuide: true },
        { kind: "search", hint: "phoneQuick2" },
        { kind: "chat", user: "demo5User", bot: "demo5Bot", hint: "phoneQuick3", linkGuide: true },
        { kind: "submitted", hint: "phoneQuick4" },
        { kind: "chat", user: "demo2User", bot: "demo2Bot", hint: "phoneQuick7" },
      ];
      const highlights = [["💬", "heroH1Title", "heroH1Desc"], ["🧮", "heroH2Title", "heroH2Desc"], ["🛍️", "heroH3Title", "heroH3Desc"]];
      React.useEffect(() => {
        if (demoPaused) return undefined;
        // 带新订单提醒的案例要演完「查券回复 → 正在输入 → 新订单提醒」，停留更久；其余案例仍为 5 秒
        const timer = setTimeout(() => setDemoIndex((i) => (i + 1) % demoSlides.length), demoSlides[demoIndex % demoSlides.length].duration ?? 5000);
        return () => clearTimeout(timer);
      }, [demoPaused, demoIndex]);
      const [orderDone, setOrderDone] = React.useState(false);
      React.useEffect(() => {
        setOrderDone(false);
        if (demoSlides[demoIndex % demoSlides.length].kind !== "submitted") return undefined;
        const jump = setTimeout(() => setOrderDone(true), 2500);
        return () => clearTimeout(jump);
      }, [demoIndex]);
      const activeSlide = demoSlides[demoIndex % demoSlides.length];
      const isChat = activeSlide.kind === "chat";
      const isSearch = activeSlide.kind === "search";
      const showPaid = activeSlide.kind === "paid" || (activeSlide.kind === "submitted" && orderDone);
      const renderBubbleText = (text) => String(text).split(/(https?:\/\/\S+)/g).map((part, index) => (/^https?:\/\//.test(part) ? h("span", { className: "cpn-bubbleLink", key: index }, part) : part));
      const renderCopyGuide = () => h("div", { className: "cpn-copyGuide", "aria-hidden": "true" },
        h("span", { className: "cpn-guideRipple" }),
        h("span", { className: "cpn-guidePopup" }, t("phoneCopyTag")),
        h("span", { className: "cpn-guideFinger" }, "👆"),
        h("span", { className: "cpn-guideHint" }, t("phoneCopyOpenTaobao")),
      );
      const renderLinkGuide = () => h("div", { className: "cpn-copyGuide cpn-linkGuide", "aria-hidden": "true" },
        h("span", { className: "cpn-linkRipple" }),
        h("span", { className: "cpn-linkFinger" }, "👆"),
      );
      const renderOrdersPage = (showGuide) =>
        h(
          "div",
          { className: "cpn-miniPage" },
          h("div", { className: "cpn-miniHead" }, h("span", null, t("phoneOrdersTitle")), h("span", null, t("phoneOrdersCount"))),
          h("div", { className: "cpn-miniStats" },
            ...[[ "phoneOrderPaid", "560" ], [ "phoneOrderPending", "410" ], [ "phoneOrderRedeemable", "8888" ], [ "phoneOrderRedeemed", "900" ]].map(([key, value]) =>
              h("div", { className: "cpn-miniStat", key }, h("b", null, value), h("span", null, t(key))),
            ),
          ),
          h("div", { className: "cpn-miniList" },
            ...[[ "phoneOrder1", "560", "phoneTagReceived" ], [ "phoneOrder2", "410", "phoneTagPending" ], [ "phoneOrder3", "320", "phoneTagSettled" ], [ "phoneOrder4", "650", "phoneTagSettled" ]].map(([key, points, tag]) =>
              h("div", { className: "cpn-miniRow", key },
                h("span", { className: "cpn-miniTag" }, t(tag)),
                h("span", { className: "cpn-miniTitle" }, t(key)),
                h("span", { className: "cpn-miniPts" }, `+${points}`),
              ),
            ),
          ),
          h("div", { className: "cpn-miniHint" }, t("phoneRedeemHint")),
          h("div", { className: "cpn-miniRedeem" },
            h("span", { className: "cpn-miniBtn" + (showGuide ? " cpn-miniBtnPress" : "") }, t("phoneRedeemBtn")),
          ),
          showGuide ? h(React.Fragment, null,
            h("span", { className: "cpn-miniRipple" }),
            h("span", { className: "cpn-miniFinger" }, "👆"),
          ) : null,
        );
      const renderPaid = () =>
        h(
          "div",
          { className: "cpn-wxPay" },
          h("div", { className: "cpn-wxPayBadge" }, "¥"),
          h("div", { className: "cpn-wxPayTitle" }, t("phonePayTitle")),
          h("div", { className: "cpn-wxPayAmount" }, "¥88.88"),
          h("div", { className: "cpn-wxPaySub" }, t("phonePaySub")),
          h("div", { className: "cpn-wxPayCard" },
            ...[[ "phonePayDetail1", "phonePayDetail1Value" ], [ "phonePayDetail2", "phonePayDetail2Value" ], [ "phonePayDetail3", "phonePayDetail3Value" ]].map(([key, val]) =>
              h("div", { className: "cpn-wxPayRow", key }, h("span", null, t(key)), h("strong", null, t(val))),
            ),
          ),
        );
      const renderSearchCase = () => {
        const items = [
          { platform: "taobao", icon: "🎧", name: "vivo iQOO TWS Air3 Pro新品半入耳降噪蓝牙耳机", price: "179", old: "199", points: 32 },
          { platform: "jd", icon: "🎵", name: "唯立德【2026最新款丨京榜第1名】S30蓝牙耳机耳夹式骨传导概念开放式无线不入耳挂耳运动游戏超长续航", price: "127", old: "", points: 1 },
          { platform: "taobao", icon: "🎧", name: "格莱美大师调音绿联X8耳夹式耳机", price: "519", old: "539", points: 584 },
        ];
        return h("div", { className: "cpn-demoSearch" },
          h("span", { className: "cpn-demoSearchBack" }, t("searchCaseBack")),
          h("div", { className: "cpn-demoSearchHero" },
            h("div", { className: "cpn-demoSearchKicker" }, t("searchCaseKicker")),
            h("div", { className: "cpn-demoSearchTitle" }, t("searchCaseTitle")),
            h("div", { className: "cpn-demoSearchSub" }, t("searchCaseSub")),
            h("div", { className: "cpn-demoSearchChips" }, ...["platformTaobao", "platformJd", "searchCaseChipDeal", "searchCaseChipCoupon", "searchCaseChipRebate"].map((key) => h("span", { key }, t(key)))),
          ),
          h("div", { className: "cpn-demoSearchCount" }, t("searchCaseCount")),
          h("div", { className: "cpn-demoSearchList" },
            ...items.map((item, i) => {
              const isJd = item.platform === "jd";
              return h("div", { className: "cpn-demoSearchItem", key: i },
                h("span", { className: "cpn-demoSearchThumb" }, item.icon),
                h("div", { className: "cpn-demoSearchInfo" },
                  h("div", { className: "cpn-demoSearchName" }, item.name),
                  h("div", { className: "cpn-demoSearchBase" },
                    h("span", { className: "cpn-demoSearchTag" + (isJd ? " jd" : "") }, t(isJd ? "platformJd" : "platformTaobao")),
                    h("span", { className: "cpn-demoSearchDeal" }, t("searchCaseDeal")),
                  ),
                  h("div", { className: "cpn-demoSearchRow" },
                    `¥${item.price}`,
                    item.old ? h("s", null, `¥${item.old}`) : null,
                    h("span", { className: "cpn-demoSearchPts" }, t("rebateEstimate").replace("{n}", String(item.points))),
                  ),
                ),
              );
            }),
          ),
        );
      };
      return h(
        "div",
        { className: "cpn-landing" },
        h(
          "section",
          { className: "cpn-hero" },
          h("h1", { className: "cpn-slogan" }, t("heroTitle1"), h("br"), h("em", null, t("heroTitle2")), t("heroTitle3")),
          h("p", { className: "cpn-heroSubtitle" }, t("heroSubtitlePrefix"), h("strong", null, "ClawBot"), t("heroSubtitleSuffix")),
          h("ul", { className: "cpn-highlights" },
            ...highlights.map(([icon, title, desc], i) =>
              h("li", { key: i },
                h("div", { className: "cpn-hlIcon" }, icon),
                h("div", null, h("div", { className: "cpn-hlTitle" }, t(title)), h("div", { className: "cpn-hlDesc" }, t(desc))),
              ),
            ),
          ),
        ),
        h(
          "section",
          { className: "cpn-phoneStage", "aria-label": t("phonePreviewLabel") },
          h(
            "div",
            { className: "cpn-phone", "aria-hidden": "true", onMouseEnter: () => setDemoPaused(true), onMouseLeave: () => setDemoPaused(false) },
            h(
              "div",
              { className: "cpn-phoneScreen" },
              h("div", { className: "cpn-phoneStatus" }, h("span", null, "4:19"), h("span", { className: "cpn-phoneStatusRight" }, h("span", null, "▂▄▆█"), h("span", null, "5G"), h("span", null, "▭"))),
              h(
                "div",
                { className: "cpn-phoneNav" },
                h("span", { className: "cpn-phoneBack" }, "‹"),
                h(
                  "span",
                  { className: "cpn-phoneNavTitle" },
                  showPaid
                    ? t("phoneWechatPay")
                    : isSearch
                      ? t("searchTitle")
                      : isChat
                        ? h(React.Fragment, null, t("guidesBotName"), h("span", { className: "cpn-phoneAi" }, "AI"))
                        : t("phoneOrdersTitle"),
                ),
                h("span", { className: "cpn-phoneGear" }, showPaid || isSearch ? "" : activeSlide.kind === "chat" ? "⚙" : "⋯"),
              ),
              h(
                "div",
                { className: "cpn-phoneChat" },
                h(
                  "div",
                  { className: "cpn-demoTrack", style: { transform: `translateX(-${demoIndex * 100}%)` } },
                  ...demoSlides.map((slide, i) => {
                    const guideOn = i === demoIndex;
                    if (slide.kind === "chat") {
                      return h("div", { className: "cpn-demoChat" + (slide.orderNotice ? " cpn-firstSlide" : ""), key: i },
                        h("div", { className: "cpn-bubble cpn-bubbleUser" }, t(slide.user)),
                        h("div", { className: "cpn-bubble cpn-bubbleBot" + (slide.linkGuide && guideOn ? " cpn-bubbleLinkGuide" : "") }, slide.copyGuide && guideOn ? h("span", { className: "cpn-bubbleTextCopy" }, renderBubbleText(t(slide.bot))) : renderBubbleText(t(slide.bot)), slide.copyGuide && guideOn ? h(React.Fragment, null, h("span", { className: "cpn-selHandle cpn-selStart" }), h("span", { className: "cpn-selHandle cpn-selEnd" })) : null),
                        slide.orderNotice && guideOn ? h(React.Fragment, null,
                          h("div", { className: "cpn-orderTyping", "aria-hidden": "true", key: "typing" }, h("i"), h("i"), h("i")),
                          h("div", { className: "cpn-bubble cpn-bubbleBot cpn-orderNotice", key: "order" }, renderBubbleText(t(slide.orderNotice))),
                        ) : null,
                        slide.copyGuide && guideOn ? renderCopyGuide() : null,
                        slide.linkGuide && guideOn ? renderLinkGuide() : null,
                      );
                    }
                    if (slide.kind === "search") return h("div", { className: "cpn-demoChat cpn-demoPage", key: i }, renderSearchCase());
                    if (slide.kind === "paid") return h("div", { className: "cpn-demoChat cpn-demoPage", key: i }, renderPaid());
                    if (slide.kind === "submitted" && guideOn && orderDone) return h("div", { className: "cpn-demoChat cpn-demoPage", key: i }, renderPaid());
                    return h("div", { className: "cpn-demoChat cpn-demoPage", key: i }, renderOrdersPage(slide.kind === "submitted" && guideOn));
                  }),
                ),
              ),
              isChat
                ? h(
                    "div",
                    { className: "cpn-phoneInput" },
                    h("span", { className: "cpn-phoneVoice" }, "◉"),
                    h("span", { className: "cpn-phonePlaceholder" }, t("phoneInputPlaceholder")),
                    h("span", { className: "cpn-phoneFace" }, "☺"),
                    h("span", { className: "cpn-phonePlus" }, "+"),
                  )
                : null,
            ),
          ),
          h(
            "div",
            { className: "cpn-demoNav" },
            h("div", { className: "cpn-demoDots" },
              ...demoSlides.map((_, i) => h("button", { key: i, type: "button", "aria-label": `案例 ${i + 1}`, className: `cpn-demoDot${i === demoIndex ? " active" : ""}`, onClick: () => setDemoIndex(i) })),
            ),
          ),
          h("p", { className: "cpn-quickStart" }, h("strong", null, t("phoneQuickStartTitle")), t(activeSlide.hint)),
        ),
      );
    }

    /* ── 页面 ─────────────────────────────────────────────────────── */

    function Page() {
      const model = useStatus();
      const data = model.data;
      const status = data.status;
      const me = data.accounts[0] || null;
      const overviewUserId = me ? me.userId : "";
      const [overview, setOverview] = React.useState(null);
      const [overviewOwner, setOverviewOwner] = React.useState("");
      const [recommend, setRecommend] = React.useState(null);
      const [recommendLoading, setRecommendLoading] = React.useState(false);
      const [recommendBoard, setRecommendBoard] = React.useState("shishi");
      const [searchInput, setSearchInput] = React.useState("");
      const [searchQuery, setSearchQuery] = React.useState("");
      const [searchLoading, setSearchLoading] = React.useState(false);
      const [searchItems, setSearchItems] = React.useState([]);
      const [searchError, setSearchError] = React.useState("");
      const searchSeq = React.useRef(0);
      const searchInputRef = React.useRef(null);
      const [refreshKey, setRefreshKey] = React.useState(0);
      const [busy, setBusy] = React.useState("");
      const [toast, setToast] = React.useState(null);
      const [drafts, setDrafts] = React.useState({});
      const [loginOpen, setLoginOpen] = React.useState(false);
      const [loginCopied, setLoginCopied] = React.useState(null);
      const [loginUrl, setLoginUrl] = React.useState("https://wecoup.skillpie.cn/api/auth/login");
      const [guideHidden, setGuideHidden] = React.useState(readGuideHidden);
      const previousGuideUserRef = React.useRef(null);
      const hideGuide = () => {
        setGuideHidden(true);
        writeGuideHidden(true);
      };
      React.useEffect(() => {
        if (data.loading) return;
        const userId = me ? me.userId : "";
        const previousUserId = previousGuideUserRef.current;
        // 退出登录或切换账号后清除隐藏记忆，下一次登录恢复展示
        if ((!userId && guideHidden) || (previousUserId && userId && previousUserId !== userId && guideHidden)) {
          setGuideHidden(false);
          writeGuideHidden(false);
        }
        previousGuideUserRef.current = userId;
      }, [data.loading, me, guideHidden]);
      const copyLogin = () => {
        setLoginCopied(null);
        copyToClipboard(loginUrl).then((ok) => setLoginCopied(Boolean(ok))).catch(() => setLoginCopied(false));
      };
      const openLogin = () => {
        // 先在点击事件里同步开窗，避免后续请求期间弹窗被拦截
        const popup = window.open("about:blank", "_blank");
        setLoginOpen(true);
        setLoginCopied(null);
        api({ action: "login/start" })
          .then((res) => {
            const nextUrl = typeof res.loginUrl === "string" && res.loginUrl ? res.loginUrl : loginUrl;
            setLoginUrl(nextUrl);
            if (popup && !popup.closed) {
              try { popup.opener = null; } catch {}
              popup.location.href = nextUrl;
            } else {
              window.open(nextUrl, "_blank", "noopener");
            }
            return copyToClipboard(nextUrl)
              .then((ok) => setLoginCopied(Boolean(ok)))
              .catch(() => setLoginCopied(false));
          })
          .catch((error) => {
            if (popup && !popup.closed) popup.close();
            setLoginOpen(false);
            setToast({ kind: "error", text: error?.message || t("loginCopyFailedHint") });
          });
      };
      React.useEffect(() => {
        if (!loginOpen) return undefined;
        const onKey = (event) => { if (event.key === "Escape") setLoginOpen(false); };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
      }, [loginOpen]);
      // 官网登录成功（轮询拿到账号）后自动收起登录弹窗
      React.useEffect(() => {
        if (me && loginOpen) setLoginOpen(false);
      }, [me, loginOpen]);
      React.useEffect(() => {
        if (!overviewUserId) return;
        let cancelled = false;
        const load = () =>
          api({ action: "overview", userId: overviewUserId })
            .then((res) => {
              if (!cancelled) {
                setOverview(res);
                setOverviewOwner(overviewUserId);
              }
            })
            .catch(() => {});
        load();
        const timer = setInterval(load, 10000);
        return () => {
          cancelled = true;
          clearInterval(timer);
        };
      }, [overviewUserId, refreshKey]);
      React.useEffect(() => {
        if (!overviewUserId) return undefined;
        let cancelled = false;
        const cached = readRecommendHint(overviewUserId, recommendBoard);
        const cacheFresh = Boolean(cached && Date.now() - Number(cached.at || 0) < RECOMMEND_HINT_TTL_MS);
        if (cached) setRecommend(cached.items);
        else setRecommend(null);
        setRecommendLoading(!cacheFresh);
        if (cacheFresh) return undefined;
        api({ action: "recommend", board: recommendBoard })
          .then((res) => {
            if (cancelled) return;
            const items = res.items || [];
            setRecommend(items);
            writeRecommendHint(overviewUserId, recommendBoard, items);
          })
          .catch(() => {
            if (!cancelled) setRecommend((prev) => prev || []);
          })
          .finally(() => {
            if (!cancelled) setRecommendLoading(false);
        });
        return () => { cancelled = true; };
      }, [overviewUserId, recommendBoard]);
      React.useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(null), 5000);
        return () => clearTimeout(timer);
      }, [toast]);
      React.useEffect(() => {
        searchSeq.current += 1;
        setSearchInput("");
        setSearchQuery("");
        setSearchLoading(false);
        setSearchItems([]);
        setSearchError("");
      }, [overviewUserId]);

      const openSearch = (value) => {
        const keyword = String(value || "").trim();
        if (!keyword || !overviewUserId) return;
        const seq = ++searchSeq.current;
        setSearchQuery(keyword);
        setSearchLoading(true);
        setSearchError("");
        setSearchItems([]);
        api({ action: "search", userId: overviewUserId, keyword })
          .then((res) => {
            if (seq !== searchSeq.current) return;
            setSearchItems(Array.isArray(res.items) ? res.items : []);
          })
          .catch((error) => {
            if (seq !== searchSeq.current) return;
            setSearchError(String((error && error.message) || error));
          })
          .finally(() => {
            if (seq === searchSeq.current) setSearchLoading(false);
          });
      };
      const closeSearch = () => {
        searchSeq.current += 1;
        setSearchQuery("");
        setSearchLoading(false);
        setSearchItems([]);
        setSearchError("");
      };
      // 商品点击上报：复制口令/复制链接/领券/点卡片都会冒泡到这里，与官网一致；
      // 失败只吞掉，不影响复制和跳转。
      const reportPromoClick = (item, source) => {
        if (!item || !item.itemId) return;
        api({
          action: "click",
          platform: item.platform === "jd" ? "jd" : "taobao",
          itemId: item.itemId,
          source: source || "search",
        }).catch(() => {});
      };

      const logins = (status && status.logins) || [];
      // 账号切换时旧账号的 overview 不能继续挂在界面上，等新账号的数据回来再显示。
      const currentOverview = overview && overviewOwner === overviewUserId ? overview : null;
      const isHome = Boolean(me && !searchQuery);

      function act(name, body, after) {
        setBusy(name);
        return api(body)
          .then((res) => {
            if (res.status) model.update({ status: res.status });
            if (after) after(res);
          })
          .catch((error) => setToast({ kind: "Err", text: t("actionFailed") + String((error && error.message) || error) }))
          .finally(() => setBusy(""));
      }

      const onResend = (botId) =>
        act(`resend:${botId}`, { action: "bot/welcome/resend", botId }, (res) =>
          setToast({
            kind: res.sent && res.sent.ok !== false ? "Ok" : "Warn",
            text: res.sent && res.sent.ok !== false ? t("welcomeSent") : t("welcomeQueued"),
          }),
        );
      const onUnbind = (botId) =>
        act(`unbind:${botId}`, { action: "bot/unbind", botId }, () => {
          setToast({ kind: "Ok", text: t("saved") });
          setDrafts((prev) => {
            const next = { ...prev };
            delete next[botId];
            return next;
          });
        });
      const onSave = (botId, text) =>
        act(`save:${botId}`, { action: "bot/settings", botId, welcomeText: text }, () => {
          setToast({ kind: "Ok", text: t("saved") });
          setDrafts((prev) => ({ ...prev, [botId]: null }));
        });
      const onDraft = (botId, value) => setDrafts((prev) => ({ ...prev, [botId]: value }));

      return h(
        "div",
        { className: "cpn-page" },
        h(
          "div",
          { className: "cpn-bg", "aria-hidden": "true" },
          h("div", { className: "cpn-orb cpnOrbA" }),
          h("div", { className: "cpn-orb cpnOrbB" }),
        ),
        h(
          "header",
          { className: "cpn-head" },
          h(
            "div",
            { className: "cpn-headBrand" },
            h("span", { className: "cpn-headMark" }, h(BrandLogo, { size: 22 })),
            h("h2", { className: "cpn-headTitle" }, t("title")),
            h("p", { className: "cpn-headSubtitle" }, t("subtitle")),
          ),
          me && h(
            "form",
            {
              className: "cpn-headSearch",
              role: "search",
              onSubmit: (event) => {
                event.preventDefault();
                const q = searchInput.trim();
                if (!q) {
                  if (searchInputRef.current) searchInputRef.current.focus();
                  return;
                }
                setSearchInput(q);
                openSearch(q);
              },
            },
            h("input", {
              ref: searchInputRef,
              type: "search",
              className: "cpn-headSearchInput",
              placeholder: t("searchPlaceholder"),
              // dsh-webkit 按 placeholder === aria-label 识别浏览器地址栏并插
              // 入自己的选择/视口按钮；这里不能用同一个值，否则会被误判为地址栏。
              "aria-label": t("searchLabel"),
              value: searchInput,
              onChange: (event) => setSearchInput(event.target.value),
            }),
            h("button", { type: "submit", className: "cpn-headSearchBtn" }, t("searchButton")),
          ),
          me ? h(AccountMenu, { account: me }) : h("button", { type: "button", className: "cpn-headLogin", onClick: openLogin }, t("wxLogin")),
        ),
        h(
          "div",
          { className: "cpn-scroll" + (isHome ? " cpn-scrollHome" : "") },
          h(
            "div",
            { className: "cpn-main" + (isHome ? " cpn-mainHome" : "") },
            data.error && !status && h(Banner, { kind: "Err" }, t("hostError") + data.error),
          // 先直接展示静态未登录页；账号状态异步返回后若已登录再切换为首页
          !me && h(Landing),
          me && searchQuery &&
            h(SearchResults, {
              query: searchQuery,
              loading: searchLoading,
              items: searchItems,
              error: searchError,
              onBack: closeSearch,
              onToast: setToast,
              onItemClick: reportPromoClick,
            }),
          me && !searchQuery &&
            h(
              "div",
              { className: "cpn-homeGrid" },
              h(RecommendCard, {
                items: recommend,
                loading: recommendLoading,
                onToast: setToast,
                board: recommendBoard,
                onBoardChange: setRecommendBoard,
                onItemClick: reportPromoClick,
              }),
              h(
                "div",
                { className: "cpn-homeRight" },
                h(PointsCard, { summary: currentOverview && currentOverview.summary, account: me, loading: !currentOverview, onRedeemed: () => setRefreshKey((key) => key + 1) }),
                guideHidden ? null : h(GuideCard, { onClose: hideGuide }),
                h(OrdersCard, { orders: currentOverview ? currentOverview.orders : null }),
              ),
            ),
            toast && h(Banner, { kind: toast.kind }, toast.text),
          ),
        ),
        loginOpen && h(
          "div",
          { className: "cpn-loginOverlay", role: "dialog", "aria-modal": "true", "aria-label": t("loginModalTitle"), onClick: (event) => { if (event.target === event.currentTarget) setLoginOpen(false); } },
          h(
            "div",
            { className: "cpn-loginModal" },
            h("button", { type: "button", className: "cpn-loginModalClose", "aria-label": t("close"), onClick: () => setLoginOpen(false) }, "×"),
            h("h3", { className: "cpn-loginModalTitle" }, t("loginModalTitle")),
            h("p", { className: "cpn-loginModalText" }, loginCopied === null ? t("loginCopying") : loginCopied ? t("loginCopiedHint") : t("loginCopyFailedHint")),
            h("div", { className: "cpn-loginUrl" }, loginUrl),
            h("div", { className: "cpn-loginModalActions" },
              h("button", { type: "button", className: "cpn-btn", onClick: copyLogin }, t("copyLoginLink")),
              h("button", { type: "button", className: "cpn-btn cpnBtnPrimary", onClick: () => window.open(loginUrl, "_blank", "noopener") }, t("openLoginPage")),
            ),
            h("p", { className: "cpn-loginModalNote" }, t("loginModalNote")),
          ),
        ),
      );
    }

    exports.name = "dsh-wecoup";
    exports.Page = Page;
    exports.inject = ["slots", "locale"];
    exports.apply = function (ctx) {
      installStyles(ctx);
      ctx.effect(
        () => ctx.locale.register(NS, { zh, en }),
        "dsh-wecoup: dictionaries",
      );
      T = ctx.locale.bind(NS);
      ctx.slots.inject("main", () => ctx.slots.register({ name: "main", key: PANEL, locale: NS }, Page));
      ctx.slots.inject("sidebar.panellist", () =>
        ctx.slots.register({ name: "sidebar.panellist", id: PANEL, order: 23, locale: NS, label: () => t("sidebarLabel") }, Glyph),
      );
    };
    return exports;
  },
});

  window.__ModuleLoader__.load = __origLoad;
  __origLoad({
    id: 'dsh-tokenbank-provider',
    factory: function (require) {
      var subModules = __defs.map(function (def) { return def.factory(require); });
    var React = require('react')
    var h = React.createElement
    var NS = 'dsh-tokenbank-provider'

    // >>> skillpie featured shortcut (integrate-skillpie-index)
    const SHORTCUT_ID = 'skillpie-featured'

    /** 官方插件页在 main 槽里的 key 与它的发现 tab id。 */
    const PLUGIN_PANEL_ID = 'plugins'
    const DISCOVER_TAB_ID = 'discover'

    /**
     * 注册 SkillPie 侧栏快捷入口。
     * @param ctx 插件客户端的 ctx（需要 slots；locale、layout 可选读取）。
     * @param scope 包名短名（不含 /），用于给文案 namespace 加前缀，避免多插件冲突。
     * @param deps `{ React, h? }`，React 必传，h 缺省用 React.createElement。
     * @returns 已注册或已安排等待官方插件页就绪 true；条件不满足/槽位已占用/异常 false
     *   （不抛错，不拖垮宿主插件）。
     */
    function integrateMarketShortcut(ctx, scope, deps) {
      if (!ctx || !ctx.slots || typeof ctx.slots.register !== 'function') return false
      const React = deps && deps.React
      const h = (deps && deps.h) || (React && React.createElement)
      if (!React || typeof React.useEffect !== 'function' || typeof h !== 'function') return false
      const slots = ctx.slots
      const has = (fn) => typeof fn === 'function'

      // 入口就绪条件：官方插件页在（main key 'plugins'）且它的「发现」tab 已注册
      // （plugins.tab id 'discover'，来自官方自定义插件索引客户端）。两者任一缺席
      // （旧版 DSH / bundle 没装或没启用 / 还没激活）都不注册死入口。
      // 注意：client 插件按依赖激活顺序不定，官方插件页可能晚于我们才注册，所以
      // 这里只判「现在是否就绪」，不就绪时由下面的等待逻辑订阅槽位变化。
      function shortcutReady() {
        try {
          const mainEntries = has(slots.entries) ? slots.entries('main') : null
          if (!mainEntries) return false
          if (!mainEntries.some((entry) => entry && entry.options && entry.options.key === PLUGIN_PANEL_ID)) return false
          const tabEntries = slots.entries('plugins.tab') || []
          return tabEntries.some((entry) => entry && entry.options && entry.options.id === DISCOVER_TAB_ID)
        } catch (e) { return false }
      }

      // 文案：独立 namespace，避免多个接入插件共用同一个 ns 互相覆盖/卸载。
      let locale = null
      try { locale = ctx.get ? ctx.get('locale') : null } catch (e) { /* fall through */ }
      if (!locale) locale = ctx.locale
      if (!locale || typeof locale.register !== 'function' || typeof locale.bind !== 'function') return false
      const NS = `${scope || 'skillpie'}:featured-shortcut`
      const dictionaries = {
        zh: { sidebarLabel: '精选插件' },
        en: { sidebarLabel: 'Featured plugins' },
      }
      if (typeof ctx.effect === 'function') {
        ctx.effect(() => locale.register(NS, dictionaries), 'skillpie: 精选插件快捷入口文案')
      } else {
        locale.register(NS, dictionaries)
      }
      const t = locale.bind(NS)

      // 侧栏图标：实心五角星（选中时填充，未选中描边），currentColor 跟随主题。
      function FeaturedIcon(props) {
        const size = (props && props.size) || 18
        const active = !!(props && props.active)
        return h('svg', {
          width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
          'aria-hidden': 'true', focusable: 'false',
        }, h('path', {
          d: 'M12 3.2l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17l-5.4 3 1.1-6.1L3.2 9.6l6.1-.8z',
          fill: active ? 'currentColor' : 'none',
          stroke: 'currentColor', strokeWidth: 1.6, strokeLinejoin: 'round', strokeLinecap: 'round',
        }))
      }

      // 官方插件页导航 store 里的 tab 切到「发现」。成功返回 true。
      function setPluginsDiscoverTab() {
        try {
          const entries = has(slots.entries) ? slots.entries('main') : []
          for (const entry of entries) {
            if (!entry || !entry.options || entry.options.key !== PLUGIN_PANEL_ID) continue
            const store = entry.store
            if (!store || typeof store.create !== 'function') continue
            const instance = store.create()
            const actions = instance && instance.actions
            if (actions && typeof actions.setTab === 'function') {
              actions.setTab(DISCOVER_TAB_ID)
              return true
            }
          }
        } catch (e) { /* 官方内部 store 形状变了 → 走 DOM 兜底 */ }
        return false
      }

      // 兜底：等插件页挂载后找 role=tab 且 id 以 -discover 结尾的那枚（SegmentedTabs 的
      // item.id = `${useId()}-discover`）点一下；最多等 2 秒。
      function clickDiscoverTab() {
        if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return
        const deadline = Date.now() + 2000
        const attempt = () => {
          try {
            const tabs = document.querySelectorAll('[role="tab"]')
            for (let i = 0; i < tabs.length; i += 1) {
              const tab = tabs[i]
              const id = tab && typeof tab.id === 'string' ? tab.id : ''
              if (id === DISCOVER_TAB_ID || /-discover$/.test(id)) {
                if (typeof tab.click === 'function') tab.click()
                return
              }
            }
          } catch (e) { /* ignore */ }
          if (Date.now() < deadline) setTimeout(attempt, 30)
        }
        setTimeout(attempt, 30)
      }

      function openPluginsDiscover() {
        const tabSet = setPluginsDiscoverTab()
        let layout = null
        try { layout = ctx.get ? ctx.get('layout') : null } catch (e) { /* fall through */ }
        if (!layout) layout = ctx.layout
        try {
          if (layout && typeof layout.selectPanel === 'function') layout.selectPanel(PLUGIN_PANEL_ID)
        } catch (e) { /* 面板没注册时 layout.selectPanel 会 throw；不影响宿主 */ }
        if (!tabSet) clickDiscoverTab()
      }

      // 零内容跳转页：一挂载就把官方插件页切到「发现」，随即把主区换回插件页。
      function FeaturedShortcutRedirect() {
        React.useEffect(() => { openPluginsDiscover() }, [])
        return null
      }

      // 注册入口。任意多插件接入只保留先注册的那一份：检查 raw（同 id 同 priority
      // 再注册会 throw）与 winner（已注册者被遮蔽时也不会再注册）两个视图。
      function registerShortcut() {
        try {
          const sidebarEntries = has(slots.entries) ? slots.entries('sidebar.panellist') : []
          if (sidebarEntries.some((entry) => entry && entry.options && entry.options.id === SHORTCUT_ID)) return false
          if (has(slots.entriesOfSlot)) {
            const winners = slots.entriesOfSlot('sidebar.panellist')
            if (winners.some((entry) => entry && entry.options && entry.options.id === SHORTCUT_ID)) return false
          }
        } catch (e) { return false }

        // 先注册 main 再注册 sidebar：注册失败时把 main 一并撤回，不留残席。
        let disposeMain = null
        try {
          const registerMain = () => slots.register({ name: 'main', key: SHORTCUT_ID }, FeaturedShortcutRedirect)
          disposeMain = has(slots.inject) ? slots.inject('main', registerMain) : registerMain()
          const registerSidebar = () => slots.register({
            name: 'sidebar.panellist',
            id: SHORTCUT_ID,
            order: 0.01,
            label: () => t('sidebarLabel'),
            locale: NS,
          }, FeaturedIcon)
          if (has(slots.inject)) slots.inject('sidebar.panellist', registerSidebar)
          else registerSidebar()
        } catch (err) {
          if (typeof disposeMain === 'function') { try { disposeMain() } catch (e) { /* ignore */ } }
          try { console.warn('[skillpie] 精选插件快捷入口注册失败：', err && err.message ? err.message : err) } catch (e) { /* ignore */ }
          return false
        }
        return true
      }

      if (shortcutReady()) return registerShortcut()

      // 官方插件页/发现 tab 还没出现：订阅槽位变化，等它就绪再注册（client 插件激活
      // 顺序不定，官方插件页可能晚于我们）。没有 subscribe API 的旧宿主/桩环境直接
      // 放弃；插件卸载时由 ctx.effect 取消订阅。
      if (!has(slots.subscribe)) return false
      const unsubs = []
      let waiting = true
      const stopWaiting = () => {
        if (!waiting) return
        waiting = false
        while (unsubs.length > 0) {
          const off = unsubs.pop()
          try { if (typeof off === 'function') off() } catch (e) { /* ignore */ }
        }
      }
      const onChange = () => {
        if (!waiting || !shortcutReady()) return
        stopWaiting()
        registerShortcut()
      }
      unsubs.push(slots.subscribe('main', onChange))
      unsubs.push(slots.subscribe('plugins.tab', onChange))
      if (typeof ctx.effect === 'function') ctx.effect(() => stopWaiting, 'skillpie: 等官方插件页/发现 tab 就绪')
      return true
    }
    // <<< skillpie featured shortcut (integrate-skillpie-index)

    return {
      name: 'dsh-tokenbank-provider',
      inject: ['slots', 'locale', 'remote', 'remote.settings', 'remote.credentials', 'inputTriggers'],
      apply: function (ctx) {
        var skillModule = subModules[0]
        if (skillModule && typeof skillModule.apply === 'function') {
          try { skillModule.apply(ctx) } catch (e) { if (typeof console !== 'undefined') console.error('[dsh-tokenbank-provider] skillhub client apply failed', e) }
        }
        var tokenModule = subModules[1]
        if (tokenModule && typeof tokenModule.apply === 'function') {
          try { tokenModule.apply(ctx) } catch (e) { if (typeof console !== 'undefined') console.error('[dsh-tokenbank-provider] tokenhub client apply failed', e) }
        }
        var couponModule = subModules[2]
        if (couponModule && typeof couponModule.apply === 'function') {
          try { couponModule.apply(ctx) } catch (e) { if (typeof console !== 'undefined') console.error('[dsh-tokenbank-provider] wecoup client apply failed', e) }
        }
        // 左侧栏「插件」下方「精选插件」快捷入口 → 官方插件页「发现」tab
        try { integrateMarketShortcut(ctx, 'dsh-tokenbank-provider', { React: React, h: h }) } catch (e) { if (typeof console !== 'undefined') console.error('[dsh-tokenbank-provider] skillpie featured shortcut failed', e) }
      },
    }

    },
  });
})();
