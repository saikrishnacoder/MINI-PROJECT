/**
 * User-controlled account data export and local preference clearing.
 */

const STORAGE_PREFIX = 'tenor.'

function safeStorage(kind) {
  try {
    return kind === 'session' ? window.sessionStorage : window.localStorage
  } catch {
    return null
  }
}

/**
 * @returns {{ local: Record<string, string>, session: Record<string, string> }}
 */
export function collectLocalPreferences() {
  /** @type {Record<string, string>} */
  const local = {}
  /** @type {Record<string, string>} */
  const session = {}
  for (const [kind, target] of [
    ['local', local],
    ['session', session],
  ]) {
    const store = safeStorage(kind)
    if (!store) continue
    for (let index = 0; index < store.length; index += 1) {
      const key = store.key(index)
      if (key?.startsWith(STORAGE_PREFIX)) target[key] = store.getItem(key) ?? ''
    }
  }
  return { local, session }
}

/**
 * Read fresh pages for one identity. Keep browser drafts, diagnostics and
 * integration links out of a file that may be opened on another device.
 * @param {string} email
 * @param {typeof import('../api/client.js').api} api
 * @param {AbortSignal} signal
 */
export async function buildAccountExport(email, api, signal) {
  const path = '/auth/account/export'
  const account = await api.get(path, { signal })
  if (!account?.id || account.email !== email)
    throw new Error('Your account changed. Reload before downloading.')
  const projects = []
  const contributions = []
  const cursors = new Set()
  let after = ''
  do {
    if (cursors.has(after))
      throw new Error('The download stopped because a page repeated. Please retry.')
    cursors.add(after)
    const page = await api.post(path + '/records', { account_id: account.id, after }, { signal })
    for (const { kind, ...record } of page.records) {
      if (kind === 'project') projects.push(record)
      else contributions.push({ kind, ...record })
    }
    after = page.next_cursor
  } while (after)
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    account,
    projects,
    contributions,
    summary: { projectCount: projects.length, contributionCount: contributions.length },
  }
}

/**
 * Remove Tenor preferences and unsaved drafts from this browser. The server session cookie
 * is left untouched so the person stays signed in.
 *
 * @returns {string[]} removed storage keys
 */
export function clearLocalPreferences() {
  const removed = []
  for (const kind of ['local', 'session']) {
    const store = safeStorage(kind)
    if (!store) continue
    const keys = []
    for (let index = 0; index < store.length; index += 1) {
      const key = store.key(index)
      if (key?.startsWith(STORAGE_PREFIX)) keys.push(key)
    }
    for (const key of keys) {
      store.removeItem(key)
      removed.push(key)
    }
  }
  return removed
}
