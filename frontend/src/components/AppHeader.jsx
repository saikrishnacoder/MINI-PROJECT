import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'

import { api, clearSession, getSessionEmail } from '../api/client.js'
import { homeMap } from '../lib/accountMap.js'
import ConfirmDialog from './ConfirmDialog.jsx'

/**
 * Top bar for signed-in screens: context on the left, account on the right.
 *
 * @param {object} props
 * @param {import('react').ReactNode} [props.context]
 * @returns {import('react').ReactElement}
 */
export default function AppHeader({ context }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState('')
  const email = getSessionEmail()

  const signOut = async () => {
    setSigningOut(true)
    setSignOutError('')
    try {
      await api.delete('/auth/session')
      clearSession()
      queryClient.clear()
      navigate('/login', { replace: true })
    } catch (error) {
      setSignOutError(error.message)
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <header className="app-bar">
      <div className="app-bar-title">{context}</div>
      <div className="app-bar-user">
        {email ? (
          <>
            <Link to={homeMap}>My map</Link>
            <span className="app-bar-email" title={email}>
              {email}
            </span>
            <button
              type="button"
              className="button button--quiet"
              onClick={() => setConfirming(true)}
            >
              Sign out
            </button>
          </>
        ) : (
          <Link to="/login">Sign in</Link>
        )}
      </div>

      <ConfirmDialog
        open={confirming}
        title="Sign out?"
        message="You will need your email and password to sign in again."
        confirmLabel={signingOut ? 'Signing out…' : 'Sign out'}
        confirmDisabled={signingOut}
        onConfirm={signOut}
        onCancel={() => {
          if (!signingOut) setConfirming(false)
        }}
      >
        {signOutError && <p role="alert">{signOutError}</p>}
      </ConfirmDialog>
    </header>
  )
}
