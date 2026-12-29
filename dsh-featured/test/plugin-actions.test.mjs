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

test('self-update-check 从 npm 读取最新版本并与本插件已装版本比较', async () => {
  const fetchCalls = []
  const manager = {
    listBundles: async () => [{ name: 'dsh-featured', installed: true, version: '0.3.16', enabled: true, updatable: true }],
  }
  const fetchStub = async (url, options) => {
    fetchCalls.push({ url, options })
    return { ok: true, json: async () => ({ version: '0.3.17' }) }
  }
  const newer = await dispatch({ getPluginManager: () => manager, fetch: fetchStub }, { action: 'self-update-check' })
  assert.deepEqual(newer, { ok: true, currentVersion: '0.3.16', latestVersion: '0.3.17', hasUpdate: true, updatable: true })
  assert.equal(fetchCalls.length, 1)
  assert.equal(fetchCalls[0].url, 'https://registry.npmjs.org/dsh-featured/latest')
  assert.equal(fetchCalls[0].options.headers.accept, 'application/json')

  const same = await dispatch({
    getPluginManager: () => manager,
    fetch: async () => ({ ok: true, json: async () => ({ version: '0.3.16' }) }),
  }, { action: 'self-update-check' })
  assert.equal(same.hasUpdate, false)

  const prerelease = await dispatch({
    getPluginManager: () => manager,
    fetch: async () => ({ ok: true, json: async () => ({ version: '0.3.17-beta.1' }) }),
  }, { action: 'self-update-check' })
  assert.equal(prerelease.hasUpdate, true)

  const linked = await dispatch({
    getPluginManager: () => ({ listBundles: async () => [{ name: 'dsh-featured', installed: true, version: '0.3.16', updatable: false }] }),
    fetch: async () => ({ ok: true, json: async () => ({ version: '9.9.9' }) }),
  }, { action: 'self-update-check' })
  assert.equal(linked.updatable, false)
})

test('self-update-check 校验管理器、安装状态与 npm 失败', async () => {
  await assert.rejects(
    () => dispatch({ getPluginManager: () => undefined }, { action: 'self-update-check' }),
    (error) => error.code === 'PLUGIN_MANAGER_UNAVAILABLE',
  )
  await assert.rejects(
    () => dispatch({
      getPluginManager: () => ({ listBundles: async () => [{ name: 'other-plugin', installed: true, version: '1.0.0', updatable: true }] }),
      fetch: async () => ({ ok: true, json: async () => ({ version: '1.0.0' }) }),
    }, { action: 'self-update-check' }),
    (error) => error.code === 'BAD_REQUEST',
  )
  await assert.rejects(
    () => dispatch({
      getPluginManager: () => ({ listBundles: async () => [{ name: 'dsh-featured', installed: true, version: '0.3.16', updatable: true }] }),
      fetch: async () => ({ ok: false, status: 503, json: async () => ({}) }),
    }, { action: 'self-update-check' }),
    (error) => error.code === 'NPM_UNAVAILABLE',
  )
  await assert.rejects(
    () => dispatch({
      getPluginManager: () => ({ listBundles: async () => [{ name: 'dsh-featured', installed: true, version: '0.3.16', updatable: true }] }),
      fetch: async () => ({ ok: true, json: async () => ({ version: 'not-semver' }) }),
    }, { action: 'self-update-check' }),
    (error) => error.code === 'NPM_UNAVAILABLE',
  )
})

test('self-update 从 npm 最新版本更新本插件并归一化结果', async () => {
  const updateCalls = []
  const manager = {
    listBundles: async () => [{ name: 'dsh-featured', installed: true, version: '0.3.16', enabled: true, updatable: true }],
    updateBundle: async (...args) => {
      updateCalls.push(args)
      return {
        from: '0.3.16',
        to: '0.3.17',
        step: 'install',
        result: { changed: true, application: 'applied', stage: 'install', target: 'dsh-featured@0.3.17', bundle: 'dsh-featured', version: '0.3.17', enabled: true },
      }
    },
  }
  const result = await dispatch({
    getPluginManager: () => manager,
    fetch: async () => ({ ok: true, json: async () => ({ version: '0.3.17' }) }),
  }, { action: 'self-update' })
  assert.deepEqual(updateCalls, [['dsh-featured', '0.3.17', { registry: 'https://registry.npmjs.org' }]])
  assert.deepEqual(result.result, {
    changed: true,
    application: 'applied',
    stage: 'install',
    target: 'dsh-featured@0.3.17',
    bundle: 'dsh-featured',
    version: '0.3.17',
    enabled: true,
    from: '0.3.16',
    to: '0.3.17',
    step: 'install',
  })
})

test('self-update 已是最新时不调用更新，失败结果保留旧版本', async () => {
  let calls = 0
  const base = {
    listBundles: async () => [{ name: 'dsh-featured', installed: true, version: '0.3.17', enabled: true, updatable: true }],
    updateBundle: async () => { calls += 1; return {} },
  }
  const latest = await dispatch({
    getPluginManager: () => base,
    fetch: async () => ({ ok: true, json: async () => ({ version: '0.3.17' }) }),
  }, { action: 'self-update' })
  assert.equal(calls, 0)
  assert.equal(latest.result.alreadyLatest, true)
  assert.equal(latest.result.changed, false)
  assert.equal(latest.result.application, 'applied')
  assert.equal(latest.result.version, '0.3.17')

  const failed = await dispatch({
    getPluginManager: () => ({
      listBundles: async () => [{ name: 'dsh-featured', installed: true, version: '0.3.16', enabled: true, updatable: true }],
      updateBundle: async () => ({
        from: '0.3.16',
        to: '0.3.17',
        step: 'check',
        result: { changed: false, application: 'failed', stage: 'install', target: 'dsh-featured', error: { code: 'INSTALL_FAILED', message: 'network down' } },
      }),
    }),
    fetch: async () => ({ ok: true, json: async () => ({ version: '0.3.17' }) }),
  }, { action: 'self-update' })
  assert.equal(failed.result.application, 'failed')
  assert.equal(failed.result.version, '0.3.16')
  assert.deepEqual(failed.result.error, { code: 'INSTALL_FAILED', message: 'network down' })
})

test('self-update 校验 updatable 与 npm 失败', async () => {
  let updateCalled = false
  await assert.rejects(
    () => dispatch({
      getPluginManager: () => ({
        listBundles: async () => [{ name: 'dsh-featured', installed: true, version: '0.3.16', updatable: false }],
        updateBundle: async () => { updateCalled = true; return {} },
      }),
      fetch: async () => ({ ok: true, json: async () => ({ version: '0.3.17' }) }),
    }, { action: 'self-update' }),
    (error) => error.code === 'PLUGIN_NOT_UPDATABLE',
  )
  await assert.rejects(
    () => dispatch({
      getPluginManager: () => ({
        listBundles: async () => [{ name: 'dsh-featured', installed: true, version: '0.3.16', updatable: true }],
        updateBundle: async () => { updateCalled = true; return {} },
      }),
      fetch: async () => { throw new Error('offline') },
    }, { action: 'self-update' }),
    (error) => error.code === 'NPM_UNAVAILABLE',
  )
  assert.equal(updateCalled, false)
})

test('DSH 0.4 的 update 字段：registry 可在线更新，git 不走 npm 更新', async () => {
  const bundles = [
    { name: 'dsh-reg', installed: true, version: '1.0.0', update: 'registry' },
    { name: 'dsh-git', installed: true, version: '1.0.0', update: 'git' },
    { name: 'dsh-legacy', installed: true, version: '1.0.0', updatable: true },
    { name: 'dsh-no', installed: true, version: '1.0.0', updatable: false },
  ]
  const listed = await dispatch({ getPluginManager: () => ({ listBundles: async () => bundles }) }, { action: 'plugin-installed' })
  assert.deepEqual(listed.plugins.map((plugin) => [plugin.name, plugin.updatable]), [
    ['dsh-reg', true],
    ['dsh-git', false],
    ['dsh-legacy', true],
    ['dsh-no', false],
  ])

  const fetchNewer = async () => ({ ok: true, json: async () => ({ version: '1.1.0' }) })
  const registryCheck = await dispatch({
    getPluginManager: () => ({ listBundles: async () => [{ name: 'dsh-featured', installed: true, version: '0.3.19', update: 'registry' }] }),
    fetch: fetchNewer,
  }, { action: 'self-update-check' })
  assert.equal(registryCheck.updatable, true)
  assert.equal(registryCheck.hasUpdate, true)

  const gitCheck = await dispatch({
    getPluginManager: () => ({ listBundles: async () => [{ name: 'dsh-featured', installed: true, version: '0.3.19', update: 'git' }] }),
    fetch: fetchNewer,
  }, { action: 'self-update-check' })
  assert.equal(gitCheck.updatable, false)

  const updateCalls = []
  const registryUpdate = await dispatch({
    getPluginManager: () => ({
      listBundles: async () => [{ name: 'dsh-featured', installed: true, version: '0.3.19', enabled: true, update: 'registry' }],
      updateBundle: async (...args) => {
        updateCalls.push(args)
        return { from: '0.3.19', to: '0.3.20', step: 'install', result: { changed: true, application: 'applied', stage: 'install', bundle: 'dsh-featured', version: '0.3.20', enabled: true } }
      },
    }),
    fetch: async () => ({ ok: true, json: async () => ({ version: '0.3.20' }) }),
  }, { action: 'self-update' })
  assert.deepEqual(updateCalls, [['dsh-featured', '0.3.20', { registry: 'https://registry.npmjs.org' }]])
  assert.equal(registryUpdate.result.version, '0.3.20')

  await assert.rejects(
    () => dispatch({
      getPluginManager: () => ({ listBundles: async () => [{ name: 'dsh-featured', installed: true, version: '0.3.19', update: 'git' }], updateBundle: async () => { updateCalls.push('git') } }),
      fetch: async () => ({ ok: true, json: async () => ({ version: '0.3.20' }) }),
    }, { action: 'self-update' }),
    (error) => error.code === 'PLUGIN_NOT_UPDATABLE',
  )
  assert.equal(updateCalls.length, 1)

  const pluginUpdates = []
  const market = { pluginDetail: async () => detail({ name: 'dsh-reg', spec: 'dsh-reg', version: '1.1.0' }) }
  const pluginUpdated = await dispatch({
    market,
    getPluginManager: () => ({
      listBundles: async () => [{ name: 'dsh-reg', installed: true, version: '1.0.0', update: 'registry', enabled: true }],
      updateBundle: async (...args) => {
        pluginUpdates.push(args)
        return { from: '1.0.0', to: '1.1.0', step: 'install', result: { changed: true, application: 'applied', stage: 'install', bundle: 'dsh-reg', version: '1.1.0', enabled: true } }
      },
    }),
  }, { action: 'plugin-update', id: 'p1' })
  assert.deepEqual(pluginUpdates, [['dsh-reg', '1.1.0']])
  assert.equal(pluginUpdated.result.version, '1.1.0')
})
