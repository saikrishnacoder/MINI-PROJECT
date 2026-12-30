import { useRef, useState } from 'react'
import { demoProject } from '../lib/demoProject.js'
import { waitlistRehearsal } from '../lib/sampleWorkflows.js'

const { requirements, changedRequirement, workflow, components, tests, impact } = demoProject
const { approvedMinutes, proposedMinutes } = waitlistRehearsal

function decisionText(decision) {
  if (decision?.status === 'approved')
    return `Approved. Customers now have ${proposedMinutes} minutes to confirm an offer.`
  if (decision?.status === 'returned')
    return `Returned for changes. Customers still have ${approvedMinutes} minutes to confirm.`
  return `Should we shorten the time customers have to confirm an offer from ${approvedMinutes} to ${proposedMinutes} minutes?`
}

export function FounderView({ decision, onReview }) {
  return (
    <div className="role-panels">
      <section id="founder-scope" className="role-panel">
        <h2>What’s being built</h2>
        <p>
          A waitlist that helps staff fill canceled appointments and gives customers a fair chance
          to claim a slot.
        </p>
        <ul>
          {requirements.map(({ id, title }) => (
            <li key={id}>{title}</li>
          ))}
        </ul>
      </section>
      <section id="founder-decision" className="role-panel role-highlight">
        <h2>What needs a decision</h2>
        <p>{decisionText(decision)}</p>
        {decision?.comment && <blockquote>{decision.comment}</blockquote>}
        <button type="button" className="button button--primary" onClick={onReview}>
          {decision ? 'View decision' : 'Review the change'}
        </button>
      </section>
      <section id="founder-change" className="role-panel">
        <h2>What changed</h2>
        <p>
          The client requested a shorter hold so staff can offer unclaimed slots to the next person
          sooner. Joining the waitlist and offering a slot work the same way.
        </p>
      </section>
    </div>
  )
}

const approvedPriorities = { join: 'Medium', offer: 'High', hold: 'High' }
const draftRequirements = [
  {
    key: 'REQ-04',
    title: 'Notify the next customer',
    detail: 'Staff should notify the next customer quickly.',
    priority: 'High',
    status: 'Draft',
    flags: ['Vague word: “quickly”', 'Missing acceptance criteria'],
  },
  {
    key: 'REQ-05',
    title: 'Offer a canceled appointment',
    detail: 'Staff can offer a canceled appointment to the next matching customer.',
    priority: 'Medium',
    status: 'Draft',
    flags: ['Possible duplicate of REQ-02 · Offer an open slot'],
  },
]

export function AnalystView({ decision }) {
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')
  const rows = [
    ...requirements.map((item) => ({
      ...item,
      status: 'Approved',
      priority: approvedPriorities[item.id],
      flags: [],
      detail:
        item.id === changedRequirement.id && decision?.status === 'approved'
          ? item.proposed
          : item.detail,
    })),
    ...draftRequirements,
  ].filter((row) => (!status || row.status === status) && (!priority || row.priority === priority))

  return (
    <div className="role-panels">
      <section id="analyst-filters" className="role-panel">
        <h2>Filter requirements</h2>
        <div className="role-filters">
          <div>
            <label htmlFor="analyst-status">Status</label>
            <select
              id="analyst-status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="">All statuses</option>
              <option>Approved</option>
              <option>Draft</option>
            </select>
          </div>
          <div>
            <label htmlFor="analyst-priority">Priority</label>
            <select
              id="analyst-priority"
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
            >
              <option value="">All priorities</option>
              <option>High</option>
              <option>Medium</option>
            </select>
          </div>
        </div>
      </section>
      <section id="analyst-requirements" className="role-panel">
        <h2>Requirements</h2>
        <p role="status">
          {rows.length} matching {rows.length === 1 ? 'requirement' : 'requirements'}
        </p>
        <ul className="role-records">
          {rows.map((row) => (
            <li key={row.key}>
              <small>
                {row.key} · {row.status} · {row.priority} priority
              </small>
              <h3>{row.title}</h3>
              <p>{row.detail}</p>
              {row.flags.map((flag) => (
                <span key={flag} className="role-flag">
                  {flag}
                </span>
              ))}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

const assignments = {
  portal: 'You',
  waitlist: 'Sam',
  store: 'Priya',
  expiry: 'You',
  single: 'Priya',
}
const affectedLinks = workflow.links.filter(
  ({ from, to }) => impact.depth.has(from) && impact.depth.has(to),
)
const nodeTitles = new Map(workflow.nodes.map(({ id, title }) => [id, title]))

export function DeveloperView({ decision }) {
  const [mine, setMine] = useState(false)
  const items = [...components, ...tests].filter(({ id }) => !mine || assignments[id] === 'You')
  return (
    <div className="role-panels">
      <section id="dev-impact" className="role-panel role-highlight">
        <h2>Change impact</h2>
        <p>
          <strong>
            {changedRequirement.key} · {changedRequirement.title}
          </strong>
        </p>
        <p>
          A {proposedMinutes}-minute hold affects {components.length} components and {tests.length}{' '}
          planned tests.
        </p>
        <p>{decision ? decisionText(decision) : 'Awaiting review.'}</p>
      </section>
      <section id="dev-items" className="role-panel">
        <h2>Work items</h2>
        <div className="role-segments" role="group" aria-label="Assignment filter">
          <button type="button" aria-pressed={!mine} onClick={() => setMine(false)}>
            All items
          </button>
          <button type="button" aria-pressed={mine} onClick={() => setMine(true)}>
            My items
          </button>
        </div>
        <ul className="role-records">
          {items.map(({ id, kind, title, detail }) => (
            <li key={id} id={`dev-item-${id}`} tabIndex={-1}>
              <small>
                {kind === 'test' ? 'Test case' : 'Component'} · Assigned to {assignments[id]}
              </small>
              <h3>{title}</h3>
              <p>{detail}</p>
              <span className="role-flag">{kind === 'test' ? 'Retest' : 'Affected'}</span>
              {kind === 'test' && (
                <details>
                  <summary>Test checks</summary>
                  <ul>
                    {waitlistRehearsal.tests[id].checks.map(({ when, expected }) => (
                      <li key={when}>
                        <strong>{when}</strong> — {expected}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section id="dev-trace" className="role-panel">
        <h2>Traceability</h2>
        <details>
          <summary>Trace links from {changedRequirement.key}</summary>
          <ul>
            {affectedLinks.map(({ from, to }) => (
              <li key={`${from}-${to}`}>
                {nodeTitles.get(from)} →{' '}
                <a href={`#dev-item-${to}`} onClick={() => setMine(false)}>
                  {nodeTitles.get(to)}
                </a>
              </li>
            ))}
          </ul>
        </details>
      </section>
    </div>
  )
}

export function ApproverView({ decision, onDecision }) {
  const [comment, setComment] = useState('')
  const [error, setError] = useState(false)
  const field = useRef(null)
  const result = useRef(null)
  const approve = useRef(null)
  function record(status) {
    if (status === 'returned' && !comment.trim()) {
      setError(true)
      field.current?.focus()
      return
    }
    onDecision(status, status ? comment.trim() : '')
    setError(false)
    setComment('')
    requestAnimationFrame(() => (status ? result : approve).current?.focus())
  }
  return (
    <div className="role-panels">
      <section id="client-comparison" className="role-panel">
        <h2>Compare the change</h2>
        <p>
          Give the next customer on the waitlist an earlier chance to book an unclaimed appointment.
        </p>
        <dl className="role-diff">
          <div>
            <dt>Before</dt>
            <dd>
              <strong>{approvedMinutes} minutes</strong>
              {changedRequirement.detail}
            </dd>
          </div>
          <div>
            <dt>{decision?.status === 'approved' ? 'Approved change' : 'Proposed'}</dt>
            <dd>
              <strong>{proposedMinutes} minutes</strong>
              {changedRequirement.proposed}
            </dd>
          </div>
        </dl>
      </section>
      <section id="client-decision" className="role-panel">
        <h2>Your decision</h2>
        {decision ? (
          <>
            <p role="status" ref={result} tabIndex={-1}>
              {decisionText(decision)}
            </p>
            {decision.comment && <blockquote>{decision.comment}</blockquote>}
            <button type="button" className="button" onClick={() => record(null)}>
              Reset sample decision
            </button>
          </>
        ) : (
          <>
            <label className="role-comment">
              Comments for the team
              <textarea
                ref={field}
                rows={3}
                value={comment}
                aria-invalid={error || undefined}
                aria-describedby={error ? 'comment-error' : undefined}
                onChange={(event) => {
                  setComment(event.target.value)
                  setError(false)
                }}
              />
            </label>
            {error && (
              <p id="comment-error" role="alert">
                Add a comment so the team knows what to revise.
              </p>
            )}
            <div className="form-actions">
              <button
                type="button"
                className="button button--primary"
                ref={approve}
                onClick={() => record('approved')}
              >
                Approve
              </button>
              <button type="button" className="button" onClick={() => record('returned')}>
                Return with comments
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
