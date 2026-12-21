import { beforeEach, expect, it, vi } from 'vitest'

import { api } from '../api/client.js'
import { analyticsEnabled } from './analytics.js'

vi.mock('../api/client.js', () => ({ api: { post: vi.fn().mockResolvedValue(undefined) } }))
vi.mock('./analytics.js', () => ({ analyticsEnabled: vi.fn() }))

const run = 'de20d777-debd-46d7-9077-c3aef334985a'

beforeEach(() => {
  vi.resetModules()
  window.sessionStorage.clear()
  vi.clearAllMocks()
  analyticsEnabled.mockReturnValue(true)
})

it('ties milestones to the first project and sends each step once across reloads', async () => {
  const { beginPilot, trackPilotStep } = await import('./pilotAnalytics.js')
  beginPilot(run)
  beginPilot(run)
  trackPilotStep('pilot_demo_toggled')
  trackPilotStep('pilot_project_created', 'private-project')
  trackPilotStep('pilot_project_created', 'other-project')

  vi.resetModules()
  const reloaded = await import('./pilotAnalytics.js')
  reloaded.trackPilotStep('pilot_first_baseline_sealed', 'other-project')
  reloaded.trackPilotStep('pilot_first_baseline_sealed', 'private-project')
  reloaded.trackPilotStep('pilot_first_baseline_sealed', 'private-project')

  expect(api.post.mock.calls).toEqual(
    [
      'pilot_demo_opened',
      'pilot_demo_toggled',
      'pilot_project_created',
      'pilot_first_baseline_sealed',
    ].map((event) => ['/analytics/events', { event, pilot_run: run }, { auth: false }]),
  )
})

it('ignores ordinary visits, invalid run codes, and opted-out browsers', async () => {
  const { beginPilot, trackPilotStep } = await import('./pilotAnalytics.js')
  beginPilot('participant@example.test')
  trackPilotStep('pilot_demo_toggled')
  analyticsEnabled.mockReturnValue(false)
  beginPilot(run)
  trackPilotStep('pilot_project_created', 'private-project')
  expect(api.post).not.toHaveBeenCalled()
  expect(window.sessionStorage.length).toBe(0)
})
