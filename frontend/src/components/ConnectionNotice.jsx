import { useSyncExternalStore } from 'react'
import { WifiOff } from 'lucide-react'

function watchConnection(notify) {
  window.addEventListener('online', notify)
  window.addEventListener('offline', notify)
  return () => {
    window.removeEventListener('online', notify)
    window.removeEventListener('offline', notify)
  }
}

export default function ConnectionNotice() {
  const online = useSyncExternalStore(
    watchConnection,
    () => navigator.onLine !== false,
    () => true,
  )
  if (online) return null
  return (
    <div className="connection-notice" role="status">
      <WifiOff size={17} aria-hidden="true" />
      <span>You’re offline. Keep this tab open and check your changes when you reconnect.</span>
    </div>
  )
}
