/**
 * 站内信宿主半测试：market 方法解析站点响应、未登录/非法 id 拒绝、dispatch 动作映射与链接放行。
 * Run: node --test test/notifications.test.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createMarket } from '../lib/skillhub/market.js'
import { dispatch } from '../lib/skillhub/index.js'

function jsonResponse(status, body) {
  const raw = Buffer.from(JSON.stringify(body))
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    text: async () => raw.toString('utf8'),
  }
}

function makeMarket(fetchImpl, token = 'test-token') {
  return createMarket({
    skillRoot: join(tmpdir(), 'dsh-featured-notifications-test'),
    fetchImpl,
    baseUrl: 'https://skill.test',
    getToken: async () => token,
  })
}

test('notifications 拉取列表并归一化字段、解析站点相对链接', async () => {
  const calls = []
  const fetchImpl = async (url, options) => {
    calls.push({ url, options })
    return jsonResponse(200, {
      items: [
        {
          id: 'n1',
          type: 'SYSTEM',
          title: '欢迎',
          content: '你好，这是一条站内信',
          url: '/notifications/n1',
          isRead: false,
          createdAt: '2026-12-29T02:00:00.000Z',
        },
        {
          id: 'n2',
          title: '绝对链接',
          content: '内容',
          url: 'https://cdn.example/x',
          isRead: true,
          readAt: '2026-12-28T01:00:00.000Z',
          createdAt: '2026-12-28T00:00:00.000Z',
        },
        { title: '缺少 id 的脏数据应被丢弃' },
      ],
      total: 5,
      page: 2,
      pageSize: 10,
      unreadCount: 3,
    })
  }
  const market = makeMarket(fetchImpl)
  const result = await market.notifications({ page: 2, unreadOnly: true })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://skill.test/api/user/me/notifications?page=2&unreadOnly=true')
  assert.equal(calls[0].options.method, 'GET')
  assert.equal(calls[0].options.headers.authorization, 'Bearer test-token')
  assert.equal(result.total, 5)
  assert.equal(result.page, 2)
  assert.equal(result.pageSize, 10)
  assert.equal(result.unreadCount, 3)
  assert.equal(result.items.length, 2)
  assert.deepEqual(result.items[0], {
    id: 'n1',
    type: 'SYSTEM',
    title: '欢迎',
    content: '你好，这是一条站内信',
    url: 'https://skill.test/notifications/n1',
    isRead: false,
    readAt: null,
    createdAt: '2026-12-29T02:00:00.000Z',
  })
  assert.equal(result.items[1].url, 'https://cdn.example/x', '绝对地址保持原样')
  assert.equal(result.items[1].isRead, true)
  assert.equal(result.items[1].readAt, '2026-12-28T01:00:00.000Z')
  assert.equal(result.items[1].type, '')
})

test('notifications 不传 unreadOnly 时只带 page，缺字段时有安全默认值', async () => {
  const calls = []
  const market = makeMarket(async (url) => {
    calls.push(url)
    return jsonResponse(200, { items: [], total: 'bad', page: 0, pageSize: 0, unreadCount: -2 })
  })
  const result = await market.notifications({ page: 0 })
  assert.equal(calls[0], 'https://skill.test/api/user/me/notifications?page=1')
  assert.equal(result.total, 0)
  assert.equal(result.page, 1)
  assert.equal(result.pageSize, 10)
  assert.equal(result.unreadCount, 0)
})

test('unread-notification-count / 单条已读 / 全部已读 走对应接口', async () => {
  const calls = []
  const fetchImpl = async (url, options) => {
    calls.push({ url, options })
    if (url.endsWith('/unread-count')) return jsonResponse(200, { unreadCount: 4 })
    if (url.endsWith('/n1/read')) {
      return jsonResponse(200, {
        notification: { id: 'n1', type: 'SYSTEM', title: '欢迎', content: '已读', url: '/notifications/n1', isRead: true, readAt: '2026-12-29T03:00:00.000Z', createdAt: '2026-12-29T02:00:00.000Z' },
      })
    }
    if (url.endsWith('/read-all')) return jsonResponse(200, { count: 7 })
    return jsonResponse(404, { message: 'no route' })
  }
  const market = makeMarket(fetchImpl)
  assert.equal(await market.unreadNotificationCount(), 4)
  const read = await market.markNotificationRead('n1')
  assert.equal(read.id, 'n1')
  assert.equal(read.isRead, true)
  assert.equal(read.url, 'https://skill.test/notifications/n1')
  assert.deepEqual(await market.markAllNotificationsRead(), { count: 7 })
  assert.equal(calls[0].url, 'https://skill.test/api/user/me/notifications/unread-count')
  assert.equal(calls[0].options.method, 'GET')
  assert.equal(calls[1].url, 'https://skill.test/api/user/me/notifications/n1/read')
  assert.equal(calls[1].options.method, 'POST')
  assert.equal(calls[2].url, 'https://skill.test/api/user/me/notifications/read-all')
  assert.equal(calls[2].options.method, 'POST')
  assert.ok(calls.every((call) => call.options.headers.authorization === 'Bearer test-token'))
})

test('未登录拒绝站内信操作；非法消息 id 拒绝且不发请求', async () => {
  const anon = makeMarket(async () => { throw new Error('should not fetch') }, null)
  await assert.rejects(() => anon.notifications(), (error) => error.code === 'UNAUTHORIZED')
  await assert.rejects(() => anon.unreadNotificationCount(), (error) => error.code === 'UNAUTHORIZED')
  await assert.rejects(() => anon.markNotificationRead('n1'), (error) => error.code === 'UNAUTHORIZED')
  await assert.rejects(() => anon.markAllNotificationsRead(), (error) => error.code === 'UNAUTHORIZED')

  let called = false
  const market = makeMarket(async () => { called = true; return jsonResponse(200, {}) })
  for (const id of ['../x', '', 'a b', 'a'.repeat(129)]) {
    await assert.rejects(() => market.markNotificationRead(id), (error) => error.code === 'BAD_REQUEST')
  }
  assert.equal(called, false)
})

test('dispatch 映射站内信动作；open-url 只放行站点地址', async () => {
  const calls = []
  const fetchImpl = async (url, options) => {
    calls.push({ url, options })
    if (url.includes('/api/user/me/notifications?')) {
      return jsonResponse(200, {
        items: [{ id: 'n1', title: '欢迎', content: '内容', url: '/notifications/n1', isRead: false, createdAt: '2026-12-29T02:00:00.000Z' }],
        total: 1,
        page: 1,
        pageSize: 10,
        unreadCount: 1,
      })
    }
    if (url.endsWith('/unread-count')) return jsonResponse(200, { unreadCount: 1 })
    if (url.endsWith('/n1/read')) return jsonResponse(200, { notification: { id: 'n1', isRead: true, url: '/notifications/n1' } })
    if (url.endsWith('/read-all')) return jsonResponse(200, { count: 1 })
    return jsonResponse(404, { message: 'no route' })
  }
  const market = makeMarket(fetchImpl)
  const opened = []
  const deps = { market, baseUrl: 'https://skill.test', openExternal: async (url) => { opened.push(url) } }

  const listed = await dispatch(deps, { action: 'notifications', page: 1, unreadOnly: true })
  assert.equal(listed.ok, true)
  assert.equal(listed.items.length, 1)
  assert.equal(listed.total, 1)
  assert.equal(listed.unreadCount, 1)
  assert.equal(calls[0].url, 'https://skill.test/api/user/me/notifications?page=1&unreadOnly=true')

  const count = await dispatch(deps, { action: 'notifications-unread-count' })
  assert.deepEqual(count, { ok: true, unreadCount: 1 })

  const read = await dispatch(deps, { action: 'notifications-read', id: 'n1' })
  assert.equal(read.ok, true)
  assert.equal(read.notification.isRead, true)

  const readAll = await dispatch(deps, { action: 'notifications-read-all' })
  assert.deepEqual(readAll, { ok: true, count: 1 })

  await assert.rejects(() => dispatch(deps, { action: 'notifications-read', id: '' }), (error) => error.code === 'BAD_REQUEST')

  const openedResult = await dispatch(deps, { action: 'open-url', url: 'https://skill.test/notifications/n1' })
  assert.equal(openedResult.ok, true)
  assert.deepEqual(opened, ['https://skill.test/notifications/n1'])
  await assert.rejects(
    () => dispatch(deps, { action: 'open-url', url: 'https://evil.example/notifications/n1' }),
    (error) => error.code === 'BAD_REQUEST',
  )
  assert.equal(opened.length, 1)
})
