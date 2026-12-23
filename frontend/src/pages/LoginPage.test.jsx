import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from '../App.jsx'
import { clearSession, getSessionEmail } from '../api/client.js'

const project = {
  id: '11111111-1111-1111-1111-111111111111',
  title: 'Atlas migration',
  status: 'active',
  budget_limit: '2500.00',
  deadline: null,
  ai_enabled: true,
}

/**
 * @param {string} path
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

/**
 * Route mocked fetch calls to the smallest API surface the journey needs.
 *
 * @param {{loginStatus?: number, loginBody?: unknown, projects?: object[]}} [config]
 */
function mockApi({
  loginStatus = 200,
  loginBody = { email: 'owner@example.com' },
  projects = [project],
} = {}) {
  fetch.mockImplementation((url, options = {}) => {
    if (url.endsWith('/auth/session') && options.method === 'POST') {
      return Promise.resolve(jsonResponse(loginStatus, loginBody))
    }
    if (url.endsWith('/projects/page') && (!options.method || options.method === 'GET')) {
      return Promise.resolve(jsonResponse(200, { items: projects, next_cursor: null }))
    }
    return Promise.reject(new Error(`Unexpected request: ${options.method ?? 'GET'} ${url}`))
  })
}

async function renderApp() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  await screen.findByLabelText('Email')
}

describe('sign-in journey', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearSession()
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('signs in and shows the project table without a token in local storage', async () => {
    mockApi()
    const user = userEvent.setup()
    await renderApp()

    const email = screen.getByLabelText('Email')
    const password = screen.getByLabelText('Password')
    expect(email).toHaveAttribute('autocomplete', 'email')
    expect(password).toHaveAttribute('autocomplete', 'current-password')
    await user.type(email, 'owner@example.com')
    await user.type(password, 'correct horse')
    await user.click(screen.getByRole('button', { name: 'Show password' }))
    expect(password).toHaveAttribute('type', 'text')
    await user.click(screen.getByRole('button', { name: 'Hide password' }))
    expect(password).toHaveAttribute('type', 'password')
    expect(fetch).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Atlas migration' })).toBeInTheDocument()
    expect(window.localStorage.getItem('tenor.access_token')).toBeNull()
    expect(screen.getByText('owner@example.com')).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledWith(
      '/api/v1/auth/session',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ email: 'owner@example.com', password: 'correct horse' }),
      }),
    )
  })

  it('keeps both credentials in the form while requesting a second factor', async () => {
    const user = userEvent.setup()
    mockApi()
    fetch.mockResolvedValueOnce(
      jsonResponse(403, { detail: { code: 'mfa_required', message: 'Enter a code.' } }),
    )
    await renderApp()
    await user.type(screen.getByLabelText('Email'), 'owner@example.com')
    await user.type(screen.getByLabelText('Password'), 'correct horse')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(getSessionEmail()).toBeNull()
    await user.type(screen.getByLabelText('Authenticator or recovery code'), '123456')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({
      email: 'owner@example.com',
      password: 'correct horse',
      mfa_code: '123456',
    })
    expect(await screen.findByRole('heading', { name: 'Projects' })).toBeInTheDocument()
  })

  it('blocks submission and shows both field errors when the form is empty', async () => {
    mockApi()
    const user = userEvent.setup()
    await renderApp()

    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(screen.getByText('Enter your email address.')).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveFocus()
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Enter your email address.')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('shows the server error and stores no token when the credentials are rejected', async () => {
    mockApi({ loginStatus: 401, loginBody: { detail: 'Invalid email or password.' } })
    const user = userEvent.setup()
    await renderApp()

    await user.type(screen.getByLabelText('Email'), 'owner@example.com')
    await user.type(screen.getByLabelText('Password'), 'wrong-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.')
    expect(getSessionEmail()).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
  })
})
