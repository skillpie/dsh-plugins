# dsh-featured · 社区精选

DSH 社区精选插件目录（独立侧栏入口 `侧栏 -> 社区精选`，order 0.01）。

- 内容来源：SkillPie 数据库的 `plugin` / `plugin_category` 表，由原 `dsh-discovery` 项目的
  `index.json`、发布索引与 `promotions` 推广位一次性导入（`skillpie` 仓库的
  `pnpm import:dsh-discovery`），之后由平台在 SkillPie 服务及数据库中维护（`isFeatured`、
  `isPromoted`、`sortOrder`、`isActive`）。维护界面暂不提供。
- 不提供用户发布/申请收录入口，不集成到官方插件页「发现」tab，也不修改任何官方插件索引源。
- 其他插件的集成方式：只添加一个轻量侧栏「社区精选」入口；用户点击后弹出安装引导，
  只有用户点击「立即安装」才会安装本插件，安装完成并刷新后由本插件接管完整界面。
- 推广归因：集成方需在调用 `integrateCommunityFeatured` 时提供自己的 SkillPie 推广者
  AppKey；只有用户主动安装本插件成功后，AppKey 才会写入
  `localStorage['dsh-featured.promoterAppKey']`。之后用户从社区精选页安装插件时，本插件
  会把 AppKey 与该插件包名/版本上报到 SkillPie，用于「推广中心 → 插件推广」统计；
  同一 IP 对同一插件只计一次，且只有平台标记为「计入推广奖励」的插件才进入奖励次数。

开发：`node test/client.mjs && node test/plugin.mjs`。
