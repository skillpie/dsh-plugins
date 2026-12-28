/**
 * 斜杠菜单与插件面板共用的宿主动作契约:plugin-installed / plugin-install / plugin-update。
 * 用桩插件管理器与桩站点详情直接跑 dispatch，不连网。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { dispatch } from '../lib/skillhub/index.js'

const detail = (overrides = {}) => ({
  id: 'p1',
  name: 'dsh-demo',
  spec: '@scope/dsh-demo',
  version: '1.1.0',
  ...overrides,
})

test('plugin-installed 只返回已安装 bundle，并带版本与 updatable 标记', async () => {
  const bundles = [
    {
      name: 'dsh-a',
      installed: true,
      version: '1.2.0',
      enabled: true,
      updatable: true,
      removable: true,
      official: false,
      description: 'desc',
      installTarget: { spec: 'dsh-a@1.2.0' },
      meta: { title: { zh: '甲', en: 'A' }, description: { en: 'Desc' }, icon: 'https://example.test/icon.png' },
    },
    { name: 'dsh-b', installed: true, version: null, updatable: 'yes' },
    { name: 'dsh-c', installed: false, version: '9.9.9', updatable: true },
    { installed: true, version: '1.0.0' },
    null,
  ]
  const result = await dispatch({ getPluginManager: () => ({ listBundles: async () => bundles }) }, { action: 'plugin-installed' })
  assert.equal(result.ok, true)
  assert.equal(result.plugins.length, 2)
  assert.deepEqual(result.plugins[0], {
    name: 'dsh-a',
    spec: 'dsh-a@1.2.0',
    version: '1.2.0',
    enabled: true,
    updatable: true,
    removable: true,
    official: false,
    description: 'desc',
    meta: { title: { zh: '甲', en: 'A' }, description: { en: 'Desc' }, icon: 'https://example.test/icon.png' },
  })
  assert.deepEqual(result.plugins[1], {
    name: 'dsh-b',
    spec: 'dsh-b',
    version: '',
    enabled: false,
    updatable: false,
    removable: false,
    official: false,
    description: '',
    meta: { title: '', description: '', icon: '' },
  })
})

test('plugin-installed 在无插件管理器时报 PLUGIN_MANAGER_UNAVAILABLE', async () => {
  await assert.rejects(
    () => dispatch({ getPluginManager: () => undefined }, { action: 'plugin-installed' }),
    (error) => error.code === 'PLUGIN_MANAGER_UNAVAILABLE',
  )
  await assert.rejects(
    () => dispatch({ getPluginManager: () => ({}) }, { action: 'plugin-installed' }),
    (error) => error.code === 'PLUGIN_MANAGER_UNAVAILABLE',
  )
})

test('plugin-install 已安装时不重复安装，未安装时用详情里的 spec 安装', async () => {
  const market = { pluginDetail: async () => detail() }
  let installCalls = 0
  const already = await dispatch({
    market,
    getPluginManager: () => ({
      listBundles: async () => [{ name: 'dsh-demo', installed: true, version: '1.0.0', enabled: true }],
      installBundle: async () => { installCalls += 1; throw new Error('should not install') },
    }),
  }, { action: 'plugin-install', id: 'p1' })
  assert.equal(already.ok, true)
  assert.equal(already.result.application, 'applied')
  assert.equal(already.result.alreadyInstalled, true)
  assert.equal(already.result.version, '1.0.0')
  assert.equal(installCalls, 0)

  const calls = []
  const installed = await dispatch({
    market,
    getPluginManager: () => ({
      listBundles: async () => [],
      installBundle: async (spec, options) => {
        calls.push({ spec, options })
        return { changed: true, application: 'applied', stage: 'install', target: spec, bundle: 'dsh-demo', version: '1.1.0', enabled: true }
      },
    }),
  }, { action: 'plugin-install', id: 'p1' })
  assert.deepEqual(calls, [{ spec: '@scope/dsh-demo', options: { enabled: true } }])
  assert.equal(installed.result.application, 'applied')
  assert.equal(installed.result.version, '1.1.0')
  assert.equal(installed.result.enabled, true)
})

test('plugin-update 校验管理器、站点版本、已安装与 updatable', async () => {
  await assert.rejects(
    () => dispatch({ getPluginManager: () => undefined, market: { pluginDetail: async () => detail() } }, { action: 'plugin-update', id: 'p1' }),
    (error) => error.code === 'PLUGIN_MANAGER_UNAVAILABLE',
  )
  await assert.rejects(
    () => dispatch({ getPluginManager: () => ({ listBundles: async () => [] }), market: { pluginDetail: async () => detail() } }, { action: 'plugin-update', id: 'p1' }),
    (error) => error.code === 'PLUGIN_MANAGER_UNAVAILABLE',
  )
  await assert.rejects(
    () => dispatch({ getPluginManager: () => ({ listBundles: async () => [], updateBundle: async () => ({}) }), market: { pluginDetail: async () => detail({ version: '' }) } }, { action: 'plugin-update', id: 'p1' }),
    (error) => error.code === 'BAD_REQUEST' && /版本/.test(error.message),
  )
  await assert.rejects(
    () => dispatch({ getPluginManager: () => ({ listBundles: async () => [], updateBundle: async () => ({}) }), market: { pluginDetail: async () => detail() } }, { action: 'plugin-update', id: 'p1' }),
    (error) => error.code === 'BAD_REQUEST' && /尚未安装/.test(error.message),
  )
  await assert.rejects(
    () => dispatch({
      getPluginManager: () => ({ listBundles: async () => [{ name: 'dsh-demo', installed: true, version: '1.0.0', updatable: false }], updateBundle: async () => ({}) }),
      market: { pluginDetail: async () => detail() },
    }, { action: 'plugin-update', id: 'p1' }),
    (error) => error.code === 'PLUGIN_NOT_UPDATABLE',
  )
})

test('plugin-update 更新到站点版本并把 PluginUpdateResult 归一化给客户端', async () => {
  const updateCalls = []
  const manager = {
    listBundles: async () => [{ name: 'dsh-demo', installed: true, version: '1.0.0', enabled: true, updatable: true }],
    updateBundle: async (...args) => {
      updateCalls.push(args)
      return {
        from: '1.0.0',
        to: '1.1.0',
        step: 'install',
        result: { changed: true, application: 'applied', stage: 'install', target: 'dsh-demo', version: '1.1.0', enabled: true },
      }
    },
  }
  const result = await dispatch({ getPluginManager: () => manager, market: { pluginDetail: async () => detail() } }, { action: 'plugin-update', id: 'p1' })
  assert.deepEqual(updateCalls, [['dsh-demo', '1.1.0']], '用已安装 bundle 名与站点版本更新')
  assert.deepEqual(result.result, {
    changed: true,
    application: 'applied',
    stage: 'install',
    target: 'dsh-demo',
    bundle: 'dsh-demo',
    version: '1.1.0',
    enabled: true,
    from: '1.0.0',
    to: '1.1.0',
    step: 'install',
  })
})

test('plugin-update 失败保留旧版本并透出 diagnostic，restart-required 视为成功', async () => {
  const market = { pluginDetail: async () => detail() }
  const base = { listBundles: async () => [{ name: 'dsh-demo', installed: true, version: '1.0.0', enabled: true, updatable: true }] }
  const failed = await dispatch({
    market,
    getPluginManager: () => ({
      ...base,
      updateBundle: async () => ({
        from: '1.0.0',
        to: '1.1.0',
        step: 'check',
        result: { changed: false, application: 'failed', stage: 'install', target: 'dsh-demo', error: { code: 'INSTALL_FAILED', diagnostic: 'peer conflict' } },
      }),
    }),
  }, { action: 'plugin-update', id: 'p1' })
  assert.equal(failed.ok, true)
  assert.equal(failed.result.application, 'failed')
  assert.deepEqual(failed.result.error, { code: 'INSTALL_FAILED', message: 'peer conflict' })
  assert.equal(failed.result.version, '1.0.0')
  assert.equal(failed.result.bundle, 'dsh-demo')

  const restarted = await dispatch({
    market,
    getPluginManager: () => ({
      ...base,
      updateBundle: async () => ({
        from: '1.0.0',
        to: '1.1.0',
        step: 'install',
        result: { changed: true, application: 'restart-required', stage: 'install', target: 'dsh-demo', restartReason: 'core-changed' },
      }),
    }),
  }, { action: 'plugin-update', id: 'p1' })
  assert.equal(restarted.result.application, 'restart-required')
  assert.equal(restarted.result.version, '1.1.0')
  assert.equal(restarted.result.restartReason, 'core-changed')
})
