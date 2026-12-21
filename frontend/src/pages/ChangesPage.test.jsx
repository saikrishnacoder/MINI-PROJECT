import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

import ChangesPage from './ChangesPage.jsx'
import PrototypePage from './PrototypePage.jsx'

afterEach(() => vi.unstubAllGlobals())

it.each([false, true])(
  'drafts from the captured screen using current versions (existing proposal %s)',
  async (linked) => {
    const baselines = [1, 2].map((version) => ({
      id: `b${version}`,
      version,
      sealed_by_id: 'owner',
      manifest: {
        requirements: [
          {
            requirement_id: 'booking',
            key: 'REQ-001',
            version_id: `v${version}`,
            version_number: version,
            text: `Booking version ${version}`,
          },
        ],
      },
    }))
    const captured = {
      id: 'start',
      title: 'Book',
      requirement_version_ids: ['v1'],
      component_ids: [],
      inputs: [],
      actions: [],
    }
    const issue = {
      id: 'time',
      baseline_id: 'b1',
      architecture_revision_id: 'a1',
      title: 'Missing time',
      description: 'Show the appointment time.',
      screen_id: captured.id,
      screen_title: captured.title,
      requirement_version_ids: captured.requirement_version_ids,
      model: { start_screen_id: captured.id, screens: [captured] },
      change_id: linked ? 'cr' : null,
    }
    const request = {
      id: 'cr',
      number: 1,
      revision: 1,
      status: 'draft',
      source_baseline_id: 'b1',
      architecture_revision_id: 'a1',
      prototype_issue: issue,
      proposal: { operations: [] },
      stale_reason: 'The source baseline is no longer current.',
    }
    const save = vi.fn()
    vi.stubGlobal('fetch', async (url, options) => {
      if (options.method !== 'GET') {
        save(options.method, JSON.parse(options.body))
        return Response.json({ detail: 'Stop after submission' }, { status: 422 })
      }
      if (url.endsWith('/baselines')) return Response.json(baselines)
      if (url.endsWith('?baseline_id=b1')) return Response.json([{ id: 'a1', number: 1 }])
      if (url.endsWith('?baseline_id=b2')) return Response.json([{ id: 'a2', number: 1 }])
      if (url.endsWith('/revisions/a1'))
        return Response.json({ id: 'a1', model: { nodes: [], tests: [] } })
      if (url.endsWith('/issues/time')) return Response.json(issue)
      if (url.endsWith('/changes/page')) return Response.json({ items: [] })
      if (url.endsWith('/changes/cr')) return Response.json(request)
      if (url.endsWith('/comments')) return Response.json([])
      throw new Error(`Unexpected request: ${url}`)
    })
    const user = userEvent.setup()
    const route = '/projects/salon/prototype?baseline=b1&revision=a1&issue=time'
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <MemoryRouter initialEntries={[route]}>
          <Routes>
            <Route path="/projects/:projectId" element={<Outlet context={{ role: 'owner' }} />}>
              <Route path="prototype" element={<PrototypePage />} />
              <Route path="changes" element={<ChangesPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    const name = linked ? 'Open change request' : 'Draft a change request'
    await user.click(await screen.findByRole('link', { name }))
    if (linked)
      await user.click(await screen.findByRole('button', { name: 'Redraft issue for B2' }))
    expect(await screen.findByText(/Source B2/)).toBeVisible()
    expect(screen.getByRole('checkbox', { name: /Booking version 2/ })).toBeChecked()
    await user.type(screen.getByLabelText(/Proposed requirement text/), 'Show time.')
    await user.type(screen.getByLabelText(/Proposed acceptance criterion/), 'Time visible.')
    await user.click(screen.getByRole('button', { name: 'Save change draft' }))
    expect(save).toHaveBeenCalledWith(
      linked ? 'PATCH' : 'POST',
      expect.objectContaining({
        ...(linked
          ? { redraft_baseline_id: 'b2', expected_revision: 1 }
          : { baseline_id: 'b2', prototype_issue_id: 'time' }),
        architecture_revision_id: 'a2',
        proposal: expect.objectContaining({
          operations: [expect.objectContaining({ related_version_ids: ['v2'] })],
        }),
      }),
    )
  },
)
