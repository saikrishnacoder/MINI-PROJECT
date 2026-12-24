import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { api } from '../api/client.js'
import AccountSecurity from './AccountSecurity.jsx'

afterEach(() => vi.restoreAllMocks())

function showSecurity({ enabled = true, activity = [] } = {}) {
  vi.spyOn(api, 'get').mockResolvedValue({
    email_verified: true,
    mfa_enabled: enabled,
    recovery_codes_left: 1,
    sessions: [],
    activity,
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AccountSecurity email="owner@example.com" />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

it('shows the latest three events, recovery use and an expandable history', async () => {
  const activity = ['Signed in', 'Password changed', 'Signed out', 'Email verified'].map(
    (title, index) => ({
      id: String(index),
      title,
      used_recovery: index === 0,
      device: 'Browser',
      created_at: '2026-12-01T08:00:00Z',
    }),
  )
  const user = showSecurity({ activity, enabled: false })
  const feed = within(await screen.findByRole('region', { name: 'Recent security activity' }))
  expect(feed.getAllByRole('listitem')).toHaveLength(3)
  expect(feed.getByText('Recovery code used')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Replace recovery codes' })).not.toBeInTheDocument()
  await user.click(feed.getByRole('button', { name: 'Show all 4' }))
  expect(feed.getByText('Email verified')).toBeVisible()
  await user.click(feed.getByRole('button', { name: 'Show fewer' }))
  expect(feed.queryByText('Email verified')).not.toBeInTheDocument()
})

it('requires confirmation, handles a rejected code and shows a new set only once', async () => {
  const codes = Array.from({ length: 8 }, (_, n) => 'example-recovery-' + n)
  const post = vi
    .spyOn(api, 'post')
    .mockRejectedValueOnce(new Error('Use a fresh authenticator code.'))
    .mockResolvedValueOnce({ recovery_codes: codes })
  const user = showSecurity()
  const replace = await screen.findByRole('button', { name: 'Replace recovery codes' })
  await user.click(replace)
  expect(screen.getByText(/old codes will stop working/)).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(post).not.toHaveBeenCalled()
  await user.click(replace)
  await user.type(screen.getByLabelText('Current password'), 'test-password')
  const factor = screen.getByLabelText('Six-digit code')
  await user.type(factor, '123456')
  const submit = screen.getByRole('button', { name: 'Generate new codes' })
  await user.click(submit)
  expect(await screen.findByRole('alert')).toHaveTextContent('Use a fresh authenticator code.')
  expect(screen.queryByText(codes[0])).not.toBeInTheDocument()
  await user.clear(factor)
  await user.type(factor, '012345')
  await user.click(submit)
  expect(post).toHaveBeenLastCalledWith('/auth/mfa/recovery-codes', {
    password: 'test-password',
    mfa_code: '012345',
  })
  expect(await screen.findByText('Save your recovery codes')).toHaveFocus()
  expect(replace).toBeDisabled()
  for (const code of codes) expect(screen.getByText(code)).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'I saved my codes' }))
  expect(replace).toBeEnabled()
  expect(screen.queryByText(codes[0])).not.toBeInTheDocument()
  expect(api.get).toHaveBeenCalledTimes(2)
})
