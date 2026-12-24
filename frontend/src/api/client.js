const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'
let sessionEmail = null
let sessionNotice = ''
let sessionVersion = 0
const listeners = new Set()
let sessionChannel

// The cookie is shared by all tabs. Never send account data or session tokens.
export function watchSessionChanges(onChange) {
  if (typeof window.BroadcastChannel !== 'function') return
  try {
    sessionChannel = new window.BroadcastChannel('tenor-session')
  } catch {
    // Some privacy settings disable cross-tab communication.
    return
  }
  sessionChannel.onmessage = ({ data }) => {
    if (data !== 'session-changed') return
    clearSession()
    onChange()
  }
}

export function subscribeSession(listener) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getSessionVersion() {
  return sessionVersion
}

// Remove data written by releases that persisted browser credentials.
try {
  window.localStorage.removeItem('tenor.access_token')
  window.localStorage.removeItem('tenor.email')
} catch {
  // Browser authentication uses cookies independently of local storage.
}

function parseDelay(header) {
  if (!header) return null
  const seconds = /^\d+$/.test(header)
    ? Number(header)
    : Math.ceil((Date.parse(header) - Date.now()) / 1000)
  return Number.isSafeInteger(seconds) && seconds > 0 ? seconds : null
}

/**
 * An HTTP error from the API, carrying the status code and the server message.
 */
export class ApiError extends Error {
  /**
   * @param {string} message
   * @param {number} status
   * @param {unknown} [payload]
   * @param {Response} [response]
   */
  constructor(message, status, payload, response = undefined) {
    const requestId = response?.headers.get('x-request-id')
    const reference = /^[a-f0-9]{32}$/.test(requestId ?? '') ? requestId : null
    const retryAfter = parseDelay(response?.headers.get('retry-after'))
    if (retryAfter && (status === 429 || status === 503)) {
      message += ` Try again in ${retryAfter} ${retryAfter === 1 ? 'second' : 'seconds'}.`
    }
    if (reference && status >= 500) message += ` Support ID ${reference.slice(0, 12)}.`
    super(message)
    this.requestId = reference
    this.retryAfter = retryAfter
    this.name = 'ApiError'
    this.status = status
    this.payload = payload
  }
}

/**
 * @returns {string|null}
 */
export function getSessionEmail() {
  return sessionEmail
}

/**
 * @param {string} email
 */
export function saveSession(email) {
  if (!email?.trim()) throw new ApiError('The server did not confirm your session.', 502)
  sessionNotice = ''
  sessionEmail = email
  sessionVersion += 1
  listeners.forEach((listener) => listener())
}

// The route guard owns the sign-out redirect. Keep its message in this tab only.
export function getSessionNotice() {
  return sessionNotice
}

export function clearSession(notice = '') {
  sessionNotice = notice
  sessionEmail = null
  sessionVersion += 1
  listeners.forEach((listener) => listener())
}

/**
 * Turn a FastAPI error body into one readable message.
 *
 * @param {unknown} payload
 * @returns {string}
 */
function errorMessage(payload) {
  if (payload && typeof payload === 'object' && 'detail' in payload) {
    const { detail } = payload
    if (typeof detail === 'string') return detail
    if (
      detail &&
      typeof detail === 'object' &&
      'message' in detail &&
      typeof detail.message === 'string'
    )
      return detail.message
    if (Array.isArray(detail)) {
      const parts = detail
        .map((item) => (item && typeof item.msg === 'string' ? item.msg : null))
        .filter(Boolean)
      if (parts.length > 0) return parts.join('. ')
    }
  }
  return 'Something went wrong on our side. Try again in a moment.'
}

/**
 * Fetch wrapper: sends browser credentials, parses JSON and throws ApiError with
 * status and message on any non-2xx response.
 *
 * @param {string} path Path after /api/v1, for example "/projects".
 * @param {object} [options]
 * @param {string} [options.method]
 * @param {unknown} [options.body] JSON-serialisable request body.
 * @param {boolean} [options.auth] Send the session cookie (default true).
 * @param {AbortSignal} [options.signal]
 * @returns {Promise<any>}
 */
async function apiRequest(path, { method = 'GET', body, auth = true, signal } = {}) {
  const controller = new AbortController()
  const abort = () => controller.abort(signal.reason)
  if (signal?.aborted) throw signal.reason
  signal?.addEventListener('abort', abort, { once: true })
  // The deadline includes reading the response body. Mutations are never replayed.
  const deadline = setTimeout(() => controller.abort(), method === 'GET' ? 30000 : 90000)
  try {
    return await sendRequest(path, { method, body, auth, signal: controller.signal })
  } catch (error) {
    if (signal?.aborted) throw signal.reason
    if (controller.signal.aborted) {
      throw new ApiError(
        method === 'GET'
          ? 'The request timed out. Please try again.'
          : 'The request timed out. Check the latest saved state before retrying.',
        408,
      )
    }
    throw error
  } finally {
    clearTimeout(deadline)
    signal?.removeEventListener('abort', abort)
  }
}

async function sendRequest(path, { method, body, auth, signal }) {
  const headers = { Accept: 'application/json' }
  const version = getSessionVersion()
  if (method !== 'GET') headers['X-Tenor-Request'] = '1'
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      signal,
      headers,
      credentials: auth ? 'include' : 'omit',
      referrerPolicy: 'no-referrer',
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    if (signal?.aborted) throw signal.reason
    throw new ApiError(
      method === 'GET'
        ? 'Could not reach Tenor. Check your connection and try again.'
        : 'The connection was interrupted. Check whether your changes were saved before retrying.',
      0,
    )
  }

  const contentType = response.headers.get('content-type') ?? ''
  let payload = null
  if (response.status !== 204 && contentType.includes('application/json')) {
    try {
      payload = await response.json()
    } catch {
      if (response.ok) throw new ApiError('The server returned unreadable JSON.', response.status)
    }
  } else if (response.ok && response.status !== 204) {
    throw new ApiError('The server returned an unexpected response format.', response.status)
  }

  if (!response.ok) {
    if (auth && response.status === 401 && getSessionEmail() && getSessionVersion() === version)
      clearSession()
    throw new ApiError(errorMessage(payload), response.status, payload, response)
  }

  if (
    (path === '/auth/session' && (method === 'POST' || method === 'DELETE')) ||
    (path === '/auth/sessions' && method === 'DELETE') ||
    path === '/auth/account/delete' ||
    path === '/auth/password/change' ||
    path === '/auth/password/reset'
  ) {
    sessionChannel?.postMessage('session-changed')
  }
  return payload
}

export const api = {
  /**
   * @param {string} path
   * @param {{auth?: boolean, signal?: AbortSignal}} [options]
   */
  get: (path, options) => apiRequest(path, { ...options, method: 'GET' }),
  /**
   * @param {string} path
   * @param {unknown} body
   * @param {{auth?: boolean, signal?: AbortSignal}} [options]
   */
  post: (path, body, options) => apiRequest(path, { ...options, method: 'POST', body }),
  /**
   * @param {string} path
   * @param {unknown} body
   * @param {{auth?: boolean}} [options]
   */
  patch: (path, body, options) => apiRequest(path, { ...options, method: 'PATCH', body }),
  put: (path, body) => apiRequest(path, { method: 'PUT', body }),
  delete: (path) => apiRequest(path, { method: 'DELETE' }),
}
