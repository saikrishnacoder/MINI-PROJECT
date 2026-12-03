const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'
const TOKEN_KEY = 'tenor.access_token'
const EMAIL_KEY = 'tenor.email'

/**
 * An HTTP error from the API, carrying the status code and the server message.
 */
export class ApiError extends Error {
  /**
   * @param {string} message
   * @param {number} status
   * @param {unknown} [payload]
   */
  constructor(message, status, payload) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.payload = payload
  }
}

/**
 * @returns {string|null}
 */
export function getAccessToken() {
  return window.localStorage.getItem(TOKEN_KEY)
}

/**
 * @returns {string|null}
 */
export function getSessionEmail() {
  return window.localStorage.getItem(EMAIL_KEY)
}

/**
 * @param {string} token
 * @param {string} email
 */
export function saveSession(token, email) {
  window.localStorage.setItem(TOKEN_KEY, token)
  window.localStorage.setItem(EMAIL_KEY, email)
}

export function clearSession() {
  window.localStorage.removeItem(TOKEN_KEY)
  window.localStorage.removeItem(EMAIL_KEY)
}

/**
 * Turn a FastAPI error body into one readable message.
 *
 * @param {unknown} payload
 * @param {number} status
 * @returns {string}
 */
function errorMessage(payload, status) {
  if (payload && typeof payload === 'object' && 'detail' in payload) {
    const { detail } = payload
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail)) {
      const parts = detail
        .map((item) => (item && typeof item.msg === 'string' ? item.msg : null))
        .filter(Boolean)
      if (parts.length > 0) return parts.join('. ')
    }
  }
  return `Request failed with status ${status}`
}

/**
 * Fetch wrapper: adds the bearer token, parses JSON and throws ApiError with
 * status and message on any non-2xx response.
 *
 * @param {string} path Path after /api/v1, for example "/projects".
 * @param {object} [options]
 * @param {string} [options.method]
 * @param {unknown} [options.body] JSON-serialisable request body.
 * @param {boolean} [options.auth] Attach the bearer token (default true).
 * @returns {Promise<any>}
 */
export async function apiRequest(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { Accept: 'application/json' }
  const token = getAccessToken()

  if (auth && token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError('Could not reach the API. Is the server running?', 0)
  }

  const contentType = response.headers.get('content-type') ?? ''
  let payload = null
  if (contentType.includes('application/json')) {
    payload = await response.json().catch(() => null)
  } else if (response.status !== 204) {
    await response.text().catch(() => '')
  }

  if (!response.ok) {
    if (response.status === 401) clearSession()
    throw new ApiError(errorMessage(payload, response.status), response.status, payload)
  }

  return payload
}

export const api = {
  /**
   * @param {string} path
   * @param {{auth?: boolean}} [options]
   */
  get: (path, options) => apiRequest(path, { ...options, method: 'GET' }),
  /**
   * @param {string} path
   * @param {unknown} body
   * @param {{auth?: boolean}} [options]
   */
  post: (path, body, options) => apiRequest(path, { ...options, method: 'POST', body }),
  /**
   * @param {string} path
   * @param {unknown} body
   * @param {{auth?: boolean}} [options]
   */
  patch: (path, body, options) => apiRequest(path, { ...options, method: 'PATCH', body }),
}
