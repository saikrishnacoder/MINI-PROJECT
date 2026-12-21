import { api } from '../api/client.js'

export function analyticsEnabled() {
  return import.meta.env.VITE_ANALYTICS_ENABLED && !navigator.globalPrivacyControl
}

export function trackEvent(event) {
  if (!analyticsEnabled()) return
  // Tracking must not interrupt the action or send the browser's session cookie.
  void api.post('/analytics/events', { event }, { auth: false }).catch(() => {})
}

export function trackIdeaEvent(event, idea) {
  if (!analyticsEnabled()) return
  void api.post('/analytics/events', { event, idea }, { auth: false }).catch(() => {})
}
