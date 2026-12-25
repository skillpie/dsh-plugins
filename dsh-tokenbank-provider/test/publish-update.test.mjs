/**
 * 技能派「更新已发布技能」host 半单元测试:不连网,技能根用临时目录,上游用假 fetch。
 * 覆盖:本人更新走 /api/skills/publish + force、不传定价字段;他人技能/未登录/未发布拒绝更新;
 * 首次发布仍走 /openapi/skills/upload;批量检查返回 isFree/price 供 UI 使用;dispatch 透传 mode。
 * Run: node --test test/publish-update.test.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { EventEmitter } from 'node:events'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createPublisher } from '../lib/skillhub/publish.js'
import { createHandler } from '../lib/skillhub/index.js'
import { SERVICE, ROUTE } from '../lib/skillhub/index.js'

const SKILL_MD = `---
name: demo-skill
description: 一个演示技能,用来验证更新流程
category: 办公效率
---

# Demo

正文。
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

function fakeUpload(routes) {
  const calls = []
  const fetchImpl = async (url, init = {}) => {
    const parsed = new URL(url)
    const call = { url, method: init.method ?? 'GET', path: parsed.pathname, headers: init.headers ?? {}, init }
    calls.push(call)
    const route = routes[`${call.method} ${call.path}`]
    if (!route) return jsonResponse(404, { message: 'no route' })
    return typeof route === 'function' ? route(call, parsed) : route
  }
  return { fetchImpl, calls }
}

async function readForm(call) {
  const form = call.init.body
  assert.ok(form instanceof FormData, 'upload body should be FormData')
  const file = form.get('file')
  return {
    fileName: file.name,
    fields: Object.fromEntries(['name', 'normalizedName', 'categoryId', 'description', 'usageInstructions', 'skillMd', 'force', 'isFree', 'price'].map((key) => [key, form.has(key) ? form.get(key) : null])),
  }
}

async function makeSkillRoot() {
  const root = await mkdtemp(join(tmpdir(), 'dsh-skillhub-update-'))
  const dir = join(root, 'Demo_Skill')
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'SKILL.md'), SKILL_MD)
  return { root, dir }
}

const OWNER = { ownerDisplayName: 'Jensen', ownerUserId: 'u1', versionNo: 3, isFree: false, price: 199 }
const OTHER = { ownerDisplayName: '果子', ownerUserId: 'u9', version: { versionNo: 2 }, isFree: true, price: null }

test('publish update: 本人更新走 /api/skills/publish + force,不带定价字段,信息与压缩包齐全', async () => {
  const { root } = await makeSkillRoot()
  try {
    let uploaded = null
    const { fetchImpl, calls } = fakeUpload({
      'GET /api/skills/by-normalized-name/demo-skill': jsonResponse(200, { skill: { name: 'Demo Skill', ...OWNER, version: { versionNo: OWNER.versionNo } } }),
      'POST /api/skills/publish': async (call) => {
        uploaded = await readForm(call)
        return jsonResponse(200, { skill: { id: 's1', name: 'Demo Skill', normalizedName: 'demo-skill' }, version: { id: 'v4', versionNo: 4 } })
      },
    })
    const publisher = createPublisher({
      fetchImpl, baseUrl: 'https://skillpie.cn/', skillRoot: root,
      getToken: async () => 'tok', getUserId: async () => 'u1',
    })
    const result = await publisher.publish({ normalizedName: 'Demo_Skill', mode: 'update', displayName: 'Demo Skill' })
    assert.deepEqual(result.version, { id: 'v4', versionNo: 4 })
    assert.equal(calls.filter((call) => call.method === 'POST').length, 1)
    assert.equal(calls.at(-1).path, '/api/skills/publish')
    assert.equal(calls.at(-1).headers.authorization, 'Bearer tok')
    assert.equal(uploaded.fileName, 'demo-skill.zip')
    assert.equal(uploaded.fields.force, 'true')
    assert.equal(uploaded.fields.name, 'Demo Skill')
    assert.equal(uploaded.fields.normalizedName, 'demo-skill')
    assert.equal(uploaded.fields.description, '一个演示技能,用来验证更新流程')
    assert.equal(uploaded.fields.isFree, null, '更新保留站点原有定价')
    assert.equal(uploaded.fields.price, null)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('publish update: 他人技能/未登录/未发布都拒绝更新;默认发布模式仍被已存在拦截', async () => {
  const { root } = await makeSkillRoot()
  try {
    const others = fakeUpload({
      'GET /api/skills/by-normalized-name/demo-skill': jsonResponse(200, { skill: { name: 'Demo Skill', ...OTHER } }),
    })
    const publisher = createPublisher({
      fetchImpl: others.fetchImpl, skillRoot: root,
      getToken: async () => 'tok', getUserId: async () => 'u1',
    })
    await assert.rejects(publisher.publish({ normalizedName: 'Demo_Skill', mode: 'update' }), (error) => error.code === 'SKILL_EXISTS')
    await assert.rejects(publisher.publish({ normalizedName: 'Demo_Skill' }), (error) => error.code === 'SKILL_EXISTS')
    assert.equal(others.calls.some((call) => call.method === 'POST'), false, '拦截时不上传')

    const anonymous = createPublisher({
      fetchImpl: others.fetchImpl, skillRoot: root,
      getToken: async () => 'tok', getUserId: async () => null,
    })
    await assert.rejects(anonymous.publish({ normalizedName: 'Demo_Skill', mode: 'update' }), (error) => error.code === 'UNAUTHORIZED')

    const missing = fakeUpload({
      'GET /api/skills/by-normalized-name/demo-skill': jsonResponse(404, { message: 'not found' }),
    })
    const publisher2 = createPublisher({
      fetchImpl: missing.fetchImpl, skillRoot: root,
      getToken: async () => 'tok', getUserId: async () => 'u1',
    })
    await assert.rejects(publisher2.publish({ normalizedName: 'Demo_Skill', mode: 'update' }), (error) => error.code === 'NOT_FOUND')
    assert.equal(missing.calls.some((call) => call.method === 'POST'), false)

    // 首次发布仍走 CLI 上传接口,带定价
    const first = fakeUpload({
      'GET /api/skills/by-normalized-name/demo-skill': jsonResponse(404, {}),
      'POST /openapi/skills/upload': jsonResponse(200, { skill: { id: 's2', name: 'demo-skill' }, version: { versionNo: 1 } }),
    })
    const publisher3 = createPublisher({
      fetchImpl: first.fetchImpl, skillRoot: root,
      getToken: async () => 'tok', getUserId: async () => 'u1',
    })
    await publisher3.publish({ normalizedName: 'Demo_Skill', isFree: false, price: 199 })
    assert.equal(first.calls.at(-1).path, '/openapi/skills/upload')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('publish update: 批量检查带出 isFree/price,dispatch 透传 mode 与 getUserId', async () => {
  const { root } = await makeSkillRoot()
  try {
    const up = fakeUpload({
      'POST /api/skills/exists': jsonResponse(200, { skills: { 'demo-skill': { name: 'Demo Skill', ...OWNER } } }),
      'GET /api/skills/by-normalized-name/demo-skill': jsonResponse(200, { skill: { name: 'Demo Skill', ...OWNER, version: { versionNo: OWNER.versionNo } } }),
      'POST /api/skills/publish': jsonResponse(200, { skill: { id: 's1', name: 'Demo Skill', normalizedName: 'demo-skill' }, version: { versionNo: 4 } }),
    })
    const publisher = createPublisher({
      fetchImpl: up.fetchImpl, skillRoot: root,
      getToken: async () => 'tok', getUserId: async () => 'u1',
    })
    const many = await publisher.inspectMany(['Demo_Skill'])
    assert.equal(many.Demo_Skill.existing.ownerUserId, 'u1')
    assert.equal(many.Demo_Skill.existing.versionNo, 3)
    assert.equal(many.Demo_Skill.existing.isFree, false)
    assert.equal(many.Demo_Skill.existing.price, 199)

    // createHandler → dispatch 把 mode 传到 publisher.publish
    let seen = null
    const handler = createHandler({
      publisher: { publish: async (input) => { seen = input; return { version: { versionNo: 4 } } } },
    })
    let payload = null
    const res = {
      writeHead() {},
      end(text) { payload = JSON.parse(text) },
    }
    await handler({ method: 'GET', headers: { host: '127.0.0.1' } }, res)
    assert.equal(payload.service, SERVICE)
    assert.equal(payload.route, ROUTE)
    const req = Object.assign(new EventEmitter(), { method: 'POST', headers: { host: '127.0.0.1', origin: 'http://127.0.0.1' } })
    const pending = handler(req, res)
    req.emit('data', Buffer.from(JSON.stringify({ action: 'publish', name: 'Demo_Skill', mode: 'update', displayName: 'Demo Skill' })))
    req.emit('end')
    await pending
    assert.equal(payload.ok, true)
    assert.equal(seen.mode, 'update')
    assert.equal(seen.normalizedName, 'Demo_Skill')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
