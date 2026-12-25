import { projectRoutePattern } from './projectSections.js'

export function invitationAfterAuth(state) {
  const from = state?.from
  if (/^\/join\/?$/.test(from?.pathname) && /^#[A-Za-z0-9_-]{43}$/.test(from.hash)) {
    return { pathname: '/join', hash: from.hash }
  }
  return null
}

export function workspaceAfterAuth(state) {
  const from = state?.from
  if (typeof from?.pathname !== 'string') return null
  if (!/^\/(projects|account)\/?$/.test(from.pathname) && !projectRoutePattern.test(from.pathname))
    return null
  return {
    pathname: from.pathname,
    search: typeof from.search === 'string' && from.search.startsWith('?') ? from.search : '',
    hash: typeof from.hash === 'string' && from.hash.startsWith('#') ? from.hash : '',
  }
}
