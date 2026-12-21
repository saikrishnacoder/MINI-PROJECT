import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from '../App.jsx'
import { saveSession } from '../api/client.js'

const project = {
  id: 'p1',
  title: 'Salon bookings',
  status: 'active',
  budget_limit: null,
  deadline: null,
  ai_enabled: true,
  role: 'owner',
}

const explicitSuggestion = {
  id: 's1',
  payload: {
    text: 'Customers should be able to book an appointment online.',
    type: 'functional',
    priority: 'medium',
    provenance: 'explicit',
    source_quote: 'Customers should be able to book an appointment online',
    blocks: null,
  },
  status: 'pending',
  created_at: '2026-12-03T10:00:00Z',
}

const questionSuggestion = {
  id: 's2',
  payload: {
    text: 'The input leaves this open: Should the deposit be fixed or a percentage?',
    type: 'functional',
    priority: 'medium',
    provenance: 'open_question',
    source_quote: 'Should the deposit be fixed or a percentage?',
    blocks: 'The decision the question asks for.',
  },
  status: 'pending',
  created_at: '2026-12-03T10:00:01Z',
}

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function renderIntakePage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/projects/p1/intake']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function stubApi({
  suggestions = [explicitSuggestion, questionSuggestion],
  accept,
  role = 'owner',
} = {}) {
  let current = suggestions
  fetch.mockImplementation((url, options = {}) => {
    if (url.endsWith('/projects/p1/suggestions?status=pending')) {
      return Promise.resolve(jsonResponse(200, [questionSuggestion]))
    }
    if (url.endsWith('/projects/p1/suggestions') && (options.method ?? 'GET') === 'GET') {
      return Promise.resolve(jsonResponse(200, current))
    }
    if (url.endsWith('/projects/p1/suggestions/s1/accept')) {
      const body = options.body ? JSON.parse(options.body) : {}
      current = current.map((row) =>
        row.id === 's1'
          ? {
              ...row,
              status: 'accepted',
              payload: { ...row.payload, text: body.text ?? row.payload.text },
            }
          : row,
      )
      return Promise.resolve(
        jsonResponse(
          201,
          accept ?? {
            requirement: {
              id: 'r1',
              key: 'REQ-001',
              project_id: 'p1',
              type: 'functional',
              priority: 'medium',
              current_status: 'open',
              created_at: '2026-12-03T10:05:00Z',
              current_version: {
                id: 'v1',
                version_number: 1,
                text: body.text ?? explicitSuggestion.payload.text,
                provenance: 'explicit',
              },
            },
            suggestion: { ...explicitSuggestion, status: 'accepted' },
          },
        ),
      )
    }
    if (url.endsWith('/projects/p1/suggestions/s1/reject')) {
      current = current.map((row) => (row.id === 's1' ? { ...row, status: 'rejected' } : row))
      return Promise.resolve(jsonResponse(200, { ...explicitSuggestion, status: 'rejected' }))
    }
    if (url.endsWith('/projects/p1/intake')) {
      return Promise.resolve(
        jsonResponse(201, { execution: {}, output: { items: [] }, suggestions: [] }),
      )
    }
    if (url.endsWith('/projects/p1')) {
      return Promise.resolve(jsonResponse(200, { ...project, role }))
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`))
  })
}

describe('intake screen', () => {
  beforeEach(() => {
    window.localStorage.clear()
    saveSession('owner@example.com')
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows the history limit and requests the pending queue from the server', async () => {
    const user = userEvent.setup()
    stubApi({
      role: 'viewer',
      suggestions: Array.from({ length: 200 }, (_, i) => ({
        ...explicitSuggestion,
        id: String(i),
        status: 'accepted',
      })),
    })
    renderIntakePage()
    expect(await screen.findByText(/newest 200/)).toBeVisible()
    await user.selectOptions(screen.getByLabelText('Suggestion status'), 'pending')
    expect(await screen.findByText(questionSuggestion.payload.text)).toBeVisible()
    expect(screen.queryByText(/newest 200/)).toBeNull()
  })

  it('shows candidates with a visible provenance label and source quote', async () => {
    stubApi()
    renderIntakePage()

    const row = await screen.findByRole('row', { name: /Customers should be able to book/ })
    expect(within(row).getByText('explicit')).toBeInTheDocument()
    expect(
      within(row).getByText('Customers should be able to book an appointment online'),
    ).toBeInTheDocument()

    const questionRow = screen.getByRole('row', { name: /The input leaves this open/ })
    expect(within(questionRow).getByText('open question')).toBeInTheDocument()
    expect(within(questionRow).getByText(/Blocks:/)).toBeInTheDocument()
  })

  it('lets project viewers read suggestions without extracting or accepting them', async () => {
    stubApi({ role: 'viewer' })
    renderIntakePage()
    await screen.findByText('Intake is read-only for your role.')
    await screen.findByRole('row', { name: /Customers should be able to book/ })
    expect(screen.queryByRole('button', { name: 'Accept' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Intake text')).not.toBeInTheDocument()
  })

  it('accepts a candidate and reports the created requirement', async () => {
    stubApi()
    const user = userEvent.setup()
    renderIntakePage()

    const row = await screen.findByRole('row', { name: /Customers should be able to book/ })
    await user.click(within(row).getByRole('button', { name: 'Accept' }))

    expect(await screen.findByText('Created REQ-001 version 1.')).toBeInTheDocument()
    const postCall = fetch.mock.calls.find(([url]) => url.endsWith('/s1/accept'))
    expect(postCall[0]).toBe('/api/v1/projects/p1/suggestions/s1/accept')
    expect(JSON.parse(postCall[1].body)).toEqual({})
  })

  it('accepts an edited wording and sends it as the requirement text', async () => {
    stubApi()
    const user = userEvent.setup()
    renderIntakePage()

    const row = await screen.findByRole('row', { name: /Customers should be able to book/ })
    await user.click(within(row).getByRole('button', { name: 'Edit' }))

    const editor = within(row).getByLabelText('Edited requirement text')
    await user.clear(editor)
    await user.type(editor, 'Bookings are confirmed by email.')
    await user.click(within(row).getByRole('button', { name: 'Accept edited' }))

    expect(await screen.findByText('Created REQ-001 version 1.')).toBeInTheDocument()
    const postCall = fetch.mock.calls.find(([url]) => url.endsWith('/s1/accept'))
    expect(JSON.parse(postCall[1].body)).toEqual({ text: 'Bookings are confirmed by email.' })
  })

  it('runs extraction from pasted text and stores the candidates', async () => {
    stubApi({ suggestions: [] })
    const user = userEvent.setup()
    renderIntakePage()

    expect(
      await screen.findByText('No candidates yet. Paste intake text above and run extraction.'),
    ).toBeInTheDocument()

    await user.type(screen.getByLabelText('Intake text'), 'We run a salon with three chairs.')
    await user.click(screen.getByRole('button', { name: 'Extract candidates' }))

    expect(
      await screen.findByText('0 candidates stored as pending suggestions. Review each one.'),
    ).toBeInTheDocument()
    const postCall = fetch.mock.calls.find(([url]) => url.endsWith('/projects/p1/intake'))
    expect(JSON.parse(postCall[1].body)).toEqual({ text: 'We run a salon with three chairs.' })
  })

  it('blocks a run with empty text', async () => {
    stubApi({ suggestions: [] })
    const user = userEvent.setup()
    renderIntakePage()

    await screen.findByText('No candidates yet. Paste intake text above and run extraction.')
    await user.click(screen.getByRole('button', { name: 'Extract candidates' }))

    expect(screen.getByText('Paste the intake text first.')).toBeInTheDocument()
    expect(fetch.mock.calls.some(([url]) => url.endsWith('/intake'))).toBe(false)
  })
})
