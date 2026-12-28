/**
 * SkillPie 统一身份记录（原 dsh-tokenbank-provider 合并记录，TokenBank / 微小券 / 社区精选共用）。
 *
 * 仍沿用 `dsh-tokenbank-provider/identity` 以兼容已登录用户：
 *   {
 *     user: { id, username, displayName, email, avatarUrl },
 *     loggedInAt,
 *     skillhub: { accessToken, userId, expiresAt, loggedInAt },
 *     tokenhub: { email, sessionToken, expiresAtMS, accessKey, password? },
 *     wecoup: { sessionCookie, expiresAtMS, userId, username, displayName, avatarUrl },
 *   }
 * 旧的 dsh-skillhub/identity、dsh-tokenhub/identity（以及更早的
 * dsh-skillpie/identity、dsh-tokenbank/identity）只作为首次读取时的迁移来源，
 * 新登录只写统一记录；旧插件自己的登录流程不受影响。
 */
export const IDENTITY_RECORD = 'dsh-tokenbank-provider/identity'
export const SKILLHUB_LEGACY_RECORDS = ['dsh-skillhub/identity', 'dsh-skillpie/identity']
export const TOKENHUB_LEGACY_RECORDS = ['dsh-tokenhub/identity', 'dsh-tokenbank/identity']

export function payloadOf(record) {
  return record && record.kind === 'grant' && record.payload && typeof record.payload === 'object'
    ? record.payload
    : null
}

function sectionOf(payload, section) {
  const value = payload && payload[section]
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null
}

async function readRecord(service, name) {
  try { return await service.readRecord(name) } catch { return null }
}

async function readLegacySection(service, section) {
  if (section === 'wecoup') return null
  const names = section === 'skillhub' ? SKILLHUB_LEGACY_RECORDS : TOKENHUB_LEGACY_RECORDS
  for (const name of names) {
    const payload = payloadOf(await readRecord(service, name))
    if (!payload) continue
    const valid = section === 'skillhub'
      ? typeof payload.accessToken === 'string' && payload.accessToken !== ''
      : typeof payload.sessionToken === 'string' && payload.sessionToken !== ''
    if (!valid) continue
    try { await writeIdentitySection(service, section, payload) } catch { /* 迁移失败不影响已读到的旧登录态 */ }
    return payload
  }
  return null
}

export async function readIdentity(service) {
  if (!service || typeof service.readRecord !== 'function') return null
  return payloadOf(await readRecord(service, IDENTITY_RECORD))
}

export async function updateIdentity(service, updater) {
  if (!service || typeof service.modifyRecord !== 'function') throw new Error('credentials service unavailable')
  let saved = null
  await service.modifyRecord(IDENTITY_RECORD, async (current) => {
    const cur = payloadOf(current) ?? {}
    const next = (await updater({ ...cur })) ?? {}
    saved = next
    return { kind: 'grant', payload: next }
  })
  return saved
}

/**
 * 读取某一站的登录态。统一记录已有该 section（即使是退出后的空对象）就以它为准，
 * 避免退出后被旧记录复活；只有统一记录里没有该 section 时才从旧记录迁移。
 */
export async function readIdentitySection(service, section) {
  if (!service || typeof service.readRecord !== 'function') return null
  const payload = await readIdentity(service)
  if (payload && Object.prototype.hasOwnProperty.call(payload, section)) {
    return sectionOf(payload, section)
  }
  return readLegacySection(service, section)
}

export async function writeIdentitySection(service, section, sectionPayload) {
  return updateIdentity(service, (current) => ({
    ...current,
    [section]: sectionPayload && typeof sectionPayload === 'object' ? sectionPayload : {},
  }))
}

export async function clearIdentitySection(service, section) {
  return updateIdentity(service, (current) => ({ ...current, [section]: {} }))
}

export async function clearAllIdentity(service) {
  return updateIdentity(service, (current) => ({
    ...current,
    user: null,
    loggedInAt: null,
    skillhub: {},
    tokenhub: {},
    wecoup: {},
  }))
}
