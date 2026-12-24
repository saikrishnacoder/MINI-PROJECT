import { api, ApiError } from '../api/client.js'

function pageArea(pathname) {
  const segment = pathname.split('/')[1]
  if (['login', 'register', 'join'].includes(segment)) return 'sign-in'
  if (segment === 'projects' || segment === 'account') return segment
  if (segment === 'shared-prototype') return 'shared'
  if (['', 'product', 'demo', 'start', 'trial', 'funding', 'ideas', 'privacy'].includes(segment))
    return 'public'
  return 'other'
}

function errorCategory(error) {
  if (error instanceof ApiError) return 'network'
  if (error instanceof Error) {
    if (/dynamically imported module|loading chunk|module script|preload css/i.test(error.message))
      return 'asset'
    return 'render'
  }
  return 'route'
}

// Never send the original exception, URL, downloaded diagnostics or session cookie.
export async function sendErrorReport(error, pathname) {
  const release = document.querySelector('meta[name="tenor-release"]')?.getAttribute('content')
  const report = {
    area: pageArea(pathname),
    category: errorCategory(error),
    release: /^[a-f0-9]{40}$/.test(release ?? '') ? release : 'local',
  }
  const result = await api.post('/error-reports', report, {
    auth: false,
    signal: AbortSignal.timeout(10000),
  })
  if (!/^[a-f0-9]{12}$/.test(result?.support_id ?? '')) throw new Error('Missing report receipt')
  return result.support_id
}
