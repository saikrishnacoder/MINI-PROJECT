import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { clearSession, getSessionEmail } from '../api/client.js'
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
  const [confirming, setConfirming] = useState(false)
  const email = getSessionEmail()

  const signOut = () => {
    clearSession()
    setConfirming(false)
    navigate('/login', { replace: true })
  }

  return (
    <header className="app-bar">
      <div className="app-bar-title">{context}</div>
      <div className="app-bar-user">
        {email ? (
          <>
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
        confirmLabel="Sign out"
        onConfirm={signOut}
        onCancel={() => setConfirming(false)}
      />
    </header>
  )
}
