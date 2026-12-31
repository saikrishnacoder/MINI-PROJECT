import { useSyncExternalStore } from 'react'

const storageKey = 'tenor.view-role.v1'
const defaultRole = 'overview'
const listeners = new Set()
let unsavedRole

// The prerender has no saved preference. Enable the control once React can read it.
const getServerRole = () => null

export const viewRoles = {
  overview: { name: 'Overview', description: 'See the full workflow.' },
  founder: { name: 'Founder', description: "I'm shaping the idea and need clarity on decisions." },
  analyst: { name: 'Analyst', description: 'I need to refine requirements and spot ambiguity.' },
  developer: { name: 'Developer', description: 'I want to see what code and tests are affected.' },
  approver: { name: 'Approver', description: 'I just need to review and sign off on changes.' },
}

function getRole() {
  if (unsavedRole) return unsavedRole
  try {
    const role = window.localStorage.getItem(storageKey)
    return Object.hasOwn(viewRoles, role) ? role : defaultRole
  } catch {
    return defaultRole
  }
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
  return { role, selectRole }
}
