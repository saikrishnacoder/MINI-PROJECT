import { useSyncExternalStore } from 'react'
import { viewRoles } from '../lib/viewRoles.js'

const storageKey = 'tenor.view-role.v1'
const defaultRole = 'overview'
const listeners = new Set()
let unsavedRole

// The prerender has no saved preference. Enable the control once React can read it.
const getServerRole = () => null

function getSelectedRole() {
  if (unsavedRole) return unsavedRole
  try {
    const role = window.localStorage.getItem(storageKey)
    return Object.hasOwn(viewRoles, role) ? role : null
  } catch {
    return null
  }
}

function getRole() {
  return getSelectedRole() ?? defaultRole
}

function subscribe(listener) {
  listeners.add(listener)
  function onStorage(event) {
    if (event.key === storageKey || event.key === null) listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

function selectRole(role) {
  if (!Object.hasOwn(viewRoles, role)) return
  try {
    window.localStorage.setItem(storageKey, role)
    unsavedRole = undefined
  } catch {
    unsavedRole = role
  }
  listeners.forEach((listener) => listener())
}

export default function useViewRole() {
  const role = useSyncExternalStore(subscribe, getRole, getServerRole)
  const selectedRole = useSyncExternalStore(subscribe, getSelectedRole, getServerRole)
  return { role, selectedRole, selectRole }
}
