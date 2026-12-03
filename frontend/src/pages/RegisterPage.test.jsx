import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from '../App.jsx'
import { getAccessToken, getSessionEmail } from '../api/client.js'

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
    if (url.endsWith('/auth/login') && options.method === 'POST') {
      return Promise.resolve(jsonResponse(200, { access_token: 'registered-token' }))
    }
    if (url.endsWith('/projects')) {
      return Promise.resolve(jsonResponse(200, []))
    }
    return Promise.reject(new Error(`Unexpected request: ${options.method ?? 'GET'} ${url}`))
  })
}

function renderApp() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/register']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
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
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('registers, signs in automatically and lands on the empty project table', async () => {
    mockRegisterAndLogin()
    const user = userEvent.setup()
    renderApp()

    await fillRegistration(user, { password: 'long-enough', confirm: 'long-enough' })
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument()
    expect(
      screen.getByText('No projects yet. Use New project to create the first one.'),
    ).toBeInTheDocument()
    expect(getAccessToken()).toBe('registered-token')
    expect(getSessionEmail()).toBe('new@example.com')
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      '/api/v1/auth/register',
      '/api/v1/auth/login',
      '/api/v1/projects',
    ])
  })

  it('rejects a password shorter than eight characters without calling the API', async () => {
    const user = userEvent.setup()
    renderApp()

    await fillRegistration(user, { password: 'short', confirm: 'short' })
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByText('Use at least 8 characters.')).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('flags every required field when the form is submitted empty', async () => {
    const user = userEvent.setup()
    renderApp()

    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByText('Enter your email address.')).toBeInTheDocument()
    expect(screen.getByText('Use at least 8 characters.')).toBeInTheDocument()
    expect(screen.getByText('Repeat the password.')).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('rejects mismatched confirmation even when the password is long enough', async () => {
    const user = userEvent.setup()
    renderApp()

    await fillRegistration(user, { password: 'long-enough', confirm: 'different-1' })
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
    expect(getAccessToken()).toBeNull()
  })
})
