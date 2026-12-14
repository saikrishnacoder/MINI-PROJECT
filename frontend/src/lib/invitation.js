export function invitationAfterAuth(state) {
  const from = state?.from
  if (from?.pathname === '/join' && /^#[A-Za-z0-9_-]{43}$/.test(from.hash)) {
    return { pathname: '/join', hash: from.hash }
  }
  return null
}

export function workspaceAfterAuth(state) {
  const from = state?.from
  if (
    typeof from?.pathname === 'string' &&
    /^\/projects(?:\/[a-z0-9-]+){0,2}\/?$/i.test(from.pathname)
  ) {
    return { pathname: from.pathname, search: from.search, hash: from.hash }
  }
  return null
}
