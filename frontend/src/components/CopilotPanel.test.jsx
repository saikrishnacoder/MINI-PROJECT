import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import CopilotPanel from './CopilotPanel.jsx'

const project = {
  id: 'p1',
  title: 'Atlas migration',
  role: 'owner',
  description: 'Move billing to the new provider.',
  trial_design: null,
  next_action: { kind: 'prepare_scope' },
}

const requirements = [
  {
    id: 'r1',
    key: 'REQ-001',
    current_status: 'approved',
    current_version: { text: 'Users can pay by card', acceptance_criterion: 'Receipt shown' },
  },
]

const clarifications = [
  { id: 'c1', question: 'Which provider handles refunds?', status: 'open', blocking: true },
]

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function stubApi(overrides = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input) => {
      const url = String(input)
      if (overrides[url]) return overrides[url]()
      if (url.endsWith('/projects/p1/requirements')) return jsonResponse(200, requirements)
      if (url.endsWith('/projects/p1/clarifications')) return jsonResponse(200, clarifications)
      if (url.endsWith('/projects/p1/baselines')) return jsonResponse(200, [])
      throw new Error(`Unexpected request to ${url}`)
    }),
  )
}

function renderCopilot(onClose = vi.fn()) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/projects/p1/overview']}>
        <Routes>
          <Route
            path="/projects/:projectId/*"
            element={<CopilotPanel project={project} onClose={onClose} />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { onClose }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('CopilotPanel', () => {
  it('answers from saved project data with source links', async () => {
    stubApi()
    const user = userEvent.setup()
    renderCopilot()

    expect(screen.getByRole('complementary', { name: 'Copilot' })).toBeInTheDocument()
    const suggestion = await screen.findByRole('button', {
      name: 'Which clarifications are blocking?',
    })
    await vi.waitFor(() => expect(suggestion).toBeEnabled())
    await user.click(suggestion)

    expect(
      await screen.findByText(/1 of 1 open clarification is blocking scope approval\./),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Clarifications' })).toHaveAttribute(
      'href',
      '/projects/p1/clarifications',
    )

    await user.type(screen.getByLabelText('Ask Copilot a question'), 'What should I do next?')
    await user.click(screen.getByRole('button', { name: 'Ask' }))
    expect(
      await screen.findByText(/Your next action is “Write your first requirement”\./),
    ).toBeInTheDocument()
  })

  it('shows an error alert when context fails and closes on Escape', async () => {
    stubApi({
      '/api/v1/projects/p1/baselines': () => jsonResponse(500, { detail: 'Backend offline' }),
    })
    const { onClose } = renderCopilot()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Some project context could not be loaded',
    )
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
