# dsh-featured · 社区精选

DSH 社区精选插件目录（独立侧栏入口 `侧栏 -> 社区精选`，order 0.01）。

- 内容来源：SkillPie 数据库的 `plugin` / `plugin_category` 表，由原 `dsh-discovery` 项目的
  `index.json`、发布索引与 `promotions` 推广位一次性导入（`skillpie` 仓库的
  `pnpm import:dsh-discovery`），之后由平台在 SkillPie 服务及数据库中维护（`isFeatured`、
  `isPromoted`、`sortOrder`、`isActive`）。平台审核界面位于 SkillPie 后台
  `/admin/plugin-reviews`（插件审核）。
- 主面板顶部是 Segmented 样式的「精选插件 / 精选技能」两个 Tab，当前板块的副标题显示在 Tab 右侧，SkillPie 账号区位于最右；默认显示「精选插件」。
  「精选技能」Tab 由原 `dsh-tokenbank-provider` 技能市场板块迁移而来，提供技能搜索/分类/详情/安装/更新/付费解锁、已安装管理、发布技能与 `/` 斜杠菜单搜索；宿主路由为 `/dsh-featured/skills-api`，与 TokenBank 继续共用统一 SkillPie 身份记录（兼容旧 `dsh-skillhub/identity` 记录迁移）。
- 收录申请：社区精选页「精选插件」搜索行右侧提供「申请收录」入口。用户填写 npm 包名并选择
  分类后，自动从 npm 获取并预览标题、版本、描述、作者、图标等元数据，提交后只生成 SkillPie
  后台的待审核记录；平台管理员在 `/admin/plugin-reviews` 审核通过后才创建正式插件并展示在
  社区精选。用户不能直接发布或上架插件。宿主代理路由为
  `/dsh-featured/plugin-applications`（GET/HEAD 预览元数据，POST 提交申请）。
- 不集成到官方插件页「发现」tab，也不修改任何官方插件索引源。
- 其他插件的集成方式：只添加一个轻量侧栏「社区精选」入口；用户点击后弹出安装引导，
  只有用户点击「立即安装」才会安装本插件，安装完成并刷新后由本插件接管完整界面。
- 推广归因：集成方需在调用 `integrateCommunityFeatured` 时提供自己的 SkillPie 推广者
  AppKey；只有用户主动安装本插件成功后，AppKey 才会写入
  `localStorage['dsh-featured.promoterAppKey']`。之后用户从社区精选页安装插件时，本插件
  会把 AppKey 与该插件包名/版本上报到 SkillPie，用于「推广中心 → 插件推广」统计；
  同一 IP 对同一插件只计一次，且只有平台标记为「计入推广奖励」的插件才进入奖励次数。
- 性能：主机端按页返回目录并在 5 分钟新鲜期内复用内存缓存；过期后先返回旧缓存再后台
  刷新，同时持久化到 `~/.dsh/dsh-featured/catalog-cache.json`（重启后也能立即展示）。
  客户端每次加载 24 条，滚动到底部自动取下一页并缓存已看分页；README 截图只在卡片
  接近视口时解析、缓存并懒加载；安装成功后只更新当前条目的已安装状态，不刷新整表。
  - 页面结构：「精选插件」Tab 展示原社区精选目录，页头、搜索框和分类胶囊固定不滚动，
  仅下方卡片列表滚动；分类胶囊显示 `(x.yK)` 数量统计，选中态用背景高亮（参考技能市场页）。
  分类计数由宿主优先使用站点返回值，旧磁盘缓存缺少计数时按目录条目自动补算。
- 搜索行右侧是「筛选」下拉（不再显示插件总数）：可按推荐/下载量/Star 数/收录时间排序，
  切换升序/降序，并按收录时间筛选最近 1 天、7 天、30 天、90 天或 1 年。收录时间优先取
  目录条目的 `createdAt`，旧接口/缓存缺失时从 SkillPie 的 cuid 主键时间戳兜底解析；
  筛选参数（`sort` / `order` / `range`）由宿主侧执行，分页与前端缓存均区分筛选条件。
- 搜索框与工具栏按钮统一为 32px 高；搜索框右侧是刷新按钮，点击后清空客户端分页缓存，
  并以 `refresh=1` 请求宿主跳过 5 分钟新鲜期强制回源，同时回到列表顶部。

本地联调时桌面端可通过 link 方式加载本目录；正式版本以 npm 上 `dsh-featured` 的
`latest` 标签为准。

开发：`npm test`（覆盖精选插件宿主/客户端、技能市场宿主接口与迁移过来的技能市场单元测试）。
