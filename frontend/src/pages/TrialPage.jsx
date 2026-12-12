import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowUpRight, FileText, GitBranch, ListChecks } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { Link, useLocation } from 'react-router-dom'

import { getSessionEmail } from '../api/client.js'
import { TenorBrand } from '../components/TenorBrand.jsx'
import TraceExplorer from '../components/TraceExplorer.jsx'
import { Button } from '../components/ui/Button.jsx'
import { trackEvent } from '../lib/analytics.js'
import { sampleRequirements as requirements } from '../lib/sampleRequirements.js'
import '../styles/welcome.css'

const GuestArchitectureMap = lazy(() => import('../components/GuestArchitectureMap.jsx'))

const trialKey = 'tenor.trial.requirements.v1'
const sections = [
  ['requirements', 'Requirements', FileText],
  ['audit', 'Audit', ListChecks],
  ['impact', 'Change impact', GitBranch],
]

function readDrafts() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(trialKey))
    return Object.fromEntries(
      requirements.map(({ id, baseline }) => [
        id,
        typeof stored?.[id] === 'string' ? stored[id] : baseline,
      ]),
    )
  } catch {
    return Object.fromEntries(requirements.map(({ id, baseline }) => [id, baseline]))
  }
}

function auditDraft(text) {
  if (!text.trim()) return ['Add a requirement statement.']
  const findings = []
  const vagueWord = text.match(/\b(quickly|fast|easy|seamless|efficient|user-friendly)\b/i)?.[0]
  if (vagueWord) findings.push(`Replace “${vagueWord}” with a measurable acceptance criterion.`)
  if (!/\b(must|shall)\b/i.test(text))
    findings.push('Use “must” or “shall” to state the expected behaviour.')
  return findings
}

export default function TrialPage() {
  const { hash } = useLocation()
  const [drafts, setDrafts] = useState(readDrafts)
  const [selectedId, setSelectedId] = useState(requirements[0].id)
  const [section, setSection] = useState('requirements')
  const [layer, setLayer] = useState(0)
  const [audited, setAudited] = useState(false)
  const [storageAvailable, setStorageAvailable] = useState(true)
  const previousSection = useRef(section)
  const contentRef = useRef(null)
  const selected = requirements.find(({ id }) => id === selectedId)
  const draft = drafts[selectedId]
  const changed = requirements.filter(({ id, baseline }) => drafts[id].trim() !== baseline)
  const signedIn = Boolean(getSessionEmail())
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    if (hash === '#guest-map') {
      const map = document.getElementById('guest-map')
      map?.focus({ preventScroll: true })
      map?.scrollIntoView?.()
    }
  }, [hash])

  useEffect(() => {
    if (section === previousSection.current) return
    previousSection.current = section
    contentRef.current.querySelector('h2').focus()
    if (section === 'impact') trackEvent('trial_impact_viewed')
  }, [section])

  function runAudit() {
    setAudited(true)
    openSection('audit')
    trackEvent('trial_audit_run')
  }

  function openSection(next) {
    setSection(next)
    setLayer(next === 'impact' ? 1 : 0)
  }

  const updateDraft = (value) => {
    const next = { ...drafts, [selectedId]: value }
    setDrafts(next)
    setAudited(false)
    try {
      window.localStorage.setItem(trialKey, JSON.stringify(next))
    } catch {
      setStorageAvailable(false)
    }
  }

  return (
    <div className="welcome trial studio">
      <header className="studio-nav studio-wrap">
        <TenorBrand />
        <Button asChild variant="outline" size="small">
          <Link to="/">
            <ArrowLeft size={15} aria-hidden="true" /> Home
          </Link>
        </Button>
      </header>
      <main className="studio-wrap trial-main" id="main-content" tabIndex={-1}>
        <section className="trial-hero" aria-labelledby="trial-heading">
          <div className="trial-intro">
            <p className="studio-kicker">
              <span aria-hidden="true" /> Guest workspace
            </p>
            <h1 id="trial-heading">
              Library lending <em>portal</em>
            </h1>
            <p>
              Edit a sample requirement, check its wording, and see which components and tests it
              affects.
            </p>
            <Button asChild>
              <a href="#sample-editor">
                Open sample editor <ArrowDown size={17} aria-hidden="true" />
              </a>
            </Button>
          </div>
          <TraceExplorer
            compact
            active={layer}
            onSelect={setLayer}
            labels={[`${selected.id} · ${selected.title}`, selected.component, selected.test]}
            editLink="/trial#guest-map"
          />
        </section>
        <div className="trial-shell" id="sample-editor" tabIndex={-1}>
          <div className="trial-top">
            <strong>Sample project</strong>
            <span>Baseline v1</span>
          </div>
          <div className="trial-body">
            <nav className="trial-nav" aria-label="Trial sections">
              {sections.map(([key, title, Icon]) => (
                <button
                  type="button"
                  key={key}
                  aria-pressed={section === key}
                  onClick={() => openSection(key)}
                >
                  <Icon size={17} aria-hidden="true" />
                  {title}
                </button>
              ))}
            </nav>
            <m.section
              key={section}
              initial={reduceMotion ? false : { y: 5 }}
              animate={{ y: 0 }}
              transition={{ duration: 0.2 }}
              className="trial-content"
              ref={contentRef}
              aria-labelledby="trial-section-heading"
            >
              {section === 'requirements' && (
                <>
                  <h2 id="trial-section-heading" tabIndex={-1}>
                    Requirements
                  </h2>
                  <label className="trial-field">
                    <span>Requirement</span>
                    <select
                      value={selectedId}
                      onChange={(event) => setSelectedId(event.target.value)}
                    >
                      {requirements.map(({ id, title }) => (
                        <option key={id} value={id}>
                          {id} · {title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="trial-field">
                    <span>Working draft</span>
                    <textarea
                      rows={4}
                      maxLength={1000}
                      value={draft}
                      onChange={(event) => updateDraft(event.target.value)}
                    />
                  </label>
                  <div className="trial-actions">
                    <Button onClick={runAudit}>
                      Review draft <span aria-hidden="true">→</span>
                    </Button>
                    <Button variant="outline" onClick={() => updateDraft(selected.example)}>
                      Use example edit
                    </Button>
                    {draft !== selected.baseline && (
                      <Button variant="ghost" onClick={() => updateDraft(selected.baseline)}>
                        Restore baseline
                      </Button>
                    )}
                  </div>
                </>
              )}
              {section === 'audit' && (
                <>
                  <h2 id="trial-section-heading" tabIndex={-1}>
                    Audit
                  </h2>
                  <p>Run the sample wording checks across all three requirements.</p>
                  <Button onClick={runAudit}>Run checks</Button>
                  <p className="visually-hidden" role="status">
                    {audited ? 'Checks complete. Audit results are below.' : ''}
                  </p>
                  {audited && (
                    <ul className="trial-results" aria-label="Audit results">
                      {requirements.map(({ id, title }) => {
                        const issues = auditDraft(drafts[id])
                        return (
                          <li key={id}>
                            <div>
                              <strong>
                                {id} · {title}
                              </strong>
                              <span
                                className={
                                  issues.length ? 'trial-flag trial-flag--review' : 'trial-flag'
                                }
                              >
                                {issues.length ? 'Review' : 'Passed'}
                              </span>
                            </div>
                            {issues.length ? (
                              issues.map((issue) => <p key={issue}>{issue}</p>)
                            ) : (
                              <p>Passed the sample wording checks.</p>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                  <div className="trial-actions">
                    <Button variant="outline" onClick={() => openSection('requirements')}>
                      Edit requirements
                    </Button>
                    <Button variant="outline" onClick={() => openSection('impact')}>
                      View change impact →
                    </Button>
                  </div>
                </>
              )}
              {section === 'impact' && (
                <>
                  <h2 id="trial-section-heading" tabIndex={-1}>
                    Change impact
                  </h2>
                  <p>
                    {changed.length
                      ? `${changed.length} of ${requirements.length} requirements differ from baseline v1.`
                      : 'Edit a requirement to see the components and tests that need review.'}
                  </p>
                  {changed.length > 0 && (
                    <ul className="trial-results" aria-label="Affected requirements">
                      {changed.map(({ id, title, component, test }) => (
                        <li key={id}>
                          <div>
                            <strong>
                              {id} · {title}
                            </strong>
                            <span className="trial-flag trial-flag--review">Changed</span>
                          </div>
                          <dl className="trial-links">
                            <div>
                              <dt>Component</dt>
                              <dd>{component}</dd>
                            </div>
                            <div>
                              <dt>Test case</dt>
                              <dd>{test}</dd>
                            </div>
                          </dl>
                        </li>
                      ))}
                    </ul>
                  )}
                  <Button variant="outline" onClick={() => openSection('requirements')}>
                    Back to requirements
                  </Button>
                </>
              )}
            </m.section>
          </div>
        </div>
        <section
          className="guest-map-panel stack"
          id="guest-map"
          tabIndex={-1}
          aria-labelledby="guest-map-title"
        >
          <h2 id="guest-map-title">Build your map</h2>
          <p>
            Add components and connections, then arrange the map to show how your system fits
            together.
          </p>
          <Suspense fallback={<p role="status">Loading the map editor…</p>}>
            <GuestArchitectureMap requirements={requirements} drafts={drafts} />
          </Suspense>
        </section>
        <footer className="trial-footer">
          <div>
            <h2>Ready for your own project?</h2>
            <p>
              {storageAvailable
                ? 'Sample edits stay in this browser.'
                : 'Sample edits are available until you leave this page.'}{' '}
              Create a private workspace for your team’s work.
            </p>
          </div>
          <div className="trial-actions">
            {signedIn ? (
              <Button asChild>
                <Link to="/projects">
                  Open my projects <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild>
                  <Link to="/register">
                    Create an account <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/login">Sign in</Link>
                </Button>
              </>
            )}
          </div>
        </footer>
      </main>
    </div>
  )
}
