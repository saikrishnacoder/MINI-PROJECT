import { useSyncExternalStore } from 'react'
import {
  api,
  getSessionEmail,
  getSessionVersion,
  saveSession,
  subscribeSession,
} from '../api/client.js'

export function useSessionEmail() {
  return useSyncExternalStore(subscribeSession, getSessionEmail, () => null)
}

export const sessionQuery = {
  queryKey: ['session'],
  retry: false,
  staleTime: 0,
  queryFn: async ({ signal }) => {
    const version = getSessionVersion()
    const profile = await api.get('/auth/session', { signal })
    if (!signal.aborted && version === getSessionVersion()) saveSession(profile?.email)
    return profile
  },
}
