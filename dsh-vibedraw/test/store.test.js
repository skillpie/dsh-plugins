/**
 * dsh-vibedraw 的无头核心：路径与名称规范化、SVG 内容检查、绘图记录存储。
 * 不依赖 Cordis，也不依赖 DSH 进程。
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  DIAGRAM_KINDS,
  DrawStore,
  defaultDrawingName,
  drawHome,
  fileStamp,
  inspectSvg,
  normalizeKind,
  normalizeName,
  normalizeSvgPath,
  svgHash,
} from '../lib/store.js'

async function workspace() {
  const dir = await mkdtemp(join(tmpdir(), 'vibedraw-store-'))
  return { dir, cleanup: () => rm(dir, { recursive: true, force: true }) }
}

const SVG = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">
<!-- 订单履约流程 -->
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="520" viewBox="0 0 1200 520" role="img">
  <title>订单 &amp; 履约流程</title>
  <defs><marker id="arrow" viewBox="0 0 10 10"><path d="M0 0L10 5L0 10z"/></marker>
    <style>.node{animation:fadeIn .5s ease-out forwards}@keyframes fadeIn{from{opacity:0}to{opacity:1}}</style>
  </defs>
  <rect width="1200" height="520" fill="#f8fafc"/>
  <g class="node"><rect x="35" y="190" width="190" height="96" rx="14"/></g>
</svg>`

test('normalizeSvgPath：相对路径按工作目录解析，只接受 .svg，支持 ~ 与 file://', () => {
  assert.equal(normalizeSvgPath('diagrams/订单.svg', { cwd: '/work' }), '/work/diagrams/订单.svg')
  assert.equal(normalizeSvgPath('/work/diagrams/订单.svg'), '/work/diagrams/订单.svg')
  assert.equal(normalizeSvgPath('~/a.svg'), join(homedir(), 'a.svg'))
  assert.equal(normalizeSvgPath(pathToFileURL('/work/a.svg').href), '/work/a.svg')
  assert.throws(() => normalizeSvgPath('a.svg'), /绝对路径/)
  assert.throws(() => normalizeSvgPath('a.html', { cwd: '/work' }), /只支持 \.svg/)
  assert.throws(() => normalizeSvgPath('   ', { cwd: '/work' }), /缺少 SVG 路径/)
})

test('inspectSvg：认得出 SVG、标题、尺寸与动画 / 脚本 / 外部引用', () => {
  const info = inspectSvg(SVG)
  assert.equal(info.isSvg, true, 'XML 声明、DOCTYPE、注释之后紧跟 <svg> 也算 SVG')
  assert.equal(info.title, '订单 & 履约流程', '标题取 <title>，实体要解码')
  assert.deepEqual([info.width, info.height], [1200, 520])
  assert.deepEqual(info.viewBox, { x: 0, y: 0, width: 1200, height: 520 })
  assert.equal(info.animated, true)
  assert.equal(info.hasScript, false)
  assert.equal(info.externalRefs, false)

  // 没写 width / height（或写了百分比）：退回 viewBox
  const percent = inspectSvg('<svg width="100%" viewBox="0 0 800 600"><title>图</title></svg>')
  assert.deepEqual([percent.width, percent.height], [800, 600])
  assert.equal(percent.title, '图')

  // 什么尺寸都没写
  const bare = inspectSvg('<svg><rect/></svg>')
  assert.deepEqual([bare.width, bare.height, bare.viewBox], [null, null, null])
  assert.equal(bare.animated, false)

  const risky = inspectSvg('<svg viewBox="0 0 10 10"><script>alert(1)</script><image href="https://x/y.png"/><a onclick="x()">t</a></svg>')
  assert.equal(risky.hasScript, true)
  assert.equal(risky.externalRefs, true)
})

test('inspectSvg：不是 SVG 的内容如实报告，不抛错', () => {
  assert.equal(inspectSvg('<!doctype html><html><body><svg/></body></html>').isSvg, false, '<svg> 不是第一个元素')
  assert.equal(inspectSvg('<html><svg xmlns="http://www.w3.org/2000/svg"></html>').isSvg, false)
  assert.equal(inspectSvg('').isSvg, false)
  assert.equal(inspectSvg(null).isSvg, false)
  assert.equal(inspectSvg('plain text').isSvg, false)
  const notSvg = inspectSvg('<html></html>')
  assert.deepEqual(notSvg, {
    isSvg: false,
    title: null,
    width: null,
    height: null,
    viewBox: null,
    animated: false,
    hasScript: false,
    externalRefs: false,
  })
})

test('名称与类型：清洗空白与控制字符，空值回落，超长截断', () => {
  assert.equal(normalizeName('  订单\n 履约  ', '兜底'), '订单 履约')
  assert.equal(normalizeName('', '兜底'), '兜底')
  assert.equal(normalizeName(undefined, ''), '未命名绘图')
  assert.equal(normalizeName('x'.repeat(100), '').length, 80)
  assert.equal(normalizeKind('  流程图 '), '流程图')
  assert.equal(normalizeKind(''), null)
  assert.equal(normalizeKind(undefined), null)
  assert.equal(normalizeKind('x'.repeat(60)).length, 40)
  assert.equal(defaultDrawingName('/work/diagrams/订单.svg', '订单履约流程'), '订单履约流程')
  assert.equal(defaultDrawingName('/work/diagrams/订单.svg', ''), '订单')
  assert.equal(defaultDrawingName('/work/diagrams/订单.svg', null), '订单')
})

test('fileStamp 与 svgHash', () => {
  assert.equal(fileStamp({ mtimeMs: 1700.9, size: 12 }), '1700:12')
  assert.equal(fileStamp(null), null)
  assert.equal(svgHash('a'), svgHash('a'))
  assert.notEqual(svgHash('a'), svgHash('b'))
})

test('DrawStore：新增、按路径更新、只改名、同路径去重、移除', async (t) => {
  const ws = await workspace()
  t.after(ws.cleanup)
  const store = new DrawStore({ dir: ws.dir })
  assert.deepEqual(await store.snapshot(), { version: 1, drawings: [] })

  const first = await store.save({ svgPath: '/work/diagrams/订单.svg', title: '订单履约流程', kind: '流程图' })
  assert.equal(first.name, '订单履约流程', '没给名称时用 <title>')
  assert.equal(first.kind, '流程图')
  assert.ok(first.id && first.createdAt && first.publishedAt)

  // 同一个文件再收录：同一条记录，不另起一条；没传的 name / kind 沿用旧值
  const again = await store.save({ svgPath: '/work/diagrams/订单.svg', publishedFrom: { sessionId: 's1', cwd: '/work' } })
  assert.equal(again.id, first.id)
  assert.equal(again.name, '订单履约流程')
  assert.equal(again.kind, '流程图')
  assert.equal(again.createdAt, first.createdAt)
  assert.deepEqual(again.publishedFrom, { sessionId: 's1', cwd: '/work' })
  assert.equal(store.list().length, 1)

  // 只改名称与类型（沿用记录里的路径）；kind 传空字符串表示清除
  const renamed = await store.save({ id: first.id, svgPath: first.svgPath, name: '履约流程', kind: '' })
  assert.equal(renamed.name, '履约流程')
  assert.equal(renamed.kind, null)
  assert.equal(renamed.svgPath, first.svgPath)

  // 另一个文件；按 id 更新时换了路径，顺手吸收新路径上的旧记录
  const other = await store.save({ svgPath: '/work/diagrams/支付.svg' })
  assert.equal(other.name, '支付', '没有 <title> 时用文件名')
  const moved = await store.save({ id: other.id, svgPath: '/work/diagrams/支付流程.svg' })
  assert.equal(moved.id, other.id)
  assert.equal(moved.name, '支付', '换路径不算改名')
  assert.equal(store.list().length, 2)
  assert.deepEqual(store.findByPath('/work/diagrams/支付流程.svg').map((item) => item.id), [other.id])
  assert.deepEqual(store.findByPath('/work/diagrams/支付.svg'), [])

  await assert.rejects(store.remove('nope'), /绘图不存在/)
  await store.remove(moved.id)
  assert.equal(store.get(moved.id), null)
  assert.equal(store.list().length, 1)
})

test('DrawStore：落盘后重新打开还在；坏文件从空开始；坏记录被丢弃', async (t) => {
  const ws = await workspace()
  t.after(ws.cleanup)
  const file = join(ws.dir, 'drawings.json')
  const store = new DrawStore({ dir: ws.dir })
  await store.save({ svgPath: '/work/a.svg', name: 'A' })
  await store.save({ svgPath: '/work/b.svg', kind: '时序图' })
  const persisted = JSON.parse(await readFile(file, 'utf8'))
  assert.equal(persisted.version, 1)
  assert.equal(persisted.drawings.length, 2)

  const reopened = new DrawStore({ dir: ws.dir })
  assert.deepEqual((await reopened.snapshot()).drawings.map((item) => item.name).sort(), ['A', 'b'])

  await writeFile(file, '{broken json', 'utf8')
  assert.deepEqual(await new DrawStore({ dir: ws.dir }).snapshot(), { version: 1, drawings: [] })

  await writeFile(
    file,
    JSON.stringify({
      drawings: [
        { id: 'ok', svgPath: '/work/x.svg', kind: ' 流程图 ', extra: 'drop me' },
        { id: 'bad' },
        null,
        { id: 'ok', svgPath: '/work/dup.svg' },
        { id: 'k', svgPath: '/work/k.svg', name: '', publishedFrom: { sessionId: 7 } },
      ],
    }),
    'utf8',
  )
  const cleaned = new DrawStore({ dir: ws.dir })
  await cleaned.ready()
  const list = cleaned.list()
  assert.deepEqual(list.map((item) => item.id), ['ok', 'k'], '坏记录与重复 id 丢弃')
  assert.equal(list[0].kind, '流程图')
  assert.equal(list[0].name, 'x')
  assert.equal(list[1].name, 'k')
  assert.deepEqual(list[1].publishedFrom, { sessionId: null, cwd: null })
  assert.equal('extra' in list[0], false)
})

test('DIAGRAM_KINDS 与 drawHome', () => {
  assert.equal(DIAGRAM_KINDS.length, 11)
  assert.ok(DIAGRAM_KINDS.includes('领域模型图'))
  assert.ok(DIAGRAM_KINDS.includes('思维导图'))
  assert.equal(drawHome('/home/u/.dsh'), join('/home/u/.dsh', 'dsh-vibedraw'))
})
