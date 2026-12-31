import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Box, FileText, FlaskConical, GitPullRequest, LockKeyhole } from 'lucide-react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'

import StatusLabel from '../components/StatusLabel.jsx'
import ProductExperience from '../components/ProductExperience.jsx'
import ViewRoleSwitcher from '../components/ViewRoleSwitcher.jsx'
import useViewRole from '../hooks/useViewRole.js'
import { demoProject } from '../lib/demoProject.js'
import { beginPilot, trackPilotStep } from '../lib/pilotAnalytics.js'
import { projectStartPath, sampleProjectPath } from '../lib/projectStart.js'
import { waitlistRehearsal } from '../lib/sampleWorkflows.js'
import { phoneWidthQuery, useMedia } from '../lib/useMedia.js'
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
const proposedHold = String(waitlistRehearsal.proposedMinutes)
const impactSummary = `The proposed change affects ${components.length} components and ${tests.length} tests.`
const demoFocusByRole = {
  founder: {
    description: `${impactSummary} See what the shorter hold means for the release before making a decision.`,
    action: 'See impact and decision',
    target: '#demo-decision',
  },
  analyst: {
    description:
      'Compare the approved and proposed wording. Check when the timer starts and what happens when it expires.',
    action: 'Compare requirement wording',
    target: '#requirement-comparison',
  },
  developer: {
    description:
      'Follow the change from the requirement through the affected components and the tests to rerun.',
    action: 'See what needs review',
    target: '#technical-review',
  },
  approver: {
    description: `${impactSummary} Review the impact before approving or sending the change back.`,
    action: 'Review the sample decision',
    target: '#demo-decision',
  },
}

const affectedItems = [
  ...components.map((item) => ({ ...item, label: 'Component', Icon: Box, review: undefined })),
  ...tests.map((item) => ({
    ...item,
    label: 'Planned test',
    Icon: FlaskConical,
    review: waitlistRehearsal.tests[item.id],
  })),
]
const traceItems = new Map(
  affectedItems.map(({ id, title }) => [id, { href: `#review-item-${id}`, title }]),
)
traceItems.set(changedRequirement.id, {
  href: `#${changedRequirement.key}`,
  title: changedRequirement.title,
})
const traceLinks = workflow.links.filter(
  ({ from, to }) => traceItems.has(from) && traceItems.has(to),
)

function SampleDecision({ shortened, onPreview, decision, onDecision, emphasized }) {
  const [copyState, setCopyState] = useState('')
  const approved = decision === 'approved'
  const result = useRef(null)
  const approve = useRef(null)
  const reset = useRef(false)
  useEffect(() => {
    if (decision) result.current?.focus()
    else if (reset.current) approve.current?.focus()
    reset.current = false
  }, [decision])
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
      className="demo-decision demo-role-target"
      id="demo-decision"
      tabIndex={-1}
      aria-labelledby="demo-decision-title"
      data-emphasized={emphasized || undefined}
    >
      <h3 id="demo-decision-title">Make a sample decision</h3>
      {emphasized && <p>{impactSummary}</p>}
      {decision ? (
        <>
          <p role="status" ref={result} tabIndex={-1}>
            {approved
              ? `Sample change approved. ${nextBaseline} seals ${changedRequirement.key} v${changedRequirement.version + 1} with the ${proposedHold}-minute hold. The other requirements retain their approved versions.`
              : `Sample change returned for review. ${baseline.id} remains approved with the ${waitlistRehearsal.approvedMinutes}-minute hold.`}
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
          {copyState === 'copied' && <p role="status">Decision summary copied.</p>}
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
            Approve the proposed wording or send it back for review. This decision stays in the
            demo.
          </p>
          <div className="form-actions">
            <button
              type="button"
              className="button button--primary"
              ref={approve}
              onClick={() => onDecision('approved')}
            >
              Approve sample change
            </button>
            <button type="button" className="button" onClick={() => onDecision('returned')}>
              Send back for review
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="button button--primary" onClick={onPreview}>
          Preview the {proposedHold}-minute change
        </button>
      )}
    </section>
  )
}

function RequirementComparison({ emphasized }) {
  return (
    <section
      className="demo-role-target demo-impact-section"
      id="requirement-comparison"
      tabIndex={-1}
      aria-labelledby="demo-comparison-title"
      data-emphasized={emphasized || undefined}
    >
      <h3 id="demo-comparison-title">{change.title}</h3>
      <dl className="demo-project-comparison">
        <div>
          <dt>
            Approved{' '}
            <a href={`#${changedRequirement.key}`}>
              {changedRequirement.key} v{changedRequirement.version}
            </a>
          </dt>
          <dd>{changedRequirement.detail}</dd>
        </div>
        <div>
          <dt>Proposed wording</dt>
          <dd>{changedRequirement.proposed}</dd>
        </div>
      </dl>
      {emphasized && (
        <ul className="demo-requirement-findings" aria-label="Requirement findings">
          <li>
            <strong>Ambiguity:</strong> The wording leaves the timer’s start unclear. Does it start
            when the offer is created or when the customer is notified?
          </li>
          <li>
            <strong>Missing acceptance criteria:</strong> Specify what happens when a confirmation
            arrives at the cutoff or after the slot is offered again.
          </li>
        </ul>
      )}
    </section>
  )
}

function TechnicalReview({ emphasized }) {
  return (
    <section
      className="demo-role-target demo-impact-section"
      id="technical-review"
      tabIndex={-1}
      aria-labelledby="demo-technical-title"
      data-emphasized={emphasized || undefined}
    >
      <h3 id="demo-technical-title">What needs review</h3>
      <ul className="demo-project-affected">
        {affectedItems.map(({ id, label, Icon, title, detail, review }) => (
          <li key={id} id={`review-item-${id}`} tabIndex={-1} className="demo-role-target">
            <Icon size={18} aria-hidden="true" />
            <div>
              <p className="demo-project-id">{label}</p>
              <h4>{title}</h4>
              <p>{detail}</p>
              {review && (
                <details className="demo-test-checks" open={emphasized}>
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
        ))}
      </ul>
      <details className="demo-test-checks demo-trace-links" open={emphasized}>
        <summary>Component and test trace links</summary>
        <ul>
          {traceLinks.map(({ from, to }) => (
            <li key={`${from}:${to}`}>
              <a href={traceItems.get(from).href}>{traceItems.get(from).title}</a>
              <span aria-hidden="true"> → </span>
              <span className="visually-hidden"> to </span>
              <a href={traceItems.get(to).href}>{traceItems.get(to).title}</a>
            </li>
          ))}
        </ul>
      </details>
    </section>
  )
}

export default function DemoProjectPage() {
  const { hash } = useLocation()
  const [params, setParams] = useSearchParams()
  const [ready, setReady] = useState(false)
  const [decision, setDecision] = useState(null)
  const { role, selectRole } = useViewRole()
  const prioritizeDecision = role === 'founder' || role === 'approver'
  const phone = useMedia(phoneWidthQuery)
  const shortened = ready && params.get('hold') === proposedHold
  const pilotRun = params.get('pilot')

  useEffect(() => setReady(true), [])
  useEffect(() => beginPilot(pilotRun), [pilotRun])

  function changeHold(next) {
    if (next) trackPilotStep('pilot_demo_toggled')
    setDecision(null)
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous)
        if (next) updated.set('hold', proposedHold)
        else updated.delete('hold')
        return updated
      },
      { replace: true, preventScrollReset: true },
    )
  }

  const decisionPanel = (
    <SampleDecision
      key={`decision:${shortened}`}
      shortened={shortened}
      onPreview={() => changeHold(true)}
      decision={decision}
      onDecision={setDecision}
      emphasized={prioritizeDecision}
    />
  )
  const comparison = <RequirementComparison key="comparison" emphasized={role === 'analyst'} />
  const review = <TechnicalReview key="review" emphasized={role === 'developer'} />

  return (
    <ProductExperience
      demo
      rehearsal={{ shortened, onChange: changeHold }}
      preferListOnPhone
      demoFocus={demoFocusByRole[role]}
      roleSwitcher={<ViewRoleSwitcher role={role} onChange={selectRole} />}
    >
      <section
        className="demo-project studio-wrap demo-project-main"
        aria-labelledby="example-report-title"
      >
        <header className="demo-project-intro">
          <p>Sample project</p>
          <h2 id="example-report-title">{workflow.title}</h2>
          <p>
            Review the approved scope, follow the affected components and tests, and make a sample
            decision.
          </p>
        </header>
        <nav className="demo-project-nav" aria-label="Sample project sections">
          <a href="#requirements">
            <FileText size={16} aria-hidden="true" /> Requirements
          </a>
          <a href="#baseline">
            <LockKeyhole size={16} aria-hidden="true" /> Baseline
          </a>
          <a href="#impact">
            <GitPullRequest size={16} aria-hidden="true" /> Change impact
          </a>
        </nav>
        <div className="demo-project-grid">
          <details className="demo-project-reference" open={!phone || referenceSections.has(hash)}>
            <summary>Sample requirements and baseline</summary>
            <div className="demo-project-reference-grid">
              <section
                className="demo-project-card"
                id="requirements"
                tabIndex={-1}
                aria-labelledby="demo-requirements"
              >
                <header>
                  <h2 id="demo-requirements">Requirements</h2>
                  <StatusLabel variant="approved">Approved</StatusLabel>
                </header>
                <ul className="demo-project-records">
                  {requirements.map(({ key, version, title, detail }) => (
                    <li key={key} id={key} tabIndex={-1}>
                      <p className="demo-project-id">
                        {key} · v{version}
                      </p>
                      <h3>{title}</h3>
                      <p>{detail}</p>
                    </li>
                  ))}
                </ul>
              </section>
              <section
                className="demo-project-card"
                id="baseline"
                tabIndex={-1}
                aria-labelledby="demo-baseline"
              >
                <header>
                  <h2 id="demo-baseline">Baseline</h2>
                  <StatusLabel variant="approved">Sealed</StatusLabel>
                </header>
                <div className="demo-project-baseline">
                  <p className="demo-project-id">{baseline.id}</p>
                  <h3>{baseline.title}</h3>
                  <p>These exact requirement versions make up the approved release scope.</p>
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
          <section
            className="demo-project-card"
            id="impact"
            tabIndex={-1}
            aria-labelledby="demo-impact"
          >
            <header>
              <h2 id="demo-impact">Change impact</h2>
              <StatusLabel variant={decision === 'approved' ? 'approved' : 'suspect'}>
                {decision === 'approved'
                  ? 'Approved'
                  : decision === 'returned'
                    ? 'Returned for review'
                    : 'Needs review'}
              </StatusLabel>
            </header>
            <div className="demo-project-impact-body">
              <p className="demo-project-id">
                {change.id} · Proposed against <a href="#baseline">{baseline.id}</a>
              </p>
              {prioritizeDecision
                ? [decisionPanel, comparison, review]
                : [comparison, review, decisionPanel]}
            </div>
          </section>
        </div>
        <footer className="demo-project-footer">
          <Link to={sampleProjectPath}>
            Try the waitlist workflow <ArrowRight size={15} aria-hidden="true" />
          </Link>
          <Link to={projectStartPath}>
            Start with your own brief <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </footer>
      </section>
    </ProductExperience>
  )
}
