import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { api } from '../api/client.js'
import useProject from '../hooks/useProject.js'
import ProjectTeamPage from './ProjectTeamPage.jsx'

vi.mock('../hooks/useProject.js')
afterEach(() => vi.restoreAllMocks())

const members = [
  { user_id: 'founder', email: 'owner@example.com', role: 'owner' },
  { user_id: 'dev', email: 'dev@example.com', role: 'developer', full_name: 'Dev' },
]
const invite = {
  email: 'new@example.com',
  role: 'editor',
  created_at: '2026-09-01T12:30:55.123456Z',
  expires_at: '2026-09-08T12:30:55.123456Z',
}

function showTeam(role = 'owner', invitations = [invite]) {
  vi.mocked(useProject).mockReturnValue({ id: 'alpha', role })
  vi.spyOn(api, 'get').mockImplementation(async (path) =>
    path.endsWith('/team') ? members : [...invitations],
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <ProjectTeamPage />
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

it('limits members to the team list without requesting invitation addresses', async () => {
  showTeam('developer')
  expect(await screen.findByText('Dev')).toBeInTheDocument()
  expect(api.get).toHaveBeenCalledTimes(1)
  expect(screen.queryByText('Pending invitations')).toBeNull()
  expect(screen.queryByRole('button')).toBeNull()
})

it('asks before removing access, refreshes membership, and protects the owner', async () => {
  const user = showTeam()
  const remove = vi.spyOn(api, 'delete').mockImplementation(async () => {
    vi.mocked(api.get).mockImplementation(async (path) =>
      path.endsWith('/team') ? [members[0]] : [invite],
    )
  })
  const action = await screen.findByRole('button', { name: 'Remove access for dev@example.com' })
  expect(screen.getAllByRole('button', { name: /Remove access for/ })).toHaveLength(1)
  await user.click(action)
  await user.click(screen.getByRole('button', { name: 'Keep access' }))
  expect(remove).not.toHaveBeenCalled()
  await user.click(action)
  const dialog = within(screen.getByRole('dialog'))
  expect(dialog.getByText(/Revoke shared prototype links separately/)).toBeInTheDocument()
  await user.click(dialog.getByRole('button', { name: 'Remove access' }))
  expect(await screen.findByText('Project access removed.')).toBeInTheDocument()
  expect(remove).toHaveBeenCalledWith('/projects/alpha/team/dev')
  expect(screen.queryByText('Dev')).toBeNull()
})

it('refreshes pending invitations after sending and clears the private link on cancellation', async () => {
  const pending = []
  const user = showTeam('owner', pending)
  const post = vi
    .spyOn(api, 'post')
    .mockImplementationOnce(async () => {
      pending.push(invite)
      return { code: 'test-link' }
    })
    .mockImplementationOnce(async () => {
      pending.pop()
    })
  await user.type(screen.getByLabelText('Teammate email'), invite.email)
  await user.click(screen.getByRole('button', { name: 'Send invitation' }))
  expect(await screen.findByLabelText('Invitation link')).toHaveValue(
    window.location.origin + '/join#test-link',
  )
  await user.click(screen.getByRole('button', { name: 'Cancel invitation for new@example.com' }))
  expect(post).toHaveBeenCalledTimes(1)
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel invitation' }),
  )
  expect(await screen.findByText('Invitation cancelled.')).toBeInTheDocument()
  expect(post).toHaveBeenLastCalledWith('/projects/alpha/invitations/cancel', {
    email: invite.email,
    created_at: invite.created_at,
  })
  expect(screen.queryByLabelText('Invitation link')).toBeNull()
  expect(screen.getByText('No pending invitations.')).toBeInTheDocument()
})

it('refreshes the list when another tab has already changed an invitation', async () => {
  const pending = [invite]
  const user = showTeam('owner', pending)
  vi.spyOn(api, 'post').mockImplementation(async () => {
    pending.pop()
    throw new Error('This invitation changed or expired.')
  })
  await user.click(
    await screen.findByRole('button', { name: 'Cancel invitation for new@example.com' }),
  )
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel invitation' }),
  )
  expect(await screen.findByRole('alert')).toHaveTextContent('This invitation changed or expired.')
  expect(screen.getByText('No pending invitations.')).toBeInTheDocument()
})
