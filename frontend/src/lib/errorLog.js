/**
 * Client-side error diagnostics: capture uncaught errors in a bounded local buffer,
 * redact personal and secret-looking text, and let a person download a support report.
 */

export const ERROR_LOG_KEY = 'tenor.error-log.v1'
const MAX_ENTRIES = 20
let listenersInstalled = false

function storage() {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

/**
 * Remove query strings, fragments, email addresses and token-shaped strings.
 *
 * @param {unknown} value
 */
export function redactText(value) {
  let text = String(value ?? '')
  text = text.replace(/https?:\/\/[^\s)]+/g, (raw) => {
    try {
      const url = new URL(raw)
      return `${url.origin}${url.pathname}`
    } catch {
      return '[url]'
    }
  })
  text = text.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[email]')
  text = text.replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [token]')
  text = text.replace(/\b[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, '[token]')
  return text
}

/**
 * @returns {Array<{ id: string, time: string, message: string, source: string, stack: string }>}
 */
export function getClientErrors() {
  const store = storage()
  if (!store) return []
  try {
    const parsed = JSON.parse(store.getItem(ERROR_LOG_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function clearClientErrors() {
  storage()?.removeItem(ERROR_LOG_KEY)
}

/**
 * @param {{ message?: unknown, source?: unknown, stack?: unknown }} input
 */
export function recordClientError({ message, source, stack } = {}) {
  const store = storage()
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    time: new Date().toISOString(),
    message: redactText(message || 'Unknown error').slice(0, 300),
    source: redactText(source || '').slice(0, 200),
    stack: redactText(stack || '').slice(0, 800),
  }
  const next = [...getClientErrors(), entry].slice(-MAX_ENTRIES)
  try {
    store?.setItem(ERROR_LOG_KEY, JSON.stringify(next))
  } catch {
    // Storage may be full or disabled; the error is still shown on screen.
  }
  return entry
}

/**
 * Attach listeners for uncaught errors and rejected promises. Safe to call once.
 */
export function installErrorTracking() {
  if (listenersInstalled || typeof window === 'undefined') return () => {}
  listenersInstalled = true
  const onError = (event) => {
    recordClientError({
      message: event.message || event.error?.message,
      source: event.filename ?? '',
      stack: event.error?.stack ?? '',
    })
  }
  const onRejection = (event) => {
    const reason = event.reason
    recordClientError({
      message: typeof reason === 'string' ? reason : reason?.message,
      source: 'unhandledrejection',
      stack: reason?.stack ?? '',
    })
  }
  window.addEventListener('error', onError)
  window.addEventListener('unhandledrejection', onRejection)
  return () => {
    window.removeEventListener('error', onError)
    window.removeEventListener('unhandledrejection', onRejection)
    listenersInstalled = false
  }
}

/**
 * A plain-text support report with redacted values and bounded length.
 *
 * @param {{ page?: string }} [options]
 */
export function formatDiagnostics({ page } = {}) {
  const location =
    page ??
    (typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'unknown')
  const lines = [
    'Tenor diagnostics report',
    `Generated: ${new Date().toISOString()}`,
    `Page: ${redactText(location)}`,
    `Errors: ${getClientErrors().length}`,
    '',
  ]
  for (const entry of getClientErrors()) {
    lines.push(`[${entry.time}] ${entry.message}`)
    if (entry.source) lines.push(`  Source: ${entry.source}`)
    if (entry.stack) lines.push(`  ${entry.stack.split('\n').join('\n  ')}`)
    lines.push('')
  }
  return lines.join('\n')
}
