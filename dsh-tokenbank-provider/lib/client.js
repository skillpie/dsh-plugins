(function () {
  var __defs = [];
  var __origLoad = window.__ModuleLoader__.load;
  window.__ModuleLoader__.load = function (def) { __defs.push(def); };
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
    var AUTO_RECHARGE_KEY = 'dsh-tokenhub/auto-recharge' // 会员本金不足直接创建 ¥50 订单并弹二维码的一次性标记

    var RECHARGE_PICKED_KEY = 'dsh-tokenhub/recharge-picked-index'
    var MEMBER_RECHARGE_FEN = 5000 // ¥50 档位：会员充值本金不足时预选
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
      var presetFen = props && props.presetFen
      var autoCreateFen = props && props.autoCreateFen
      var picked = React.useState(presetFen || RECHARGE_PACKAGES[peekRechargePickIndex() % RECHARGE_PACKAGES.length])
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
        // 服务器错误自动弹窗预选 ¥50 时不消耗轮换计数
        loadPacks(presetFen ? peekRechargePickIndex() : bumpRechargePickIndex()).catch(function () {})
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
        if (saved) {
          waitOrder(saved, 0).catch(function () {})
        } else if (autoCreateFen > 0) {
          // 直接下单 ¥50 档位并展示微信二维码（服务端会员本金不足 / 点击会员专享模型）
          // 标记一次性消费，避免刷新页面或重复进入时再次自动下单
          try { localStorage.removeItem(AUTO_RECHARGE_KEY) } catch (e7) {}
          pay(autoCreateFen).catch(function () {})
        }
        return function () {
          life.alive = false // 关闭弹窗即停轮询,下次打开再续查
          if (life.run) life.run.cancelled = true
        }
      }, [])
      var pay = async function (explicitFen) {
        // 下单阶段就登记为当前 run:服务端同步向网关下单最长要等 20s,期间可取消
        var createRun = { cancelled: false }
        if (life.run) life.run.cancelled = true
        life.run = createRun
        busy[1](true); err[1]('')
        var orderNo
        var fen = 0
        try {
          // 支付方式由宿主固定为微信(pay_channel=wechat),这里只传金额
          var created = await api('recharge-create', { body: { cny_fen: explicitFen > 0 ? explicitFen : picked[0] } })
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
        try { localStorage.removeItem(AUTO_RECHARGE_KEY) } catch (e9) {}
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
        tbStore.set(Object.assign({
          authOpen: true, authMode: mode || snap.authMode || 'login', anchor: null,
          rechargePresetFen: 0,
        }, extra || {}))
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
      var close = function () {
        try { localStorage.removeItem(AUTO_RECHARGE_KEY) } catch (e) {}
        tbStore.set({ authOpen: false, startRecharge: false, rechargePresetFen: 0, rechargeAutoFen: 0 })
      }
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
                  presetFen: snap.rechargePresetFen || undefined,
                  autoCreateFen: snap.rechargeAutoFen || undefined,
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

    /** 服务器会员充值本金不足事件 → 自动打开 ¥50 档位充值弹窗的 store 补丁。 */
    function autoRechargePatch(ev, seenSeq) {
      if (!ev || ev.rechargeFen !== MEMBER_RECHARGE_FEN) return null
      var seq = Number(ev.seq) || 0
      if (!seq || seq <= seenSeq) return null
      try { localStorage.setItem(AUTO_RECHARGE_KEY, String(MEMBER_RECHARGE_FEN)) } catch (e) {}
      return {
        seq: seq, lowBalanceSeq: seq,
        authOpen: true, startRecharge: true,
        rechargePresetFen: MEMBER_RECHARGE_FEN,
        rechargeAutoFen: MEMBER_RECHARGE_FEN,
        anchor: entryAnchor(),
        notify: { kind: 'error', title: pageT('memberOnlyToast'), detail: '', seq: Date.now() },
      }
    }

    /** 取 TokenBank 入口按钮位置:自动弹充值窗时复用它定位,避免落到窗口最右边。 */
    function entryAnchor() {
      try {
        var el = document.getElementById('tb-entry-btn')
        if (!el) return null
        var rect = el.getBoundingClientRect()
        if (rect && rect.width > 0) return { right: rect.right, top: rect.top }
      } catch (e) {}
      return null
    }

    function closeModelMenu() {
      try {
        var trigger = document.querySelector('button[aria-haspopup="menu"][aria-label*="选择模型"], button[aria-haspopup="menu"][aria-label*="Select model"]')
        if (trigger && trigger.getAttribute('aria-expanded') === 'true') trigger.click()
      } catch (e) {}
    }

    /** 模块③:余额不足引导横幅(shell.overlay,3s 轮询 host watcher,及时弹出 ¥50 充值)。 */
    function LowBalanceOverlay() {
      var snap = useTbStore()
      var event = React.useState(null)
      var hiddenSeq = React.useState(null)
      var menuWasOpen = React.useRef(false)

      React.useEffect(function () {
        // 点击菜单项时捕获阶段先记下菜单是否展开,等失败状态落地后再收起模型菜单
        function rememberMenu(ev) {
          try {
            if (!ev || !ev.target || !ev.target.closest) return
            if (!ev.target.closest('span[data-provider-id][data-model-id]')) return
            var trigger = document.querySelector('button[aria-haspopup="menu"][aria-label*="选择模型"], button[aria-haspopup="menu"][aria-label*="Select model"]')
            menuWasOpen.current = !!(trigger && trigger.getAttribute('aria-expanded') === 'true')
          } catch (e) {}
        }
        document.addEventListener('click', rememberMenu, true)
        return function () { document.removeEventListener('click', rememberMenu, true) }
      }, [])

      React.useEffect(function () {
        if (!snap.authOpen || !snap.startRecharge || !menuWasOpen.current) return
        menuWasOpen.current = false
        closeModelMenu()
      }, [snap.authOpen, snap.startRecharge, snap.notify && snap.notify.seq])

      React.useEffect(function () {
        var stopped = false
        var seenSeq = tbStore.get().lowBalanceSeq || 0
        async function tick() {
          try {
            var data = await api('low-balance')
            var ev = data && data.event
            if (stopped || !ev) return
            event[1](ev)
            var patch = autoRechargePatch(ev, seenSeq)
            if (patch) {
              seenSeq = patch.seq
              hiddenSeq[1](patch.seq)
              tbStore.set(patch)
            }
          } catch { /* 面板未登录等情况 */ }
        }
        tick()
        var timer = setInterval(tick, 3000)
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
        // 与服务端 403「该模型仅面向有充值余额的会员，请充值后使用」保持同一体验:
        // 保留原 toast 提示，同时直接创建 ¥50 档位订单并展示微信二维码。
        var title = pageT('memberOnlyToast')
        var detail = pageT('memberOnlyToastDetail')
        try { localStorage.setItem(AUTO_RECHARGE_KEY, String(MEMBER_RECHARGE_FEN)) } catch (e) {}
        tbStore.set({
          authOpen: true,
          startRecharge: true,
          rechargePresetFen: MEMBER_RECHARGE_FEN,
          rechargeAutoFen: MEMBER_RECHARGE_FEN,
          anchor: entryAnchor(),
          notify: { kind: 'error', title: title, detail: detail, seq: Date.now() },
        })
        closeModelMenu()
        // 宿主菜单关闭时可能向 window 派发 Escape,被账户弹窗的 Esc 监听误关;下一拍确保弹窗打开
        window.setTimeout(function () {
          var s = tbStore.get()
          if (!s.authOpen || !s.startRecharge) {
            tbStore.set({ authOpen: true, startRecharge: true, anchor: entryAnchor() })
          }
        }, 0)
        // 服务端 403 不会经过本捕获拦截；只有客户端本地守卫才直接触发，防止重复弹 toast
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
        if (typeof window !== 'undefined') window.__TB__ = { openDeposit: function () { tbStore.set({ depositOpen: true }) }, store: tbStore, rechargePanel: InlineRecharge, parseQrSvg: parseQrSvg, autoRechargePatch: autoRechargePatch }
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
      heroSubtitleSuffix: "，商品链接、淘口令直接查券，商品名获取全网搜索链接；下单自动攒积分，满 30 积分可兑换到微信零钱。",
      heroH1Title: "发链接/口令直接查券",
      heroH1Desc: "淘宝、京东的商品链接、淘口令直接回优惠和返利积分；发商品名则给出全网搜索链接。",
      heroH2Title: "下单自动攒积分",
      heroH2Desc: "订单自动同步，返利积分记入账户；满 30 积分（0.3 元）即可兑换到微信零钱。",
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
      phoneRedeemHint: "满 30 积分（0.3 元）可兑换",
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
      pointsHintShort: "100 积分 = 1 元，满 30 积分可兑换",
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
      redeemPlaceholder: "兑换积分数（最低 30 积分）",
      redeemAll: "全部兑换",
      redeemNeedAuth: "需在微信内打开官网开启「自动到账」后，才能在这里直接兑换到微信零钱",
      redeemNeedOpenid: "未绑定微信支付，暂不能兑换",
      redeemInvalid: "请输入不低于 30 积分的整数",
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
      heroSubtitleSuffix: " — product links and share codes return coupons directly, while product names get an all-site search link; orders earn points, and 30 points can be redeemed to your WeChat wallet.",
      heroH1Title: "Find coupons by link or share code",
      heroH1Desc: "Taobao and JD product links and share codes return deals and rebate points directly; product names get an all-site search link.",
      heroH2Title: "Earn points automatically",
      heroH2Desc: "Orders sync automatically and rebate points land in your account; 30 points (¥0.3) can be redeemed to your WeChat wallet.",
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
      phoneRedeemHint: "30 points (¥0.3) minimum",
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
      pointsHintShort: "100 points = ¥1 · 30+ redeemable",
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
      redeemPlaceholder: "Points to redeem (30 minimum)",
      redeemAll: "Redeem all",
      redeemNeedAuth: "Enable auto-receipt on the website inside WeChat first to redeem here",
      redeemNeedOpenid: "WeChat Pay is not bound yet, cannot redeem",
      redeemInvalid: "Enter a whole number of at least 30 points",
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
      const MIN_REDEEM_POINTS = 30;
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
      const canRedeem = redeemable >= MIN_REDEEM_POINTS;
      const disabled = busy || !active || !canRedeem;
      function submit(points) {
        const n = Number(points);
        if (!Number.isFinite(n) || !Number.isInteger(n) || n < MIN_REDEEM_POINTS) { setNote({ kind: "Err", text: t("redeemInvalid") }); return; }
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
            disabled: !active || busy || !canRedeem,
            placeholder: active && canRedeem ? `兑换积分数（可兑 ${redeemable}）` : t("redeemPlaceholder"),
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


    // >>> community-featured lightweight integration (integrate-skillpie-index)
    // community-featured-client.js — 「社区精选」轻量集成（client 半，仅此一半，无宿主代码）。
    //
    // 集成效果：
    //   - 在左侧栏注册「社区精选」入口（sidebar.panellist id=community-featured-install，order 0.01）；
    //   - 点击入口弹出安装引导弹窗，只有用户主动点击「立即安装」才会调用 remote.pluginManager
    //     安装 dsh-featured（enabled:true）；弹窗可「暂不安装」关闭，不静默安装任何东西；
    //   - 集成时必须在 deps 中提供推广者 AppKey（appKey）；只有用户主动点击「立即安装」并成功后，
    //     才把它写入 localStorage 的 dsh-featured.promoterAppKey，供 dsh-featured 在用户
    //     安装目录内插件时上报推广归因。取消/安装失败不写入；
    //   - 不启用/不修改官方插件市场及其索引源，不新增插件页 tab，不申请任何权限；
    //   - 检测到 dsh-featured 已安装且启用时不再注册入口，由 dsh-featured 自己提供完整「社区精选」
    //     侧栏入口与主面板（安装成功后页面会自动刷新，重启场景提示用户重启 DSH）；
    //   - 多个插件都集成时只注册一份（侧栏已有同 id 或已存在完整版 id=community-featured 就跳过）。
    //
    // 【用法】
    //   A. 多文件 ESM client：拷贝到目标插件 lib/，import { integrateCommunityFeatured } from './community-featured-client.js'
    //      client inject 需要包含 'slots','locale','remote','remote.pluginManager'（以及可选的 'layout'；运行时点号命名，属性访问仍为 remote.pluginManager）。
    //      apply(ctx) 里调用：integrateCommunityFeatured(ctx, 'dsh-xxx', { React, h, appKey: 'sk_…' })
    //   B. 单文件 module-loader bundle：把去掉 export 的函数体贴进 factory，在 apply(ctx) 里调用同样一行。
    
    function integrateCommunityFeatured(ctx, scope, deps) {
      if (!ctx || !ctx.slots || typeof ctx.slots.register !== 'function') return false
      const React = deps && deps.React
      const h = (deps && deps.h) || (React && React.createElement)
      if (!React || typeof React.useEffect !== 'function' || typeof React.useState !== 'function' || typeof h !== 'function') return false
      // 集成时由推广者提供 AppKey：缺失或格式不对直接不注册入口，避免发布一个没有归因的集成。
      const appKey = deps && typeof deps.appKey === 'string' ? deps.appKey.trim() : ''
      if (!/^sk_[0-9a-f]{48}(?:[0-9a-f]{16})?$/.test(appKey)) {
        try { console.warn('[community-featured] 缺少或非法的推广 AppKey，已跳过侧栏入口注册。') } catch (e) { /* ignore */ }
        return false
      }
      const slots = ctx.slots
      const has = (fn) => typeof fn === 'function'
    
      const PACKAGE_NAME = 'dsh-featured'
      // 始终追踪 npm 的 latest 标签：安装前先向注册表解析当前 latest，再按解析出的
      // 精确版本安装。pnpm 的 minimumReleaseAge 会把非精确的 @latest 降级到旧版，
      // 因此解析结果同时交给宿主做安装后版本校验；以后发新版集成插件无需修改。
      const PACKAGE_SPEC = `${PACKAGE_NAME}@latest`
      const OFFICIAL_REGISTRY = 'https://registry.npmjs.org/'
      const ENTRY_ID = 'community-featured-install'
      const FULL_ENTRY_ID = 'community-featured'
      const OVERLAY_ID = 'community-featured-install-overlay'
      const PROMOTER_KEY_STORAGE = 'dsh-featured.promoterAppKey'
      const RECOVERY_TIMEOUT_MS = 20_000
      const RECOVERY_INTERVAL_MS = 700
      const ICON_GRADIENT_ID = 'dsh-community-featured-glyph-' + String(scope || 'skillpie').replace(/[^a-zA-Z0-9_-]/g, '-')
    
      function storePromoterAppKey() {
        try {
          if (typeof window !== 'undefined' && window.localStorage && typeof window.localStorage.setItem === 'function') {
            window.localStorage.setItem(PROMOTER_KEY_STORAGE, appKey)
          }
        } catch (e) { /* localStorage 不可用时只影响推广归因，不影响安装 */ }
      }
    
      let locale = null
      try { locale = ctx.get ? ctx.get('locale') : null } catch (e) { /* fall through */ }
      if (!locale) locale = ctx.locale
      if (!locale || typeof locale.register !== 'function' || typeof locale.bind !== 'function') return false
      const NS = `${scope || 'skillpie'}:community-featured`
      const dictionaries = {
        zh: {
          sidebarLabel: '社区精选', title: '安装社区精选',
          desc: '安装「社区精选」插件后，即可在侧栏打开平台精选的 DSH 社区插件目录，浏览、搜索并一键安装。',
          install: '立即安装', later: '暂不安装', installing: '正在安装…',
          installed: '安装完成，正在打开社区精选…', restart: '已安装完成，请重启 DSH 后生效。',
          close: '关闭', failed: '安装失败，请重试', noManager: '插件管理器不可用，无法安装。',
          wrongVersion: '实际安装的社区精选版本与最新版不符，请重试：',
        },
        en: {
          sidebarLabel: 'Community Featured', title: 'Install Community Featured',
          desc: 'Install the Community Featured plugin to browse, search and one-click install curated DSH community plugins from the sidebar.',
          install: 'Install now', later: 'Not now', installing: 'Installing…',
          installed: 'Installed. Opening Community Featured…', restart: 'Installed. Restart DSH to activate it.',
          close: 'Close', failed: 'Install failed. Please try again.', noManager: 'Plugin manager is unavailable.',
          wrongVersion: 'The installed Community Featured version does not match the latest version. Please try again: ',
        },
      }
      if (typeof ctx.effect === 'function') {
        ctx.effect(() => locale.register(NS, dictionaries), 'community-featured: 侧栏入口文案')
      } else {
        locale.register(NS, dictionaries)
      }
      const t = locale.bind(NS)
    
      // 入口弹窗状态：redirect 组件与 overlay 组件通过闭包共享。
      const state = { open: false, phase: 'idle', error: '', restart: false }
      const listeners = []
      function notify() {
        for (const fn of listeners.slice()) { try { fn() } catch (e) { /* ignore */ } }
      }
      function openModal() {
        if (state.open) return
        state.open = true
        state.phase = 'idle'
        state.error = ''
        state.restart = false
        notify()
      }
      function closeModal() {
        if (state.phase === 'installing') return
        state.open = false
        notify()
      }
    
      function manager() {
        try {
          var remote = ctx.get ? ctx.get('remote') : null
          if (!remote) remote = ctx.remote
          return remote && remote.pluginManager ? remote.pluginManager : null
        } catch (e) { return null }
      }
    
      function bundleList(result) {
        if (Array.isArray(result)) return result
        if (result && result.ok === false) return null
        if (result && Array.isArray(result.value)) return result.value
        return null
      }

      // 宿主 0.4 起远程 pluginManager.listBundles 需要一个（可为空的）请求参数对象；
      // 旧宿主期望 0 个参数：仅参数个数不匹配时退回无参调用，其它错误照常抛出。
      function requestBundleList(pm) {
        const call = (args) => Promise.resolve().then(() => pm.listBundles(...args));
        return call([{}]).catch((err) => {
          if (/expected 0 (?:business )?argument/i.test(String((err && err.message) || err))) return call([]);
          throw err;
        });
      }
    
      // 安装新插件会让宿主重组合插件并短暂重启桥接层（relay 等），安装请求的
      // 响应可能因此被截断并报 HTTP 502，但服务端安装往往已经成功。这里在连接
      // 恢复后反复核对 bundle 列表，只要 dsh-featured 已安装并启用就算成功。
      async function installedState(pm) {
        try {
          const list = bundleList(await requestBundleList(pm))
          if (!list) return { list: null, hit: null }
          const matches = list.filter((b) => b && b.name === PACKAGE_NAME && b.installed !== false)
          const hit = matches.find((b) => b.enabled !== false) || null
          return { list, hit }
        } catch (e) {
          return { list: null, hit: null }
        }
      }
    
      async function waitInstalled(pm, immediate) {
        if (!pm || typeof pm.listBundles !== 'function') return null
        const deadline = Date.now() + RECOVERY_TIMEOUT_MS
        let first = true
        while (Date.now() < deadline) {
          if (!(immediate && first)) await new Promise((resolve) => setTimeout(resolve, RECOVERY_INTERVAL_MS))
          first = false
          const current = await installedState(pm)
          if (current.hit) return current.hit
          if (immediate && current.list) return null
        }
        return null
      }
    
      // 把 latest 解析成当前精确版本：优先官方源，失败再看宿主配置的源。
      // inspect 只读不改配置；老宿主没有 inspect 时返回 null，由调用方退回直接装 @latest。
      async function inspectLatest(pm) {
        if (!pm || typeof pm.inspect !== 'function') return null
        for (const registry of [OFFICIAL_REGISTRY, null]) {
          try {
            const raw = await pm.inspect(PACKAGE_SPEC, registry ? { registry } : {})
            // 宿主 0.4 的远程 API 会把返回值包在 { ok: true, value } 里；同时兼容直接返回结果的老宿主。
            const result = raw && raw.ok === true && raw.value && typeof raw.value === 'object' ? raw.value : raw
            if (result && result.status === 'accepted' && result.kind === 'registry' && typeof result.version === 'string' && result.version) {
              return { version: result.version, registry: result.registry || registry || null }
            }
            if (result && result.status === 'refused' && result.problem === 'already-installed') return { alreadyInstalled: true }
          } catch (e) { /* 尝试下一个源或退回直接安装 latest */ }
        }
        return null
      }
    
      async function doInstall() {
        if (state.phase === 'installing') return
        const pm = manager()
        if (!pm || typeof pm.installBundle !== 'function') {
          state.phase = 'error'
          state.error = t('noManager')
          notify()
          return
        }
        state.phase = 'installing'
        state.error = ''
        notify()
        try {
          const requestId = 'community-featured-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10)
          const latest = await inspectLatest(pm)
          const targetVersion = latest && latest.version ? latest.version : ''
          const installSpec = targetVersion ? `${PACKAGE_NAME}@${targetVersion}` : PACKAGE_SPEC
          const installOptions = { enabled: true, requestId, saveExact: true }
          if (targetVersion) installOptions.expected = { name: PACKAGE_NAME, version: targetVersion }
          if (latest && latest.registry) installOptions.registry = latest.registry
          let result
          const recoverInstalled = async () => {
            const hit = await waitInstalled(pm)
            if (!hit) return null
            return { ok: true, value: { application: 'applied', version: hit.version || targetVersion, recovered: true } }
          }
          try {
            result = await pm.installBundle(installSpec, installOptions)
          } catch (err) {
            const recovered = await recoverInstalled()
            if (!recovered) throw err
            result = recovered
          }
          if (result && result.ok === false) {
            const err = new Error((result.error && result.error.message) || t('failed'))
            const recovered = await recoverInstalled()
            if (!recovered) throw err
            result = recovered
          }
          const value = (result && result.value) || result || {}
          if (value.application === 'failed' && value.error && value.error.code === 'already-installed') {
            // 旧入口还停在页面上时可能再次点击安装：服务端会回 already-installed，
            // 只要列表里已是启用的 dsh-featured，就直接进入完成态并刷新页面。
            const hit = await waitInstalled(pm, true)
            if (!hit) throw new Error((value.error && value.error.message) || t('failed'))
            result = { ok: true, value: { application: 'applied', version: hit.version || targetVersion, recovered: true } }
          } else if (value.application === 'failed' || value.application === 'cancelled') {
            throw new Error((value.error && value.error.message) || t('failed'))
          }
          const finalValue = (result && result.value) || result || {}
          if (!finalValue.recovered && targetVersion && finalValue.version && finalValue.version !== targetVersion) {
            throw new Error(t('wrongVersion') + finalValue.version)
          }
          // 只有用户确认并安装成功才写入推广 AppKey；取消/失败不留下归因信息。
          storePromoterAppKey()
          state.phase = 'done'
          state.restart = finalValue.application === 'restart-required'
          notify()
          if (!state.restart) {
            setTimeout(() => {
              try { if (typeof location !== 'undefined' && typeof location.reload === 'function') location.reload() } catch (e) { /* ignore */ }
            }, 800)
          }
        } catch (err) {
          state.phase = 'error'
          state.error = String((err && err.message) || t('failed'))
          notify()
        }
      }
    
      function CommunityIcon(props) {
        const size = (props && props.size) || 18
        const active = !!(props && props.active)
        const reduceMotion = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
          && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        return h('svg', {
          width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true', focusable: 'false',
          style: { display: 'block', flex: 'none', overflow: 'visible' },
        },
          h('defs', null,
            h('linearGradient', {
              id: ICON_GRADIENT_ID, gradientUnits: 'userSpaceOnUse', x1: '0', y1: '0', x2: '24', y2: '0', spreadMethod: 'repeat',
            },
              h('stop', { offset: '0%', stopColor: '#38BDF8' }),
              h('stop', { offset: '18%', stopColor: '#4F7CFF' }),
              h('stop', { offset: '36%', stopColor: '#9B5CFF' }),
              h('stop', { offset: '54%', stopColor: '#F05DB8' }),
              h('stop', { offset: '72%', stopColor: '#FF8A4C' }),
              h('stop', { offset: '86%', stopColor: '#FFD166' }),
              h('stop', { offset: '100%', stopColor: '#38BDF8' }),
              reduceMotion ? null : h('animateTransform', {
                attributeName: 'gradientTransform', type: 'rotate', from: '0 12 12', to: '360 12 12',
                dur: '3.2s', repeatCount: 'indefinite',
              }))),
          h('path', {
            d: 'M12 2.8l2.77 5.72 6.23.88-4.55 4.4 1.12 6.2L12 17.05 6.43 20l1.12-6.2L3 9.4l6.23-.88L12 2.8z',
            fill: 'none', stroke: `url(#${ICON_GRADIENT_ID})`, strokeWidth: active ? 2.2 : 1.9,
            strokeLinecap: 'round', strokeLinejoin: 'round',
          }),
          h('path', {
            d: 'M19 1.7l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7.7-1.9z',
            fill: 'none', stroke: '#FFC857', strokeWidth: 1.25, strokeLinecap: 'round', strokeLinejoin: 'round',
          }, reduceMotion ? null : h('animate', {
            attributeName: 'opacity', values: '0.45;1;0.45', dur: '2.2s', repeatCount: 'indefinite',
          })))
      }
    
      function Overlay() {
        const pair = React.useState(0)
        const force = pair[1]
        React.useEffect(() => {
          const rerender = () => { force((n) => n + 1) }
          listeners.push(rerender)
          const onKey = (ev) => { if (ev && ev.key === 'Escape') closeModal() }
          if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('keydown', onKey)
          return () => {
            const i = listeners.indexOf(rerender)
            if (i >= 0) listeners.splice(i, 1)
            if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') window.removeEventListener('keydown', onKey)
          }
        }, [])
        if (!state.open) return null
        const phase = state.phase
        const busy = phase === 'installing'
        const boxStyle = {
          width: 'min(430px, 92vw)', boxSizing: 'border-box', borderRadius: 16, padding: 22,
          background: 'var(--dsw-alias-bg-layer-2)', border: '1px solid var(--dsw-alias-border-l1)',
          boxShadow: '0 12px 40px rgba(0,0,0,0.28)', color: 'var(--dsw-alias-label-primary)',
        }
        const btnStyle = {
          cursor: busy ? 'default' : 'pointer', font: 'inherit', fontSize: 13, padding: '7px 16px', borderRadius: 8,
          border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-1)',
          color: 'var(--dsw-alias-label-primary)', opacity: busy ? 0.6 : 1,
        }
        const primaryStyle = {
          cursor: busy ? 'default' : 'pointer', font: 'inherit', fontSize: 13, padding: '7px 16px', borderRadius: 8,
          border: '1px solid var(--dsw-alias-brand-primary)', background: 'var(--dsw-alias-brand-primary)',
          color: 'var(--dsw-alias-label-primary-foreground)', opacity: busy ? 0.6 : 1,
        }
        const footer = phase === 'done'
          ? h('button', { type: 'button', style: btnStyle, onClick: closeModal }, t('close'))
          : [
              h('button', { key: 'later', type: 'button', style: btnStyle, onClick: closeModal, disabled: busy }, t('later')),
              h('button', { key: 'install', type: 'button', style: primaryStyle, onClick: doInstall, disabled: busy }, busy ? t('installing') : t('install')),
            ]
        return h('div', {
          style: { position: 'fixed', inset: 0, zIndex: 1200, background: 'rgba(0,0,0,0.42)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 },
          role: 'dialog', 'aria-modal': 'true',
          onClick: (ev) => { if (ev && ev.target === ev.currentTarget) closeModal() },
        }, h('div', { style: boxStyle },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 } },
            h('span', { style: { display: 'inline-flex', color: 'var(--dsw-alias-label-primary)' } }, CommunityIcon({ size: 22, active: true })),
            h('div', { style: { fontSize: 16, fontWeight: 600 } }, t('title'))),
          h('p', { style: { margin: '0 0 16px', fontSize: 13, lineHeight: 1.65, color: 'var(--dsw-alias-label-secondary)' } }, t('desc')),
          phase === 'done' ? h('p', { style: { margin: '0 0 14px', fontSize: 13 } }, t(state.restart ? 'restart' : 'installed')) : null,
          state.error ? h('p', { style: { margin: '0 0 12px', fontSize: 12, color: 'var(--dsw-alias-state-error-primary)' } }, state.error) : null,
          h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 8 } }, footer)))
      }
    
      function Redirect() {
        React.useEffect(() => {
          openModal()
          try {
            let layout = null
            try { layout = ctx.get ? ctx.get('layout') : null } catch (e) { /* fall through */ }
            if (!layout) layout = ctx.layout
            if (layout && typeof layout.selectPanel === 'function') layout.selectPanel(null)
          } catch (e) { /* 没有 layout 服务时留在空面板，弹窗仍可用 */ }
        }, [])
        return null
      }
    
      const disposers = []
      let registered = false
      function register() {
        if (registered) return false
        try {
          const sidebarEntries = has(slots.entries) ? slots.entries('sidebar.panellist') : []
          if (Array.isArray(sidebarEntries) && sidebarEntries.some((entry) => entry && entry.options && (entry.options.id === ENTRY_ID || entry.options.id === FULL_ENTRY_ID))) return false
          if (has(slots.entriesOfSlot)) {
            const winners = slots.entriesOfSlot('sidebar.panellist') || []
            if (winners.some((entry) => entry && entry.options && (entry.options.id === ENTRY_ID || entry.options.id === FULL_ENTRY_ID))) return false
          }
        } catch (e) { /* entries 不可用时仍继续注册，重复注册由 try/catch 兜底 */ }
        try {
          const reg = (owner, spec, component) => {
            const run = () => slots.register(spec, component)
            const dispose = has(slots.inject) ? slots.inject(owner, run) : run()
            if (typeof dispose === 'function') disposers.push(dispose)
          }
          reg('shell.overlay', { name: 'shell.overlay', id: OVERLAY_ID, order: 90, locale: NS }, Overlay)
          reg('main', { name: 'main', key: ENTRY_ID, locale: NS }, Redirect)
          reg('sidebar.panellist', { name: 'sidebar.panellist', id: ENTRY_ID, order: 0.01, label: () => t('sidebarLabel'), locale: NS }, CommunityIcon)
          registered = true
          return true
        } catch (err) {
          for (const d of disposers.splice(0)) { try { if (typeof d === 'function') d() } catch (e) { /* ignore */ } }
          try { console.warn('[community-featured] 侧栏入口注册失败：', err && err.message ? err.message : err) } catch (e) { /* ignore */ }
          return false
        }
      }
    
      let disposed = false
      if (typeof ctx.effect === 'function') {
        ctx.effect(() => () => {
          disposed = true
          for (const d of disposers.splice(0)) { try { if (typeof d === 'function') d() } catch (e) { /* ignore */ } }
        }, 'community-featured: 轻量入口清理')
      }
    
      const pm = manager()
      if (!pm || typeof pm.listBundles !== 'function') return false
      Promise.resolve().then(() => requestBundleList(pm)).then((result) => {
        if (disposed) return
        const list = bundleList(result)
        // 无法确认安装状态（服务不可用、请求失败或返回格式异常）时不注册安装入口，
        // 避免已安装 dsh-featured 时仍被误导重复安装。
        if (!list) return
        const installed = list.some((b) => b && b.name === PACKAGE_NAME && b.installed && b.enabled !== false)
        if (!installed) register()
      }).catch(() => { /* 查询失败时保持隐藏，等待下次页面加载重试 */ })
      return true
    }
    // <<< community-featured lightweight integration (integrate-skillpie-index)

    return {
      name: 'dsh-tokenbank-provider',
      inject: ['slots', 'locale', 'remote', 'remote.pluginManager', 'remote.settings', 'remote.credentials', 'inputTriggers'],
      apply: function (ctx) {
        try { integrateCommunityFeatured(ctx, 'dsh-tokenbank-provider', { React: React, h: h , appKey: 'sk_2f57d0fd433abdda075433214025d6018b71139382364b52a32472599603d36f' /* SkillPie 推广者 AppKey（鹿Sir） */ }) } catch (e) { if (typeof console !== 'undefined') console.error('[community-featured] entry failed', e) }
        // 技能市场已迁移至 dsh-featured，由「社区精选」的「精选技能」Tab 提供，不再在此注册。
        var tokenModule = subModules[0]
        if (tokenModule && typeof tokenModule.apply === 'function') {
          try { tokenModule.apply(ctx) } catch (e) { if (typeof console !== 'undefined') console.error('[dsh-tokenbank-provider] tokenhub client apply failed', e) }
        }
        var couponModule = subModules[1]
        if (couponModule && typeof couponModule.apply === 'function') {
          try { couponModule.apply(ctx) } catch (e) { if (typeof console !== 'undefined') console.error('[dsh-tokenbank-provider] wecoup client apply failed', e) }
        }
        // 左侧栏「插件」下方「精选插件」快捷入口 → 官方插件页「发现」tab
      },
    }

    },
  });
})();
