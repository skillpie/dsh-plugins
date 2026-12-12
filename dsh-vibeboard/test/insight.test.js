/**
 * 「AI 解读」的冒烟测试：不依赖 DSH 进程，也不真的调模型。
 *
 * - 提示词怎么组装：看板名 / 参数 / 指标 / 每张表的列、行数、样例行；出错的查询照实写进去；没有脚本时给页面文字
 * - 输入预算：超了就逐表砍样例行，不会把一次解读撑成一次大请求
 * - 模型流：分片词汇不一致也能把文本收拢；各种结束原因各有对应的提示
 * - vibeboard-insight 动作：复用面板刚查过的那份数据（不查库）；没查过才补跑一次并进缓存；没有模型时说出原因
 */

import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { createVibeboardService, dispatch } from '../lib/index.js'
import { INSIGHT, buildInsightPrompt, createInsight, htmlExcerpt } from '../lib/insight.js'

// ── 替身 ──────────────────────────────────────────────────────────────────

const NOW = '2026-12-12T05:00:00.000Z'

/** 假的模型服务：按顺序吐出 `chunks`，记下每次调用的参数。 */
function fakeLlm(chunks, calls = []) {
  return {
    calls,
    stream(request) {
      calls.push(request)
      return (async function* () {
        for (const chunk of chunks) yield chunk
      })()
    },
  }
}

const textChunks = (...parts) => parts.map((text) => ({ type: 'text-delta', text }))

/** 「数据源」插件的最小替身：记下每次查询。 */
function fakeDatasource(rows) {
  const calls = []
  return {
    calls,
    config: { maxRows: 200 },
    ready: async () => {},
    connections: async () => [{ id: 'c-demo', name: '示例库', kind: 'sqlite', readOnly: true, demo: true }],
    sessionState: async (sessionId) => ({ sessionId, selectedIds: sessionId === 's1' ? ['c-demo'] : [] }),
    query: async (id, sql) => {
      calls.push({ id, sql })
      return { columns: ['city', 'amount'], rows, rowCount: rows.length, truncated: false, elapsedMs: 1 }
    },
  }
}

async function workspace() {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-vibeboard-insight-'))
  return { dir, cleanup: () => rm(dir, { recursive: true, force: true }) }
}

const PAGE = '<!doctype html><html><head><title>销售看板</title></head><body><h1>销售看板</h1><p>近 30 天订单</p></body></html>'
const DATA = {
  orders: {
    columns: ['city', 'amount'],
    rows: [
      { city: '北京', amount: 120 },
      { city: '上海', amount: 80 },
    ],
    rowCount: 2,
    truncated: false,
    elapsedMs: 1,
  },
}

// ── 提示词 ────────────────────────────────────────────────────────────────

test('提示词：看板、参数、指标、每张表的列与样例行都在；出错的查询照实写进去', () => {
  const prompt = buildInsightPrompt({
    name: '销售看板',
    title: '销售看板',
    datasetName: '订单',
    queries: [
      { key: 'orders', sql: 'select city, amount from orders where city = {{city}}' },
      { key: 'broken', sql: 'select * from missing' },
      { key: 'empty', sql: 'select * from nothing' },
    ],
    data: { orders: DATA.orders, empty: { columns: ['x'], rows: [], rowCount: 0, truncated: false } },
    errors: [{ key: 'broken', error: 'relation "missing" does not exist' }],
    params: { city: '北京', skus: ['A1', 'A2'], unused: '' },
    kpis: [{ label: '总单量', value: '200' }],
    ranAt: NOW,
    htmlExcerpt: '不应该出现',
  })
  assert.match(prompt, /^看板：销售看板\n/)
  assert.equal(prompt.includes('页面标题：'), false, '标题和看板名相同就不重复')
  assert.match(prompt, /取数脚本：订单/)
  assert.match(prompt, /参数取值：city=北京；skus=A1,A2/, '空取值不带，一组值用逗号连起来')
  assert.match(prompt, /取数时间：2026-12-12T05:00:00\.000Z/)
  assert.match(prompt, /页面上展示的指标（面板此刻的 KPI 读数）：\n- 总单量：200/)
  assert.match(prompt, /### orders\nSQL：select city, amount from orders where city = \{\{city\}\}\n列：city、amount\n行数：2\n样例行（JSON 行）：\n\{"city":"北京","amount":120\}\n\{"city":"上海","amount":80\}/)
  assert.match(prompt, /### orders[\s\S]*### broken\nSQL：select \* from missing\n查询出错：relation "missing" does not exist\n列：（无）\n行数：0\n数据：（空）\n\n### empty/, '按查询顺序列出；出错的查询：错误原因和「空」都给模型看')
  assert.equal(prompt.split('\n\n### ').length - 1, 3, '三条查询三节（出错的和空的都算）')
  assert.match(prompt, /### empty[\s\S]*数据：（空）/, '空表也是信息')
  assert.equal(prompt.includes('不应该出现'), true, '有脚本时也附上页面文字：指标名、筛选器这类页面信息对解读有用')
})

test('提示词：没有取数脚本时只给页面文字；页面文字去掉了标签、脚本和样式', () => {
  const html = '<!doctype html><html><head><title>报表</title><style>body{color:red}</style><script>var x = 1 < 2</script></head><body><h1>华东&nbsp;销售</h1><p>a &lt; b &amp; c</p><script>alert(1)</script></body></html>'
  assert.equal(htmlExcerpt(html), '报表 华东 销售 a < b & c')
  assert.equal(htmlExcerpt('x'.repeat(5000)).length, 4001, '超长截断并留省略号')
  const prompt = buildInsightPrompt({ name: '静态页', queries: [], data: {}, errors: [], params: {}, kpis: [], ranAt: null, htmlExcerpt: htmlExcerpt(html) })
  assert.match(prompt, /取数时间：（未取数）/)
  assert.match(prompt, /这张看板没有绑定取数脚本。页面文字（节选）：\n报表 华东 销售 a < b & c/)
  assert.equal(prompt.includes('### '), false)
  // 整体取数出错（不带 key）
  const failed = buildInsightPrompt({ name: 'x', queries: [{ key: 'a', sql: 'select 1' }], data: {}, errors: [{ error: '连不上库' }], params: {}, kpis: [], ranAt: null })
  assert.match(failed, /整体取数出错：连不上库/)
})

test('提示词：输入超预算时逐表砍样例行；全量行数、截断标记、单元格上限照常生效', () => {
  // 单元格 130 字符：超过单元格上限（120），又不像上一版那么夸张
  const big = (n) => Array.from({ length: n }, (_, index) => ({ id: index, note: 'n'.repeat(130) }))
  const data = {}
  const queries = []
  for (let table = 0; table < 12; table += 1) {
    const key = 't' + table
    data[key] = { columns: ['id', 'note'], rows: big(200), rowCount: 200, truncated: true }
    queries.push({ key, sql: 'select * from ' + key })
  }
  const prompt = buildInsightPrompt({ name: '大', queries, data, errors: [], params: {}, kpis: [], ranAt: NOW })
  const sections = prompt.split('\n\n').filter((part) => part.startsWith('### '))
  assert.equal(sections.length, 12, '12 张表每张一节')
  const counts = sections.map((section) => section.slice(section.indexOf('样例行（JSON 行）：') + '样例行（JSON 行）：'.length).trim().split('\n').length)
  assert.ok(Math.max(...counts) < INSIGHT.sampleRows, `应该被砍到少于 ${INSIGHT.sampleRows} 行，实际最多 ${Math.max(...counts)} 行`)
  assert.ok(Math.min(...counts) >= 5, `砍到 5 行为止，实际最少 ${Math.min(...counts)} 行`)
  assert.equal(prompt.length <= INSIGHT.inputChars, true, `整份输入应在预算内（${prompt.length} ≤ ${INSIGHT.inputChars}）`)
  assert.equal(sections.every((section) => section.includes('行数：200（结果已截断）')), true, '全量行数和截断标记照常告诉模型')
  assert.equal(sections[0].includes(`"note":"${'n'.repeat(120)}…"`), true, '单元格本身按上限截断（120 字符 + 省略号）')
  assert.equal(sections[0].includes('n'.repeat(121)), false, '截断点之后的内容不出现')
})

test('提示词：页面上展示的指标（面板此刻的 KPI 读数）单列一节，和每张表的明细分开', () => {
  const prompt = buildInsightPrompt({
    name: '销售看板',
    title: '销售看板',
    datasetName: '',
    queries: [],
    data: {},
    errors: [],
    params: {},
    kpis: [{ label: '总单量', value: '200' }, { label: '环比', value: '+12.5%' }],
    ranAt: null,
    htmlExcerpt: '',
  })
  const lines = prompt.split('\n')
  const at = lines.indexOf('页面上展示的指标（面板此刻的 KPI 读数）：')
  assert.ok(at > 0, '有指标一节')
  assert.deepEqual(lines.slice(at + 1, at + 3), ['- 总单量：200', '- 环比：+12.5%'], '每条指标一行「名字：读数」')
  assert.equal(lines.some((line) => line.includes('样例行（JSON 行）：')), false, '没有查询就不编造明细')
})

// ── 模型流 ────────────────────────────────────────────────────────────────

test('模型流：分片词汇不一致也能收拢文本；带上会话选中的模型与推理强度', async () => {
  const calls = []
  const llm = fakeLlm([...textChunks('## 概览\n', '共 '), { type: 'text', text: '200' }, { type: 'finish', reason: { kind: 'stop' } }], calls)
  const insight = createInsight({
    getLlm: () => llm,
    getSessionSelection: (sessionId) => (sessionId === 's1' ? { provider: 'p1', model: 'm1', reasoningEffort: 'high' } : undefined),
  })
  assert.deepEqual(insight.available('s1'), { available: true, reason: '', model: 'p1/m1' })
  const result = await insight.interpret({ name: 'x', queries: [], data: {}, errors: [], params: {}, kpis: [], ranAt: NOW, htmlExcerpt: '页面' }, { sessionId: 's1' })
  assert.equal(result.text, '## 概览\n共 200')
  assert.equal(result.model, 'p1/m1')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].provider, 'p1')
  assert.equal(calls[0].model, 'm1')
  assert.equal(calls[0].reasoningEffort, 'high')
  assert.equal(calls[0].maxTokens, INSIGHT.maxTokens)
  assert.match(calls[0].system, /^你是一名数据分析师/)
  assert.match(calls[0].messages[0].content[0].text, /^看板：x\n/, '用户消息就是组装好的提示词')
  assert.equal(calls[0].messages[0].role, 'user')
})

test('模型流：没有会话时用默认模型；block-end 分片也能收拢；推理强度不明确就不带', async () => {
  const calls = []
  const llm = fakeLlm([{ type: 'block-end', index: 0, block: { type: 'text', text: '好' } }, { type: 'finish', reason: { kind: 'stop' } }], calls)
  const insight = createInsight({ getLlm: () => llm, getDefaultSelection: () => ({ provider: 'default', model: 'd-model' }) })
  assert.equal(insight.available().available, true)
  assert.equal(insight.available('unknown-session').available, true, '有会话 id 但读不到选择（面板不在会话里、会话已归档）：退回默认模型，而不是把解读判死')
  assert.equal(insight.available('unknown-session').model, 'default/d-model', '选得出哪个模型一并告诉调用方')
  const result = await insight.interpret({ name: 'x', queries: [], data: {}, errors: [], params: {}, kpis: [], ranAt: null, htmlExcerpt: '页面' })
  assert.equal(result.text, '好')
  assert.equal(result.model, 'default/d-model')
  assert.equal('reasoningEffort' in calls[0], false)
})

test('模型流：各种结束原因对应一句人话', async () => {
  const run = async (chunks) => {
    const insight = createInsight({ getLlm: () => fakeLlm(chunks), getDefaultSelection: () => ({ provider: 'p', model: 'm' }) })
    return insight.interpret({ name: 'x', queries: [], data: {}, errors: [], params: {}, kpis: [], ranAt: null, htmlExcerpt: '页面' })
  }
  // `assert.rejects` 拿正则比的是 String(error)（带 "Error: " 前缀），所以一律比对 message
  const message = (re) => (error) => re.test(error.message)
  await assert.rejects(run([{ type: 'finish', reason: { kind: 'error', failure: { message: '余额不足' } } }]), message(/^余额不足$/))
  await assert.rejects(run([{ type: 'finish', reason: { kind: 'error' } }]), message(/模型请求失败，请重试/))
  await assert.rejects(run([{ type: 'finish', reason: { kind: 'aborted' } }]), message(/模型请求失败，请重试/))
  await assert.rejects(run([{ type: 'finish', reason: { kind: 'max-tokens' } }]), message(/长度限制/))
  await assert.rejects(run([{ type: 'finish', reason: { kind: 'tool-calls' } }]), message(/没有返回解读/))
  await assert.rejects(run([{ type: 'finish', reason: { kind: 'stop' } }]), message(/没有返回解读/), '一个字没吐也算失败')
  await assert.rejects(run([{ type: 'text-delta', text: '   ' }]), message(/没有返回解读/), '只有空白同样算失败')
  // 流本身抛错：原样带出原因，并记一条日志
  const logs = []
  const broken = createInsight({
    getLlm: () => ({ stream() { return { [Symbol.asyncIterator]() { return { next: () => Promise.reject(new Error('网络断了')) } } } } }),
    getDefaultSelection: () => ({ provider: 'p', model: 'm' }),
    logger: { warn: (message) => logs.push(message) },
  })
  await assert.rejects(broken.interpret({ name: 'x', queries: [], data: {}, errors: [], params: {}, kpis: [], ranAt: null, htmlExcerpt: '' }), message(/^网络断了$/))
  assert.equal(logs.length, 1)
  assert.match(logs[0], /^dsh-vibeboard: insight failed — 网络断了$/)
})

test('模型流：中途被取消（关弹窗）就停下，不算失败', async () => {
  const controller = new AbortController()
  const llm = {
    stream() {
      return (async function* () {
        yield { type: 'text-delta', text: '读到一半' }
        controller.abort()
        yield { type: 'text-delta', text: '，后面不要了' }
      })()
    },
  }
  const insight = createInsight({ getLlm: () => llm, getDefaultSelection: () => ({ provider: 'p', model: 'm' }) })
  await assert.rejects(insight.interpret({ name: 'x', queries: [], data: {}, errors: [], params: {}, kpis: [], ranAt: null, htmlExcerpt: '' }, { signal: controller.signal }), (error) => error.name === 'AbortError')
})

test('没有模型服务：说出原因，不去调模型', async () => {
  const noService = createInsight({ getLlm: () => null })
  assert.equal(noService.available().reason, '当前 profile 没有可用的模型服务')
  await assert.rejects(noService.interpret({ name: 'x', queries: [], data: {}, errors: [], params: {}, kpis: [], ranAt: null, htmlExcerpt: '' }), /没有可用的模型服务/)
  const noModel = createInsight({ getLlm: () => fakeLlm([]) })
  assert.equal(noModel.available().reason, '没有可用的模型，请先在 DSH 里选择模型')
  // 取服务时抛错也只算「没有」（服务在卸载/重载的瞬间可能取不到）
  const throwing = createInsight({ getLlm: () => { throw new Error('boom') } })
  assert.deepEqual(throwing.available(), { available: false, reason: '当前 profile 没有可用的模型服务' })
})

// ── vibeboard-insight 动作 ────────────────────────────────────────────────

test('vibeboard-insight：面板刚查过的那份数据直接用，不查库；提示词里的数据、参数、时间都对得上', async () => {
  const ws = await workspace()
  try {
    const { readFile, writeFile, mkdir } = await import('node:fs/promises')
    await mkdir(join(ws.dir, 'pages'), { recursive: true })
    const path = join(ws.dir, 'pages', 'index.html')
    await writeFile(path, PAGE, 'utf8')
    assert.equal((await readFile(path, 'utf8')).includes('销售看板'), true)
    const ds = fakeDatasource(DATA.orders.rows)
    const calls = []
    const service = createVibeboardService({
      getDatasource: () => ds,
      dshHome: ws.dir,
      getLlm: () => fakeLlm([...textChunks('## 概览\n\n华东卖得最好。'), { type: 'finish', reason: { kind: 'stop' } }], calls),
      getDefaultSelection: () => ({ provider: 'p', model: 'm' }),
    })
    const published = await dispatch(service, { action: 'vibeboard-save', path, name: '销售看板', dataset: { name: '订单', queries: [{ key: 'orders', sql: 'select * from orders' }] }, sessionId: 's1' }, { cwdOf: () => ws.dir })
    const id = published.vibeboard.id

    // 面板打开看板：查一次库
    const opened = await dispatch(service, { action: 'vibeboard-open', id })
    assert.equal(ds.calls.length, 1)
    assert.equal(calls.length, 0, '打开看板不调模型')

    const insight = await dispatch(service, { action: 'vibeboard-insight', id })
    assert.equal(ds.calls.length, 1, '解读复用面板刚查过的数据，不查库')
    assert.equal(calls.length, 1)
    assert.equal(insight.text, '## 概览\n\n华东卖得最好。')
    assert.equal(insight.model, 'p/m')
    assert.equal(insight.ranAt, opened.ranAt, '数据时间和面板上显示的一致')
    const prompt = calls[0].messages[0].content[0].text
    assert.match(prompt, /看板：销售看板\n取数脚本：订单\n取数时间：/)
    assert.match(prompt, /### orders\nSQL：select \* from orders\n列：city、amount\n行数：2\n样例行（JSON 行）：\n\{"city":"北京","amount":120\}\n\{"city":"上海","amount":80\}/)
    assert.match(prompt, /近 30 天订单/, '页面文字也带给模型（没有脚本时的唯一依据，有脚本时作为补充）')
    assert.deepEqual(insight.params, {})

    // 缩略图记录里的 KPI 是上一次拍照时的读数，不参与解读：先存一份「过期」的
    await dispatch(service, { action: 'vibeboard-preview', id, hash: 'stale', themeMode: 'light', charts: [], kpis: [{ label: '过期指标', value: '1' }] })
    const withKpis = await dispatch(service, {
      action: 'vibeboard-insight',
      id,
      // 面板带来的读数属于不可信输入：空的、不是对象的丢掉，太长的裁短，数字照原样给模型
      kpis: [{ label: '总单量', value: 200 }, { label: '', value: '' }, null, { label: 'x'.repeat(100), value: { a: 1 } }],
    })
    const kpiPrompt = calls.at(-1).messages[0].content[0].text
    assert.equal(kpiPrompt.includes('- 总单量：200'), true, '面板此刻的 KPI 读数带给模型')
    assert.equal(kpiPrompt.includes('- ' + 'x'.repeat(39) + '…：\n'), true, '标签裁到 40 字（含省略号）；对象取值读不出，只留名字')
    assert.equal(kpiPrompt.includes('过期指标'), false, '缩略图记录里的读数不参与解读')
    assert.equal(withKpis.text, '## 概览\n\n华东卖得最好。')

    // 再解读一次（这次不带读数）：仍然不查库
    await dispatch(service, { action: 'vibeboard-insight', id })
    assert.equal(ds.calls.length, 1)
    assert.equal(calls.length, 3)
    assert.equal(calls.at(-1).messages[0].content[0].text.includes('页面上展示的指标'), false, '页面没画 KPI 卡片（或不回话）时没有指标一节，照常解读')

    // 总览里报告「AI 解读」可用
    const overview = await dispatch(service, { action: 'overview' })
    assert.deepEqual(overview.dependency.llm, { available: true, reason: '', model: 'p/m' })
  } finally {
    await ws.cleanup()
  }
})

test('vibeboard-insight：这个脚本还没查过就补跑一次并进缓存；带参数取值时按取值取数', async () => {
  const ws = await workspace()
  try {
    const { writeFile, mkdir } = await import('node:fs/promises')
    await mkdir(join(ws.dir, 'pages'), { recursive: true })
    const path = join(ws.dir, 'pages', 'index.html')
    await writeFile(path, PAGE, 'utf8')
    const ds = fakeDatasource(DATA.orders.rows)
    const calls = []
    const service = createVibeboardService({
      getDatasource: () => ds,
      dshHome: ws.dir,
      getLlm: () => fakeLlm([...textChunks('好'), { type: 'finish', reason: { kind: 'stop' } }], calls),
      getDefaultSelection: () => ({ provider: 'p', model: 'm' }),
    })
    const published = await dispatch(service, { action: 'vibeboard-save', path, dataset: { name: '订单', params: [{ name: 'city', type: 'text', label: '城市', default: '北京' }], queries: [{ key: 'orders', sql: 'select * from orders where city = {{city}}' }] }, sessionId: 's1' }, { cwdOf: () => ws.dir })
    const id = published.vibeboard.id

    const insight = await dispatch(service, { action: 'vibeboard-insight', id, params: { city: '上海' } })
    assert.equal(ds.calls.length, 1, '缓存是空的：补跑一次')
    assert.equal(calls.length, 1)
    assert.deepEqual(insight.params, { city: '上海' })
    assert.match(calls[0].messages[0].content[0].text, /参数取值：city=上海/)
    assert.equal(service.datasetCache.size, 1, '补跑的结果进缓存：面板随后打开直接用')
    const opened = await dispatch(service, { action: 'vibeboard-open', id, params: { city: '上海' } })
    assert.equal(ds.calls.length, 1, '打开看板复用解读刚取回的数据')
    assert.equal(opened.ranAt, insight.ranAt)
  } finally {
    await ws.cleanup()
  }
})

test('vibeboard-insight：没有模型时说出原因，并且不去查库；没有数据源时提示装插件；看板不存在报错', async () => {
  const ws = await workspace()
  try {
    const { writeFile, mkdir } = await import('node:fs/promises')
    await mkdir(join(ws.dir, 'pages'), { recursive: true })
    const path = join(ws.dir, 'pages', 'index.html')
    await writeFile(path, PAGE, 'utf8')
    const ds = fakeDatasource(DATA.orders.rows)
    // 没有模型服务
    const noLlm = createVibeboardService({ getDatasource: () => ds, dshHome: ws.dir, getLlm: () => null })
    const published = await dispatch(noLlm, { action: 'vibeboard-save', path, dataset: { name: '订单', queries: [{ key: 'orders', sql: 'select * from orders' }] }, sessionId: 's1' }, { cwdOf: () => ws.dir })
    await assert.rejects(dispatch(noLlm, { action: 'vibeboard-insight', id: published.vibeboard.id }), /当前 profile 没有可用的模型服务/)
    assert.equal(ds.calls.length, 0, '没有模型就不该白查一次库')
    assert.deepEqual((await dispatch(noLlm, { action: 'overview' })).dependency.llm, { available: false, reason: '当前 profile 没有可用的模型服务' })

    // 有模型服务但选不出模型
    const noModel = createVibeboardService({ getDatasource: () => ds, dshHome: ws.dir, getLlm: () => fakeLlm([]) })
    await assert.rejects(dispatch(noModel, { action: 'vibeboard-insight', id: published.vibeboard.id }), /没有可用的模型，请先在 DSH 里选择模型/)
    assert.equal(ds.calls.length, 0)

    // 没有数据源插件：补跑取数时给出依赖提示，模型不会被调用
    const calls = []
    const noDs = createVibeboardService({ getDatasource: () => null, dshHome: ws.dir, getLlm: () => fakeLlm([], calls), getDefaultSelection: () => ({ provider: 'p', model: 'm' }) })
    await assert.rejects(dispatch(noDs, { action: 'vibeboard-insight', id: published.vibeboard.id }), /dsh-datasource/)
    assert.equal(calls.length, 0)

    // 看板不存在
    await assert.rejects(dispatch(noDs, { action: 'vibeboard-insight', id: 'nope' }), /看板不存在/)
  } finally {
    await ws.cleanup()
  }
})

test('vibeboard-insight：取数出错的看板照样能解读，错误原因进提示词；没有脚本的静态页按页面文字解读', async () => {
  const ws = await workspace()
  try {
    const { writeFile, mkdir } = await import('node:fs/promises')
    await mkdir(join(ws.dir, 'pages'), { recursive: true })
    const path = join(ws.dir, 'pages', 'index.html')
    await writeFile(path, PAGE, 'utf8')
    const ds = fakeDatasource([])
    ds.query = async () => { throw new Error('relation "orders" does not exist') }
    const calls = []
    const llm = () => fakeLlm([...textChunks('这条查询报错了。'), { type: 'finish', reason: { kind: 'stop' } }], calls)
    const service = createVibeboardService({ getDatasource: () => ds, dshHome: ws.dir, getLlm: llm, getDefaultSelection: () => ({ provider: 'p', model: 'm' }) })
    const published = await dispatch(service, { action: 'vibeboard-save', path, dataset: { name: '订单', queries: [{ key: 'orders', sql: 'select * from orders' }] }, sessionId: 's1' }, { cwdOf: () => ws.dir })
    const insight = await dispatch(service, { action: 'vibeboard-insight', id: published.vibeboard.id })
    assert.equal(insight.text, '这条查询报错了。')
    assert.match(calls[0].messages[0].content[0].text, /查询出错：relation "orders" does not exist/)
    assert.equal(service.datasetCache.size, 0, '出错的结果不进缓存')

    // 没有脚本的静态页：不碰数据源，只按页面文字解读
    const staticCalls = []
    const dsCallsBefore = ds.calls.length
    const staticPath = join(ws.dir, 'pages', 'static.html')
    await writeFile(staticPath, '<!doctype html><html><head><title>静态报表</title></head><body><p>本季度毛利率 38%</p></body></html>', 'utf8')
    const service2 = createVibeboardService({ getDatasource: () => ds, dshHome: ws.dir, getLlm: () => fakeLlm([...textChunks('一张静态报表。'), { type: 'finish', reason: { kind: 'stop' } }], staticCalls), getDefaultSelection: () => ({ provider: 'p', model: 'm' }) })
    const publishedStatic = await dispatch(service2, { action: 'vibeboard-save', path: staticPath }, { cwdOf: () => ws.dir })
    const insight2 = await dispatch(service2, { action: 'vibeboard-insight', id: publishedStatic.vibeboard.id })
    assert.equal(insight2.text, '一张静态报表。')
    assert.equal(ds.calls.length, dsCallsBefore, '静态页不碰数据源')
    assert.match(staticCalls[0].messages[0].content[0].text, /这张看板没有绑定取数脚本。页面文字（节选）：\n静态报表 本季度毛利率 38%/)
    assert.equal(insight2.ranAt, null)
  } finally {
    await ws.cleanup()
  }
})
