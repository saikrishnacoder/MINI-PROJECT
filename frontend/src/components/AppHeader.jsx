import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Sparkles } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { api, clearSession, getSessionEmail } from '../api/client.js'
import { homeMap } from '../lib/accountMap.js'
import { readProjectDraft, saveProjectDraft } from '../lib/projectStart.js'
import { setPendingMap } from '../lib/accountMap.js'
import CommandPalette from './CommandPalette.jsx'
import ConfirmDialog from './ConfirmDialog.jsx'
import ThemeSwitcher from './ThemeSwitcher.jsx'

/**
 * Top bar for signed-in screens: context on the left, account on the right.
 *
 * @param {object} props
 * @param {import('react').ReactNode} [props.context]
 * @param {() => void} [props.onOpenCopilot]
 * @param {string} [props.projectRole]
 * @returns {import('react').ReactElement}
 */
export default function AppHeader({ context, onOpenCopilot, projectRole }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState('')
  const email = getSessionEmail()
  const [discardDraft, setDiscardDraft] = useState(false)
  const draft = confirming && readProjectDraft()

  const signOut = async () => {
    setSigningOut(true)
    setSignOutError('')
    try {
      await api.delete('/auth/session')
      if (discardDraft) saveProjectDraft(null)
      setPendingMap(null)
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
      <div className="app-bar-tools">
        <CommandPalette onOpenCopilot={onOpenCopilot} projectRole={projectRole} />
        {onOpenCopilot && (
          <button
            type="button"
            className="button button--quiet app-bar-action"
            aria-label="Open Copilot"
            onClick={onOpenCopilot}
          >
            <Sparkles size={15} aria-hidden="true" />
            <span className="app-bar-action-label">Copilot</span>
          </button>
        )}
        <ThemeSwitcher />
      </div>
      <nav className="app-bar-user" aria-label="Account navigation">
        {email ? (
          <>
            <Link to="/">Home</Link>
            <Link to={homeMap}>My map</Link>
            {pathname === '/account' || pathname === '/account/' ? (
              <Link to="/projects">My projects</Link>
            ) : (
              <Link to="/account">Account</Link>
            )}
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
      </nav>

      <ConfirmDialog
        open={confirming}
        title="Sign out?"
        message="You will need your email and password to sign in again."
        confirmLabel={signingOut ? 'Signing out…' : 'Sign out'}
        confirmDisabled={signingOut}
        onConfirm={signOut}
        onCancel={() => {
          if (!signingOut) {
            setConfirming(false)
            setDiscardDraft(false)
          }
        }}
      >
        {draft && (
          <label>
            <input
              type="checkbox"
              checked={discardDraft}
              onChange={(event) => setDiscardDraft(event.target.checked)}
            />{' '}
            Remove the unsaved project brief from this tab. If kept, the next person using this tab
            can see it.
          </label>
        )}
        {signOutError && <p role="alert">{signOutError}</p>}
      </ConfirmDialog>
    </header>
  )
}
