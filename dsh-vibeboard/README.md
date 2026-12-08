# dsh-vibeboard · 数据看板

**简体中文 ｜ [English](./README.en.md)**

[![npm](https://img.shields.io/npm/v/dsh-vibeboard)](https://www.npmjs.com/package/dsh-vibeboard)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

对话里做出来的报表，转眼就找不到了？**说一句话，它就变成左侧栏里常驻的看板**——会自己刷新、会跟着系统变深变浅、随时能下载发给别人。

![「数据看板」面板：三张看板卡片，缩略图是各自的图表和关键数字](docs/screenshots/dashboard-list.png)

点开一张，就是完整的看板：

![代码仓库看板：提交趋势、热力图、贡献排行](docs/screenshots/dashboard-git.png)

<details>
<summary>再看一张：仓储作业看板（每 5 分钟自动取数）</summary>

![仓储作业看板：订单 KPI 与作业批次](docs/screenshots/dashboard-orders.png)

</details>

## 它能帮你做什么

| 你想做的事 | 怎么做 |
|---|---|
| 把刚才生成的报表留下来 | 对话里的 HTML 文件卡上点一下「发布」，或在右侧边栏打开这个 HTML 后点工具条上的「发布」，它就出现在左侧栏「数据看板」里 |
| 做一个会自己更新的看板 | 直接说：「做一个今日订单看板，每 5 分钟刷新」。助手会写好查询和页面，一步到位 |
| 盯着最新的数据 | 点「刷新」重新取数，或设定时刷新：30 秒、1 分钟、5 分钟、15 分钟、30 分钟、1 小时 |
| 在看板上按条件查数据 | 让助手做一个「可以按商品编码查询」的看板：页面上有个输入框，粘贴一批编码点「查询」，整页按新条件取数。发布时会核对页面查询用到的参数在脚本里有没有声明，缺了会提醒 |
| 发给没装 DSH 的人 | 点「下载」，存成一个 HTML 文件，双击就能打开，数据和配色都停在下载那一刻 |
| 给同事一个随时能打开的链接 | 看板「设置」里点「开启公网链接」，把链接发出去就行：对方只能看到这张看板，看不到会话、其它看板和取数脚本，数据按定时刷新实时取。需要装「远程控制」插件（[dsh-remote-relay](https://www.npmjs.com/package/dsh-remote-relay) ≥ 1.4.0）才有公网地址，形如 `https://dsh.skillpie.cn/<远程码>/<看板名>/`；1.3.0 给出的是带随机串的地址 |
| 一眼认出是哪张看板 | 卡片上的缩略图是看板自己的图表和关键数字，不是千篇一律的占位图；卡片和列表两种浏览方式随意切换 |
| 深色模式也好看 | 看板跟着 DSH 一起变深变浅，图表配色同步切换 |
| 接上自己的数据库 | 配合「数据源」插件，写几条只读 SQL 就能取数；查询出错会直接显示在看板上 |

## 三分钟上手

```bash
dsh plugin --profile desktop add dsh-vibeboard
```

装好重启 DSH，左侧栏会多出「数据看板」。然后：

1. **发布**——让助手做一个报表，等它生成 HTML 文件卡，点「发布」。在右侧边栏里预览这个 HTML 时，工具条最右边也有一个「发布」。也可以直接描述需求，助手会用内置的 `/vibeboard` 技能把页面和取数脚本一起做好。
2. **打开**——左侧栏「数据看板」，点卡片进入。右上角四个按钮：下载、定时刷新、刷新、设置。
3. **接数据**（可选）——「取数脚本」→ 新建 → 选数据源、写只读 SQL → 试运行 → 保存。回到看板的「设置」里绑上它。之后打开看板直接看上一次取回的数据，不查库；点「刷新」才重新取数。SQL 里的 `{{参数名}}` 占位符没声明参数时，编辑器会实时列出来，点一下旁边的「+ 参数名」就补上。

> 第一次用可以先点面板里的「创建示例看板」，用内置的示例数据把整套流程走一遍。

## 小提示

- 卡片缩略图在这张看板**打开过一次**后生成；深色和浅色各存一份，所以两种模式都打开过之后效果最好。
- 打开看板不会查库：数据停在最后一次「刷新」那一刻（标题下方的「数据时间」就是它），要看新数据点「刷新」。取数结果只放在内存里，重启 DeepSeek Harness 后第一次打开会重新取数。
- 定时刷新选在详情页顶部的下拉框里；「手动刷新」表示不定时。定时刷新只在你停留在这张看板的详情页时生效——切走就停，回来不会偷偷补一次。
- 改了页面文件没看到变化？点一下「刷新」。页面内容没变时只更新数据，不会整页重载。
- 页面上查询用的条件按看板记住：下次打开、点「刷新」、定时刷新、下载，都沿用最后一次查的那组条件。
- 页面出错了，面板顶部会出现红色横幅，告诉你错在哪一行。
- 一个页面文件就是一张看板：改了页面文件，看板打开或刷新时读到的就是新内容，不用重新发布（文件卡和文档预览工具条上的「发布」只对还没发布的页面出现）。名称、取数脚本、刷新间隔在看板的「设置」里改。
- 公网链接用的是开启那一刻的明暗主题；切换主题后到「设置」里点「同步当前主题」。链接在同一个地方撤销，撤销后立即失效。
- 公网地址里的「看板名」取自看板名称，看板改名后地址跟着变，之前发出去的旧地址随之打不开，需要重新发。地址里带着远程码：如果「远程控制」的远程 GUI 开着，拿到链接的人可以顺着它打开完整 GUI——只分享看板时请把远程 GUI 关掉。

## 常见问题

**需要联网吗？**
不需要。图表库 ECharts 已随插件内置，看板在外网不通的环境里也能画图。

**没装「数据源」插件能用吗？**
能。发布和浏览静态页面不需要它；只有绑定取数脚本时才需要 [dsh-datasource](https://www.npmjs.com/package/dsh-datasource) ≥ 1.0.18。

**取数脚本安全吗？**
只接受 `SELECT` 一类的只读查询，保存时和运行时各校验一次，连接自身的只读设置同样生效。看板页面运行在沙箱里，碰不到 DSH 的登录信息和内部接口；页面也写不了 SQL——它只能给取数脚本里**声明过的参数**传值，值由宿主转义后代入查询。

**页面能自己选条件、点按钮查数据吗？**
能。取数脚本里声明参数（比如「商品编码」），SQL 里用 `{{商品编码}}` 占位；页面上放一个输入框和「查询」按钮，点击时调用 `DSH_VIBEBOARD.query({ 商品编码: 输入的内容 })`，宿主按新条件重新取数，页面拿到数据后重绘。对话里直接说「做一个可以按商品编码查询的发货进度看板」，助手会按 `/vibeboard` 的参数化流程把脚本和页面一起做好。

**「下载」存到哪里？**
桌面端会弹出保存对话框，你选目录；保存后面板上有一键「在 Finder 中显示」。纯浏览器里使用时交给浏览器下载。

**公网链接安全吗？**
链接里是一个 24 位随机的 token，拿到链接的人只能打开这一张看板：页面照样在沙箱里运行，取数走宿主上的同一个只读脚本，对方只能给**声明过的参数**传值；接口不返回看板记录、取数脚本、数据源连接和原始报错。链接经「远程控制」插件的公网挂载通道出去，只有这一个路径可达，不暴露远程码，也进不了 DSH 界面。链接就是授权——别发到公开的地方，不用了就撤销。

**为什么我的页面在深色模式下白底浅字？**
页面的背景色需要跟随主题。让助手按 `/vibeboard` 的规范重做一版即可。

## 给想动手的人

看板就是**一张 HTML 文件**，会写前端就能自己写。页面通过 `window.DSH_VIBEBOARD` 拿数据，用 CSS 变量跟随主题。完整约定和最小骨架见 [skills/vibeboard/SKILL.md](./skills/vibeboard/SKILL.md)。

| 想拿什么 | 怎么拿 |
|---|---|
| 查询结果 | `DSH_VIBEBOARD.data.数据键` → `{ columns, rows, rowCount, truncated, elapsedMs }` |
| 按条件重新取数 | `DSH_VIBEBOARD.query({ 参数名: 取值 })` → `Promise<data>`，取回后同样触发 `onData` |
| 当前用的条件 | `DSH_VIBEBOARD.params`（参数名 → 取值），声明（名称、类型、默认值）在 `DSH_VIBEBOARD.meta.dataset.params` |
| 数据更新时重绘 | `DSH_VIBEBOARD.onData((data, state) => { … })` |
| 明暗切换时重绘 | `DSH_VIBEBOARD.onTheme((theme, mode) => { … })` |
| 当前主题 | `DSH_VIBEBOARD.themeMode`（`'light'` / `'dark'`），`<html>` 上还有 `data-dsh-theme` |
| 取数失败的条目 | `DSH_VIBEBOARD.errors`，记得展示出来 |
| 看板信息 | `DSH_VIBEBOARD.meta`、`ranAt`、`elapsedMs`，以及 `format.number / percent / compact` |

```css
/* 主题色：带 fallback，页面单独打开也正常 */
:root { --panel: var(--dsw-alias-bg-layer-1, #ffffff); --text: var(--dsw-alias-label-primary, #171a21); }
html[data-dsh-theme="dark"] { --panel: var(--dsw-alias-bg-layer-1, #141a29); --text: var(--dsw-alias-label-primary, #e6eaf2); }
```

- 强调色用彩色 token：`--dsw-alias-state-business-primary`（蓝）、`state-done-primary`（紫）、`state-warn-primary`（橙）、`state-success-primary`（绿）、`state-error-primary`（红）。
- 图表：`<script src="/dsh-vibeboard/echarts.min.js"></script>`，元素挂进文档后再 `echarts.init`。
- 页面请写成单文件：图片、字体和 `fetch` 在沙箱里不可用；同目录的相对 js / css 会被自动内联。
- 数据用 `textContent` 插入或先转义，不要直接拼进 `innerHTML`。

助手那边有 6 个工具可用：`vibeboard_publish`、`vibeboard_list`、`vibeboard_remove`、`vibeboard_dataset_save`、`vibeboard_dataset_run`，以及开/关公网链接的 `vibeboard_share`。

## 安装说明

- 在 DSH 的「插件」页面添加 `dsh-vibeboard`，或用上面的命令行。运行环境：DSH ≥ 0.2.1-rc.3，Node ≥ 22.13。
- 首次启用时会自动打开官方「自定义插件索引」并添加 SkillPie 精选索引源（在插件页「发现」里能看到）。只添加、不回收，你手动删掉的不会被加回来。

## 许可

[MIT](./LICENSE) · 作者 鹿Sir · [SkillPie](https://skillpie.cn)
