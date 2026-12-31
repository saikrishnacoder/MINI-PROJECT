import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Box,
  Clock3,
  FileText,
  FlaskConical,
  GitPullRequest,
  LockKeyhole,
  Network,
} from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'

import HoldTimeline from '../components/HoldTimeline.jsx'
import {
  AnalystView,
  ApproverView,
  DeveloperView,
  FounderView,
} from '../components/DemoRoleViews.jsx'
import SampleMapExplorer from '../components/SampleMapExplorer.jsx'
import SiteFrame from '../components/SiteFrame.jsx'
import StatusLabel from '../components/StatusLabel.jsx'
import ViewRoleSwitcher from '../components/ViewRoleSwitcher.jsx'
import WaitlistHoldOptions from '../components/WaitlistHoldOptions.jsx'
import useViewRole from '../hooks/useViewRole.js'
import { roleDemoPath, viewRoles } from '../lib/viewRoles.js'
import { emptyDemoContext, readDemoContext, saveDemoContext } from '../lib/demoContext.js'
import { demoProject, demoProjectPath } from '../lib/demoProject.js'
import { beginPilot, trackPilotStep } from '../lib/pilotAnalytics.js'
import { projectStartPath, sampleProjectPath } from '../lib/projectStart.js'
import { waitlistRehearsal } from '../lib/sampleWorkflows.js'
import '../styles/product-experience.css'
import '../styles/demo-project.css'

const {
  workflow,
  requirements,
  baseline,
  nextBaseline,
  change,
  changedRequirement,
  components,
  tests,
} = demoProject
const referenceSections = new Set([
  '#requirements',
  '#baseline',
  ...requirements.map(({ key }) => `#${key}`),
])
const { proposedMinutes } = waitlistRehearsal
const proposedHold = String(proposedMinutes)
const approvedHoldStatus = `Choose ${proposedMinutes} minutes to see the impact.`
const proposedHoldStatus = `Review ${components.length} components and ${tests.length} tests.`
const impactSummary = `The proposed change affects ${components.length} components and ${tests.length} tests.`
const roleFocus = {
  founder: { action: 'See impact and decision', target: '#decision', summary: impactSummary },
  approver: { action: 'Review the sample decision', target: '#decision', summary: impactSummary },
  analyst: {
    action: 'Compare requirement wording',
    target: '#requirement-comparison',
    summary: 'Compare the rules to check when the hold starts and what happens when it expires.',
  },
  developer: {
    action: 'See what needs review',
    target: '#technical-review',
    summary: 'Trace the change from the requirement to the affected components and test checks.',
  },
}

const steps = [
  { id: 'waitlist-rehearsal', label: 'Change the hold', Icon: Clock3 },
  { id: 'impact', label: 'Review impact', Icon: GitPullRequest },
  { id: 'decision', label: 'Decide', Icon: LockKeyhole },
]

function SampleDecision({ shortened, onPreview, decision, onDecision, emphasized }) {
  const [copyState, setCopyState] = useState('')
  const approved = decision === 'approved'
  const result = useRef(null)
  const approve = useRef(null)
  const reset = useRef(false)
  useEffect(() => {
    if (decision) result.current?.focus()
    else if (shortened && reset.current) approve.current?.focus()
    reset.current = false
  }, [decision, shortened])
  const summary = [
    `Tenor sample decision · ${change.id} · ${decision === 'approved' ? 'Approved' : 'Returned for review'}`,
    `${changedRequirement.key} v${changedRequirement.version}: ${changedRequirement.detail}`,
    `Proposed: ${changedRequirement.proposed}`,
    approved
      ? `Result: ${nextBaseline} seals ${changedRequirement.key} v${changedRequirement.version + 1}.`
      : `Result: ${baseline.id} remains the approved scope.`,
    `Components to review: ${components.map(({ title }) => title).join(', ')}.`,
    `Tests to rerun: ${tests.map(({ title }) => title).join(', ')}.`,
  ].join('\n')

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summary)
      setCopyState('copied')
    } catch {
      setCopyState('manual')
    }
  }

  return (
    <section
      className="demo-decision"
      id="decision"
      tabIndex={-1}
      aria-labelledby="demo-decision-title"
      data-emphasized={emphasized || undefined}
    >
      <h3 id="demo-decision-title">Make the decision</h3>
      {emphasized && <p>{impactSummary}</p>}
      {decision ? (
        <>
          <h4 ref={result} tabIndex={-1}>
            {approved ? 'Sample change approved' : 'Sample change returned for review'}
          </h4>
          <p>
            {approved
              ? `${nextBaseline} seals ${changedRequirement.key} v${changedRequirement.version + 1} with the ${proposedHold}-minute hold. The other requirements retain their approved versions.`
              : `${baseline.id} remains approved with the ${waitlistRehearsal.approvedMinutes}-minute hold.`}
          </p>
          {approved && <p>The two tests still need rerunning before release.</p>}
          <div className="form-actions">
            <button type="button" className="button" onClick={copySummary}>
              Copy decision summary
            </button>
            <button
              type="button"
              className="button"
              onClick={() => {
                reset.current = true
                onDecision(null)
                setCopyState('')
              }}
            >
              Reset sample decision
            </button>
            <Link className="button button--primary" to={projectStartPath}>
              Start your project brief <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <p
            aria-live="polite"
            aria-atomic="true"
            className={copyState === 'copied' ? undefined : 'visually-hidden'}
          >
            {copyState === 'copied' ? 'Decision summary copied.' : ''}
          </p>
          {copyState === 'manual' && (
            <label>
              Copy the decision summary
              <textarea
                className="field-control"
                rows={6}
                readOnly
                value={summary}
                onFocus={(event) => event.currentTarget.select()}
              />
            </label>
          )}
        </>
      ) : shortened ? (
        <>
          <p>
            Approve the new hold to seal a sample baseline, or send the proposal back for review.
          </p>
          <div className="form-actions">
            <button
              type="button"
              className="button button--primary"
              ref={approve}
              onClick={() => {
                setCopyState('')
                onDecision('approved')
              }}
            >
              Approve sample change
            </button>
            <button
              type="button"
              className="button"
              onClick={() => {
                setCopyState('')
                onDecision('returned')
              }}
            >
              Send back for review
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          className="button button--primary"
          onClick={() => {
            reset.current = true
            onPreview()
          }}
        >
          Preview the {proposedHold}-minute change
        </button>
      )}
    </section>
  )
}

function ImpactItems({ items, icon: Icon, checks = false, expandChecks = false }) {
  return (
    <ul className="demo-project-affected" role="list">
      {items.map(({ id, title, detail }) => {
        const review = checks && waitlistRehearsal.tests[id]
        return (
          <li key={id}>
            <Icon size={17} aria-hidden="true" />
            <div>
              <h5>{title}</h5>
              <p>{detail}</p>
              {review && (
                <details className="demo-test-checks" open={expandChecks || undefined}>
                  <summary>Review {title.toLowerCase()} checks</summary>
                  <p>{review.reason}</p>
                  <dl>
                    {review.checks.map(({ when, expected }) => (
                      <div key={when}>
                        <dt>{when}</dt>
                        <dd>{expected}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function SampleReference({ hash }) {
  return (
    <details className="demo-disclosure" open={referenceSections.has(hash) || undefined}>
      <summary>
        <FileText size={20} aria-hidden="true" />
        Sample requirements and baseline
      </summary>
      <div className="demo-project-reference-grid">
        <section id="requirements" tabIndex={-1} aria-labelledby="demo-requirements">
          <header>
            <h3 id="demo-requirements">Requirements</h3>
            <StatusLabel variant="approved">Original versions</StatusLabel>
          </header>
          <ul className="demo-project-records" role="list">
            {requirements.map(({ key, version, title, detail }) => (
              <li key={key} id={key} tabIndex={-1}>
                <p className="demo-project-id">
                  {key} · v{version}
                </p>
                <h4>{title}</h4>
                <p>{detail}</p>
              </li>
            ))}
          </ul>
        </section>
        <section id="baseline" tabIndex={-1} aria-labelledby="demo-baseline">
          <header>
            <h3 id="demo-baseline">Baseline</h3>
            <StatusLabel variant="approved">Sealed</StatusLabel>
          </header>
          <div className="demo-project-baseline">
            <p className="demo-project-id">{baseline.id}</p>
            <h4>{baseline.title}</h4>
            <p>The starting baseline records these approved requirement versions.</p>
            <ul className="demo-project-included" aria-label="Included requirement versions">
              {requirements.map(({ key, version, title }) => (
                <li key={key}>
                  <a href={`#${key}`}>{title}</a>
                  <span className="demo-project-id">
                    {key} · v{version}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </details>
  )
}

export default function DemoProjectPage({ demoRole = undefined }) {
  const { hash, search } = useLocation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [ready, setReady] = useState(false)
  const [context, setContext] = useState(emptyDemoContext)
  const [explorerOpened, setExplorerOpened] = useState(false)
  const [holdStatus, setHoldStatus] = useState(approvedHoldStatus)
  const { role, selectRole } = useViewRole()
  const focus = roleFocus[role]
  const prioritizeDecision = role === 'founder' || role === 'approver'
  const showFindings = role === 'analyst'
  const expandTrace = role === 'developer'
  const shortened =
    ready && (params.has('hold') ? params.get('hold') === proposedHold : Boolean(context.decision))
  const sampleDecision = shortened ? context.decision : null
  const decision = sampleDecision?.status
  const pilotRun = params.get('pilot')
  const currentStep = decision ? 'decision' : shortened ? 'impact' : 'waitlist-rehearsal'

  useEffect(() => {
    setContext(readDemoContext())
    setReady(true)
  }, [])
  useEffect(() => {
    if (ready) saveDemoContext(context)
  }, [context, ready])
  useEffect(() => {
    if (demoRole) selectRole(demoRole)
  }, [demoRole, selectRole])
  useEffect(() => beginPilot(pilotRun), [pilotRun])
  useEffect(() => {
    // Announce after the review panels update so assistive technology can distinguish the status.
    const timer = window.setTimeout(
      () => setHoldStatus(shortened ? proposedHoldStatus : approvedHoldStatus),
      200,
    )
    return () => window.clearTimeout(timer)
  }, [shortened])

  function changeHold(next) {
    if (next === shortened) return
    if (next) trackPilotStep('pilot_demo_toggled')
    setContext((current) => ({ ...current, decision: null }))
    const updated = new URLSearchParams(params)
    if (next) updated.set('hold', proposedHold)
    else updated.delete('hold')
    navigate({ search: updated.toString(), hash }, { replace: true, preventScrollReset: true })
  }

  function recordDecision(status, comment = '') {
    if (status && !shortened) changeHold(true)
    setContext((current) => ({
      ...current,
      decision: status ? { status, comment } : null,
      comment: status ? '' : current.comment,
    }))
  }

  function switchView(next) {
    selectRole(next)
    navigate({ pathname: roleDemoPath(next), search })
  }

  const switcher = <ViewRoleSwitcher role={demoRole ?? role} onChange={switchView} />

  if (demoRole) {
    return (
      <SiteFrame headerControl={switcher}>
        <main
          id="main-content"
          className="role-workspace role-wrap"
          data-role={demoRole}
          tabIndex={-1}
        >
          <p className="role-project-label">
            {viewRoles[demoRole].title} <span>/</span> Waitlist project
          </p>
          <h1>{viewRoles[demoRole].heading}</h1>
          {demoRole === 'founder' && (
            <FounderView decision={sampleDecision} onReview={() => switchView('approver')} />
          )}
          {demoRole === 'analyst' && (
            <AnalystView
              decision={sampleDecision}
              filters={context.analyst}
              onFilterChange={(key, value) =>
                setContext((current) => ({
                  ...current,
                  analyst: { ...current.analyst, [key]: value },
                }))
              }
            />
          )}
          {demoRole === 'developer' && (
            <DeveloperView
              decision={sampleDecision}
              mine={context.developer.mine}
              onMineChange={(mine) =>
                setContext((current) => ({ ...current, developer: { mine } }))
              }
            />
          )}
          {demoRole === 'approver' && (
            <ApproverView
              decision={sampleDecision}
              comment={context.comment}
              onCommentChange={(comment) => setContext((current) => ({ ...current, comment }))}
              onDecision={recordDecision}
            />
          )}
          <Link
            className="role-skip"
            to={{ pathname: demoProjectPath, search: ready ? search : '' }}
          >
            Explore the full walkthrough <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </main>
      </SiteFrame>
    )
  }

  return (
    <SiteFrame className="product-experience demo-experience" headerControl={switcher}>
      <main className="demo-project studio-wrap demo-project-main" id="main-content" tabIndex={-1}>
        <div className="demo-hero">
          <header className="demo-project-intro">
            <p className="demo-eyebrow">{workflow.title}</p>
            <h1>Change a rule. Follow the impact.</h1>
            <p>
              {focus?.summary ??
                'Shorten a waitlist hold, trace the components and tests it affects, and see what happens to the approved baseline.'}
            </p>
          </header>
          <section
            className="demo-rehearsal"
            id="waitlist-rehearsal"
            aria-labelledby="demo-hold-title"
          >
            <p className="demo-project-id">
              <Clock3 size={16} aria-hidden="true" /> {changedRequirement.key} · {change.id}
            </p>
            <h2 id="demo-hold-title">Change the waitlist hold</h2>
            <WaitlistHoldOptions shortened={shortened} onChange={changeHold} />
            <p className="demo-rehearsal-status" role="status" aria-atomic="true">
              {holdStatus}
            </p>
            <a className="demo-rehearsal-link" href={focus?.target ?? '#impact'}>
              {focus?.action ?? 'Open the change review'}{' '}
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          </section>
        </div>

        <nav className="demo-steps" aria-label="Demo steps">
          <ol role="list">
            {steps.map(({ id, label, Icon }) => (
              <li key={id}>
                <a href={`#${id}`} aria-current={currentStep === id ? 'step' : undefined}>
                  <Icon size={19} aria-hidden="true" />
                  {label}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <section
          className="demo-project-card"
          id="impact"
          tabIndex={-1}
          aria-labelledby="demo-impact"
        >
          <header className="demo-impact-heading">
            <div>
              <p className="demo-project-id">
                {change.id} · Proposed against <a href="#baseline">{baseline.id}</a>
              </p>
              <h2 id="demo-impact">Change impact</h2>
            </div>
            <StatusLabel
              variant={decision === 'approved' ? 'approved' : shortened ? 'suspect' : 'draft'}
            >
              {decision === 'approved'
                ? 'Approved'
                : decision === 'returned'
                  ? 'Returned for review'
                  : shortened
                    ? 'Needs review'
                    : 'Ready to preview'}
            </StatusLabel>
          </header>
          <div className="demo-review-grid">
            <section
              className="demo-rule-panel demo-role-target"
              id="requirement-comparison"
              tabIndex={-1}
              aria-labelledby="demo-rule-title"
              data-emphasized={showFindings || undefined}
            >
              <div className="demo-panel-heading">
                <FileText size={18} aria-hidden="true" />
                <h3 id="demo-rule-title">Compare the rules</h3>
              </div>
              <dl className="demo-project-comparison" data-preview={shortened}>
                <div>
                  <dt>
                    Approved ·{' '}
                    <a href={`#${changedRequirement.key}`}>
                      {changedRequirement.key} v{changedRequirement.version}
                    </a>
                  </dt>
                  <dd>{changedRequirement.detail}</dd>
                </div>
                <div>
                  <dt>Proposed · {change.id}</dt>
                  <dd>{changedRequirement.proposed}</dd>
                </div>
              </dl>
              {showFindings && (
                <ul className="demo-requirement-findings" aria-label="Requirement findings">
                  <li>
                    <strong>Ambiguity:</strong> Does the hold start when the offer is created or
                    when the customer is notified?
                  </li>
                  <li>
                    <strong>Missing acceptance criteria:</strong> Specify what happens when a
                    confirmation arrives at the cutoff or after the slot is offered again.
                  </li>
                </ul>
              )}
              {shortened && (
                <section className="demo-timeline" aria-labelledby="demo-boundary-title">
                  <h4 id="demo-boundary-title">Test the expiry boundary</h4>
                  <HoldTimeline />
                </section>
              )}
            </section>
            <section
              className="demo-trace-panel demo-role-target"
              id="technical-review"
              tabIndex={-1}
              aria-labelledby="demo-review-title"
              data-emphasized={expandTrace || undefined}
            >
              <div className="demo-panel-heading">
                <Network size={18} aria-hidden="true" />
                <h3 id="demo-review-title">What needs review</h3>
              </div>
              {shortened ? (
                <div className="demo-trace-items">
                  <div>
                    <h4>{components.length} components to review</h4>
                    <ImpactItems items={components} icon={Box} />
                  </div>
                  <div>
                    <h4>{tests.length} tests to rerun</h4>
                    <ImpactItems
                      items={tests}
                      icon={FlaskConical}
                      checks
                      expandChecks={expandTrace}
                    />
                  </div>
                </div>
              ) : (
                <div className="demo-trace-empty">
                  <GitPullRequest size={26} aria-hidden="true" />
                  <p>
                    Preview the shorter hold to see which components need review and which tests
                    need rerunning.
                  </p>
                </div>
              )}
            </section>
          </div>
          <SampleDecision
            shortened={shortened}
            onPreview={() => changeHold(true)}
            decision={decision}
            onDecision={recordDecision}
            emphasized={prioritizeDecision}
          />
        </section>

        <section className="demo-references" aria-labelledby="demo-reference-title">
          <h2 id="demo-reference-title">Sample project reference</h2>
          <SampleReference hash={hash} />
          <details
            className="demo-disclosure demo-map-disclosure"
            open={expandTrace || undefined}
            onToggle={(event) => {
              if (event.currentTarget.open) setExplorerOpened(true)
            }}
          >
            <summary>
              <Network size={20} aria-hidden="true" />
              Explore the dependency map
            </summary>
            {(explorerOpened || expandTrace) && (
              <div className="experience-map-layout">
                <SampleMapExplorer
                  rehearsal={{ shortened, onChange: changeHold }}
                  headingLevel={3}
                  preferListOnPhone
                  showRehearsalControls={false}
                />
              </div>
            )}
          </details>
        </section>

        <footer className="demo-project-footer" aria-labelledby="demo-next-title">
          <div>
            <h2 id="demo-next-title">Try it with a project</h2>
            <p>Walk through the waitlist workflow or start with a brief of your own.</p>
          </div>
          <div className="form-actions">
            <Link className="button" to={sampleProjectPath}>
              Try the waitlist workflow <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link className="button button--primary" to={projectStartPath}>
              Write your own brief <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </footer>
      </main>
    </SiteFrame>
  )
}
