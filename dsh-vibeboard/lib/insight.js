/**
 * dsh-vibeboard — 「AI 解读」：把一张看板当前的数据交给宿主的模型服务，换回一份解读。
 *
 * 这里的模型调用走 `ctx.llm.stream()`，是插件自己的调用，不进会话日志（和宿主的会话标题、
 * dsh-gitx 的提交文案同一个路子）：点一下「AI 解读」不应该看起来像一次对话轮次，
 * 一份几百行的数据也不该吃掉会话的上下文。
 *
 * 模型默认跟随当前会话选中的那一个（没有会话时用默认模型）——用户换了默认模型，
 * 期望每个功能都跟着换。本模块不依赖 Cordis，可在纯 Node 进程里测试。
 *
 * @module dsh-vibeboard
 */

/** 解读输入的预算：每张表最多给模型看的行数 / 每个单元格的字符数。 */
const INSIGHT_SAMPLE_ROWS = 40
const INSIGHT_CELL_CHARS = 120
/** 整份输入的上限（字符）：超了就逐表砍样例行，别把一次解读撑成一次大请求。 */
const INSIGHT_INPUT_CHARS = 60000
/** 有取数脚本时附带的页面文字上限：只是补充，别喧宾夺主。 */
const INSIGHT_PAGE_CHARS_WITH_DATA = 1500
/** 解读输出的上限；到了这个量模型多半是跑题了。 */
const INSIGHT_MAX_TOKENS = 2000

const SYSTEM_PROMPT = [
  '你是一名数据分析师，负责帮人快速读懂一张数据看板。',
  '你会拿到看板名称、页面上展示的指标、每个查询的 SQL 与当前数据（列名、行数和一部分样例行）、取数时间。',
  '请用中文写一份简洁的解读，Markdown 格式，结构固定为：',
  '1. 以「## 概览」开头，用两三句话说明这份数据是什么、总体情况如何。',
  '2. 「## 关键发现」：3 到 6 条要点，每条一个具体的数字或对比（例如最大值、占比、集中度、异常值），不要泛泛而谈。',
  '3. 「## 需要留意」：数据里值得追查的地方（空值、异常波动、截断、单一项占比过高等）；没有就写「暂无明显异常」。',
  '4. 「## 建议」：1 到 3 条下一步可以做什么。',
  '规则：只依据给出的数据下结论，数字必须来自数据本身，不要编造；样例行不是全量时明确说明「基于样例行」；',
  '数据为空或查询出错时照实说，不要硬凑结论；不要输出代码围栏包裹的整段内容，直接写 Markdown。',
].join('\n')

function messageOf(error) {
  return error?.message ? String(error.message) : String(error)
}

/** 截断一段说明性文字（列名、参数取值、报错原因）；`undefined` 当作空串，别写出字面的 "undefined"。 */
function clip(value, max) {
  if (value === null || value === undefined) return ''
  let text
  if (typeof value === 'object') {
    try {
      text = JSON.stringify(value)
    } catch {
      text = String(value)
    }
  } else text = String(value)
  return text.length > max ? text.slice(0, max) + '…' : text
}

/**
 * 单元格给模型看的样子。数字、布尔原样保留（JSON 里还是数字，模型好比较大小）；
 *其余类型转成文字并按上限截断；`null` 原样保留（「空值」本身是信息）。
 */
function cellText(value) {
  if (typeof value === 'number' || typeof value === 'boolean' || value === null) return value
  return clip(value, INSIGHT_CELL_CHARS)
}

/**
 * 一张表给模型看的样子：列名、行数、是否截断、样例行。空表也要出现（「没数据」本身是信息）。
 * 没有结果（这条查询出错了）时 `table` 为 `null`：照常列出这一节，由调用方补上错误原因。
 */
function tableSection(key, table, rowLimit) {
  const columns = Array.isArray(table?.columns) ? table.columns : []
  const rows = Array.isArray(table?.rows) ? table.rows : []
  const total = Number.isFinite(table?.rowCount) ? table.rowCount : rows.length
  const sample = rows.slice(0, rowLimit)
  const lines = [`### ${key}`, `列：${columns.map((column) => clip(column, 80)).join('、') || '（无）'}`, `行数：${total}${table?.truncated === true ? '（结果已截断）' : ''}`]
  if (sample.length === 0) {
    lines.push('数据：（空）')
    return { lines, chars: lines.join('\n').length, rows: sample.length }
  }
  lines.push('样例行（JSON 行）：')
  for (const row of sample) {
    const record = {}
    if (row && typeof row === 'object') {
      for (const column of columns) record[column] = cellText(row[column])
    }
    lines.push(JSON.stringify(record))
  }
  return { lines, chars: lines.join('\n').length, rows: sample.length }
}

/**
 * 按预算裁剪样例行：先按上限给，超了就把每张表的行数往下压。
 * 按查询的顺序列出每一条：出错的查询没有结果，也要占一节并写明原因——
 * 只列有数据的查询，模型会以为「一切正常」。
 */
function renderTables(queries, data, errors) {
  const failedOf = new Map((errors ?? []).filter((item) => item && item.key).map((item) => [item.key, messageOf(item.error)]))
  const keys = queries.map((query) => query?.key).filter((key) => typeof key === 'string' && key !== '')
  // 结果里有、但脚本里已经没有的键（不该出现，防御一下）也不丢。
  for (const key of Object.keys(data ?? {})) if (!keys.includes(key)) keys.push(key)
  let limit = INSIGHT_SAMPLE_ROWS
  for (;;) {
    const sections = keys.map((key) => ({ key, ...tableSection(key, data?.[key], limit) }))
    const total = sections.reduce((sum, section) => sum + section.chars, 0)
    if (total <= INSIGHT_INPUT_CHARS || limit <= 5) {
      return {
        text: sections
          .map((section) => {
            const sql = queries.find((query) => query?.key === section.key)?.sql ?? ''
            const failed = failedOf.get(section.key)
            return [section.lines[0], sql ? `SQL：${sql}` : null, failed ? `查询出错：${clip(failed, 300)}` : null, ...section.lines.slice(1)].filter((part) => part !== null).join('\n')
          })
          .join('\n\n'),
        sampleRows: limit,
        truncatedToBudget: limit < INSIGHT_SAMPLE_ROWS && total > INSIGHT_INPUT_CHARS,
      }
    }
    limit = limit > 20 ? 20 : limit > 10 ? 10 : 5
  }
}

/**
 * 组装用户提示词。
 * @param input - `{ name, title, datasetName, queries, data, errors, params, kpis, ranAt, htmlExcerpt }`
 */
export function buildInsightPrompt(input) {
  const head = [`看板：${input.name}`]
  if (input.title && input.title !== input.name) head.push(`页面标题：${input.title}`)
  if (input.datasetName) head.push(`取数脚本：${input.datasetName}`)
  const params = Object.entries(input.params ?? {}).filter(([, value]) => value !== null && value !== undefined && value !== '' && !(Array.isArray(value) && value.length === 0))
  if (params.length > 0) head.push(`参数取值：${params.map(([key, value]) => `${key}=${clip(Array.isArray(value) ? value.join(',') : value, 120)}`).join('；')}`)
  head.push(`取数时间：${input.ranAt ?? '（未取数）'}`)
  const parts = [head.join('\n')]

  if (input.kpis && input.kpis.length > 0) {
    // KPI 是面板点按钮时现向页面要的读数（同一组参数、同一份数据画出来的），和上面的样例行、取数时间对得上。
    parts.push(`页面上展示的指标（面板此刻的 KPI 读数）：\n${input.kpis.map((kpi) => `- ${clip(kpi.label || '', 60)}：${clip(kpi.value || '', 60)}`).join('\n')}`)
  }
  if (input.queries && input.queries.length > 0) {
    parts.push(renderTables(input.queries, input.data ?? {}, input.errors).text)
    // 页面文字作为补充（限额比无脚本时小）：指标的中文名、筛选器、口径说明都在页面上，只有表里看不出来。
    const excerpt = clip(input.htmlExcerpt, INSIGHT_PAGE_CHARS_WITH_DATA)
    if (excerpt) parts.push(`页面文字（节选）：\n${excerpt}`)
  } else {
    // 没有取数脚本：只能依据页面本身。取标题和文字块，够模型说出这张页面在看什么。
    parts.push(`这张看板没有绑定取数脚本。页面文字（节选）：\n${input.htmlExcerpt || '（页面没有可读文字）'}`)
  }
  const failed = (input.errors ?? []).filter((item) => item && !item.key)
  if (failed.length > 0) parts.push(`整体取数出错：${failed.map((item) => clip(item.error, 300)).join('；')}`)
  return parts.join('\n\n')
}

/** 页面里给人看的文字：去掉脚本、样式和标签，压缩空白。给「没有取数脚本」的看板兜底用。 */
export function htmlExcerpt(html, max = 4000) {
  const text = String(html ?? '')
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
  return text.length > max ? text.slice(0, max) + '…' : text
}

/**
 * 模型门面：`createInsight({ getLlm, getSessionSelection, getDefaultSelection })`。
 * 服务都用惰性 getter 取——`llm` 不是每个 profile 都有，缺了要降级成一句可读的提示，而不是让插件起不来。
 */
export function createInsight(deps) {
  const { getLlm, getSessionSelection, getDefaultSelection, logger } = deps

  /** 这次解读用哪个模型：会话里选中的优先；给了会话却读不到选择（面板不在会话里打开、会话已归档）就退回默认模型。 */
  const selectionFor = (sessionId) => {
    const session = getSessionSelection?.(sessionId)
    const picked = session?.provider && session?.model ? session : getDefaultSelection?.()
    return { provider: picked?.provider || '', model: picked?.model || '', reasoningEffort: picked?.reasoningEffort }
  }

  /** 取模型服务；服务在卸载 / 重载的瞬间可能取不到或抛错，一律当作「没有」。 */
  const llmOrNull = () => {
    try {
      return getLlm?.() ?? null
    } catch {
      return null
    }
  }

  const available = (sessionId) => {
    if (llmOrNull() == null) return { available: false, reason: '当前 profile 没有可用的模型服务' }
    const selection = selectionFor(sessionId)
    if (selection.provider && selection.model) return { available: true, reason: '', model: selection.provider + '/' + selection.model }
    return { available: false, reason: '没有可用的模型，请先在 DSH 里选择模型' }
  }

  /** 流式跑一次，把文本收拢。适配器的分片词汇不一致，认带文本的形状，其余忽略。 */
  const complete = async ({ system, user, sessionId, signal, maxTokens }) => {
    const availability = available(sessionId)
    if (!availability.available) throw new Error(availability.reason)
    const { provider, model, reasoningEffort } = selectionFor(sessionId)
    const llm = llmOrNull()
    let text = ''
    let finish
    const blocks = new Map()
    const stream = llm.stream({
      provider,
      model,
      ...(reasoningEffort === undefined ? {} : { reasoningEffort }),
      system,
      messages: [{ role: 'user', content: [{ type: 'text', text: user }] }],
      maxTokens: maxTokens ?? INSIGHT_MAX_TOKENS,
      signal,
    })
    for await (const chunk of stream) {
      if (chunk === null || typeof chunk !== 'object') continue
      if (chunk.type === 'finish') {
        finish = chunk.reason
      } else if (chunk.type === 'block-end' && chunk.block?.type === 'text') {
        blocks.set(chunk.index, chunk.block.text)
      } else if (chunk.type === 'text-delta' || chunk.type === 'text_delta') {
        text += String(chunk.text ?? chunk.delta ?? '')
      } else if (typeof chunk.text === 'string' && (chunk.type === 'text' || chunk.type === undefined)) {
        text += chunk.text
      }
    }
    signal?.throwIfAborted()
    if (finish?.kind === 'error' || finish?.kind === 'aborted') throw new Error(finish.failure?.message || '模型请求失败，请重试')
    if (finish?.kind === 'max-tokens') throw new Error('模型输出达到长度限制，请重试或换用其他模型')
    if (finish?.kind === 'tool-calls') throw new Error('模型没有返回解读，请重试')
    if (!text.trim() && blocks.size) text = [...blocks.entries()].sort((a, b) => a[0] - b[0]).map(([, value]) => value).join('\n')
    if (!text.trim()) throw new Error('模型没有返回解读，请重试')
    return { text: text.trim(), model: `${provider}/${model}` }
  }

  return {
    available,
    complete,
    /** 解读一张看板：`context` 见 `buildInsightPrompt`。 */
    async interpret(context, { sessionId, signal } = {}) {
      const user = buildInsightPrompt(context)
      try {
        return await complete({ system: SYSTEM_PROMPT, user, sessionId, signal })
      } catch (error) {
        logger?.warn?.(`dsh-vibeboard: insight failed — ${messageOf(error)}`)
        throw error
      }
    },
  }
}

export const INSIGHT = Object.freeze({
  sampleRows: INSIGHT_SAMPLE_ROWS,
  inputChars: INSIGHT_INPUT_CHARS,
  maxTokens: INSIGHT_MAX_TOKENS,
})
