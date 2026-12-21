import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

import RequirementsPage from './RequirementsPage.jsx'

const first = {
  id: 'v1',
  version_number: 1,
  text: 'The customer can book a slot.',
  acceptance_criterion: 'A booking reference appears.',
  provenance: 'human',
  validation_status: 'unvalidated',
  created_at: '2026-01-02T12:00:00Z',
}

const second = {
  ...first,
  id: 'v2',
  version_number: 2,
  text: 'The system shall reserve the selected salon slot.',
  rationale: 'Specify which slot to reserve.',
}

function mount(role, initialVersions) {
  let versions = initialVersions
  const current = () => ({
    id: 'req',
    key: 'REQ-001',
    type: 'functional',
    priority: 'high',
    current_status: versions.at(-1).validation_status === 'confirmed' ? 'approved' : 'draft',
    current_version: versions.at(-1),
    rule_quality_score: 92,
  })
  const fetchMock = vi.fn(async (url, options) => {
    const path = new URL(url, 'http://localhost')
    if (path.pathname.endsWith('/requirements/page')) {
      return Response.json({
        items: [current()],
        next_cursor: null,
        active_count: 1,
        pending_count: 1,
        next_pending_ids: ['req'],
      })
    }
    if (path.pathname.endsWith('/requirements/req/versions')) return Response.json(versions)
    if (
      path.pathname.endsWith('/clarifications') &&
      path.searchParams.get('requirement_id') === 'req'
    ) {
      return Response.json([
        { id: 'q', question: 'What is the deposit?', status: 'open', blocking: true },
      ])
    }
    if (path.pathname.endsWith('/requirements/req') && options.method === 'PATCH') {
      expect(JSON.parse(options.body)).toMatchObject({
        expected_version: 1,
        rationale: second.rationale,
        text: second.text,
      })
      versions = [...versions, second]
      return Response.json(current())
    }
    if (path.pathname.endsWith('/versions/2/review') && options.method === 'POST') {
      const review = JSON.parse(options.body)
      expect(review).toEqual({ decision: 'confirmed', note: 'Agreed' })
      const confirmed = {
        ...second,
        id: 'v3',
        version_number: 3,
        reviewed_version_id: second.id,
        validation_status: 'confirmed',
        review_note: review.note,
      }
      versions = [...versions, confirmed]
      return Response.json(confirmed)
    }
    throw new Error(`Unexpected request: ${url}`)
  })
  vi.stubGlobal('fetch', fetchMock)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/projects/salon/requirements']}>
        <Routes>
          <Route path="/projects/:projectId" element={<Outlet context={{ role }} />}>
            <Route path="requirements" element={<RequirementsPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

afterEach(() => vi.unstubAllGlobals())

it.each([
  ['viewer', false],
  ['editor', false],
  ['approver', true],
  ['developer', false],
  ['owner', true],
])('shows history and gates review for the %s role', async (role, canReview) => {
  const user = mount(role, [first, second])
  const table = await screen.findByRole('table', { name: 'Project requirements' })
  expect(within(table).getByText('Functional')).toBeInTheDocument()
  expect(within(table).getByText('92')).toBeInTheDocument()
  await user.click(within(table).getByRole('button', { name: 'View REQ-001 history' }))
  const inspector = within(screen.getByRole('complementary', { name: 'Requirement inspector' }))
  if (role === 'approver' || role === 'developer') {
    expect(inspector.queryByRole('button', { name: 'Edit REQ-001' })).not.toBeInTheDocument()
  }
  await user.click(await inspector.findByText('v1 · Draft'))
  expect(inspector.getByText(first.text)).toBeVisible()
  expect(inspector.getByText('v2 · Draft')).toBeInTheDocument()
  expect(await inspector.findByText('What is the deposit?')).toBeVisible()
  for (const name of ['Confirm v2', 'Reject v2']) {
    const button = inspector.getByRole('button', { name })
    if (canReview) expect(button).toBeEnabled()
    else expect(button).toBeDisabled()
  }
})

it('saves v2 with its expected version and rationale, then records review in v3', async () => {
  const user = mount('owner', [first])
  await user.click(await screen.findByRole('button', { name: 'View REQ-001 history' }))
  await user.click(screen.getByRole('button', { name: 'Edit REQ-001' }))
  const form = within(screen.getByRole('form', { name: 'Edit REQ-001' }))
  const save = form.getByRole('button', { name: 'Save new version' })
  expect(save).toBeDisabled()
  const text = form.getByLabelText('Requirement text')
  await user.clear(text)
  await user.type(text, second.text)
  await user.type(form.getByLabelText('Rationale'), second.rationale)
  await user.click(save)
  expect(await screen.findByText('Saved REQ-001 v2.')).toBeInTheDocument()
  const confirm = await screen.findByRole('button', { name: 'Confirm v2' })
  await user.type(screen.getByLabelText(/Review note/), 'Agreed')
  await user.click(confirm)
  const inspector = within(screen.getByRole('complementary', { name: 'Requirement inspector' }))
  await user.click(await inspector.findByText('v3 · Confirmed'))
  expect(inspector.getByText(/Decision on v2/)).toBeVisible()
  expect(inspector.getByText('v2 · Draft')).toBeInTheDocument()
  expect(inspector.getByText('v1 · Draft')).toBeInTheDocument()
})

it('asks before a history selection discards a new draft', async () => {
  const user = mount('editor', [first])
  const history = await screen.findByRole('button', { name: 'View REQ-001 history' })
  await user.click(screen.getByRole('button', { name: 'New requirement' }))
  const text = screen.getByLabelText('Requirement text')
  await user.type(text, 'Keep this draft')
  await user.click(history)
  await user.click(screen.getByRole('button', { name: 'Keep editing' }))
  expect(text).toHaveValue('Keep this draft')
  await user.click(history)
  await user.click(screen.getByRole('button', { name: 'Discard edits' }))
  expect(screen.queryByLabelText('Requirement text')).not.toBeInTheDocument()
  expect(screen.getByRole('complementary', { name: 'Requirement inspector' })).toHaveFocus()
})
