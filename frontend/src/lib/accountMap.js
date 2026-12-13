const saveIntent = 'account-map'
const openIntent = 'home-map'
const pendingKey = 'tenor.account-map.pending.v1'

export const homeMap = '/product#homepage-map'
export const saveMapSignIn = `/login?returnTo=${saveIntent}`
export const openMapSignIn = `/login?returnTo=${openIntent}`

function intent(search) {
  return new URLSearchParams(search).get('returnTo')
}

export function mapAuthQuery(search) {
  const value = intent(search)
  return [saveIntent, openIntent].includes(value) ? `?returnTo=${value}` : ''
}

export function mapAfterAuth(search) {
  if (intent(search) === saveIntent) return '/product?map=save#homepage-map'
  if (intent(search) === openIntent) return homeMap
}

export function readPendingMap(search) {
  if (new URLSearchParams(search).get('map') !== 'save') return null
  try {
    const draft = JSON.parse(window.sessionStorage.getItem(pendingKey))
    return draft?.model?.nodes?.length ? draft : null
  } catch {
    return null
  }
}

export function setPendingMap(draft) {
  if (draft) window.sessionStorage.setItem(pendingKey, JSON.stringify(draft))
  else window.sessionStorage.removeItem(pendingKey)
}
