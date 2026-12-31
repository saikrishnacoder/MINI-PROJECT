import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from '../App.jsx'
import { clearSession, getSessionEmail } from '../api/client.js'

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

function mockRegisterAndLogin() {
  fetch.mockImplementation((url, options = {}) => {
    if (url.endsWith('/auth/register') && options.method === 'POST') {
      return Promise.resolve(jsonResponse(201, { id: 'u1', email: 'new@example.com' }))
    }
    if (url.endsWith('/auth/session') && options.method === 'POST') {
      return Promise.resolve(jsonResponse(200, { email: 'new@example.com' }))
    }
    if (url.endsWith('/projects/page')) {
      return Promise.resolve(jsonResponse(200, { items: [], next_cursor: null }))
    }
    return Promise.reject(new Error(`Unexpected request: ${options.method ?? 'GET'} ${url}`))
  })
}

async function renderApp() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/register']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  await screen.findByLabelText('Email')
}

/**
 * @param {import('@testing-library/user-event').UserEvent} user
 */
async function fillRegistration(user, { password, confirm }) {
  await user.type(screen.getByLabelText(/Full name/), 'Ada Lovelace')
  await user.type(screen.getByLabelText('Email'), 'new@example.com')
  await user.type(screen.getByLabelText(/^Password/), password)
  await user.type(screen.getByLabelText('Confirm password'), confirm)
}

describe('registration journey', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearSession()
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('offers sign-in recovery after registration succeeds but session creation fails', async () => {
    fetch
      .mockResolvedValueOnce(jsonResponse(201, { email: 'new@example.com' }))
      .mockResolvedValueOnce(jsonResponse(503, { detail: 'Please retry later.' }))
    const user = userEvent.setup()
    await renderApp()
    await fillRegistration(user, { password: 'test-pass', confirm: 'test-pass' })
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Your account was created')
    expect(screen.queryByRole('button', { name: 'Create account' })).toBeNull()
    await user.click(screen.getByRole('link', { name: 'Sign in' }))
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('waits for mailbox proof before opening the idea library', async () => {
    const user = userEvent.setup()
    mockRegisterAndLogin()
    fetch
      .mockResolvedValueOnce(jsonResponse(201, { email: 'new@example.com', email_verified: false }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    await renderApp()
    await fillRegistration(user, { password: 'correct horse', confirm: 'correct horse' })
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(getSessionEmail()).toBeNull()
    expect(fetch).toHaveBeenCalledTimes(1)
    const verificationCode = screen.getByLabelText('Verification code')
    expect(verificationCode).toHaveAttribute('maxlength', '6')
    expect(verificationCode).toHaveAttribute('inputmode', 'numeric')
    await user.type(verificationCode, '012345')
    await user.click(screen.getByRole('button', { name: 'Verify and sign in' }))
    expect(await screen.findByRole('heading', { name: 'Startup ideas' })).toBeInTheDocument()
    expect(fetch.mock.calls[1][0]).toBe('/api/v1/auth/verify-email')
    expect(JSON.parse(fetch.mock.calls[1][1].body).code).toBe('012345')
    expect(fetch.mock.calls[2][0]).toBe('/api/v1/auth/session')
  })

  it('registers, signs in automatically and opens the idea library', async () => {
    mockRegisterAndLogin()
    const user = userEvent.setup()
    await renderApp()

    await fillRegistration(user, { password: 'long-enough', confirm: 'long-enough' })
    const password = screen.getByLabelText('Password')
    const confirmation = screen.getByLabelText('Confirm password')
    expect(screen.getByLabelText('Email')).toHaveAttribute('autocomplete', 'email')
    expect(password).toHaveAttribute('autocomplete', 'new-password')
    expect(confirmation).toHaveAttribute('autocomplete', 'new-password')
    await user.click(screen.getByRole('button', { name: 'Show password' }))
    expect(password).toHaveAttribute('type', 'text')
    expect(confirmation).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: 'Show password confirmation' }))
    expect(confirmation).toHaveAttribute('type', 'text')
    await user.click(screen.getByRole('button', { name: 'Hide password confirmation' }))
    expect(confirmation).toHaveAttribute('type', 'password')
    expect(fetch).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Startup ideas' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Start a project' })).toBeInTheDocument()
    expect(window.localStorage.getItem('tenor.access_token')).toBeNull()
    expect(getSessionEmail()).toBe('new@example.com')
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      '/api/v1/auth/register',
      '/api/v1/auth/session',
    ])
  })

  it('rejects a password shorter than eight characters without calling the API', async () => {
    const user = userEvent.setup()
    await renderApp()

    await fillRegistration(user, { password: 'short', confirm: 'short' })
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByText('Use at least 8 characters.')).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('rejects a repetitive password before calling the API', async () => {
    const user = userEvent.setup()
    await renderApp()

    await fillRegistration(user, { password: 'aaaaaaaa', confirm: 'aaaaaaaa' })
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(
      screen.getByText('Use at least 4 different characters and avoid excessive repetition.'),
    ).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('flags every required field when the form is submitted empty', async () => {
    const user = userEvent.setup()
    await renderApp()

    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByText('Enter your email address.')).toBeInTheDocument()
    expect(screen.getByText('Use at least 8 characters.')).toBeInTheDocument()
    expect(screen.getByText('Repeat the password.')).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('rejects mismatched confirmation even when the password is long enough', async () => {
    const user = userEvent.setup()
    await renderApp()

    await fillRegistration(user, { password: 'long-enough', confirm: 'different-1' })
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
    expect(getSessionEmail()).toBeNull()
  })
})
