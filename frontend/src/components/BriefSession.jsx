import { useQuery } from '@tanstack/react-query'
import { useLocation } from 'react-router-dom'
import { sessionQuery, useSessionEmail } from '../hooks/useSession.js'
import { sampleProjectSlug } from '../lib/projectStart.js'

// Restore a cookie session on a fresh brief handoff without blocking guest editing.
export default function BriefSession() {
  const { pathname, search } = useLocation()
  const email = useSessionEmail()
  const brief =
    pathname === '/start' ||
    (pathname === '/trial' && new URLSearchParams(search).get('sample') !== sampleProjectSlug)
  const session = useQuery({ ...sessionQuery, enabled: brief && !email })
  if (!brief || email || !session.isError || session.error?.status === 401) return null
  return (
    <div className="inline-message" role="alert">
      Could not check your session. You can keep editing.{' '}
      <button
        type="button"
        className="button"
        disabled={session.isFetching}
        onClick={() => session.refetch()}
      >
        Retry session check
      </button>
    </div>
  )
}
