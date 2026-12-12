import { api } from '../api/client.js'

export function trackEvent(event) {
  if (!import.meta.env.VITE_ANALYTICS_ENABLED || navigator.globalPrivacyControl) return
  // Tracking must not interrupt the action or send the browser's session cookie.
  void api.post('/analytics/events', { event }, { auth: false }).catch(() => {})
}
