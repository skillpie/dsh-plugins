/**
 * 预置示例图：首次加载时写文件 + 收录；重复加载幂等；用户改过的名称不覆盖；被删的文件 / 记录能补回来。
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { DrawStore, DIAGRAM_KINDS, inspectSvg } from '../lib/store.js'
import { SAMPLES, seedSamples } from '../lib/samples.js'
import { createDrawService, dispatch } from '../lib/service.js'

const PACKAGED = fileURLToPath(new URL('../assets/samples/', import.meta.url))

async function workspace() {
  const dir = await mkdtemp(join(tmpdir(), 'vibedraw-samples-'))
  return { dir, cleanup: () => rm(dir, { recursive: true, force: true }) }
}

test('预置清单：十一种图类型各一张；名称一律以「模板」结尾，不带业务；包里的文件齐全、都是带标题的合法 SVG，没有脚本与外部引用', async () => {
  assert.equal(SAMPLES.length, 11)
  // 名称是「XX模板」，且与类型一一对应：不带任何具体业务
  for (const sample of SAMPLES) assert.equal(sample.name, `${sample.kind}模板`, sample.file)
  for (const sample of SAMPLES) {
    // SVG 里的 <title> 与清单名称一致（按路径重新收录时也用这个名字）
    const title = inspectSvg(await readFile(join(PACKAGED, sample.file), 'utf8')).title
    assert.equal(title, sample.name, `${sample.file} 的 <title>`)
  }
  assert.deepEqual(SAMPLES.map((sample) => sample.kind).sort(), [...DIAGRAM_KINDS].sort(), '每种图类型各一张')
  assert.equal(new Set(SAMPLES.map((sample) => sample.file)).size, SAMPLES.length, '文件名不重复')
  assert.equal(new Set(SAMPLES.map((sample) => sample.name)).size, SAMPLES.length, '名称不重复')
  const files = (await readdir(PACKAGED)).sort()
  assert.deepEqual(files, SAMPLES.map((sample) => sample.file).sort(), '包里的文件与清单一一对应')
  for (const sample of SAMPLES) {
    assert.match(sample.file, /^[a-z0-9-]+\.svg$/, '文件名用 ASCII，稳定不受改名影响')
    const info = inspectSvg(await readFile(join(PACKAGED, sample.file), 'utf8'))
    assert.equal(info.isSvg, true, sample.file)
    assert.ok(info.title, `${sample.file} 有 <title>`)
    assert.ok(info.width > 0 && info.height > 0, `${sample.file} 写了尺寸`)
    assert.equal(info.animated, true, `${sample.file} 带动画（与 /vibedraw 的产出一致）`)
    assert.equal(info.hasScript, false, `${sample.file} 不带脚本`)
    assert.equal(info.externalRefs, false, `${sample.file} 不引用外部资源`)
  }
})

test('首次加载：十一张模板写进 examples 目录并收录，名称与类型照清单来', async (t) => {
  const ws = await workspace()
  t.after(ws.cleanup)
  const home = join(ws.dir, 'home')
  const service = createDrawService({ dshHome: home, seed: true })
  const overview = await dispatch(service, { action: 'overview' })

  assert.equal(overview.drawings.length, SAMPLES.length)
  const examples = join(home, 'dsh-vibedraw', 'examples')
  assert.deepEqual((await readdir(examples)).sort(), SAMPLES.map((sample) => sample.file).sort())
  for (const sample of SAMPLES) {
    const drawing = overview.drawings.find((item) => item.svgPath === join(examples, sample.file))
    assert.ok(drawing, `${sample.file} 收录了`)
    assert.equal(drawing.name, sample.name)
    assert.equal(drawing.kind, sample.kind)
    assert.equal(drawing.publishedFrom, null, '示例图不属于任何会话')
    assert.ok(drawing.file, '文件在磁盘上')
    assert.equal(await readFile(drawing.svgPath, 'utf8'), await readFile(join(PACKAGED, sample.file), 'utf8'), '内容与包里的一致')
  }
})

test('重复加载幂等：不会再新增记录，不覆盖用户改过的名称与类型，也不动用户改过的文件', async (t) => {
  const ws = await workspace()
  t.after(ws.cleanup)
  const home = join(ws.dir, 'home')
  const first = createDrawService({ dshHome: home, seed: true })
  await dispatch(first, { action: 'overview' })
  const target = join(home, 'dsh-vibedraw', 'examples', SAMPLES[0].file)

  // 用户在面板里改了第一张的名称和类型，还直接改了文件内容
  const store = new DrawStore({ dir: join(home, 'dsh-vibedraw') })
  await store.ready()
  // 直接改存储要带上路径（面板走 drawing-save 时会自己沿用旧路径）
  const renamed = await store.save({ id: store.findByPath(target)[0].id, svgPath: target, name: '我改名了', kind: '泳道图' })
  await writeFile(target, '<svg xmlns="http://www.w3.org/2000/svg"><title>我重画的</title></svg>', 'utf8')

  // 全新的服务实例（= 重启）
  const again = await dispatch(createDrawService({ dshHome: home, seed: true }), { action: 'overview' })
  assert.equal(again.drawings.length, SAMPLES.length, '没有多出记录')
  const mine = again.drawings.find((item) => item.id === renamed.id)
  assert.equal(mine.name, '我改名了', '改名保留')
  assert.equal(mine.kind, '泳道图', '类型保留')
  assert.match(await readFile(target, 'utf8'), /我重画的/, '用户改过的文件不被覆盖')

  // 「补齐示例图」：都在，没什么可补
  const restored = await dispatch(createDrawService({ dshHome: home, seed: true }), { action: 'samples-restore' })
  assert.deepEqual(restored, { ok: true, added: 0, restored: 0, renamed: 0 })
})

test('文件被删：下次加载补写文件，记录还在就沿用（名称不丢）；记录和文件都没了就重新收录', async (t) => {
  const ws = await workspace()
  t.after(ws.cleanup)
  const home = join(ws.dir, 'home')
  await dispatch(createDrawService({ dshHome: home, seed: true }), { action: 'overview' })
  const examples = join(home, 'dsh-vibedraw', 'examples')
  const store = new DrawStore({ dir: join(home, 'dsh-vibedraw') })
  await store.ready()

  // 第一张：只删了文件（记录还在，用户改过名）
  const kept = store.findByPath(join(examples, SAMPLES[0].file))[0]
  await store.save({ id: kept.id, svgPath: join(examples, SAMPLES[0].file), name: '改过的名字' })
  await rm(join(examples, SAMPLES[0].file))
  // 第二张：在面板里移除了（记录和文件都没了）
  const removed = store.findByPath(join(examples, SAMPLES[1].file))[0]
  await store.remove(removed.id)
  await rm(join(examples, SAMPLES[1].file))

  const service = createDrawService({ dshHome: home, seed: true })
  const overview = await dispatch(service, { action: 'overview' })
  assert.equal(overview.drawings.length, SAMPLES.length, '两张都回来了')
  const back1 = overview.drawings.find((item) => item.svgPath === join(examples, SAMPLES[0].file))
  assert.equal(back1.id, kept.id, '记录还在：同一条')
  assert.equal(back1.name, '改过的名字', '用户改过的名字不丢')
  assert.ok(back1.file, '文件补写回来了')
  const back2 = overview.drawings.find((item) => item.svgPath === join(examples, SAMPLES[1].file))
  assert.notEqual(back2.id, removed.id, '记录没了：是新的一条')
  assert.equal(back2.name, SAMPLES[1].name, '按清单重新起名')
  assert.equal(back2.kind, SAMPLES[1].kind)

  // 「补齐示例图」走的是同一条路
  await rm(join(examples, SAMPLES[2].file))
  const result = await dispatch(service, { action: 'samples-restore' })
  assert.deepEqual({ added: result.added, restored: result.restored, renamed: result.renamed }, { added: 0, restored: 1, renamed: 0 })
})

test('装过只有十张模板的旧版：下次加载自动补上第十一张（思维导图），原有记录不动', async (t) => {
  const ws = await workspace()
  t.after(ws.cleanup)
  const home = join(ws.dir, 'home')
  const examples = join(home, 'dsh-vibedraw', 'examples')
  // 模拟旧版：只有前十张的文件和记录（用户给其中一张改过名）
  await mkdir(examples, { recursive: true })
  const store = new DrawStore({ dir: join(home, 'dsh-vibedraw') })
  await store.ready()
  for (const sample of SAMPLES.filter((item) => item.file !== 'mind-map.svg')) {
    await copyFile(join(PACKAGED, sample.file), join(examples, sample.file))
    await store.save({ svgPath: join(examples, sample.file), name: sample.file === 'state.svg' ? '我改过的状态图' : sample.name, kind: sample.kind })
  }
  assert.equal(store.list().length, 10)
  const stateBefore = store.findByPath(join(examples, 'state.svg'))[0]

  const overview = await dispatch(createDrawService({ dshHome: home, seed: true }), { action: 'overview' })
  assert.equal(overview.drawings.length, 11, '补上了思维导图')
  const mind = overview.drawings.find((item) => item.svgPath === join(examples, 'mind-map.svg'))
  assert.ok(mind, '思维导图模板收录了')
  assert.equal(mind.name, '思维导图模板')
  assert.equal(mind.kind, '思维导图')
  assert.ok(mind.file, '文件写进去了')
  const stateAfter = overview.drawings.find((item) => item.svgPath === join(examples, 'state.svg'))
  assert.equal(stateAfter.id, stateBefore.id)
  assert.equal(stateAfter.name, '我改过的状态图', '用户改过的不动')
})

test('装过旧版：名称还是旧名字的记录，下次加载改成「XX模板」并刷新示例文件；用户改过的不动', async (t) => {
  const ws = await workspace()
  t.after(ws.cleanup)
  const home = join(ws.dir, 'home')
  const examples = join(home, 'dsh-vibedraw', 'examples')
  // 模拟旧版留下的数据：旧名字 + 旧文件（<title> 还是业务标题）
  await mkdir(examples, { recursive: true })
  await copyFile(join(PACKAGED, 'sequence.svg'), join(examples, 'sequence.svg'))
  await writeFile(join(examples, 'sequence.svg'), (await readFile(join(examples, 'sequence.svg'), 'utf8')).replace('<title>时序图模板</title>', '<title>订单售后时序图 - 退货退款流程</title>'))
  await copyFile(join(PACKAGED, 'state.svg'), join(examples, 'state.svg'))
  const store = new DrawStore({ dir: join(home, 'dsh-vibedraw') })
  await store.ready()
  const legacySeq = await store.save({ svgPath: join(examples, 'sequence.svg'), name: '订单售后时序：退货退款流程', kind: '时序图' })
  // 这一张用户自己改过名（而且不是旧名字）：保持不动
  const mine = await store.save({ svgPath: join(examples, 'state.svg'), name: '我的状态图', kind: '状态图' })
  await copyFile(join(PACKAGED, 'flowchart.svg'), join(examples, 'flowchart.svg'))

  const service = createDrawService({ dshHome: home, seed: true })
  const overview = await dispatch(service, { action: 'overview' })
  const byPath = (file) => overview.drawings.find((item) => item.svgPath === join(examples, file))
  assert.equal(byPath('sequence.svg').id, legacySeq.id, '同一条记录')
  assert.equal(byPath('sequence.svg').name, '时序图模板', '旧名字换成「XX模板」')
  assert.equal(byPath('sequence.svg').kind, '时序图')
  assert.match(await readFile(join(examples, 'sequence.svg'), 'utf8'), /<title>时序图模板<\/title>/, '示例文件也换成新版')
  assert.equal(byPath('state.svg').id, mine.id)
  assert.equal(byPath('state.svg').name, '我的状态图', '用户改过的名字不动')
  assert.equal(overview.drawings.length, SAMPLES.length, '缺的几张照常补齐')

  // 再加载一次：没有可改的了
  const again = await dispatch(createDrawService({ dshHome: home, seed: true }), { action: 'samples-restore' })
  assert.equal(again.renamed, 0)
})

test('seed: false 时完全不预置，「补齐示例图」如实拒绝', async (t) => {
  const ws = await workspace()
  t.after(ws.cleanup)
  const home = join(ws.dir, 'home')
  const service = createDrawService({ dshHome: home, seed: false })
  const overview = await dispatch(service, { action: 'overview' })
  assert.deepEqual(overview.drawings, [])
  await assert.rejects(dispatch(service, { action: 'samples-restore' }), /已被关闭/)
  assert.deepEqual(overview.drawings, [], '拒绝之后面板里还是没有东西')
  await assert.rejects(readdir(join(home, 'dsh-vibedraw', 'examples')), { code: 'ENOENT' }, '连示例目录都没建')
})

test('包里缺了文件：缺的那张跳过，其余照常预置', async (t) => {
  const ws = await workspace()
  t.after(ws.cleanup)
  // 只拷一半进一个假的「包目录」
  const partial = join(ws.dir, 'partial')
  await mkdir(partial, { recursive: true })
  for (const sample of SAMPLES.slice(0, 4)) await copyFile(join(PACKAGED, sample.file), join(partial, sample.file))
  const store = new DrawStore({ dir: join(ws.dir, 'store') })
  await store.ready()
  const result = await seedSamples(store, { examplesDir: join(ws.dir, 'examples'), sourceDir: partial })
  assert.deepEqual(result, { added: 4, restored: 0, renamed: 0 })
  assert.equal(store.list().length, 4)

  // 第一张就缺：整个预置不做事
  const empty = new DrawStore({ dir: join(ws.dir, 'store2') })
  await empty.ready()
  const none = await seedSamples(empty, { examplesDir: join(ws.dir, 'examples2'), sourceDir: join(ws.dir, 'nope') })
  assert.deepEqual(none, { added: 0, restored: 0, renamed: 0 })
  assert.equal(empty.list().length, 0)
})
