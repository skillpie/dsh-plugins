/**
 * 已安装技能「版本号不一致才显示更新」host 半单元测试:不连网,技能根用临时目录。
 * 覆盖:安装/更新时把站点版本写进 sidecar、installed 返回 version、
 * installed-versions 批量取站点最新版本、parseFrontmatter 兼容 version 字段。
 * Run: node --test test/installed-update.test.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createMarket, parseFrontmatter, SIDECAR_FILE } from '../lib/skillhub/market.js'
import { dispatch } from '../lib/skillhub/index.js'

const execFileAsync = promisify(execFile)
const SKILL_MD = `---
name: pua
title: PUA 高绩效驱动
description: 演示技能
category: 开发工具
---

# PUA
`

function jsonResponse(status, body) {
  const raw = Buffer.from(JSON.stringify(body))
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    text: async () => raw.toString('utf8'),
    arrayBuffer: async () => raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength),
  }
}

async function makeZip(dest, files) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-skillzip-'))
  try {
    for (const [name, content] of Object.entries(files)) {
      const file = join(dir, name)
      await mkdir(join(file, '..'), { recursive: true })
      await writeFile(file, content)
    }
    await execFileAsync('/usr/bin/zip', ['-q', '-j', '-r', dest, 'SKILL.md'], { cwd: dir })
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

test('parseFrontmatter 读取可选的 version 字段', () => {
  assert.equal(parseFrontmatter('---\nname: pua\nversion: "2"\n---\n').version, '2')
  assert.equal(parseFrontmatter('---\nname: pua\n---\n').version, null)
})

test('安装记录站点版本,installed 返回本地版本,installed-versions 给出最新版本供比对', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-skillver-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const zipV1 = join(root, 'v1.zip')
  const zipV2 = join(root, 'v2.zip')
  await makeZip(zipV1, { 'SKILL.md': SKILL_MD })
  await makeZip(zipV2, { 'SKILL.md': `${SKILL_MD}\n\nv2 内容\n` })
  const zipBytes = { 1: await readFile(zipV1), 2: await readFile(zipV2) }
  let remoteVersion = 1
  const calls = []
  const fetchImpl = async (url) => {
    calls.push(url)
    if (/\/download-url$/.test(url)) return jsonResponse(200, { downloadUrl: 'https://skill.test/package.zip' })
    if (/by-normalized-name\/pua$/.test(url)) return jsonResponse(200, { skill: { id: 'skill-pua', name: 'PUA 高绩效驱动', normalizedName: 'pua', isFree: true, price: null, version: { versionNo: remoteVersion } } })
    if (url === 'https://skill.test/package.zip') {
      const raw = zipBytes[remoteVersion]
      return { ok: true, status: 200, headers: { get: () => null }, arrayBuffer: async () => raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) }
    }
    return jsonResponse(404, { message: 'no route' })
  }
  const market = createMarket({ skillRoot: root, fetchImpl, baseUrl: 'https://skill.test', getToken: async () => 'test-token' })
  const deps = { market }

  // 首次安装 v1
  const installed1 = await dispatch(deps, { action: 'install', name: 'pua' })
  assert.equal(installed1.ok, true)
  assert.equal(installed1.result.status, 'installed')
  const sidecar = JSON.parse(await readFile(join(root, 'pua', SIDECAR_FILE), 'utf8'))
  assert.equal(sidecar.version, '1', 'sidecar 记录站点版本号')
  assert.equal(typeof sidecar.installedAt, 'string')

  const list1 = await dispatch(deps, { action: 'installed' })
  assert.equal(list1.skills.length, 1)
  assert.equal(list1.skills[0].managed, true)
  assert.equal(list1.skills[0].version, '1')

  // 站点升到 v2:installed-versions 给出最新版本,本地与远端不一致
  remoteVersion = 2
  const versions = await dispatch(deps, { action: 'installed-versions', names: ['pua'] })
  assert.deepEqual(versions.versions, { pua: { versionNo: '2', id: 'skill-pua', isFree: true, price: 0 } })
  assert.notEqual(list1.skills[0].version, versions.versions.pua.versionNo, '版本号不一致时显示更新')

  // 点击更新:走 update=true,装完后本地版本也同步到 v2
  const updated = await dispatch(deps, { action: 'install', name: 'pua', update: true })
  assert.equal(updated.result.status, 'updated')
  const sidecar2 = JSON.parse(await readFile(join(root, 'pua', SIDECAR_FILE), 'utf8'))
  assert.equal(sidecar2.version, '2')
  const list2 = await dispatch(deps, { action: 'installed' })
  assert.equal(list2.skills[0].version, '2')
  assert.equal(list2.skills[0].version, versions.versions.pua.versionNo, '更新后版本一致,不再显示更新按钮')

  // 不传 names 时按 managed 技能自动查
  const auto = await dispatch(deps, { action: 'installed-versions' })
  assert.equal(auto.versions.pua.versionNo, '2')
})
