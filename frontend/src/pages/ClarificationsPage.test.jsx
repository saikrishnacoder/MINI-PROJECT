import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

import ClarificationsPage from './ClarificationsPage.jsx'

afterEach(() => vi.unstubAllGlobals())

it('resolves a blocking Intake question and displays the answer in the resolved list', async () => {
  let question = {
    id: 'q',
    question: 'What is the deposit?',
    source_suggestion_id: 'q',
    requirement_id: 'req',
    blocking: true,
    status: 'open',
  }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url, options) => {
      const path = new URL(url, 'http://localhost')
      if (path.pathname.endsWith('/requirements')) {
        return Response.json([{ id: 'req', key: 'REQ-001' }])
      }
      if (path.pathname.endsWith('/clarifications')) {
        expect(path.searchParams.get('requirement_id')).toBe('req')
        return Response.json([question])
      }
      if (path.pathname.endsWith('/clarifications/q/resolve') && options.method === 'POST') {
        const { answer } = JSON.parse(options.body)
        expect(answer).toBe('Use a 20% deposit.')
        question = { ...question, status: 'resolved', answer }
        return Response.json(question)
      }
      throw new Error(`Unexpected request: ${url}`)
    }),
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/projects/salon/clarifications?requirement_id=req']}>
        <Routes>
          <Route path="/projects/:projectId" element={<Outlet context={{ role: 'editor' }} />}>
            <Route path="clarifications" element={<ClarificationsPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  const open = within(await screen.findByRole('region', { name: 'Open clarifications' }))
  expect(open.getByText('Blocking')).toBeVisible()
  const form = within(open.getByRole('form', { name: 'Resolve clarification' }))
  await user.type(form.getByLabelText('Answer'), 'Use a 20% deposit.')
  await user.click(form.getByRole('button', { name: 'Resolve' }))
  const resolved = within(screen.getByRole('region', { name: 'Resolved clarifications' }))
  expect(await resolved.findByText('What is the deposit?')).toBeVisible()
  expect(resolved.getByText(/Use a 20% deposit/)).toBeVisible()
  expect(open.getByText('No open questions.')).toBeVisible()
})
