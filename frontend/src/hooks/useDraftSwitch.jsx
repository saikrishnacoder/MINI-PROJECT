import { useState } from 'react'
import ConfirmDialog from '../components/ConfirmDialog.jsx'

// Local editor changes (including search-param selection) do not leave the route.
export function useDraftSwitch() {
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
  return { setDirty, request, dialog }
}
