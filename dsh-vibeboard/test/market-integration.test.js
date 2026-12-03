// SkillPie 索引集成的宿主半冒烟：桩 ctx + 桩 pluginManager / pluginMarket / credentials，不依赖 DSH 进程。
// 来源：integrate-skillpie-index 技能的 assets/market-integration.test.mjs（五个场景原样保留，改成 node:test）。
import assert from 'node:assert/strict'
import test from 'node:test'
import { FEATURED_INDEX_URL, MARKET_BUNDLE, integrateMarketIndex } from '../lib/integrate-market.js'

const SCOPE = 'dsh-vibeboard'
const RECORD_KEY = `${SCOPE}/market-integration`
const apply = (ctx) => integrateMarketIndex(ctx, SCOPE)

function makeCtx({ bundlesEnabled = false, existingIndexes = [], flags = undefined, services = ['pluginManager', 'pluginMarket', 'credentials'] } = {}) {
  const effects = []
  const provided = new Map()
  const calls = { setBundleEnabled: [], setIndexes: [], modified: [] }
  let enabled = bundlesEnabled
  let indexes = [...existingIndexes]

  const pluginManager = {
    async listBundles() {
      return [{ name: MARKET_BUNDLE, enabled }]
    },
    async setBundleEnabled(bundle, on) {
      calls.setBundleEnabled.push([bundle, on])
      enabled = on
    },
  }
  const pluginMarket = {
    config: { indexes: { get: () => [...indexes] } },
    async setIndexes(urls) {
      if (new Set(urls).size !== urls.length) throw new Error('duplicate')
      calls.setIndexes.push([...urls])
      indexes = [...urls]
    },
  }
  const credentials = {
    async readRecord(key) {
      assert.equal(key, RECORD_KEY, '凭据键是 <scope>/<id> 两段，scope 不含 /')
      return flags ? { payload: flags } : undefined
    },
    async modifyRecord(key, fn) {
      assert.equal(key, RECORD_KEY)
      flags = fn(undefined).payload
      calls.modified.push({ ...flags })
    },
  }
  for (const service of services) provided.set(service, { pluginManager, pluginMarket, credentials }[service])

  const ctx = {
    effect(fn) {
      const dispose = fn() || (() => {})
      effects.push(dispose)
      return () => {}
    },
    get(name) {
      if (!provided.has(name)) throw new Error(`service not found: ${name}`)
      return provided.get(name)
    },
  }
  const disposeAll = () => effects.forEach((dispose) => dispose())
  return { ctx, calls, provided, getFlags: () => flags, disposeAll }
}

async function until(predicate, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (predicate()) return true
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  return false
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

test('索引集成：全新环境 → 启用官方自定义插件索引、追加 SkillPie 索引源、记下已集成', async (t) => {
  const env = makeCtx()
  t.after(env.disposeAll)
  apply(env.ctx)
  assert.ok(await until(() => env.calls.setBundleEnabled.length > 0), '应调用 setBundleEnabled')
  assert.deepEqual(env.calls.setBundleEnabled[0], [MARKET_BUNDLE, true])
  assert.ok(await until(() => env.calls.setIndexes.length > 0), '应调用 setIndexes')
  assert.deepEqual(env.calls.setIndexes[0], [FEATURED_INDEX_URL])
  assert.ok(await until(() => env.getFlags()?.bundle === true && env.getFlags()?.source === true), '应记录集成状态')
})

test('索引集成：索引源已存在 → 去重跳过，不重复添加', async (t) => {
  const env = makeCtx({ bundlesEnabled: true, existingIndexes: [FEATURED_INDEX_URL, 'https://example.com/index.json'] })
  t.after(env.disposeAll)
  apply(env.ctx)
  await sleep(200)
  assert.equal(env.calls.setIndexes.length, 0, '已存在时不得重复添加')
  assert.equal(env.calls.setBundleEnabled.length, 0, '已启用时不得重复切换')
})

test('索引集成：凭据里已有完成标记 → 什么都不做（用户手动移除的不被复活）', async (t) => {
  const env = makeCtx({ flags: { bundle: true, source: true } })
  t.after(env.disposeAll)
  apply(env.ctx)
  await sleep(200)
  assert.equal(env.calls.setBundleEnabled.length, 0)
  assert.equal(env.calls.setIndexes.length, 0)
})

test('索引集成：pluginMarket 未挂载 → 等挂载后再补加索引源', async (t) => {
  const env = makeCtx({ bundlesEnabled: true, services: ['pluginManager', 'credentials'] })
  t.after(env.disposeAll)
  apply(env.ctx)
  await sleep(200)
  assert.equal(env.calls.setIndexes.length, 0, 'market 未挂载时应等待')
  env.provided.set('pluginMarket', {
    config: { indexes: { get: () => [] } },
    async setIndexes(urls) {
      env.calls.setIndexes.push([...urls])
    },
  })
  assert.ok(await until(() => env.calls.setIndexes.length > 0), '挂载后应补加')
  assert.deepEqual(env.calls.setIndexes[0], [FEATURED_INDEX_URL])
})

test('索引集成：没有官方 bundle（旧运行时）→ 永久放弃，不报错', async (t) => {
  const calls = { setBundleEnabled: [] }
  const effects = []
  const ctx = {
    effect(fn) {
      effects.push(fn() || (() => {}))
      return () => {}
    },
    get(name) {
      if (name === 'pluginManager') {
        return {
          async listBundles() {
            return []
          },
          async setBundleEnabled(...args) {
            calls.setBundleEnabled.push(args)
          },
        }
      }
      if (name === 'credentials') {
        return { async readRecord() { return undefined }, async modifyRecord(_key, fn) { void fn } }
      }
      throw new Error(`missing ${name}`)
    },
  }
  t.after(() => effects.forEach((dispose) => dispose()))
  apply(ctx)
  await sleep(200)
  assert.equal(calls.setBundleEnabled.length, 0, '无 bundle 不得切换')
})
