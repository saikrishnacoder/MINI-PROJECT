import { api } from '../api/client.js'
import { analyticsEnabled } from './analytics.js'

const storageKey = 'tenor.pilot'
const runPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
let pilot

function currentPilot() {
  if (!pilot) {
    try {
      const saved = JSON.parse(window.sessionStorage.getItem(storageKey))
      if (runPattern.test(saved?.run) && Array.isArray(saved?.steps)) pilot = saved
    } catch {
      // Keep the pilot in memory when browser storage is unavailable.
    }
  }
  return pilot
}

export function beginPilot(run) {
  if (!analyticsEnabled() || !runPattern.test(run)) return
  if (currentPilot()?.run !== run) pilot = { run, steps: [] }
  trackPilotStep('pilot_demo_opened')
}

export function trackPilotStep(event, projectId) {
  if (!analyticsEnabled()) return
  const active = currentPilot()
  if (!active || active.steps.includes(event)) return

  // Associate milestones with the first project in this tab without sending its ID.
  if (event === 'pilot_project_created') {
    if (!projectId) return
    active.projectId = projectId
  } else if (projectId && active.projectId !== projectId) {
    return
  }

  active.steps.push(event)
  try {
    window.sessionStorage.setItem(storageKey, JSON.stringify(active))
  } catch {
    // The current tab can still record steps during client-side navigation.
  }
  void api
    .post('/analytics/events', { event, pilot_run: active.run }, { auth: false })
    .catch(() => {})
}
