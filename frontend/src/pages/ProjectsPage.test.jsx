import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from '../App.jsx'
import { getSessionEmail, saveSession } from '../api/client.js'

const existingProject = {
  id: '11111111-1111-1111-1111-111111111111',
  title: 'Atlas migration',
  status: 'active',
  budget_limit: '2500.00',
  deadline: '2026-06-30',
  ai_enabled: true,
}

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

function projectPage(items, next_cursor = null) {
  return jsonResponse(200, { items, next_cursor })
}

function renderProjectsPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/projects']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('projects screen', () => {
  beforeEach(() => {
    window.localStorage.clear()
    saveSession('owner@example.com')
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders the project table with formatted budget, deadline and AI state', async () => {
    fetch.mockResolvedValueOnce(projectPage([existingProject]))
    renderProjectsPage()

    expect(await screen.findByRole('link', { name: 'Atlas migration' })).toBeInTheDocument()
    const row = screen.getByRole('row', { name: /Atlas migration/ })
    expect(within(row).getByText('2,500.00')).toBeInTheDocument()
    expect(within(row).getByText('2026-06-30')).toBeInTheDocument()
    expect(within(row).getByText('On')).toBeInTheDocument()
    expect(screen.getByText('1 project')).toBeInTheDocument()
  })

  it('creates a project, sends the exact payload and shows the new row', async () => {
    const created = { ...existingProject, id: 'p2', title: 'Borealis audit', budget_limit: null }
    let listCalls = 0
    fetch.mockImplementation((url, options = {}) => {
      if (url.endsWith('/projects') && options.method === 'POST') {
        return Promise.resolve(jsonResponse(201, created))
      }
      if (url.endsWith('/projects/page')) {
        listCalls += 1
        return Promise.resolve(projectPage(listCalls === 1 ? [] : [created]))
      }
      return Promise.reject(new Error(`Unexpected request: ${url}`))
    })
    const user = userEvent.setup()
    renderProjectsPage()

    expect(await screen.findByRole('heading', { name: 'No projects yet' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Create a blank project' }))
    await user.type(screen.getByLabelText('Title'), 'Borealis audit')
    await user.click(screen.getByRole('button', { name: 'Create project' }))

    expect(await screen.findByRole('link', { name: 'Borealis audit' })).toBeInTheDocument()
    const postCall = fetch.mock.calls.find(([, options]) => options?.method === 'POST')
    expect(postCall[0]).toBe('/api/v1/projects')
    expect(JSON.parse(postCall[1].body)).toEqual({
      title: 'Borealis audit',
      description: null,
      budget_limit: null,
      deadline: null,
      ai_enabled: true,
    })
    expect(listCalls).toBe(2)
  })

  it('offers guided setup and blank creation when the workspace has no projects', async () => {
    fetch.mockResolvedValueOnce(projectPage([]))
    const user = userEvent.setup()
    renderProjectsPage()

    const setup = await screen.findByRole('link', { name: 'Start guided setup' })
    expect(setup).toHaveAttribute('href', '/start')
    expect(screen.getByRole('button', { name: 'Create a blank project' })).toBeInTheDocument()

    await user.click(setup)
    expect(
      await screen.findByRole('heading', { name: 'Start with a clear brief.' }),
    ).toBeInTheDocument()
  })

  it.each([null, {}, { id: '' }])(
    'retains the form if creation returns an unconfirmed project %j',
    async (body) => {
      fetch.mockResolvedValueOnce(projectPage([])).mockResolvedValueOnce(jsonResponse(201, body))
      renderProjectsPage()
      const user = userEvent.setup()
      await user.click(await screen.findByRole('button', { name: 'Create a blank project' }))
      await user.type(screen.getByLabelText('Title'), 'Keep this project')
      await user.click(screen.getByRole('button', { name: 'Create project' }))
      expect(await screen.findByRole('alert')).toHaveTextContent('Check My projects')
      expect(screen.getByLabelText('Title')).toHaveValue('Keep this project')
      expect(fetch).toHaveBeenCalledTimes(2)
    },
  )

  it('summarises projects, AI audits, budgets and deadlines above the table', async () => {
    fetch.mockResolvedValueOnce(
      projectPage([
        existingProject,
        {
          ...existingProject,
          id: 'p2',
          title: 'Harbor review',
          budget_limit: '1000.00',
          deadline: null,
          ai_enabled: false,
        },
      ]),
    )
    renderProjectsPage()

    await screen.findByRole('link', { name: 'Atlas migration' })
    const summary = screen.getByRole('group', { name: 'Project summary' })
    expect(within(summary).getByText('Projects shown').nextElementSibling).toHaveTextContent('2')
    expect(within(summary).getByText('AI audits on').nextElementSibling).toHaveTextContent('1')
    expect(within(summary).getByText('Budget tracked').nextElementSibling).toHaveTextContent(
      '3,500.00',
    )
    expect(within(summary).getByText('Deadlines set').nextElementSibling).toHaveTextContent('1')
    expect(screen.getByRole('button', { name: 'Dark theme' })).toBeInTheDocument()
  })

  it('blocks creation without a title', async () => {
    fetch.mockResolvedValueOnce(projectPage([]))
    const user = userEvent.setup()
    renderProjectsPage()

    await user.click(await screen.findByRole('button', { name: 'Create a blank project' }))
    await user.click(screen.getByRole('button', { name: 'Create project' }))

    expect(screen.getByText('Give the project a title.')).toBeInTheDocument()
    expect(fetch.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(0)
  })

  it('rejects a negative budget limit at the boundary', async () => {
    fetch.mockResolvedValueOnce(projectPage([]))
    const user = userEvent.setup()
    renderProjectsPage()

    await user.click(await screen.findByRole('button', { name: 'Create a blank project' }))
    await user.type(screen.getByLabelText('Title'), 'Borealis audit')
    fireEvent.change(screen.getByLabelText(/Budget limit/), { target: { value: '-5' } })
    await user.click(screen.getByRole('button', { name: 'Create project' }))

    expect(screen.getByText('Use zero or a positive amount.')).toBeInTheDocument()
    expect(fetch.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(0)
  })

  it('shows the list error with a retry button and no table', async () => {
    fetch.mockResolvedValueOnce(jsonResponse(500, { detail: 'Database unavailable.' }))
    renderProjectsPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('Database unavailable.')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('sends a signed-out visitor back to sign in when the list returns 401', async () => {
    fetch.mockResolvedValueOnce(jsonResponse(401, { detail: 'Invalid or expired token.' }))
    renderProjectsPage()

    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
    expect(getSessionEmail()).toBeNull()
  })

  it('only loads the next project page when requested', async () => {
    fetch
      .mockResolvedValueOnce(projectPage([existingProject], existingProject.id))
      .mockResolvedValueOnce(
        projectPage([{ ...existingProject, id: 'p2', title: 'Older project' }]),
      )
    const user = userEvent.setup()
    renderProjectsPage()

    await screen.findByRole('link', { name: 'Atlas migration' })
    expect(fetch).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByRole('link', { name: 'Older project' })).toBeInTheDocument()
    expect(fetch.mock.calls[1][0]).toBe(`/api/v1/projects/page?after=${existingProject.id}`)
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })
})
