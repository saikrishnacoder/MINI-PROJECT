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
import StatusLabel from './StatusLabel.jsx'
import ThemeSwitcher from './ThemeSwitcher.jsx'

const projectSteps = ['Idea', 'Brief', 'Review', 'Approve', 'Build']
const currentStep = {
  Draft: 'Brief',
  'In analysis': 'Review',
  'In review': 'Review',
  Baselined: 'Approve',
  'In build': 'Build',
  'Change review': 'Build',
}

/**
 * Top bar for signed-in screens: context on the left, account on the right.
 *
 * @param {object} props
 * @param {import('react').ReactNode} [props.context]
 * @param {() => void} [props.onOpenCopilot]
 * @param {string} [props.projectRole]
 * @param {Pick<ApiModels['ProjectDetail'], 'status' | 'workflow_stage' | 'next_action'>} [props.project]
 * @returns {import('react').ReactElement}
 */
export default function AppHeader({ context, onOpenCopilot, projectRole, project }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState('')
  const email = getSessionEmail()
  const [discardDraft, setDiscardDraft] = useState(false)
  const draft = confirming && readProjectDraft()
  const stage = project?.workflow_stage ?? 'Draft'
  const projectStatus = project?.status
  const step =
    projectStatus === 'released'
      ? 'Build'
      : project?.next_action?.kind === 'seal_scope'
        ? 'Approve'
        : currentStep[stage]
  const status = projectStatus && projectStatus !== 'active' ? projectStatus : stage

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
    <header
      className={project ? 'app-bar app-bar--project' : 'app-bar'}
      aria-label={project ? 'Project header' : undefined}
    >
      <div className="app-bar-title">
        {context}
        {project && (
          <div className="app-bar-project-status">
            <span>Project status</span>
            <StatusLabel variant={step === 'Approve' || step === 'Build' ? 'approved' : 'draft'}>
              {status}
            </StatusLabel>
          </div>
        )}
      </div>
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

      {project && (
        <ol className="workspace-progress" aria-label="Project progress" role="list">
          {projectSteps.map((label) => (
            <li aria-current={step === label ? 'step' : undefined} key={label}>
              {label}
            </li>
          ))}
        </ol>
      )}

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
