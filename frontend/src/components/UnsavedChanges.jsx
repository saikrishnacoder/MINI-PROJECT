import { useContext, useEffect, useState } from 'react'
import { matchPath, UNSAFE_DataRouterContext, useBlocker, useLocation } from 'react-router-dom'

import ConfirmDialog from './ConfirmDialog.jsx'
import { UnsavedChangesContext } from '../hooks/useUnsavedChanges.js'

function switchesRevision({ currentLocation, nextLocation, historyAction }) {
  const section = matchPath('/projects/:projectId/:section', currentLocation.pathname)?.params
    .section
  const current = new URLSearchParams(currentLocation.search)
  const next = new URLSearchParams(nextLocation.search)
  // In-page editor controls have already checked for unsaved edits. Nav links and Back have not.
  if (section === 'requirements' || section === 'changes') {
    if (historyAction === 'PUSH' && nextLocation.state?.editorChecked) return false
    const fields = section === 'changes' ? ['change', 'issue'] : ['requirement_id']
    return fields.some((field) => current.get(field) !== next.get(field))
  }
  if (section !== 'architecture' && section !== 'prototype') return false
  const nextRevision = next.get('revision')
  if (
    section === 'architecture' &&
    historyAction === 'PUSH' &&
    nextRevision &&
    nextLocation.state?.savedArchitectureRevision === nextRevision
  ) {
    return false
  }

  return (
    current.get('baseline') !== next.get('baseline') || current.get('revision') !== nextRevision
  )
}

function RouteWarning({ dirty }) {
  const location = useLocation()
  const blocker = useBlocker(({ currentLocation, nextLocation, historyAction }) => {
    if (!dirty) return false
    if (currentLocation.pathname !== nextLocation.pathname) return true
    return switchesRevision({ currentLocation, nextLocation, historyAction })
  })
  if (blocker.state !== 'blocked') return null
  const changingRevision = location.pathname === blocker.location.pathname

  return (
    <ConfirmDialog
      open
      title={
        changingRevision ? 'Switch revision with unsaved changes?' : 'Leave with unsaved changes?'
      }
      message={
        changingRevision
          ? 'Switching to a different revision will discard your unsaved edits.'
          : 'Your edits will be lost if you leave this page.'
      }
      confirmLabel={changingRevision ? 'Discard and switch' : 'Leave page'}
      cancelLabel="Keep editing"
      danger={changingRevision}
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
