/**
 * 助手工具 × 真实的 dsh-tools。
 *
 * 工具是靠 `@deepseek-ai/dsh-tools` 的 defineTool 注册进对话的。schema 里只要有一个节点不合法
 * （比如少写 type），defineTool 就抛错，而旧实现是一整组一起注册——一个坏，全部工具都不出现，
 * 对话里就「没有 vibeboard_publish 这个工具」，且除了 console.warn 之外没有任何提示。
 * 这组用例用真实包把这条路走一遍，替身桩测不出这类问题。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineTool } from '@deepseek-ai/dsh-tools'
import plugin, { API_ROUTE, buildToolDefinitions, createVibeboardService, dispatch } from '../lib/index.js'

const TOOL_NAMES = ['vibeboard_dataset_run', 'vibeboard_dataset_save', 'vibeboard_list', 'vibeboard_publish', 'vibeboard_remove', 'vibeboard_share']

/** JSON schema 的每个节点都要能自报类型：属性值、items、oneOf 分支都算节点。 */
function assertTypedSchema(node, path = '$') {
  if (node === null || typeof node !== 'object' || Array.isArray(node)) return
  const typed = typeof node.type === 'string' || Array.isArray(node.oneOf) || node.const !== undefined
  assert.ok(typed, `schema 节点没有类型（defineTool 会拒绝整组工具）：${path} = ${JSON.stringify(node)}`)
  if (node.properties !== undefined && node.properties !== null && typeof node.properties === 'object') {
    for (const [key, child] of Object.entries(node.properties)) assertTypedSchema(child, `${path}.properties.${key}`)
  }
  if (node.items !== undefined && node.items !== null && typeof node.items === 'object' && !Array.isArray(node.items)) {
    assertTypedSchema(node.items, `${path}.items`)
  }
  for (const branch of Array.isArray(node.oneOf) ? node.oneOf : []) assertTypedSchema(branch, `${path}.oneOf`)
}

async function workspace() {
  const dir = await mkdtemp(join(tmpdir(), 'vibeboard-tools-'))
  return { dir, cleanup: () => rm(dir, { recursive: true, force: true }) }
}

/** 与 plugin.test.js 同形的上下文替身，只带工具注册需要的部分。 */
function createContext(services) {
  const routes = new Map()
  const registeredTools = []
  const cleanups = []
  const child = {
    effect(fn) {
      const dispose = fn()
      if (typeof dispose === 'function') cleanups.push(dispose)
      return dispose
    },
    webServer: {
      register(route) {
        routes.set(`${route.kind} ${route.path}`, route)
        return () => routes.delete(`${route.kind} ${route.path}`)
      },
    },
    tools: {
      register(definition) {
        registeredTools.push(definition)
        return () => {}
      },
    },
    skills: { register() { return () => {} } },
  }
  const ctx = {
    get: () => undefined,
    effect: (fn) => child.effect(fn),
    inject(names, callback) {
      if (names.every((name) => Object.hasOwn(services, name))) callback(child)
    },
    dispose() {
      for (const run of cleanups.reverse()) run()
    },
  }
  return { ctx, routes, registeredTools }
}

async function waitFor(condition, timeoutMs = 4000) {
  const until = Date.now() + timeoutMs
  while (!condition()) {
    if (Date.now() > until) throw new Error('timed out waiting for condition')
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

test('每个工具都能过真实 dsh-tools 的 defineTool，schema 每个节点都带类型', () => {
  const definitions = buildToolDefinitions(createVibeboardService({ dshHome: tmpdir() }))
  assert.deepEqual(definitions.map((definition) => definition.name).sort(), TOOL_NAMES)
  for (const definition of definitions) {
    const tool = defineTool(definition)
    assert.equal(tool.name, definition.name)
    assertTypedSchema(tool.parameters, `${definition.name}.parameters`)
    assertTypedSchema(tool.output.schema, `${definition.name}.output.schema`)
    assert.equal(typeof tool.output.render, 'function')
  }
})

test('经 defineTool 注册后的工具可调用：参数先过校验，再进插件逻辑', async (t) => {
  const ws = await workspace()
  t.after(ws.cleanup)
  const service = createVibeboardService({ dshHome: ws.dir })
  const tool = defineTool(buildToolDefinitions(service).find((definition) => definition.name === 'vibeboard_list'))

  const out = await tool.execute({}, undefined)
  // defineTool 包装后的 execute 直接返回结构化输出
  assert.match(out.summary, /还没有发布任何看板/)
  assert.deepEqual(out.vibeboards, [])

  // 类型不对的参数在进插件之前就被拦下（id 必须是字符串）
  const remove = defineTool(buildToolDefinitions(service).find((definition) => definition.name === 'vibeboard_remove'))
  await assert.rejects(remove.execute({ id: 12345 }, undefined))
})

test('插件激活后 6 个工具全部注册，overview.tools 报告 registered', async (t) => {
  const ws = await workspace()
  const harness = createContext({ webServer: {}, tools: {}, skills: {}, dshHomePath: ws.dir })
  plugin.apply(harness.ctx)
  t.after(() => harness.ctx.dispose())
  t.after(ws.cleanup)
  await waitFor(() => harness.registeredTools.length === TOOL_NAMES.length)
  assert.deepEqual(harness.registeredTools.map((tool) => tool.name).sort(), TOOL_NAMES)

  const route = harness.routes.get(`exact ${API_ROUTE}`)
  const server = createServer((req, res) => {
    try {
      route.handler(req, res)
    } catch (error) {
      res.writeHead(500).end(String(error))
    }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const response = await fetch(`http://127.0.0.1:${server.address().port}${API_ROUTE}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'overview' }),
  })
  const overview = await response.json()
  assert.equal(overview.ok, true)
  assert.deepEqual({ ...overview.tools, names: overview.tools.names.slice().sort() }, { state: 'registered', names: TOOL_NAMES, errors: [], reason: '' })
})

/** 把 lib 拷到一个没有任何 node_modules 的目录里跑：dsh-tools 解析不到，工具走「不可用」分支。 */
async function runDetached(t) {
  const ws = await workspace()
  t.after(ws.cleanup)
  await cp(new URL('../lib', import.meta.url), join(ws.dir, 'lib'), { recursive: true })
  const probe = join(ws.dir, 'probe.mjs')
  await writeFile(
    probe,
    [
      "import plugin from './lib/index.js'",
      'const registered = []',
      'const cleanups = []',
      'const child = {',
      '  effect(fn) { const dispose = fn(); if (typeof dispose === \'function\') cleanups.push(dispose) },',
      "  webServer: { register() { return () => {} } },",
      "  tools: { register(definition) { registered.push(definition); return () => {} } },",
      "  skills: { register() { return () => {} } },",
      '}',
      'const ctx = { get: () => undefined, effect: (fn) => child.effect(fn), inject(names, callback) { if (names.every((name) => name in child)) callback(child) } }',
      'plugin.apply(ctx)',
      'await new Promise((resolve) => setTimeout(resolve, 800))',
      "console.log('REGISTERED ' + registered.length)",
      'process.exit(0)',
    ].join('\n'),
  )
  const child = spawn(process.execPath, ['--input-type=module', '-e', "process.argv.splice(1, 0, 'probe'); await import('./probe.mjs')"], {
    cwd: ws.dir,
    env: { PATH: process.env.PATH },
  })
  let stdout = ''
  let stderr = ''
  child.stdout.on('data', (chunk) => (stdout += chunk))
  child.stderr.on('data', (chunk) => (stderr += chunk))
  const code = await new Promise((resolve) => child.on('close', resolve))
  return { code, stdout, stderr }
}

test('解析不到 @deepseek-ai/dsh-tools 的宿主上：不注册任何工具，并告警说明原因（不再静默）', async (t) => {
  const { code, stdout, stderr } = await runDetached(t)
  assert.equal(code, 0, stderr)
  assert.match(stdout, /REGISTERED 0/)
  assert.match(stderr, /dsh-ai\/dsh-tools|dsh-tools/, '告警里点名是 dsh-tools 解析不到')
})
