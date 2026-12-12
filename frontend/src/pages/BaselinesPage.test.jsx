import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

import BaselinesPage from './BaselinesPage.jsx'

const manifest = { title: 'Salon', requirements: [], clarifications: [] }
const candidate = { manifest, hash: 'a'.repeat(64), blocking_reasons: [], next_version: 1 }

function renderPage(fetchMock) {
  vi.stubGlobal('fetch', fetchMock)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/projects/salon/baselines']}>
        <Routes>
          <Route path="/projects/:projectId" element={<Outlet context={{ role: 'approver' }} />}>
            <Route path="baselines" element={<BaselinesPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

it('shows structured refusal reasons in the approval dialog after baseline readiness changes', async () => {
  const blocker = {
    code: 'unresolved_clarification',
    message: 'Resolve the blocking clarification: What is the deposit?',
    clarification_id: 'question',
  }
  let preview = candidate
  renderPage(async (url, options) => {
    if (url.endsWith('/baselines/candidate')) return Response.json(preview)
    if (url.endsWith('/baselines') && options.method === 'POST') {
      expect(JSON.parse(options.body)).toEqual({
        expected_hash: candidate.hash,
        expected_baseline_version: 0,
        note: 'Salon scope reviewed.',
      })
      preview = { ...candidate, hash: null, blocking_reasons: [blocker] }
      return Response.json(
        { detail: { message: 'Baseline approval refused.', reasons: [blocker] } },
        { status: 409 },
      )
    }
    if (url.endsWith('/baselines')) return Response.json([])
    throw new Error(`Unexpected request: ${url}`)
  })
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: 'Approve and seal B1' }))
  const dialog = within(screen.getByRole('dialog'))
  await user.type(dialog.getByLabelText(/Approval note/), 'Salon scope reviewed.')
  await user.click(dialog.getByRole('button', { name: 'Seal B1' }))
  expect(await dialog.findByText(blocker.message)).toBeVisible()
  expect(dialog.getByRole('button', { name: 'Seal B1' })).toBeDisabled()
  expect(screen.queryByRole('heading', { name: 'B1 Sealed' })).not.toBeInTheDocument()
})

it('shows both integrity badges and renders the verified two-baseline comparison by key', async () => {
  const b1 = { id: 'b1', version: 1, hash: 'a'.repeat(64), manifest, created_at: '2026-01-01Z' }
  const b2 = { ...b1, id: 'b2', version: 2, hash: 'b'.repeat(64) }
  renderPage(async (url) => {
    if (url.endsWith('/baselines')) return Response.json([b1, b2])
    if (url.endsWith('/baselines/candidate')) {
      return Response.json({ ...candidate, next_version: 3, hash: null, blocking_reasons: [] })
    }
    if (url.endsWith('/verify')) return Response.json({ valid: true, status: 'verified' })
    if (url.endsWith('/b2/diff?against=b1')) {
      return Response.json({
        from_version: 1,
        to_version: 2,
        differences: [
          {
            key: 'REQ-001',
            status: 'changed',
            old_version: 2,
            new_version: 4,
            old_text: 'Reserve a slot.',
            new_text: 'Hold the slot for five minutes.',
          },
          {
            key: 'REQ-002',
            status: 'added',
            old_version: null,
            new_version: 2,
            old_text: null,
            new_text: 'Email the booking reference.',
          },
        ],
      })
    }
    throw new Error(`Unexpected request: ${url}`)
  })
  const comparison = within(await screen.findByRole('region', { name: 'Compare baselines' }))
  expect(comparison.getByLabelText('From baseline')).toHaveValue('b1')
  expect(comparison.getByLabelText('To baseline')).toHaveValue('b2')
  const table = within(await comparison.findByRole('table', { name: 'B1 to B2 differences' }))
  expect(table.getByRole('columnheader', { name: 'B1 · Before' })).toBeVisible()
  expect(table.getByRole('columnheader', { name: 'B2 · After' })).toBeVisible()
  const edited = within(table.getByRole('row', { name: /REQ-001/ }))
  expect(edited.getByText('Changed')).toBeVisible()
  expect(edited.getByText('Reserve a slot.')).toBeVisible()
  expect(edited.getByText('Hold the slot for five minutes.')).toBeVisible()
  expect(table.getByText('Added')).toBeVisible()
  expect(await screen.findAllByText('SHA-256 verified')).toHaveLength(2)
})
