import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { clearSession, saveSession } from '../api/client.js'
import CollaborationPanel from './CollaborationPanel.jsx'

const project = { id: 'p1', title: 'Gift Shop' }
const health = { score: 80, label: 'Needs attention', summary: 'Check blockers.' }
const notifications = [{ severity: 'high', title: 'Blocking question', detail: 'Warehouse?' }]

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <CollaborationPanel project={project} health={health} notifications={notifications} />
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('CollaborationPanel', () => {
  afterEach(() => {
    clearSession()
    vi.unstubAllGlobals()
  })

  it('lists teammates, excludes the current account by default and builds a mailto update', async () => {
    saveSession('ada@example.com')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json([
          { user_id: 'u1', email: 'ada@example.com', full_name: 'Ada Lovelace', role: 'owner' },
          {
            user_id: 'u2',
            email: 'grace@example.com',
            full_name: 'Grace Hopper',
            role: 'approver',
          },
        ]),
      ),
    )
    renderPanel()
    expect(await screen.findByText(/Grace Hopper/)).toBeInTheDocument()
    const ada = screen.getByRole('checkbox', { name: /Ada Lovelace \(you\)/ })
    expect(ada).toBeDisabled()
    const emailLink = screen.getByRole('link', { name: 'Open in email app' })
    expect(emailLink.getAttribute('href')).toMatch(/^mailto:grace@example\.com\?subject=/)
    expect(emailLink.getAttribute('href')).not.toContain('ada@example.com')

    const user = userEvent.setup()
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    })
    await user.click(screen.getByRole('button', { name: 'Copy update' }))
    expect(await screen.findByText('Update copied.')).toBeInTheDocument()
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      expect.stringContaining('To: grace@example.com'),
    )
  })

  it('points to the team page when no teammates are listed', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json([])),
    )
    renderPanel()
    expect(await screen.findByRole('link', { name: 'Invite the project team' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Open in email app' })).not.toBeInTheDocument()
  })
})
