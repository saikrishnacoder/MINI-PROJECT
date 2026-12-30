import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { TenorBrand } from '../components/TenorBrand.jsx'
import DemoRolePicker from '../components/DemoRolePicker.jsx'
import { demoViews } from '../lib/demoRoles.js'
import {
  AnalystView,
  ApproverView,
  DeveloperView,
  FounderView,
} from '../components/DemoRoleViews.jsx'
import { beginPilot, trackPilotStep } from '../lib/pilotAnalytics.js'
import { waitlistRehearsal } from '../lib/sampleWorkflows.js'
import { emptyDemoContext, readDemoContext, saveDemoContext } from '../lib/demoContext.js'
import { useSessionEmail } from '../hooks/useSession.js'
import '../styles/demo-roles.css'

const FullDemo = lazy(() => import('./DemoProjectPage.jsx'))
const storageKey = 'tenor.demo-role.v1'

export default function DemoEntryPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const email = useSessionEmail()
  const [role, setRole] = useState(null)
  const [visited, setVisited] = useState([])
  const [context, setContext] = useState(emptyDemoContext)
  const [contextReady, setContextReady] = useState(false)
  const main = useRef(null)
  const focusView = useRef(false)
  const params = new URLSearchParams(location.search)
  const pilotRun = params.get('pilot')
  const shortened =
    params.get('hold') === String(waitlistRehearsal.proposedMinutes) || context.shortened

  function showRole(next) {
    setVisited((previous) => (previous.includes(next) ? previous : [...previous, next]))
    setRole(next)
  }

  useEffect(() => {
    const restoredContext = readDemoContext()
    if (
      new URLSearchParams(window.location.search).get('hold') ===
      String(waitlistRehearsal.proposedMinutes)
    ) {
      restoredContext.shortened = true
    }
    setContext(restoredContext)
    setContextReady(true)
    try {
      const saved = window.localStorage.getItem(storageKey)
      if (demoViews.some(({ id }) => id === saved)) showRole(saved)
    } catch {
      // Keep the first-visit chooser available when local storage is blocked.
    }
  }, [])
  useEffect(() => {
    if (contextReady) delete document.documentElement.dataset.demoRoleSaved
  }, [contextReady, role])
  useEffect(() => {
    if (contextReady) saveDemoContext(context)
  }, [context, contextReady])
  useEffect(() => beginPilot(pilotRun), [pilotRun])
  useEffect(() => {
    if (focusView.current) {
      main.current?.focus()
      focusView.current = false
    }
  }, [role])

  function chooseRole(next, moveFocus = false) {
    focusView.current = moveFocus
    showRole(next)
    try {
      window.localStorage.setItem(storageKey, next)
    } catch {
      /* In-memory selection is active. */
    }
  }

  function changeHold(next) {
    if (next) trackPilotStep('pilot_demo_toggled')
    setContext((current) => ({ ...current, decision: null, shortened: next }))
    if (next) params.set('hold', String(waitlistRehearsal.proposedMinutes))
    else params.delete('hold')
    navigate(
      { pathname: location.pathname, search: params.toString(), hash: location.hash },
      { replace: true, preventScrollReset: true },
    )
  }
  function recordDecision(status, comment = '') {
    if (status && !shortened) changeHold(true)
    setContext((current) => ({
      ...current,
      decision: status ? { status, comment } : null,
      comment: status ? '' : current.comment,
    }))
  }
  function updateAnalystFilter(field, value) {
    setContext((current) => ({
      ...current,
      analyst: { ...current.analyst, [field]: value },
    }))
  }

  return (
    <div className="role-shell">
      <header className="role-bar" id="top">
        <div className="role-wrap role-bar-inner">
          <TenorBrand />
          <div className="role-bar-actions">
            <Link to="/welcome">Product overview</Link>
            {role ? (
              <div className="role-switcher">
                <label htmlFor="demo-role">Demo role</label>
                <select
                  id="demo-role"
                  value={role}
                  onChange={(event) => chooseRole(event.target.value)}
                >
                  {demoViews.map(({ id, title }) => (
                    <option key={id} value={id}>
                      {title}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <Link to={email ? '/projects' : '/login'}>
                {email ? 'My projects' : 'Sign in'} <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} ref={main}>
        <p className="role-restoring role-wrap" role="status" aria-live="polite">
          Opening your saved demo view…
        </p>
        {!role && <DemoRolePicker onChoose={(next) => chooseRole(next, true)} />}
        {role && (
          <nav className="role-nav role-wrap" aria-label="Demo sections">
            {demoViews
              .find((view) => view.id === role)
              .sections.map(([id, label]) => (
                <Link key={id} to={{ search: location.search, hash: '#' + id }}>
                  {label}
                </Link>
              ))}
            {role === 'all' && (
              <Link to={email ? '/projects' : '/login'}>{email ? 'My projects' : 'Sign in'}</Link>
            )}
            <Link className="role-start" to="/start">
              Start a project <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </nav>
        )}
        {visited.map((id) => (
          <div key={id} hidden={id !== role}>
            {id === 'all' ? (
              <Suspense
                fallback={
                  <p className="role-wrap" role="status">
                    Loading the full demo…
                  </p>
                }
              >
                <FullDemo
                  shortened={shortened}
                  changeHold={changeHold}
                  decision={context.decision?.status}
                  comment={context.decision?.comment}
                  onDecision={recordDecision}
                />
              </Suspense>
            ) : (
              <div className="role-workspace role-wrap" data-role={id}>
                <p className="role-project-label">
                  Waitlist project <span>/</span> Sample workspace
                </p>
                <h1>{demoViews.find((view) => view.id === id).heading}</h1>
                {id === 'founder' && (
                  <FounderView
                    decision={context.decision}
                    onReview={() => chooseRole('approver', true)}
                  />
                )}
                {id === 'analyst' && (
                  <AnalystView
                    decision={context.decision}
                    filters={context.analyst}
                    onFilterChange={updateAnalystFilter}
                  />
                )}
                {id === 'developer' && (
                  <DeveloperView
                    decision={context.decision}
                    mine={context.developer.mine}
                    onMineChange={(mine) =>
                      setContext((current) => ({
                        ...current,
                        developer: { mine },
                      }))
                    }
                  />
                )}
                {id === 'approver' && (
                  <ApproverView
                    decision={context.decision}
                    comment={context.comment}
                    onCommentChange={(comment) =>
                      setContext((current) => ({ ...current, comment }))
                    }
                    onDecision={recordDecision}
                  />
                )}
              </div>
            )}
          </div>
        ))}
      </main>
    </div>
  )
}
