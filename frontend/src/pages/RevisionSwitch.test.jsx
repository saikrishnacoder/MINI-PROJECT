import { transferableAbortController } from 'node:util'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

import UnsavedChanges from '../components/UnsavedChanges.jsx'
import ArchitecturePage from './ArchitecturePage.jsx'
import PrototypePage from './PrototypePage.jsx'

const project = { id: 'sample', role: 'developer' }
const requirement = {
  key: 'REQ-001',
  version_id: 'requirement-1',
  version_number: 1,
  text: 'Offer a slot',
}
const baseline = {
  id: 'b1',
  version: 1,
  sealed_by_id: 'approver',
  manifest: { requirements: [requirement] },
}
const revisions = [3, 2, 1].map((number) => ({
  id: `r${number}`,
  baseline_id: baseline.id,
  number,
  model: {
    schema_version: 1,
    nodes: [
      {
        id: 'booking',
        name: `Booking service ${number}`,
        kind: 'service',
        responsibility: 'Offer a slot.',
        requirement_version_ids: [requirement.version_id],
      },
    ],
    connections: [],
    tests: [],
  },
}))

afterEach(() => vi.unstubAllGlobals())

function openWorkspace(section) {
  vi.stubGlobal('AbortController', function AbortController() {
    return transferableAbortController()
  })
  let saved = false
  vi.stubGlobal('fetch', async (url, { method }) => {
    const { pathname } = new URL(url, 'http://localhost')
    const path = pathname.replace('/api/v1/projects/sample', '')
    if (path === '/baselines') return Response.json([baseline])
    if (path === '/architecture/revisions') {
      if (method === 'POST') {
        saved = true
        return Response.json(revisions[0])
      }
      return Response.json(saved ? revisions : revisions.slice(1))
    }
    if (path.endsWith('/mermaid')) return Response.json({ source: '' })
    if (path.startsWith('/architecture/revisions/')) {
      return Response.json(revisions.find(({ id }) => path.endsWith(`/${id}`)))
    }
    if (path.endsWith('/issues')) return Response.json([])
    if (path.endsWith('/share')) return Response.json(null)
    const number = Number(path.at(-1))
    return Response.json({
      revision: 1,
      model: {
        start_screen_id: 'screen',
        screens: [
          {
            id: 'screen',
            title: `Booking screen ${number}`,
            body: null,
            inputs: [],
            actions: [],
            component_ids: ['booking'],
            requirement_version_ids: [requirement.version_id],
          },
        ],
      },
    })
  })
  const router = createMemoryRouter(
    [
      {
        path: '/projects/:projectId',
        element: (
          <UnsavedChanges>
            <Outlet context={project} />
          </UnsavedChanges>
        ),
        children: [
          { path: 'architecture', element: <ArchitecturePage /> },
          { path: 'prototype', element: <PrototypePage /> },
        ],
      },
    ],
    { initialEntries: [`/projects/sample/${section}?baseline=b1&revision=r2`] },
  )
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

it.each([
  ['architecture', 'Draft next revision', 'Component name'],
  ['prototype', 'Edit prototype', 'Screen title'],
])(
  'keeps or discards an unsaved %s draft when switching revisions',
  async (section, edit, field) => {
    const user = userEvent.setup()
    const router = openWorkspace(section)
    await user.click(await screen.findByRole('button', { name: edit }))
    const draft = screen.getByRole('textbox', { name: field })
    await user.clear(draft)
    await user.type(draft, 'Unsaved draft')

    const picker = screen.getByRole('combobox', { name: 'Architecture revision' })
    await user.selectOptions(picker, 'r1')
    expect(
      screen.getByRole('dialog', { name: 'Switch revision with unsaved changes?' }),
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Keep editing' }))
    expect(picker).toHaveValue('r2')
    expect(draft).toHaveValue('Unsaved draft')
    expect(router.state.location.search).toBe('?baseline=b1&revision=r2')

    await user.selectOptions(picker, 'r1')
    await user.click(screen.getByRole('button', { name: 'Discard and switch' }))
    expect(picker).toHaveValue('r1')
    expect(screen.queryByRole('textbox', { name: field })).not.toBeInTheDocument()
    expect(router.state.location.search).toBe('?baseline=b1&revision=r1')

    await user.selectOptions(picker, 'r2')
    await user.click(await screen.findByRole('button', { name: edit }))
    expect(screen.getByRole('textbox', { name: field })).not.toHaveValue('Unsaved draft')
  },
)

it('opens a successfully saved architecture revision without an unsaved changes warning', async () => {
  const user = userEvent.setup()
  const router = openWorkspace('architecture')
  await user.click(await screen.findByRole('button', { name: 'Draft next revision' }))
  await user.type(screen.getByRole('textbox', { name: 'Component name' }), ' updated')
  await user.click(screen.getByRole('button', { name: 'Save architecture revision' }))

  expect(await screen.findByRole('heading', { name: /B1 · Revision 3/ })).toBeVisible()
  expect(router.state.location.search).toBe('?baseline=b1&revision=r3')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})
