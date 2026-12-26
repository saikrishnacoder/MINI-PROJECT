import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

import AuditPage from './AuditPage.jsx'

const originalFinding = {
  id: 'finding-ai',
  requirement_id: 'req',
  requirement_key: 'REQ-001',
  requirement_version_id: 'v2',
  version_number: 2,
  is_current: true,
  type: 'ambiguity',
  severity: 'medium',
  origin: 'ai',
  status: 'open',
  evidence: 'quickly',
  suggestion: 'Describe the observable outcome.',
  confidence: 0.8,
  ears_rewrite: 'When a customer chooses Book, the system shall reserve the selected slot.',
  decision_reason: null,
}

const ruleFinding = {
  ...originalFinding,
  id: 'finding-rule',
  origin: 'rule',
  type: 'testability',
  severity: 'high',
  evidence: 'No acceptance criterion is recorded.',
  confidence: null,
  ears_rewrite: null,
}

const summary = {
  quality: {
    score: 80,
    requirement_count: 1,
    breakdown: [{ criterion: 'testability', weight: 3, checked: 1, passed: 0 }],
  },
  nfr_execution_id: 'nfr-run',
  recommendations: [
    {
      id: 'rec',
      recommendation: {
        category: 'backup',
        gap: 'Restore behavior is unspecified.',
        suggestion: 'Define a recovery procedure.',
        provenance: 'recommendation',
      },
    },
  ],
}

afterEach(() => {
  vi.unstubAllGlobals()
})

it('shows rule and AI findings, filters by origin and applies the displayed EARS rewrite', async () => {
  let aiFinding = originalFinding
  const fetchMock = vi.fn(async (url, options) => {
    const path = new URL(url, 'http://localhost')
    if (path.pathname.endsWith('/audit/summary')) return Response.json(summary)
    if (path.pathname.endsWith('/requirements')) {
      return Response.json([
        {
          id: 'req',
          key: 'REQ-001',
          current_status: 'draft',
          current_version: {
            id: aiFinding.is_current ? 'v2' : 'v3',
            version_number: aiFinding.is_current ? 2 : 3,
            text: 'The system must quickly reserve a slot.',
          },
        },
      ])
    }
    if (path.pathname.endsWith('/findings')) {
      const origin = path.searchParams.get('origin')
      return Response.json(
        [aiFinding, ruleFinding].filter((row) => !origin || row.origin === origin),
      )
    }
    if (path.pathname.endsWith('/findings/finding-ai/decision') && options.method === 'POST') {
      expect(JSON.parse(options.body)).toEqual({ decision: 'apply_rewrite' })
      aiFinding = { ...originalFinding, status: 'applied', is_current: false }
      return Response.json({
        finding: aiFinding,
        new_version: { id: 'v3', version_number: 3, validation_status: 'unvalidated' },
      })
    }
    throw new Error(`Unexpected request: ${url}`)
  })
  vi.stubGlobal('fetch', fetchMock)
  const user = userEvent.setup()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/projects/salon/audit']}>
        <Routes>
          <Route element={<Outlet context={{ role: 'editor', ai_enabled: true }} />}>
            <Route path="/projects/:projectId/audit" element={<AuditPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )

  const table = await screen.findByRole('table', { name: 'Rule and AI findings' })
  expect(within(table).getByText('AI', { exact: true })).toBeInTheDocument()
  expect(within(table).getByText('Rule', { exact: true })).toBeInTheDocument()
  expect(
    await screen.findByText('80 / 100 across 1 active requirement version.'),
  ).toBeInTheDocument()
  expect(screen.getByText('Define a recovery procedure.')).toBeInTheDocument()
  await user.selectOptions(screen.getByLabelText('Origin'), 'ai')
  await waitFor(() =>
    expect(screen.queryByText('Rule', { selector: '.status-label' })).not.toBeInTheDocument(),
  )
  expect(
    within(await screen.findByRole('table', { name: 'Rule and AI findings' })).queryByText('Rule', {
      exact: true,
    }),
  ).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /Review AI finding/ }))
  expect(screen.getByText(originalFinding.ears_rewrite)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Apply EARS Rewrite' }))
  expect(await screen.findByText('Created REQ-001 v3 as a new draft.')).toBeInTheDocument()
  expect(
    await within(screen.getByRole('table', { name: 'Rule and AI findings' })).findByText('Applied'),
  ).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Apply EARS Rewrite' })).not.toBeInTheDocument()
})

it('refreshes project and readiness data when a finding is accepted without a rewrite', async () => {
  let finding = ruleFinding
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url, options) => {
      const { pathname } = new URL(url, 'http://localhost')
      if (pathname.endsWith('/audit/summary')) return Response.json(summary)
      if (pathname.endsWith('/findings')) return Response.json([finding])
      if (pathname.endsWith('/finding-rule/decision') && options.method === 'POST') {
        expect(JSON.parse(options.body)).toEqual({ decision: 'accept' })
        finding = { ...ruleFinding, status: 'accepted' }
        return Response.json({ finding, new_version: null })
      }
      throw new Error(`Unexpected request: ${url}`)
    }),
  )
  const user = userEvent.setup()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const dependentKeys = [
    ['project', 'salon'],
    ['baseline-candidate', 'salon'],
    ['work-plan', 'salon', null],
    ['requirements', 'salon', 'page', ''],
  ]
  dependentKeys.forEach((key) => client.setQueryData(key, {}))
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/projects/salon/audit']}>
        <Routes>
          <Route element={<Outlet context={{ role: 'editor', ai_enabled: false }} />}>
            <Route path="/projects/:projectId/audit" element={<AuditPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  await user.click(await screen.findByRole('button', { name: /Review rule finding/i }))
  await user.click(screen.getByRole('button', { name: 'Accept finding' }))
  expect(await screen.findByText('Finding accepted.')).toBeInTheDocument()
  await waitFor(() =>
    dependentKeys.forEach((key) => expect(client.getQueryState(key)?.isInvalidated).toBe(true)),
  )
})

it.each([50, 51])('paginates %i findings without an empty final page', async (count) => {
  const rows = Array.from({ length: count }, (_, i) => ({
    ...ruleFinding,
    id: String(i),
    requirement_key: 'REQ-' + (i + 1),
  }))
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url) => {
      const path = new URL(url, 'http://localhost')
      if (path.pathname.endsWith('/audit/summary')) return Response.json(summary)
      expect(path.pathname).toMatch(/\/findings$/)
      expect(path.searchParams.get('limit')).toEqual('51')
      const offset = Number(path.searchParams.get('offset'))
      return Response.json(rows.slice(offset, offset + 51))
    }),
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/projects/test/audit']}>
        <Routes>
          <Route element={<Outlet context={{ role: 'viewer' }} />}>
            <Route path="/projects/:projectId/audit" element={<AuditPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  await screen.findByText('REQ-50 v2')
  expect(screen.queryByText('REQ-51 v2')).toBeNull()
  const next = screen.queryByRole('button', { name: 'Next findings' })
  if (count === 50) expect(next).toBeNull()
  else {
    await userEvent.setup().click(next)
    expect(await screen.findByText('REQ-51 v2')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Next findings' })).toBeDisabled()
  }
})
