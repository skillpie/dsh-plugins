import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import vm from 'node:vm'
import {
  ASSETS,
  MAX_DATASET_QUERIES,
  MAX_HTML_BYTES,
  REFRESH_INTERVALS,
  VibeboardStore,
  assertReadonlySql,
  buildRuntimeScripts,
  defaultVibeboardName,
  inspectHtml,
  inlineRelativeAssets,
  injectRuntime,
  lineOffsetsOf,
  normalizeHtmlPath,
  normalizeInterval,
  normalizeName,
  normalizeQueries,
  normalizePreview,
  prepareVibeboard,
  readHtmlFile,
  runDataset,
  vibeboardHome,
  vibeboardRuntime,
  pageLineOf,
} from '../lib/store.js'

const PAGE = '<!doctype html><html><head><meta charset="utf-8"><title>看板</title></head><body>hi</body></html>'

async function workspace() {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-vibeboard-'))
  return {
    dir,
    async cleanup() {
      await rm(dir, { recursive: true, force: true })
    },
  }
}

/** 运行时依赖的最小浏览器环境：`window` / `document.documentElement`。 */
function fakeBrowser() {
  const root = {
    style: {
      colorScheme: '',
      props: {},
      setProperty(key, value) {
        this.props[key] = value
      },
    },
    attrs: {},
    setAttribute(key, value) {
      this.attrs[key] = value
    },
  }
  const listeners = {}
  const posted = []
  const parent = { postMessage: (message) => posted.push(message) }
  const window = { parent, addEventListener: (type, listener) => (listeners[type] = listener) }
  return {
    window,
    root,
    posted,
    post: (message, source = parent) => listeners.message?.({ source, data: message }),
    emit: (type, event) => listeners[type]?.(event),
  }
}

/** 安装最小浏览器环境，返回卸载函数。 */
function installBrowser(fake) {
  const previous = { window: globalThis.window, document: globalThis.document }
  globalThis.window = fake.window
  globalThis.document = { documentElement: fake.root }
  return () => {
    globalThis.window = previous.window
    globalThis.document = previous.document
  }
}

function withBrowser(fake, fn) {
  const restore = installBrowser(fake)
  try {
    return fn()
  } finally {
    restore()
  }
}

test('normalizeHtmlPath 解析绝对路径、相对路径与 ~，拒绝非页面路径', async () => {
  const ws = await workspace()
  try {
    await mkdir(join(ws.dir, 'pages'))
    assert.equal(normalizeHtmlPath(join(ws.dir, 'pages', 'a.html')), join(ws.dir, 'pages', 'a.html'))
    assert.equal(normalizeHtmlPath('pages/a.htm', { cwd: ws.dir }), join(ws.dir, 'pages', 'a.htm'))
    assert.equal(normalizeHtmlPath(`file://${join(ws.dir, 'a.html')}`), join(ws.dir, 'a.html'))
    assert.equal(normalizeHtmlPath('~/x.html'), join(process.env.HOME ?? '', 'x.html'))
    assert.throws(() => normalizeHtmlPath('a.html'), /绝对路径|absolute path/)
    assert.throws(() => normalizeHtmlPath(''), /missing html path/)
    assert.throws(() => normalizeHtmlPath(join(ws.dir, 'a.svg')), /\.html \/ \.htm/)
  } finally {
    await ws.cleanup()
  }
})

test('normalizeName / normalizeInterval / defaultVibeboardName 的回退规则', () => {
  assert.equal(normalizeName('  销售\n看板  '), '销售 看板')
  assert.equal(normalizeName('', '回退'), '回退')
  assert.equal(normalizeName(undefined, ''), '未命名看板')
  assert.equal(normalizeName('x'.repeat(200)).length, 80)
  assert.equal(normalizeInterval(60), 60)
  assert.equal(normalizeInterval(45, 300), 300)
  assert.equal(normalizeInterval(undefined), 0)
  assert.deepEqual([...REFRESH_INTERVALS], [0, 30, 60, 300, 900, 1800, 3600])
  assert.equal(defaultVibeboardName('/srv/app/sales.html'), 'sales')
  assert.equal(defaultVibeboardName('/srv/app/vibeboard/index.html'), 'vibeboard')
})

test('normalizeQueries 接受数组、纯 SQL 与对象映射，并拒绝坏键名', () => {
  assert.deepEqual(normalizeQueries([{ key: 'a', sql: 'select 1' }]), [{ key: 'a', sql: 'select 1' }])
  assert.deepEqual(normalizeQueries(['select 1', ' select 2 ']), [
    { key: 'q1', sql: 'select 1' },
    { key: 'q2', sql: 'select 2' },
  ])
  assert.deepEqual(normalizeQueries({ total: 'select count(*) c' }), [{ key: 'total', sql: 'select count(*) c' }])
  assert.throws(() => normalizeQueries([]), /至少需要一条查询|at least one query/)
  assert.throws(() => normalizeQueries([{ key: '1bad', sql: 'select 1' }]), /invalid data key/)
  assert.throws(() => normalizeQueries([{ key: 'a-b', sql: 'select 1' }]), /invalid data key/)
  assert.throws(
    () => normalizeQueries([
      { key: 'a', sql: 'select 1' },
      { key: 'a', sql: 'select 2' },
    ]),
    /duplicate data key/,
  )
  assert.throws(() => normalizeQueries([{ key: 'a', sql: '   ' }]), /empty sql/)
  assert.throws(
    () => normalizeQueries(Array.from({ length: MAX_DATASET_QUERIES + 1 }, (_, index) => `select ${index}`)),
    /最多 20 条查询|at most 20 queries/,
  )
})

test('assertReadonlySql 只放行只读单条语句', () => {
  for (const sql of ['select 1', 'WITH x AS (SELECT 1) SELECT * FROM x', 'show tables', 'DESCRIBE t', 'explain select 1', 'PRAGMA table_info(t)']) {
    assert.doesNotThrow(() => assertReadonlySql(sql), sql)
  }
  for (const sql of [
    'update t set a = 1',
    'delete from t',
    "insert into t values (1); -- select",
    'select 1; drop table t',
    '/* select */ drop table t',
  ]) {
    assert.throws(() => assertReadonlySql(sql), /read-only|单条语句|one statement/, sql)
  }
})

test('VibeboardStore：看板按路径归并，字段沿用旧值，取数脚本被引用时不能删', async () => {
  const ws = await workspace()
  try {
    const store = new VibeboardStore({ dir: vibeboardHome(ws.dir) })
    const first = await store.saveVibeboard({ htmlPath: '/srv/a/index.html', refreshSeconds: 60 })
    assert.equal(first.name, 'a')
    assert.equal(first.datasetId, null)
    assert.equal(first.refreshSeconds, 60)
    assert.ok(first.publishedAt)

    const again = await store.saveVibeboard({ htmlPath: '/srv/a/index.html', name: '销售看板' })
    assert.equal(again.id, first.id)
    assert.equal(again.name, '销售看板')
    assert.equal(again.refreshSeconds, 60, '未传间隔时沿用旧值')
    assert.equal(again.createdAt, first.createdAt)
    assert.equal(store.listVibeboards().length, 1)

    const tuned = await store.saveVibeboard({ htmlPath: '/srv/a/index.html', refreshSeconds: 45 })
    assert.equal(tuned.name, '销售看板', '未传名称时沿用旧值')
    assert.equal(tuned.refreshSeconds, 60, '不合法的间隔回落为旧值')
    const manual = await store.saveVibeboard({ htmlPath: '/srv/a/index.html', refreshSeconds: 0 })
    assert.equal(manual.refreshSeconds, 0, '显式传 0 切回手动刷新')

    const dataset = await store.saveDataset({
      name: '脚本',
      connectionId: 'c1',
      queries: [{ key: 'k', sql: 'select 1' }],
      publishedFrom: { sessionId: 's1', cwd: '/srv/a' },
    })
    assert.equal(dataset.maxRows, 1000)
    assert.equal(dataset.publishedFrom.sessionId, 's1')
    const bound = await store.saveVibeboard({ id: first.id, htmlPath: '/srv/a/index.html', datasetId: dataset.id })
    assert.equal(bound.datasetId, dataset.id)
    assert.equal(bound.htmlPath, '/srv/a/index.html', '只改绑定不换页面')
    assert.equal(bound.name, '销售看板')
    const kept = await store.saveVibeboard({ htmlPath: '/srv/a/index.html', refreshSeconds: 30 })
    assert.equal(kept.datasetId, dataset.id, '未传 datasetId 时沿用旧绑定')
    assert.equal(kept.refreshSeconds, 30)
    await store.saveVibeboard({ htmlPath: '/srv/a/index.html', datasetId: '' })
    assert.equal(store.getVibeboard(first.id).datasetId, null, '空字符串解绑')
    await store.saveVibeboard({ htmlPath: '/srv/a/index.html', datasetId: dataset.id })
    await assert.rejects(store.saveVibeboard({ htmlPath: '/srv/b.html', datasetId: 'missing' }), /dataset not found/)

    await assert.rejects(store.removeDataset(dataset.id), (error) => {
      assert.match(error.message, /dataset is in use/)
      assert.deepEqual(error.usedBy, ['销售看板'])
      return true
    })
    await store.removeVibeboard(first.id)
    assert.equal(store.getVibeboard(first.id), null)
    await assert.rejects(store.removeVibeboard(first.id), /vibeboard not found/)
    await store.removeDataset(dataset.id)
    assert.equal(store.getDataset(dataset.id), null)

    // 持久化：新实例从磁盘读回同样的数据
    await store.saveDataset({ name: '留档', connectionId: 'c1', queries: ['select 1'] })
    const reopened = new VibeboardStore({ dir: vibeboardHome(ws.dir) })
    assert.deepEqual(await reopened.snapshot(), await store.snapshot())
    const raw = JSON.parse(await readFile(join(vibeboardHome(ws.dir), 'vibeboards.json'), 'utf8'))
    assert.equal(raw.version, 1)
  } finally {
    await ws.cleanup()
  }
})

test('runDataset 并行取数，单条失败进 errors，写语句被拦下', async () => {
  const calls = []
  const ds = {
    query: async (id, sql, options) => {
      calls.push({ id, sql, options })
      if (/boom/.test(sql)) throw new Error('database exploded')
      return { columns: ['n'], rows: [{ n: 1 }], truncated: sql.includes('many'), elapsedMs: 2 }
    },
  }
  const dataset = {
    id: 'd1',
    connectionId: 'c1',
    maxRows: 500,
    queries: [
      { key: 'ok', sql: 'select 1 n' },
      { key: 'many', sql: 'select many' },
      { key: 'bad', sql: 'select boom' },
      { key: 'write', sql: 'delete from t' },
    ],
  }
  const result = await runDataset(ds, dataset)
  assert.deepEqual(Object.keys(result.data).sort(), ['many', 'ok'])
  assert.equal(result.data.ok.rowCount, 1)
  assert.equal(result.data.many.truncated, true)
  assert.deepEqual(
    result.errors.map((item) => item.key).sort(),
    ['bad', 'write'],
  )
  assert.match(result.errors.find((item) => item.key === 'bad').error, /database exploded/)
  assert.ok(calls.every((call) => call.id === 'c1' && call.options.limit === 500 && call.options.source === 'vibeboard'))
  assert.ok(Number.isFinite(result.elapsedMs))
  assert.ok(Date.parse(result.ranAt))

  await assert.rejects(runDataset(null, dataset), /dsh-datasource/)
  await assert.rejects(runDataset(ds, { ...dataset, connectionId: '' }), /no connection/)
})

test('readHtmlFile / inspectHtml：错误带 code，标题与运行时使用情况可识别', async () => {
  const ws = await workspace()
  try {
    await assert.rejects(readHtmlFile(join(ws.dir, 'missing.html')), (error) => error.code === 'ENOENT')
    await assert.rejects(readHtmlFile(ws.dir), (error) => error.code === 'NOT_FILE')
    const big = join(ws.dir, 'big.html')
    await writeFile(big, Buffer.alloc(MAX_HTML_BYTES + 1, 0x20))
    await assert.rejects(readHtmlFile(big), (error) => error.code === 'TOO_LARGE')

    const page = join(ws.dir, 'page.html')
    await writeFile(page, PAGE)
    assert.equal(await readHtmlFile(page), PAGE)
    assert.deepEqual(inspectHtml(PAGE), { title: '看板', usesRuntime: false, usesTokens: false, charset: true })
    assert.equal(inspectHtml('<style>body{background:var( --dsw-alias-bg-base )}</style>').usesTokens, true)
    // 用了主题 token 的页面才兜底跟随主题的底色；写死颜色的静态页面保持白底
    assert.ok(!injectRuntime(PAGE, {}).includes('data-dsh-vibeboard="base"'))
    const themed = injectRuntime('<html><head><meta charset="utf-8"></head><body style="color:var(--dsw-alias-label-primary)"></body></html>', {})
    assert.ok(themed.includes('data-dsh-vibeboard="base"'))
    assert.ok(themed.indexOf('data-dsh-vibeboard="runtime"') < themed.indexOf('data-dsh-vibeboard="base"'), '底色样式排在运行时之后')
    assert.equal(inspectHtml('<html><body><script>DSH_VIBEBOARD.onData(function(){})</script></body></html>').usesRuntime, true)
    assert.equal(
      inspectHtml('<html><body><script>DSH_SCREEN.onData(function(){})</script></body></html>').usesRuntime,
      inspectHtml('<html><body><script>DSH_DASHBOARD.onData(function(){})</script></body></html>').usesRuntime,
      true,
      '两代改名前的全局名同样算接入运行时',
    )
  } finally {
    await ws.cleanup()
  }
})

test('vibeboardRuntime：注册即回调，只听父窗口消息，主题写到 <html>', (t) => {
  const fake = fakeBrowser()
  // 监听器在触发时才读取 window / document，所以整个用例期间都保持安装
  t.after(installBrowser(fake))
  vibeboardRuntime({
    data: { sales: { rows: [1, 2] } },
    theme: { '--dsw-alias-bg-base': '#111', bogus: 'x' },
    themeMode: 'dark',
    assets: ASSETS,
  })
  const api = fake.window.DSH_VIBEBOARD
  assert.equal(fake.window.DSH_DASHBOARD, api, '改名前的全局名留作别名，老页面照常能跑')
  assert.equal(fake.window.DSH_SCREEN, api, '更早的全局名也留作别名')
  assert.equal(api.version, 1)
  assert.equal(api.themeMode, 'dark')
  assert.equal(api.data.sales.rows.length, 2)
  assert.equal(api.meta.vibeboardId, undefined)

  const seen = []
  api.onData((data, state) => seen.push(['data', data, state.errors]))
  assert.equal(seen.length, 1, '注册时立即回调')
  const off = api.onData(() => seen.push(['extra']))
  assert.equal(seen.length, 2)

  const themes = []
  api.onTheme((theme, mode) => themes.push([theme['--x'], mode]))
  assert.deepEqual(themes, [[undefined, 'dark']])

  fake.post({ type: 'dsh-vibeboard:data', data: { other: { rows: [] } }, errors: [{ key: 'sales', error: 'x' }], ranAt: 'T1', elapsedMs: 7 })
  assert.deepEqual(Object.keys(api.data), ['other'])
  assert.deepEqual(api.errors, [{ key: 'sales', error: 'x' }])
  assert.equal(api.ranAt, 'T1')
  assert.equal(api.elapsedMs, 7)
  assert.equal(seen.length, 4)

  fake.post({ type: 'dsh-vibeboard:data', data: { hacked: {} } }, {})
  assert.equal(api.data.hacked, undefined, '非父窗口来源的消息被忽略')

  fake.post({ type: 'dsh-vibeboard:theme', theme: { '--x': 'y' }, themeMode: 'light' })
  assert.equal(api.themeMode, 'light')
  assert.equal(api.theme['--x'], 'y')
  assert.equal(fake.root.attrs['data-dsh-theme'], 'light')
  assert.equal(fake.root.style.colorScheme, 'light')
  assert.deepEqual(themes[themes.length - 1], ['y', 'light'])
  assert.deepEqual(fake.root.style.props, { '--dsw-alias-bg-base': '#111', '--x': 'y' })

  assert.deepEqual(fake.posted, [{ source: 'dsh-vibeboard', type: 'dsh-vibeboard:ready' }])
  off()
  fake.post({ type: 'dsh-vibeboard:data' })
  assert.equal(seen.length, 5, '取消后只剩第一个监听器在回调')

  assert.equal(api.format.number(1234.567), '1,234.57')
  assert.equal(api.format.number('x'), '-')
  assert.equal(api.format.percent(0.256), '25.6%')
  assert.equal(api.format.assets, undefined)
})

test('vibeboardRuntime：页面脚本报错转报给宿主面板，同一条 2 秒内不重复', (t) => {
  const fake = fakeBrowser()
  t.after(installBrowser(fake))
  vibeboardRuntime({ data: {}, theme: {}, themeMode: 'light', assets: ASSETS })
  assert.deepEqual(fake.posted, [{ source: 'dsh-vibeboard', type: 'dsh-vibeboard:ready' }], '没出错就不报')

  // 语法错误：浏览器派发的 error 事件没有 error 对象，只有消息与行列
  fake.emit('error', { message: 'Unexpected token )', lineno: 315, colno: 90 })
  assert.deepEqual(fake.posted.at(-1), { source: 'dsh-vibeboard', type: 'dsh-vibeboard:error', message: 'Unexpected token )', name: '', line: 315, column: 90 })

  // 未处理的 Promise 拒绝
  fake.emit('unhandledrejection', { reason: new TypeError('fetch failed') })
  assert.equal(fake.posted.at(-1).message, 'fetch failed')
  assert.equal(fake.posted.at(-1).name, 'TypeError')
  assert.equal(fake.posted.at(-1).line, 0)

  // 同一条报错 2 秒内只报一次；换一条照常上报；超长消息截断
  const count = fake.posted.length
  fake.emit('unhandledrejection', { reason: new Error('fetch failed') })
  fake.emit('error', { message: 'fetch failed' })
  assert.equal(fake.posted.length, count, '重复报错不刷屏')
  fake.emit('unhandledrejection', { reason: 'plain reason' })
  assert.equal(fake.posted.at(-1).message, 'plain reason')
  assert.equal(fake.posted.at(-1).name, '')
  fake.emit('error', { message: 'x'.repeat(600) })
  assert.equal(fake.posted.length, count + 2)
  assert.equal(fake.posted.at(-1).message.length, 500)

  // 空事件忽略；没有可通知的父窗口也不能抛错
  fake.emit('error', undefined)
  assert.equal(fake.posted.length, count + 2)
  fake.window.parent.postMessage = () => {
    throw new Error('no parent')
  }
  assert.doesNotThrow(() => fake.emit('error', { message: 'later' }))
})

test('buildRuntimeScripts 序列化后仍是合法脚本，且数据里的 </script> 不会提前闭合', async () => {
  const ws = await workspace()
  try {
    const page = join(ws.dir, 'page.html')
    await writeFile(page, PAGE)
    const injected = injectRuntime(PAGE, {
      data: { t: { rows: [{ html: '</script><script>alert(1)</script>' }] } },
      theme: {},
      themeMode: 'dark',
      assets: ASSETS,
    })
    assert.ok(injected.indexOf('<script data-dsh-vibeboard="init">') < injected.indexOf('<title>'))
    assert.ok(!injected.includes('</script><script>alert(1)'))
    assert.equal((injected.match(/<script/g) ?? []).length, 2)

    const scripts = buildRuntimeScripts({
      data: { t: { rows: [{ html: '</script>' }] } },
      theme: { '--a': 'b' },
      themeMode: 'light',
    })
    const fake = fakeBrowser()
    withBrowser(fake, () => {
      for (const [, source] of scripts.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) {
        vm.runInNewContext(
          source,
          { window: fake.window, document: { documentElement: fake.root }, console, Intl },
          { filename: 'dsh-vibeboard-runtime.js' },
        )
      }
    })
    const api = fake.window.DSH_VIBEBOARD
    assert.equal(api.data.t.rows[0].html, '</script>')
    assert.equal(api.theme['--a'], 'b')
    assert.equal(fake.root.style.props['--a'], 'b')
    assert.equal(fake.root.attrs['data-dsh-theme'], 'light')
  } finally {
    await ws.cleanup()
  }
})

test('injectRuntime 没有 <head> 时也能注入并补上 charset', () => {
  const minimal = '<html><body>ok</body></html>'
  const injected = injectRuntime(minimal, { data: {}, theme: {}, themeMode: 'light' })
  assert.ok(injected.startsWith('<html><head><meta charset="utf-8"><script data-dsh-vibeboard="init">'))
  assert.ok(injected.endsWith('<body>ok</body></html>'))
  const bare = injectRuntime('<p>no html tag</p>', { data: {}, theme: {}, themeMode: 'light' })
  assert.ok(bare.indexOf('<p>no html tag</p>') > 0)
})

test('inlineRelativeAssets 只内联同目录树内的相对 js / css', async () => {
  const ws = await workspace()
  try {
    await mkdir(join(ws.dir, 'site', 'assets'), { recursive: true })
    await mkdir(join(ws.dir, 'outside'), { recursive: true })
    await writeFile(join(ws.dir, 'site', 'assets', 'app.js'), 'var a = "</script>"; console.log(1)')
    await writeFile(join(ws.dir, 'site', 'assets', 'style.css'), 'body{color:red}')
    await writeFile(join(ws.dir, 'outside', 'secret.js'), 'var s = 1')
    const page = join(ws.dir, 'site', 'index.html')
    await writeFile(
      page,
      [
        '<!doctype html><html><head>',
        '<link rel="stylesheet" href="./assets/style.css">',
        '<link rel="stylesheet" href="https://cdn.example.com/x.css">',
        '<script src="./assets/app.js"></script>',
        '<script type="module" src="./assets/app.js"></script>',
        '<script src="../outside/secret.js"></script>',
        '<script src="/abs/app.js"></script>',
        '<script src="./assets/missing.js"></script>',
        '<script>inline()</script>',
        '</head><body></body></html>',
      ].join('\n'),
    )
    const { html, inlined } = await inlineRelativeAssets(await readFile(page, 'utf8'), page)
    assert.deepEqual(inlined.sort(), ['./assets/app.js', './assets/style.css'])
    assert.ok(html.includes('<style data-dsh-vibeboard-inlined="./assets/style.css">body{color:red}</style>'))
    assert.ok(html.includes('var a = "<\\/script>"; console.log(1)'))
    assert.ok(!html.includes('var s = 1'))
    assert.ok(html.includes('<script type="module" src="./assets/app.js"></script>'))
    assert.ok(html.includes('<script src="/abs/app.js"></script>'))
    assert.ok(html.includes('<script>inline()</script>'))
    assert.equal((html.match(/<script/g) ?? []).length, 6)
  } finally {
    await ws.cleanup()
  }
})

test('prepareVibeboard：静态页面不带数据，绑定取数脚本后带数据，页面变化会改 hash', async () => {
  const ws = await workspace()
  try {
    const page = join(ws.dir, 'page.html')
    await writeFile(page, PAGE)
    const vibeboard = { id: 's1', name: '看板', htmlPath: page }
    const dataset = { id: 'd1', name: '脚本', connectionId: 'c1', maxRows: 10, queries: [{ key: 'k', sql: 'select 1' }] }
    const ds = { query: async () => ({ columns: ['n'], rows: [{ n: 1 }], elapsedMs: 1 }) }

    const statik = await prepareVibeboard({ vibeboard, dataset: null, ds: null })
    assert.equal(statik.data && Object.keys(statik.data).length, 0)
    assert.deepEqual(statik.errors, [])
    assert.equal(statik.html.title, '看板')
    assert.equal(statik.html.usesRuntime, false)
    assert.ok(statik.srcdoc.includes('<script data-dsh-vibeboard="runtime">'))
    assert.ok(statik.srcdoc.endsWith('hi</body></html>'))
    assert.ok(!statik.srcdoc.includes('<meta charset="utf-8"><meta charset'), '已有 charset 时不重复补')

    const live = await prepareVibeboard({ vibeboard, dataset, ds, theme: { '--dsw-alias-bg-base': '#fff' }, themeMode: 'dark' })
    assert.equal(live.data.k.rows[0].n, 1)
    assert.ok(live.srcdoc.includes('"--dsw-alias-bg-base":"#fff"'))
    assert.ok(live.srcdoc.includes('"themeMode":"dark"'))

    const idle = await prepareVibeboard({ vibeboard, dataset, ds, run: false })
    assert.equal(idle.data && Object.keys(idle.data).length, 0)
    assert.equal(idle.ranAt, null)

    const missing = await prepareVibeboard({ vibeboard, dataset, ds: null })
    assert.equal(missing.errors.length, 1)
    assert.match(missing.errors[0].error, /dsh-datasource/)

    await writeFile(page, PAGE.replace('hi', 'hello'))
    const changed = await prepareVibeboard({ vibeboard, dataset: null, ds: null })
    assert.notEqual(changed.html.hash, statik.html.hash)
    assert.equal(changed.html.size, Buffer.byteLength(PAGE.replace('hi', 'hello')))
  } finally {
    await ws.cleanup()
  }
})

test('lineOffsetsOf / pageLineOf：把 iframe 文档行号换算回页面文件行号', () => {
  const srcdoc = [
    '<!doctype html>',
    '<html><head><script data-dsh-vibeboard="init">{}</script><script data-dsh-vibeboard="runtime">',
    'line a;',
    'line b;</script><meta charset="utf-8">',
    '<style data-dsh-vibeboard-inlined="a.css">',
    '.x{color:red}</style>',
    '</head>',
    '<body><script>',
    'var a = 1;',
    '</script></body></html>',
  ].join('\n')
  const table = lineOffsetsOf(srcdoc)
  // 没有换行的注入段（init）不计；运行时段从第 2 行起占 2 行，内联样式从第 5 行起占 1 行
  assert.deepEqual(table, [
    { before: 2, lines: 2 },
    { before: 5, lines: 1 },
  ])
  // 对应的页面文件：1 doctype、2 <html><head><meta>、3 <link>、4 </head>、5 <body><script>、6 var a = 1;
  assert.equal(pageLineOf(table, 1), 1)
  assert.equal(pageLineOf(table, 2), 2, '与注入段同一行、排在它前面的页面内容不算偏移')
  assert.equal(pageLineOf(table, 3), 0, '落在注入段里的行不是页面文件的行')
  assert.equal(pageLineOf(table, 4), 2)
  assert.equal(pageLineOf(table, 6), 3)
  assert.equal(pageLineOf(table, 7), 4)
  assert.equal(pageLineOf(table, 9), 6, '页面脚本第 9 行 = 页面文件第 6 行')
  assert.equal(pageLineOf(table, 0), 0)
  assert.equal(pageLineOf(table, undefined), 0)
  assert.equal(pageLineOf(null, 9), 9, '没有位置表就按原行号')
  assert.deepEqual(lineOffsetsOf('<p>没有注入段</p>'), [])
  assert.deepEqual(lineOffsetsOf(''), [])

  // 真正注入出来的文档：运行时占的行数要被认出来
  const payload = { data: {}, meta: {}, errors: [], ranAt: null, elapsedMs: 0, theme: {}, themeMode: 'light', assets: ASSETS }
  const injected = lineOffsetsOf(injectRuntime('<!doctype html>\n<html><head>\n<script>var a = 1;</script>\n</head></html>', payload))
  assert.equal(injected.length, 1)
  assert.equal(injected[0].before, 2)
  assert.ok(injected[0].lines > 10, '运行时脚本本身有一百多行')
  assert.equal(pageLineOf(injected, 2 + injected[0].lines + 1), 3, '紧跟着运行时的那一行就是页面文件的第 3 行')
})

test('normalizePreview：只收 PNG 小图与短文字，裁掉越界与坏数据', () => {
  const png = (size) => 'data:image/png;base64,' + 'A'.repeat(size)
  const preview = normalizePreview({
    themeMode: 'dark',
    hash: 'h'.repeat(100),
    charts: [
      { w: 523, h: 260, image: png(1200) },
      { w: 10, h: 260, image: png(10) }, // 太小：隐藏中的图
      { w: 300, h: 200, image: 'data:text/html;base64,AAAA' }, // 不是 PNG
      { w: 300, h: 200, image: 'https://evil/x.png' },
      { w: 300, h: 200 },
      { w: 300, h: 200, image: png(300_001) }, // 单图超限
    ],
    kpis: [{ label: '  订单   合计 ', value: 'x'.repeat(80) }, { label: '', value: '' }, { value: 42 }],
    at: '2000-01-01T00:00:00.000Z',
  })
  assert.equal(preview.themeMode, 'dark')
  assert.equal(preview.hash.length, 80, 'hash 裁到 80 字')
  assert.equal(preview.charts.length, 1)
  assert.equal(preview.charts[0].w, 523)
  assert.equal(preview.kpis.length, 2)
  assert.equal(preview.kpis[0].label, '订单 合计')
  assert.equal(preview.kpis[0].value.length, 40)
  assert.equal(preview.kpis[1].value, '42')
  assert.notEqual(preview.at, '2000-01-01T00:00:00.000Z', 'at 由服务端盖时间戳')
  assert.equal(normalizePreview({ themeMode: 'neon' }).themeMode, 'light')
  // 累计体积上限：第二张图放不下就丢
  const size = 300_000 - 'data:image/png;base64,'.length
  const bulk = normalizePreview({
    charts: [
      { w: 100, h: 100, image: png(size) },
      { w: 100, h: 100, image: png(size + 1) },
      { w: 100, h: 100, image: png(size) },
      { w: 100, h: 100, image: png(100) },
    ],
  })
  assert.equal(bulk.charts.length, 2, '单图上限含前缀；两张之后累计到 600K，第三张放不下')
  assert.equal(normalizePreview(null).charts.length, 0)
})

test('VibeboardStore：缩略图按看板、按主题各存一份，删看板连带删', async () => {
  const ws = await workspace()
  try {
    const dir = vibeboardHome(ws.dir)
    const store = new VibeboardStore({ dir })
    const vibeboard = await store.saveVibeboard({ htmlPath: '/srv/a/index.html' })
    assert.deepEqual(store.previewMeta(vibeboard.id), {})
    await assert.rejects(store.savePreview('nope', { charts: [] }), /vibeboard not found/)
    await assert.rejects(store.savePreview(vibeboard.id, { kpis: [], charts: [], themeMode: 'dark' }), /empty preview/)

    const saved = await store.savePreview(vibeboard.id, {
      themeMode: 'dark',
      hash: 'abc',
      charts: [{ w: 400, h: 200, image: 'data:image/png;base64,AAAA' }],
      kpis: [{ label: '订单', value: '12' }],
    })
    assert.equal(saved.themeMode, 'dark')
    assert.deepEqual(Object.keys(store.previewMeta(vibeboard.id)), ['dark'])
    assert.equal(store.previewMeta(vibeboard.id).dark.hash, 'abc')
    assert.equal(store.getPreview(vibeboard.id, 'dark').charts.length, 1)
    assert.equal(store.getPreview(vibeboard.id, 'light'), null, '浅色还没拍')
    await store.savePreview(vibeboard.id, { themeMode: 'light', hash: 'abc', kpis: [{ label: '订单', value: '12' }] })
    assert.deepEqual(Object.keys(store.previewMeta(vibeboard.id)).sort(), ['dark', 'light'])
    const persisted = JSON.parse(await readFile(join(dir, 'previews.json'), 'utf8'))
    assert.equal(persisted.version, 1)
    assert.ok(persisted.previews[vibeboard.id].light.at, '落盘到 previews.json，不进 vibeboards.json')

    // 重新打开（模拟宿主重启）：从磁盘恢复；被删掉的看板残留一并清掉
    const reopened = new VibeboardStore({ dir })
    await reopened.previewsReady()
    assert.equal(reopened.getPreview(vibeboard.id, 'dark').kpis[0].label, '订单')
    await reopened.removeVibeboard(vibeboard.id)
    assert.equal(reopened.getPreview(vibeboard.id, 'dark'), null)
    assert.deepEqual(JSON.parse(await readFile(join(dir, 'previews.json'), 'utf8')).previews, {})
    assert.equal(JSON.parse(await readFile(join(dir, 'vibeboards.json'), 'utf8')).vibeboards.length, 0)
  } finally {
    await ws.cleanup()
  }
})

test('vibeboardRuntime：收到拍照请求才采集图表小图与 KPI 文字，坏实例与超预算的图跳过', (t) => {
  const fake = fakeBrowser()
  const nodes = [
    { rect: { width: 523, height: 260 }, instance: { getDataURL: () => 'data:image/png;base64,' + 'B'.repeat(500) } },
    { rect: { width: 0, height: 0 }, instance: { getDataURL: () => 'data:image/png;base64,CCCC' } }, // 隐藏中
    { rect: { width: 300, height: 200 }, instance: { getDataURL: () => { throw new Error('canvas tainted') } } },
    { rect: { width: 300, height: 200 }, instance: { getDataURL: () => 'data:image/jpeg;base64,DDDD' } }, // 不是 PNG
    { rect: { width: 300, height: 200 } }, // 没有 echarts 实例
    { rect: { width: 300, height: 200 }, instance: { getDataURL: () => 'data:image/png;base64,' + 'E'.repeat(700_000) } }, // 超预算
  ]
  for (const node of nodes) node.getBoundingClientRect = () => node.rect
  const kpis = [
    { parts: ['订单 合计', '593'] },
    { parts: ['', '216'] },
  ]
  const kpiNodes = kpis.map((kpi) => ({
    querySelector: (selector) => ({ textContent: selector.includes('label') ? kpi.parts[0] : kpi.parts[1] }),
  }))
  const previous = { echarts: fake.window.echarts, qsa: globalThis.document?.querySelectorAll }
  t.after(() => {
    if (previous.qsa) globalThis.document.querySelectorAll = previous.qsa
  })
  t.after(installBrowser(fake))
  fake.window.echarts = {
    getInstanceByDom: (node) => node.instance || null,
  }
  globalThis.document.querySelectorAll = (selector) => (selector === '[_echarts_instance_]' ? nodes : kpiNodes)
  vibeboardRuntime({ data: {}, theme: {}, themeMode: 'light', assets: ASSETS })
  assert.deepEqual(fake.posted, [{ source: 'dsh-vibeboard', type: 'dsh-vibeboard:ready' }], '没人要就不拍')

  fake.post({ source: 'dsh-vibeboard', type: 'dsh-vibeboard:preview' })
  const message = fake.posted.at(-1)
  assert.equal(message.type, 'dsh-vibeboard:preview')
  assert.equal(message.themeMode, 'light')
  assert.deepEqual(message.charts, [{ w: 523, h: 260, image: 'data:image/png;base64,' + 'B'.repeat(500) }])
  assert.deepEqual(message.kpis, [{ label: '订单 合计', value: '593' }, { label: '', value: '216' }])

  // 页面把 API 弄坏也不能连累宿主
  globalThis.document.querySelectorAll = () => {
    throw new Error('blocked')
  }
  const count = fake.posted.length
  fake.post({ source: 'dsh-vibeboard', type: 'dsh-vibeboard:preview' })
  assert.equal(fake.posted.length, count + 1)
  assert.deepEqual(fake.posted.at(-1).charts, [])
})
