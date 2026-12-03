import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError, api, clearSession, getAccessToken, saveSession } from './client.js'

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
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('attaches the saved bearer token and serialises the JSON body', async () => {
    saveSession('token-123', 'owner@example.com')
    fetch.mockResolvedValueOnce(jsonResponse(200, { id: 'p1' }))

    await api.post('/projects', { title: 'Atlas' })

    const [url, options] = fetch.mock.calls[0]
    expect(url).toBe('/api/v1/projects')
    expect(options.method).toBe('POST')
    expect(options.headers.Authorization).toBe('Bearer token-123')
    expect(options.headers['Content-Type']).toBe('application/json')
    expect(options.body).toBe('{"title":"Atlas"}')
  })

  it('omits the bearer token when auth is disabled', async () => {
    saveSession('token-123', 'owner@example.com')
    fetch.mockResolvedValueOnce(jsonResponse(200, { access_token: 'new' }))

    await api.post('/auth/login', { email: 'a@b.c', password: 'secret123' }, { auth: false })

    expect(fetch.mock.calls[0][1].headers.Authorization).toBeUndefined()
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
    saveSession('stale-token', 'owner@example.com')
    fetch.mockResolvedValueOnce(jsonResponse(401, { detail: 'Invalid or expired token.' }))

    await expect(api.get('/projects')).rejects.toMatchObject({ status: 401 })

    expect(getAccessToken()).toBeNull()
  })

  it('reports an unreachable API with status 0', async () => {
    fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'))

    await expect(api.get('/projects')).rejects.toMatchObject({
      status: 0,
      message: 'Could not reach the API. Is the server running?',
    })
  })

  it('returns null for a 204 response without reading a body', async () => {
    clearSession()
    const response = new Response(null, { status: 204 })
    fetch.mockResolvedValueOnce(response)

    await expect(api.get('/health')).resolves.toBeNull()
  })
})
