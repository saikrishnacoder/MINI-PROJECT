import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { it, expect, vi, afterEach } from 'vitest'
import { clearSession, getSessionEmail } from '../api/client.js'
import { readProjectDraft, saveProjectDraft } from '../lib/projectStart.js'
import ProjectTrialPage from '../pages/ProjectTrialPage.jsx'
import BriefSession from './BriefSession.jsx'

afterEach(() => {
  vi.unstubAllGlobals()
  clearSession()
  saveProjectDraft(null)
})

it('recovers a cookie-backed trial after a failed session check and keeps the brief', async () => {
  const user = userEvent.setup()
  const draft = {
    title: 'Appointment waitlist',
    brief: 'Notify the next patient about a free appointment.',
    manualRequirements: true,
  }
  saveProjectDraft(draft)
  const request = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ detail: 'Not ready' }, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ email: 'qa@example.com' }))
  vi.stubGlobal('fetch', request)
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/trial']}>
        <BriefSession />
        <ProjectTrialPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  await user.click(await screen.findByRole('button', { name: 'Retry session check' }))
  expect(
    await screen.findByRole('button', { name: 'Create project and open requirements' }),
  ).toBeEnabled()
  expect(getSessionEmail()).toBe('qa@example.com')
  expect(readProjectDraft()).toEqual(draft)
  expect(request).toHaveBeenCalledTimes(2)
})
