/**
 * 面向助手的工具定义：收录 / 查看 / 移除左侧栏「流程中心」里的图。
 *
 * 定义交给宿主 `@deepseek-ai/dsh-tools` 的 defineTool 注册。JSON Schema 的每个节点都必须带 type
 * （嵌套到 items / properties 里也一样）：少一个，defineTool 就抛错，对话里就没有这些工具。
 * 回归测试用真实的 dsh-tools 逐个过一遍（test/tools.test.js）。
 *
 * @module dsh-vibedraw/tools
 */

import { dispatch, sessionOfExec } from './service.js'
import { DIAGRAM_KINDS } from './store.js'

/**
 * 左侧栏入口的名字（助手对用户说话时用）：与 client 的 sidebarLabel（zh）保持一致。
 * 插件市场里的名字仍是「智能绘图」（locale/*.json），那是另一处文案。
 */
export const PANEL_LABEL = '流程中心'

export const TOOL_NAMES = Object.freeze(['vibedraw_publish', 'vibedraw_list', 'vibedraw_remove', 'vibedraw_share'])

function messageOf(error) {
  return error?.message ? String(error.message) : String(error)
}

function toolOutput(properties) {
  return {
    schema: { type: 'object', properties: { summary: { type: 'string' }, ...properties }, additionalProperties: true },
    render: (_args, value) => [{ type: 'text', text: typeof value?.summary === 'string' ? value.summary : '' }],
  }
}

const ANY_OBJECT = { type: 'object', additionalProperties: true }
const DRAWING_LIST = { type: 'array', items: ANY_OBJECT }
const ERROR_PROPERTY = { type: 'string' }
const WARNING_LIST = { type: 'array', items: { type: 'string' } }

/** 面向助手的工具定义。`cwdOf` 把会话 id 解析成工作目录，用于相对路径。 */
export function buildToolDefinitions(service, { cwdOf } = {}) {
  const call = (action, body, exec) =>
    dispatch(service, { action, ...body }, { cwdOf, session: sessionOfExec(exec) })
  const failed = (label, error) => ({ summary: `${label}失败：${messageOf(error)}`, error: messageOf(error) })
  const label = (drawing) => `「${drawing.name}」${drawing.kind ? `（${drawing.kind}）` : ''}`

  return [
    {
      name: 'vibedraw_publish',
      description:
        `把一张画好的 SVG 图收录到左侧栏「${PANEL_LABEL}」面板，用户在那里打开、复制、导出。同一个文件再次收录就是更新（改名称或类型）。验证通过后直接收录，不用先问用户。`,
      parameters: {
        path: { type: 'string', required: true, description: 'SVG 文件路径，相对会话工作目录或绝对路径' },
        name: { type: 'string', description: '图上显示的名称；不填时用 SVG 里的 <title>，再没有就用文件名' },
        kind: {
          type: 'string',
          enum: [...DIAGRAM_KINDS],
          description: '图类型，面板上显示为标签；不填就不显示',
        },
      },
      output: toolOutput({ drawing: ANY_OBJECT, created: { type: 'boolean' }, warnings: WARNING_LIST, error: ERROR_PROPERTY }),
      async execute(args, exec) {
        try {
          const { drawing, created } = await call('drawing-save', { path: args.path, name: args.name, kind: args.kind }, exec)
          const warnings = []
          // 面板把 SVG 当图片显示：脚本不会执行，外部资源加载不到——两种情况都让助手知道
          const check = await call('drawing-check', { path: drawing.svgPath }, exec)
          if (check.info?.hasScript) {
            warnings.push('SVG 里带有脚本：面板只把它当图片显示，不会执行；转给别人前请确认来源可靠。')
          }
          if (check.info?.externalRefs) {
            warnings.push('SVG 引用了外部资源（图片 / 字体）：离线打开、导出 PNG 时可能显示不全，建议把资源内联进文件。')
          }
          const summary = `${created ? '已收录' : '已更新'}图${label(drawing)}，文件 ${drawing.svgPath}。用户可在左侧栏「${PANEL_LABEL}」里打开。`
          return { summary, drawing, created, warnings }
        } catch (error) {
          return failed('收录', error)
        }
      },
    },
    {
      name: 'vibedraw_list',
      description: `查看左侧栏「${PANEL_LABEL}」里已收录的图：名称、类型、文件路径和更新时间。`,
      parameters: {},
      output: toolOutput({ drawings: DRAWING_LIST, error: ERROR_PROPERTY }),
      async execute(_args, exec) {
        try {
          const { drawings, shares } = await call('overview', {}, exec)
          const summary = drawings.length
            ? `已收录 ${drawings.length} 张图：${drawings.map(label).join('、')}。`
            : '还没有收录任何图。'
          return {
            summary,
            drawings: drawings.map((drawing) => ({
              id: drawing.id,
              name: drawing.name,
              kind: drawing.kind,
              path: drawing.svgPath,
              updatedAt: drawing.updatedAt,
              // file 为 null 表示 SVG 文件已经不在原位（被移动、改名或删除）
              file: drawing.file,
              // 这张图的公网链接（没开过就是 null）
              publicUrl: (shares.find((share) => share.drawingId === drawing.id) || {}).url || null,
            })),
          }
        } catch (error) {
          return failed('查看', error)
        }
      },
    },
    {
      name: 'vibedraw_remove',
      description: `把一张图从左侧栏「${PANEL_LABEL}」里移除（不删除 SVG 文件）。`,
      parameters: {
        id: { type: 'string', required: true, description: '图的 id（vibedraw_list 返回的 id）' },
      },
      output: toolOutput({ removed: ANY_OBJECT, error: ERROR_PROPERTY }),
      async execute(args, exec) {
        try {
          const { drawing } = await call('drawing-remove', { id: args.id }, exec)
          return { summary: `已移除图${label(drawing)}（SVG 文件没有删除）。`, removed: drawing }
        } catch (error) {
          return failed('移除', error)
        }
      },
    },
    {
      name: 'vibedraw_share',
      description:
        '管理图的公网链接：拿到链接的人只能看这一张图，看不到会话与别的图。可以开链接、撤销链接、列出已有链接。用户明确要「发个链接给别人看」时才开；公网地址由「远程控制」插件提供，没装时只有本机地址。',
      parameters: {
        id: { type: 'string', description: '图的 id（vibedraw_list 返回的 id）；开链接时必填' },
        action: { type: 'string', enum: ['open', 'close', 'list'], description: 'open（默认）开链接；close 撤销该图的链接；list 列出已有链接' },
      },
      output: toolOutput({ share: ANY_OBJECT, shares: DRAWING_LIST, warnings: WARNING_LIST, error: ERROR_PROPERTY }),
      async execute(args, exec) {
        const action = args.action === 'close' || args.action === 'list' ? args.action : 'open'
        const title = action === 'close' ? '撤销公网链接' : action === 'list' ? '读取公网链接' : '开启公网链接'
        try {
          const { shares } = await call('share-list', {}, exec)
          if (action === 'list') {
            const lines = shares.map((item) => `「${item.name}」${item.url || item.localUrl}`)
            return {
              summary: lines.length > 0 ? `已有 ${lines.length} 条公网链接：${lines.join('；')}` : '还没有公网链接。',
              shares,
            }
          }
          if (action === 'close') {
            const share = shares.find((item) => item.drawingId === args.id)
            if (!share) throw new Error('这张图还没有公网链接 / no share link for this drawing')
            await call('share-revoke', { id: share.id }, exec)
            return { summary: `已撤销「${share.name}」的公网链接。`, share }
          }
          const { share } = await call('share-create', { id: args.id }, exec)
          const warnings = []
          if (!share.url) {
            warnings.push('目前只有本机地址：启用「远程控制」插件（dsh-remote-relay）后，这条链接会自动变成公网地址。')
          }
          return {
            summary: `已为「${share.name}」开启公网链接：${share.url || share.localUrl}`,
            share,
            warnings,
          }
        } catch (error) {
          return failed(title, error)
        }
      },
    },
  ]
}
