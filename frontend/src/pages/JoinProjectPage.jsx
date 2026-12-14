import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate } from 'react-router-dom'

import { api, clearSession, getSessionEmail } from '../api/client.js'
import { TenorBrand } from '../components/TenorBrand.jsx'

export default function JoinProjectPage() {
  const { hash } = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const code = hash.slice(1)
  const valid = /^[A-Za-z0-9_-]{43}$/.test(code)
  const accept = useMutation({
    mutationFn: () => api.post('/invitations/accept', { code }),
    onSuccess: ({ project_id }) => {
      void queryClient.invalidateQueries({ queryKey: ['projects'] })
      navigate('/projects/' + project_id, { replace: true })
    },
  })
  const switchAccount = useMutation({
    mutationFn: () => api.delete('/auth/session'),
    onSuccess: () => {
      clearSession()
      queryClient.clear()
      navigate('/login', { replace: true, state: { from: { pathname: '/join', hash } } })
    },
  })
  const busy = accept.isPending || switchAccount.isPending

  return (
    <main className="auth-shell" id="main-content" tabIndex={-1}>
      <div className="auth-inner">
        <TenorBrand />
        <h1 className="auth-title">Project invitation</h1>
        {valid ? (
          <>
            <p>Accept this invitation using the account that received it.</p>
            <p>
              Signed in as <strong>{getSessionEmail()}</strong>
            </p>
            <div className="form-actions">
              <button
                className="button button--primary"
                type="button"
                aria-disabled={busy}
                onClick={() => {
                  if (!busy) accept.mutate()
                }}
              >
                {accept.isPending ? 'Joining project…' : 'Accept project invitation'}
              </button>
              <button
                type="button"
                className="button"
                aria-disabled={busy}
                onClick={() => {
                  if (!busy) switchAccount.mutate()
                }}
              >
                {switchAccount.isPending ? 'Switching account…' : 'Switch account'}
              </button>
            </div>
            {switchAccount.isError && <p role="alert">{switchAccount.error.message}</p>}
            {accept.isError && (
              <p role="alert" className="field-error">
                {accept.error.message}
              </p>
            )}
          </>
        ) : (
          <p role="alert">Open the full invitation link to join the project.</p>
        )}
      </div>
    </main>
  )
}
