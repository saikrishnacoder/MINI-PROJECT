import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError, api, clearSession, getSessionEmail, saveSession } from './client.js'

/**
 * @param {number} status
 * @param {unknown} body
 * @returns {Response}
 */
function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

describe('api client', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearSession()
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sends cookies and the browser request header with a JSON mutation', async () => {
    saveSession('owner@example.com')
    fetch.mockResolvedValueOnce(jsonResponse(200, { id: 'p1' }))

    await api.post('/projects', { title: 'Atlas' })

    const [url, options] = fetch.mock.calls[0]
    expect(url).toBe('/api/v1/projects')
    expect(options.method).toBe('POST')
    expect(options.credentials).toBe('include')
    expect(options.headers.Authorization).toBeUndefined()
    expect(options.headers['X-Tenor-Request']).toBe('1')
    expect(options.headers['Content-Type']).toBe('application/json')
    expect(options.body).toBe('{"title":"Atlas"}')
  })

  it('omits cookies when auth is disabled', async () => {
    saveSession('owner@example.com')
    fetch.mockResolvedValueOnce(jsonResponse(200, { access_token: 'new' }))

    await api.post('/auth/login', { email: 'a@b.c', password: 'secret123' }, { auth: false })

    expect(fetch.mock.calls[0][1].credentials).toBe('omit')
  })

  it('throws an ApiError carrying the status and the FastAPI detail string', async () => {
    fetch.mockResolvedValueOnce(jsonResponse(409, { detail: 'Email is already registered.' }))

    const error = await api.post('/auth/register', {}).catch((caught) => caught)

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(409)
    expect(error.message).toBe('Email is already registered.')
  })

  it('joins validation detail messages into one readable error', async () => {
    fetch.mockResolvedValueOnce(
      jsonResponse(422, {
        detail: [{ msg: 'field required' }, { loc: ['body'], msg: 'value is not valid' }],
      }),
    )

    const error = await api.post('/projects', {}).catch((caught) => caught)

    expect(error.message).toBe('field required. value is not valid')
  })

  it('clears the stored session on a 401 response', async () => {
    saveSession('owner@example.com')
    fetch.mockResolvedValueOnce(jsonResponse(401, { detail: 'Invalid or expired token.' }))

    await expect(api.get('/projects')).rejects.toMatchObject({ status: 401 })

    expect(getSessionEmail()).toBeNull()
  })

  it('reports an unreachable API with status 0', async () => {
    fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'))

    await expect(api.get('/projects')).rejects.toMatchObject({
      status: 0,
      message: 'Could not reach Tenor. Check your connection and try again.',
    })
  })

  it.each([
    ['text/html', '<html></html>'],
    ['application/json', '{'],
  ])('rejects a malformed %s success body', async (type, body) => {
    fetch.mockResolvedValueOnce(new Response(body, { headers: { 'content-type': type } }))
    await expect(api.get('/projects')).rejects.toBeInstanceOf(ApiError)
  })

  it('does not clear a newer login for the same email on a late 401', async () => {
    saveSession('owner@example.com')
    fetch.mockResolvedValueOnce(jsonResponse(401, {}))
    const oldRequest = api.get('/projects')
    saveSession('owner@example.com')
    await expect(oldRequest).rejects.toMatchObject({ status: 401 })
    expect(getSessionEmail()).toBe('owner@example.com')
  })

  it('forwards cancellation to fetch without turning it into a connectivity warning', async () => {
    const abort = new AbortController()
    fetch.mockImplementationOnce(
      (_, { signal }) =>
        new Promise((_, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason))
        }),
    )
    const pending = api.get('/projects', { signal: abort.signal })
    abort.abort()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    expect(fetch.mock.calls[0][1].signal.aborted).toBe(true)
  })

  it('bounds a stalled read and never resends it', async () => {
    vi.useFakeTimers()
    try {
      fetch.mockImplementationOnce(
        (_, { signal }) =>
          new Promise((_, reject) => {
            signal.addEventListener('abort', () => reject(signal.reason))
          }),
      )
      const result = expect(api.get('/projects')).rejects.toMatchObject({ status: 408 })
      await vi.advanceTimersByTimeAsync(30000)
      await result
      expect(fetch).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('reports the server wait time and a short support ID without replaying writes', async () => {
    const ref = '7b9a54fbce621aadee235a67feff9631'
    fetch.mockResolvedValueOnce(
      Response.json(
        { detail: 'Service temporarily unavailable.' },
        {
          status: 503,
          headers: { 'Retry-After': '12', 'X-Request-ID': ref },
        },
      ),
    )
    await expect(api.post('/auth/session', {})).rejects.toMatchObject({
      status: 503,
      retryAfter: 12,
      requestId: ref,
      message: 'Service temporarily unavailable. Try again in 12 seconds. Support ID 7b9a54fbce62.',
    })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('ignores invalid request IDs and honours HTTP date retry delays', async () => {
    const now = Date.parse('2030-01-01T00:00:00Z')
    vi.useFakeTimers({ now })
    try {
      fetch.mockResolvedValueOnce(
        Response.json(
          { detail: 'Too many requests.' },
          {
            status: 429,
            headers: {
              'Retry-After': new Date(now + 7000).toUTCString(),
              'X-Request-ID': 'untrusted',
            },
          },
        ),
      )
      await expect(api.get('/projects')).rejects.toMatchObject({
        requestId: null,
        retryAfter: 7,
        message: 'Too many requests. Try again in 7 seconds.',
      })
    } finally {
      vi.useRealTimers()
    }
  })

  it('returns null for a 204 response without reading a body', async () => {
    clearSession()
    const response = new Response(null, { status: 204 })
    fetch.mockResolvedValueOnce(response)

    await expect(api.get('/health')).resolves.toBeNull()
  })
})
