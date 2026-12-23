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
 * @param {{ email?: string|null, projects?: unknown[], exportedAt?: Date }} input
 */
export function buildAccountExport({ email, projects = [], exportedAt = new Date() } = {}) {
  const preferences = collectLocalPreferences()
  const settingsCount =
    Object.keys(preferences.local).length + Object.keys(preferences.session).length
  return {
    exportedAt: exportedAt.toISOString(),
    account: { email: email ?? '' },
    projects,
    localPreferences: preferences,
    summary: {
      projectCount: projects.length,
      localPreferenceCount: settingsCount,
    },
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
