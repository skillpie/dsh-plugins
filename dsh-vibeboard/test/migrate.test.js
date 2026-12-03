/**
 * 改名迁移的冒烟测试：改名前的数据目录要无损搬到 `<DSH home>/dsh-vibeboard`。
 *
 * 两代旧名：dsh-datascreen（记录 screens.json / 键 screens）→ dsh-dashboard（记录 dashboards.json / 键 dashboards）→ dsh-vibeboard。
 * - 直接前任优先；跳级（datascreen 直接到 vibeboard）也能搬
 * - 整目录搬家；记录文件、示例页与记录里的路径改成新名字，旧列表键不再带下去
 * - 新目录已存在就不动旧目录；没有旧目录就什么都不做、也不建新目录
 * - 记录文件损坏时只搬目录，不改内容
 */

import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { migrateLegacyHome } from '../lib/index.js'

const OLDEST = 'dsh-datascreen'
const PREVIOUS = 'dsh-dashboard'
const TARGET = 'dsh-vibeboard'

async function freshHome(t) {
  const home = await mkdtemp(join(tmpdir(), 'dsh-home-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  return home
}

/** 直接前任 dsh-dashboard 的数据目录：记录 dashboards.json / 键 dashboards，示例页 dashboard-demo.html。 */
async function writePreviousStore(home, dashboards) {
  const legacy = join(home, PREVIOUS)
  await mkdir(join(legacy, 'examples'), { recursive: true })
  await writeFile(join(legacy, 'examples', 'dashboard-demo.html'), '<html><body>demo</body></html>', 'utf8')
  await writeFile(
    join(legacy, 'dashboards.json'),
    JSON.stringify({ version: 1, dashboards, datasets: [{ id: 'ds1', name: '示例取数脚本', connectionId: 'c-demo', queries: [] }] }, null, 2) + '\n',
  )
  return legacy
}

const missing = (path) => assert.rejects(stat(path), { code: 'ENOENT' })

test('改名迁移：直接前任 dsh-dashboard 整体搬家，记录文件、示例页和路径都换成新名字', async (t) => {
  const home = await freshHome(t)
  const legacy = join(home, PREVIOUS)
  await writePreviousStore(home, [
    { id: 's-demo', name: '示例看板', htmlPath: join(legacy, 'examples', 'dashboard-demo.html'), datasetId: 'ds1', refreshSeconds: 0 },
    { id: 's-mine', name: '我的看板', htmlPath: '/work/pages/mine.html', datasetId: null, refreshSeconds: 30 },
    { id: 's-pages', name: '放在数据目录里', htmlPath: join(legacy, 'pages', 'a.html'), datasetId: null, refreshSeconds: 0 },
    { id: 's-stale', name: '路径还指着更早的目录', htmlPath: join(home, OLDEST, 'pages', 'b.html'), datasetId: null, refreshSeconds: 0 },
  ])
  await writeFile(
    join(legacy, 'previews.json'),
    JSON.stringify({ version: 1, previews: { 's-demo': { light: { at: '2026-12-03T00:00:00.000Z', hash: 'abc', charts: [], kpis: [] } } } }),
  )
  const target = join(home, TARGET)

  assert.equal(await migrateLegacyHome(target), true)

  await missing(legacy)
  assert.deepEqual((await readdir(target)).sort(), ['examples', 'previews.json', 'vibeboards.json'])
  const document = JSON.parse(await readFile(join(target, 'vibeboards.json'), 'utf8'))
  assert.equal(document.version, 1)
  assert.equal(document.dashboards, undefined, '旧列表键不再带下去')
  assert.equal(document.screens, undefined)
  assert.deepEqual(
    document.vibeboards.map((item) => [item.id, item.name, item.htmlPath, item.datasetId, item.refreshSeconds]),
    [
      ['s-demo', '示例看板', join(target, 'examples', 'vibeboard-demo.html'), 'ds1', 0],
      ['s-mine', '我的看板', '/work/pages/mine.html', null, 30],
      ['s-pages', '放在数据目录里', join(target, 'pages', 'a.html'), null, 0],
      ['s-stale', '路径还指着更早的目录', join(target, 'pages', 'b.html'), null, 0],
    ],
  )
  assert.deepEqual(document.datasets.map((item) => item.id), ['ds1'])
  assert.ok((await readFile(join(target, 'examples', 'vibeboard-demo.html'), 'utf8')).includes('demo'))
  await missing(join(target, 'examples', 'dashboard-demo.html'))
  assert.equal((await stat(join(target, 'vibeboards.json'))).mode & 0o777, 0o600, '记录文件只给属主读写')
  assert.ok(JSON.parse(await readFile(join(target, 'previews.json'), 'utf8')).previews['s-demo'], '缩略图跟着搬过来')

  // 再调一次：目录已经是新的，什么都不做
  assert.equal(await migrateLegacyHome(target), false)
  assert.deepEqual(
    JSON.parse(await readFile(join(target, 'vibeboards.json'), 'utf8')).vibeboards.map((item) => item.id),
    ['s-demo', 's-mine', 's-pages', 's-stale'],
  )
})

test('改名迁移：跳级升级（dsh-datascreen 直接到 dsh-vibeboard）同样能搬', async (t) => {
  const home = await freshHome(t)
  const legacy = join(home, OLDEST)
  await mkdir(join(legacy, 'examples'), { recursive: true })
  await writeFile(join(legacy, 'examples', 'datascreen-demo.html'), '<html><body>old demo</body></html>', 'utf8')
  await writeFile(
    join(legacy, 'screens.json'),
    JSON.stringify({
      version: 1,
      screens: [{ id: 's-demo', name: '示例大屏', htmlPath: join(legacy, 'examples', 'datascreen-demo.html'), datasetId: null, refreshSeconds: 0 }],
      datasets: [],
    }),
  )
  const target = join(home, TARGET)

  assert.equal(await migrateLegacyHome(target), true)

  await missing(legacy)
  const document = JSON.parse(await readFile(join(target, 'vibeboards.json'), 'utf8'))
  assert.deepEqual(document.vibeboards, [
    { id: 's-demo', name: '示例看板', htmlPath: join(target, 'examples', 'vibeboard-demo.html'), datasetId: null, refreshSeconds: 0 },
  ])
  assert.equal((await readFile(join(target, 'examples', 'vibeboard-demo.html'), 'utf8')), '<html><body>old demo</body></html>')
})

test('改名迁移：两代旧目录都在时搬直接前任，更早的那份不动', async (t) => {
  const home = await freshHome(t)
  const oldest = join(home, OLDEST)
  await mkdir(oldest, { recursive: true })
  await writeFile(join(oldest, 'screens.json'), JSON.stringify({ version: 1, screens: [{ id: 's-old', name: '更早的', htmlPath: '/work/old.html' }], datasets: [] }))
  const legacy = await writePreviousStore(home, [{ id: 's-new', name: '直接前任的', htmlPath: '/work/new.html', datasetId: null, refreshSeconds: 0 }])
  const target = join(home, TARGET)

  assert.equal(await migrateLegacyHome(target), true)

  await missing(legacy)
  assert.ok((await stat(oldest)).isDirectory(), '更早的旧目录原样保留')
  const document = JSON.parse(await readFile(join(target, 'vibeboards.json'), 'utf8'))
  assert.deepEqual(document.vibeboards.map((item) => item.id), ['s-new'])
})

test('改名迁移：直接前任的记录文件已是更新的名字、示例页文件不在时，只改路径', async (t) => {
  const home = await freshHome(t)
  const legacy = join(home, PREVIOUS)
  await mkdir(legacy, { recursive: true })
  await writeFile(
    join(legacy, 'vibeboards.json'),
    JSON.stringify({
      version: 1,
      vibeboards: [{ id: 's-demo', name: '示例看板', htmlPath: join(legacy, 'examples', 'dashboard-demo.html'), datasetId: null, refreshSeconds: 0 }],
      datasets: [],
    }),
  )
  const target = join(home, TARGET)

  assert.equal(await migrateLegacyHome(target), true)

  const document = JSON.parse(await readFile(join(target, 'vibeboards.json'), 'utf8'))
  assert.deepEqual(document.vibeboards, [{ id: 's-demo', name: '示例看板', htmlPath: join(target, 'examples', 'vibeboard-demo.html'), datasetId: null, refreshSeconds: 0 }])
  assert.deepEqual((await readdir(target)).sort(), ['vibeboards.json'])
})

test('改名迁移：新目录已经存在就不动旧目录；没有旧目录就什么都不建', async (t) => {
  const home = await freshHome(t)
  const legacy = await writePreviousStore(home, [])
  const target = join(home, TARGET)
  await mkdir(target)

  assert.equal(await migrateLegacyHome(target), false)
  assert.ok((await stat(legacy)).isDirectory(), '旧目录原样保留')
  assert.deepEqual(await readdir(target), [], '新目录不被写入')

  const other = join(await freshHome(t), TARGET)
  assert.equal(await migrateLegacyHome(other), false)
  await missing(other)
})

test('改名迁移：记录文件损坏时只搬目录，不改内容', async (t) => {
  const home = await freshHome(t)
  const legacy = join(home, PREVIOUS)
  await mkdir(legacy, { recursive: true })
  await writeFile(join(legacy, 'dashboards.json'), '{ not json')
  const target = join(home, TARGET)

  assert.equal(await migrateLegacyHome(target), true)
  assert.equal(await readFile(join(target, 'dashboards.json'), 'utf8'), '{ not json')
  await missing(legacy)
})
