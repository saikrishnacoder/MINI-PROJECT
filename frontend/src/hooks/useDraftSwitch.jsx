import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import ConfirmDialog from '../components/ConfirmDialog.jsx'

// Local editor changes (including search-param selection) do not leave the route.
export function useDraftSwitch() {
  const { key } = useLocation()
  const activeKey = useRef(null)
  // Keep late saves from redirecting a user who already left the editor.
  useEffect(() => {
    activeKey.current = key
    return () => {
      activeKey.current = null
    }
  }, [key])
  const isCurrent = () => activeKey.current === key
  const [dirty, setDirty] = useState(false)
  const [action, setAction] = useState(null)
  function request(next) {
    if (dirty) setAction(() => next)
    else next()
  }
  const dialog = (
    <ConfirmDialog
      open={Boolean(action)}
      title="Discard unsaved edits?"
      message="Continuing will discard the edits to this draft."
      confirmLabel="Discard edits"
      cancelLabel="Keep editing"
      danger
      onCancel={() => setAction(null)}
      onConfirm={() => {
        setAction(null)
        action()
      }}
    />
  )
  return { setDirty, request, dialog, isCurrent }
}
