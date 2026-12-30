import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Layers, Network, Workflow } from 'lucide-react'

import FormField from './FormField.jsx'
import TrialScopeReview from './TrialScopeReview.jsx'
import '../styles/trial-design.css'

/** @type {[string, string, import('lucide-react').LucideIcon][]} */
const views = [
  ['system', 'System overview', Network],
  ['technical', 'Technical overview', Layers],
  ['workflow', 'Clickable workflow', Workflow],
]

const interactions = {
  booking: {
    label: 'Requested slot',
    placeholder: 'Tuesday at 10:00',
    action: 'Confirm reservation',
    result: 'Reservation confirmed',
  },
  approval: {
    label: 'Review decision',
    choices: ['Approve', 'Request changes'],
    action: 'Record decision',
    result: 'Review recorded',
    stop: 'Request changes',
  },
  payment: {
    label: 'Payment outcome',
    choices: ['Payment accepted', 'Payment declined'],
    action: 'Record outcome',
    result: 'Payment outcome recorded',
    stop: 'Payment declined',
  },
  lookup: {
    label: 'Search term or reference',
    placeholder: 'Enter a sample query',
    action: 'Run lookup',
    result: 'Lookup completed',
  },
  notification: {
    label: 'Sample recipient',
    placeholder: 'Enter a recipient name',
    action: 'Simulate delivery',
    result: 'Delivery recorded',
  },
  request: {
    label: 'Request details',
    placeholder: 'Enter details for this step',
    action: 'Submit request',
    result: 'Request saved',
  },
  task: {
    label: 'Task input',
    placeholder: 'Enter sample details for this action',
    action: 'Complete action',
    result: 'Action completed',
  },
}

function WorkflowStep({ behavior, onFinish }) {
  const [value, setValue] = useState('')

  function submit(event) {
    event.preventDefault()
    if (value.trim()) onFinish({ value: value.trim(), blocked: value === behavior.stop })
  }

  return (
    <form className="trial-design-step-form" onSubmit={submit}>
      <FormField id="trial-workflow-input" label={behavior.label}>
        {behavior.choices ? (
          <select
            className="field-control"
            required
            value={value}
            onChange={(event) => setValue(event.target.value)}
          >
            <option value="">Choose an outcome</option>
            {behavior.choices.map((choice) => (
              <option key={choice}>{choice}</option>
            ))}
          </select>
        ) : (
          <input
            className="field-control"
            required
            maxLength={160}
            placeholder={behavior.placeholder}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        )}
      </FormField>
      <button className="button button--primary" type="submit">
        {behavior.action}
      </button>
    </form>
  )
}

function WorkflowPreview({ steps }) {
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState([])
  const current = steps[index]
  const result = results[index]
  const behavior =
    current.kind === 'booking' && steps.slice(index + 1).some(({ kind }) => kind === 'approval')
      ? { ...interactions.booking, action: 'Request reservation', result: 'Reservation requested' }
      : interactions[current.kind]

  function finish(outcome) {
    setResults([...results.slice(0, index), outcome])
  }

  function restart() {
    setIndex(0)
    setResults([])
  }

  return (
    <>
      <p className="note">
        Run through the steps with sample inputs. Actions are simulated in your browser.
      </p>
      <div className="trial-design-runner">
        <ol className="trial-design-step-list" aria-label="Workflow steps">
          {steps.map(({ actor, action }, number) => (
            <li key={JSON.stringify([actor, action])}>
              <button
                type="button"
                aria-current={number === index ? 'step' : undefined}
                disabled={number > index && !results[number]}
                onClick={() => setIndex(number)}
              >
                <span>
                  {results[number] && !results[number].blocked ? (
                    <Check size={16} aria-label="Completed" />
                  ) : (
                    number + 1
                  )}
                </span>
                <span>
                  <small>{actor}</small>
                  {action}
                </span>
              </button>
            </li>
          ))}
        </ol>
        <div className="trial-design-step">
          <p className="note">{current.actor}</p>
          <h3>{current.action}</h3>
          {result ? (
            <div className="stack">
              <p role="status" className={result.blocked ? 'note' : 'inline-message'}>
                {result.blocked ? 'Workflow paused' : behavior.result}. Sample input was “
                {result.value}”.
              </p>
              <div className="form-actions">
                {result.blocked ? (
                  <button
                    className="button button--primary"
                    type="button"
                    onClick={() => setResults(results.slice(0, index))}
                  >
                    Try a different outcome
                  </button>
                ) : index + 1 < steps.length ? (
                  <button
                    className="button button--primary"
                    type="button"
                    onClick={() => setIndex(index + 1)}
                  >
                    Next step <ArrowRight size={15} aria-hidden="true" />
                  </button>
                ) : (
                  <button className="button button--primary" type="button" onClick={restart}>
                    Run again
                  </button>
                )}
              </div>
            </div>
          ) : (
            <WorkflowStep key={index} behavior={behavior} onFinish={finish} />
          )}
          {index > 0 && (
            <button
              className="button button--quiet"
              type="button"
              onClick={() => setIndex(index - 1)}
            >
              <ArrowLeft size={15} aria-hidden="true" /> Previous step
            </button>
          )}
        </div>
      </div>
    </>
  )
}

export default function TrialDesignViews({
  design,
  onEdit = undefined,
  onReviewChange = undefined,
  initialView = 'system',
}) {
  const [active, setActive] = useState(initialView)
  const technical = design.workflow

  return (
    <section className="trial-design panel stack" aria-labelledby="trial-design-title">
      <div>
        <h2 id="trial-design-title">Draft project design</h2>
        <p className="note">
          Built from the actions in your brief and scope notes. Review the proposed design before
          using it to plan implementation.
        </p>
        {onEdit && (
          <button className="button" type="button" onClick={onEdit}>
            Edit design and workflow
          </button>
        )}
      </div>
      {design.review && <TrialScopeReview review={design.review} onChange={onReviewChange} />}
      <nav className="trial-design-switch" aria-label="Design views">
        {views.map(([key, label, Icon]) => (
          <button
            className="button"
            type="button"
            key={key}
            aria-pressed={active === key}
            onClick={() => setActive(key)}
          >
            <Icon size={17} aria-hidden="true" /> {label}
          </button>
        ))}
      </nav>
      {active === 'system' && (
        <section className="stack" aria-label="System overview">
          <h3>What the system should do</h3>
          <p className="workspace-text">{design.goal}</p>
          <dl className="trial-design-summary">
            <div>
              <dt>Users</dt>
              <dd>{design.users.join(', ') || 'Add the intended users in Scope notes.'}</dd>
            </div>
            <div>
              <dt>Success check</dt>
              <dd>{design.success_check || 'Define an observable result in Scope notes.'}</dd>
            </div>
          </dl>
          {design.workflow.length > 0 && (
            <ol className="trial-design-actions">
              {design.workflow.map(({ actor, action, acceptance_check }, index) => (
                <li key={JSON.stringify([index, actor, action])}>
                  <strong>{actor}</strong>
                  <span>
                    {action}
                    {acceptance_check && (
                      <small className="trial-design-acceptance">Verify {acceptance_check}</small>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
      {active === 'technical' && (
        <section className="stack" aria-label="Technical overview">
          <h3>Proposed components and data</h3>
          {technical.length ? (
            <div className="trial-design-components">
              {technical.map(({ component, record, rule, source }, index) => (
                <article
                  key={JSON.stringify([component, index])}
                  className="trial-design-component"
                >
                  <h4>{component}</h4>
                  <p>
                    <strong>Proposed rule</strong> {rule}
                  </p>
                  <p className="note">Data to model · {record}</p>
                  <details>
                    <summary>Design source</summary>
                    <p>{source}</p>
                  </details>
                </article>
              ))}
            </div>
          ) : (
            <p>Add a first task in Scope notes to propose its components and data.</p>
          )}
        </section>
      )}
      <div hidden={active !== 'workflow'}>
        {design.workflow.length ? (
          <WorkflowPreview key={JSON.stringify(design.workflow)} steps={design.workflow} />
        ) : (
          <p>Add a first task in Scope notes to try a clickable workflow.</p>
        )}
      </div>
    </section>
  )
}
