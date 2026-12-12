import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'

import App from './App.jsx'
import { clearSession } from './api/client.js'

/**
 * @param {string[]} initialEntries
 */
function renderApp(initialEntries) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('App', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
    clearSession()
  })

  afterEach(() => vi.unstubAllGlobals())

  it('shows the sign-in page at /login', () => {
    renderApp(['/login'])

    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Create one' })).toHaveAttribute('href', '/register')
    expect(document.title).toBe('Sign in | Tenor')
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, follow',
    )
  })

  it('offers keyboard access to the main content and recovery from missing routes', async () => {
    const user = userEvent.setup()
    renderApp(['/missing'])

    await user.tab()
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('main')).toHaveFocus()
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Go home' }))
    expect(document.title).toBe('Tenor | Requirements and change impact')
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'index, follow',
    )
  })

  it('redirects a signed-out visitor from /projects to /login', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 401 })))
    renderApp(['/projects'])

    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
  })

  it('lets a signed-out visitor edit, audit and trace a requirement before choosing sign-in', async () => {
    const user = userEvent.setup()
    const view = renderApp(['/'])

    await user.click(screen.getByRole('link', { name: 'Try the workspace' }))
    expect(screen.getByRole('heading', { name: 'Library lending portal' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Review draft' }))
    expect(screen.getByText(/replace “quickly”/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Edit requirements' }))
    await user.click(screen.getByRole('button', { name: 'Use example edit' }))
    await user.click(screen.getByRole('button', { name: 'Review draft' }))
    expect(screen.queryByText(/replace “quickly”/i)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'View change impact →' }))
    const impact = within(screen.getByRole('list', { name: 'Affected requirements' }))
    expect(impact.getByText('Catalogue search')).toBeInTheDocument()
    expect(impact.getByText('Search by author and verify response time')).toBeInTheDocument()
    const model = within(screen.getByRole('region', { name: 'Interactive trace model' }))
    expect(model.getByText('Catalogue search')).toBeInTheDocument()
    await user.click(model.getByText('Test case', { selector: 'button' }))
    expect(model.getByText('Search by author and verify response time')).toBeInTheDocument()

    view.unmount()
    renderApp(['/trial'])
    expect(screen.getByRole('textbox', { name: 'Working draft' }).value).toContain('500 ms')
    await user.click(screen.getByRole('link', { name: 'Sign in' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
  })

  it('saves guest map components, connections and positions in the browser', async () => {
    const user = userEvent.setup()
    const view = renderApp(['/trial'])
    const map = within(screen.getByRole('region', { name: 'Build your map' }))
    await user.click(await map.findByRole('button', { name: 'Edit map' }))
    await user.click(map.getByRole('button', { name: 'Add component' }))
    await user.type(map.getByRole('textbox', { name: 'Component name' }), 'Book index')
    await user.type(map.getByRole('textbox', { name: 'Responsibility' }), 'Index titles')
    await user.click(map.getByRole('checkbox', { name: /REQ-01/ }))
    const position = map.getByRole('spinbutton', { name: 'Left / right' })
    await user.clear(position)
    await user.type(position, '4')
    await user.tab()
    await user.click(map.getByRole('button', { name: 'Add connection' }))
    const link = within(map.getByRole('region', { name: 'Connection 2' }))
    await user.selectOptions(link.getByLabelText('To component'), 'REQ-01')
    await user.type(link.getByLabelText('Connection label'), 'Index lookup')
    await user.click(map.getByRole('button', { name: 'Save sample map' }))
    expect(map.getByRole('status', { name: '' })).toHaveTextContent('Map saved in this browser.')

    view.unmount()
    renderApp(['/trial'])
    const reopened = within(screen.getByRole('region', { name: 'Build your map' }))
    await user.selectOptions(await reopened.findByLabelText('Inspect component'), 'Book index')
    expect(reopened.getByText(/Index lookup/)).toBeInTheDocument()
    await user.click(reopened.getByRole('button', { name: 'Edit map' }))
    expect(reopened.getByRole('spinbutton', { name: 'Left / right' })).toHaveValue(4)
  })

  it('saves homepage changes and reopens the edited map', async () => {
    const user = userEvent.setup()
    const view = renderApp(['/'])
    const map = within(screen.getByRole('region', { name: 'Architecture map' }))
    await user.click(map.getByRole('button', { name: 'Connect' }))
    await user.click(map.getByRole('button', { name: 'Start from selected' }))
    await user.selectOptions(map.getByLabelText('Selected component'), 'REQ-02')
    expect(map.getByText('Connected Catalogue search to Reservations service.')).toBeInTheDocument()

    const name = map.getByRole('textbox', { name: 'Component name' })
    await user.clear(name)
    await user.type(name, 'Search index')
    await user.click(map.getByRole('button', { name: 'Save map' }))
    expect(map.getByText('Map saved in this browser.')).toBeInTheDocument()

    view.unmount()
    renderApp(['/'])
    const reopened = within(screen.getByRole('region', { name: 'Architecture map' }))
    expect(reopened.getByRole('textbox', { name: 'Component name' })).toHaveValue('Search index')
    expect(
      reopened.getByRole('button', {
        name: 'Remove connection from Search index to Reservations service',
      }),
    ).toBeInTheDocument()
  })

  it('hands a guest map through sign-in and reopens it with empty browser storage', async () => {
    const user = userEvent.setup()
    const email = 'editor@example.com'
    let signedIn = false
    let account = { account_id: 'test-account', version: 0, map: null }
    const fetchApi = vi.fn(async (url, options) => {
      if (url.endsWith('/auth/session') && options.method === 'POST') {
        signedIn = true
        return Response.json({ email })
      }
      if (!url.endsWith('/account/map')) throw new Error(`Unexpected request to ${url}`)
      if (!signedIn) return Response.json({ detail: 'Sign in' }, { status: 401 })
      if (options.method === 'PUT') {
        const { account_id, expected_version, map } = JSON.parse(options.body)
        expect(account_id).toBe(account.account_id)
        if (account.version !== expected_version) return Response.json({}, { status: 409 })
        account = { ...account, version: account.version + 1, map }
      }
      return Response.json(account)
    })
    vi.stubGlobal('fetch', fetchApi)
    const view = renderApp(['/'])
    const map = within(screen.getByRole('region', { name: 'Architecture map' }))
    await user.click(map.getByRole('button', { name: 'Connect' }))
    await user.click(map.getByRole('button', { name: 'Start from selected' }))
    await user.selectOptions(map.getByLabelText('Selected component'), 'REQ-02')
    const name = map.getByRole('textbox', { name: 'Component name' })
    await user.clear(name)
    await user.type(name, 'Portable search')
    await user.click(map.getByText('Set component position'))
    const coordinate = map.getByRole('spinbutton', { name: 'Left / right' })
    await user.clear(coordinate)
    await user.type(coordinate, '4.25')
    await user.tab()
    await user.click(map.getByRole('button', { name: 'Save to account' }))
    await screen.findByRole('heading', { name: 'Sign in' })
    await user.type(screen.getByLabelText('Email'), email)
    await user.type(screen.getByLabelText('Password'), 'test-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Map saved to your account.')).toBeInTheDocument()
    expect(account.map.layout['REQ-01'].x).toBe(4.25)
    expect(window.sessionStorage.length).toBe(0)
    expect(window.localStorage.getItem('tenor.trial.architecture.v1')).toBeNull()

    view.unmount()
    clearSession()
    renderApp(['/'])
    const reopened = within(screen.getByRole('region', { name: 'Architecture map' }))
    const reopenedName = reopened.getByRole('textbox', { name: 'Component name' })
    await waitFor(() => expect(reopenedName).toHaveValue('Portable search'))
    expect(
      reopened.getByRole('button', {
        name: 'Remove connection from Portable search to Reservations service',
      }),
    ).toBeInTheDocument()

    await user.clear(reopenedName)
    await user.type(reopenedName, 'Unsaved edit')
    account = { ...account, version: 2 }
    await user.click(reopened.getByRole('button', { name: 'Save to account' }))
    expect(await reopened.findByRole('button', { name: 'Open saved map' })).toBeInTheDocument()
    expect(reopenedName).toHaveValue('Unsaved edit')
    await user.click(reopened.getByRole('button', { name: 'Open saved map' }))
    expect(reopenedName).toHaveValue('Portable search')
  })
})
