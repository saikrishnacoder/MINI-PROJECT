import { useContext, useEffect, useState } from 'react'
import { UNSAFE_DataRouterContext, useBlocker } from 'react-router-dom'

import ConfirmDialog from './ConfirmDialog.jsx'
import { UnsavedChangesContext } from '../hooks/useUnsavedChanges.js'

function RouteWarning({ dirty }) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && currentLocation.pathname !== nextLocation.pathname,
  )
  if (blocker.state !== 'blocked') return null

  return (
    <ConfirmDialog
      open
      title="Leave with unsaved changes?"
      message="Your edits will be lost if you leave this page."
      confirmLabel="Leave page"
      cancelLabel="Keep editing"
      onCancel={blocker.reset}
      onConfirm={blocker.proceed}
    />
  )
}

export default function UnsavedChanges({ children }) {
  const [count, setCount] = useState(0)
  const router = useContext(UNSAFE_DataRouterContext)
  const dirty = count > 0

  useEffect(() => {
    if (!dirty) return undefined
    function warn(event) {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  return (
    <UnsavedChangesContext.Provider value={setCount}>
      {children}
      {router && <RouteWarning dirty={dirty} />}
    </UnsavedChangesContext.Provider>
  )
}
