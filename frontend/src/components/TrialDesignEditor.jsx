import { useState } from 'react'
import { useUnsavedChanges } from '../hooks/useUnsavedChanges.js'
import FormField from './FormField.jsx'

/** @type {[string, string, number][]} */
const stepFields = [
  ['actor', 'Actor', 180],
  ['action', 'User action', 400],
  ['component', 'Component name', 160],
  ['record', 'Data record', 180],
  ['rule', 'Technical rule', 400],
  ['acceptance_check', 'Acceptance check', 400],
]
const kinds = {
  task: 'General task',
  booking: 'Reservation',
  approval: 'Review or approval',
  payment: 'Payment outcome',
  lookup: 'Search or lookup',
  notification: 'Notification',
  request: 'Submit a request',
}

export default function TrialDesignEditor({ design, onApply, onCancel }) {
  const [goal, setGoal] = useState(design.goal)
  const [users, setUsers] = useState(design.users.join('\n'))
  const [success, setSuccess] = useState(design.success_check ?? '')
  const [steps, setSteps] = useState(() =>
    design.workflow.map((step) => ({ ...step, editorId: crypto.randomUUID() })),
  )
  const [error, setError] = useState('')
  const draft = JSON.stringify([goal, users, success, steps])
  const [originalDraft] = useState(draft)
  useUnsavedChanges(draft !== originalDraft)

  function update(id, field, value) {
    setSteps((current) =>
      current.map((step) => (step.editorId === id ? { ...step, [field]: value } : step)),
    )
  }

  function move(index, offset) {
    const reordered = [...steps]
    const [step] = reordered.splice(index, 1)
    reordered.splice(index + offset, 0, step)
    setSteps(reordered)
  }

  function add() {
    setSteps([
      ...steps,
      {
        editorId: crypto.randomUUID(),
        actor: '',
        action: '',
        component: '',
        record: '',
        rule: '',
        acceptance_check: '',
        kind: 'task',
        source: 'Added in the trial design editor.',
      },
    ])
  }

  function submit(event) {
    event.preventDefault()
    const participants = [
      ...new Set(
        users
          .split('\n')
          .map((name) => name.trim())
          .filter(Boolean),
      ),
    ]
    if (participants.length > 7 || participants.some((name) => name.length > 180)) {
      setError('Enter up to seven users, one per line, with at most 180 characters each.')
      return
    }
    if (
      !goal.trim() ||
      steps.some((step) =>
        stepFields.some(([field]) => field !== 'acceptance_check' && !step[field].trim()),
      )
    ) {
      setError('Complete the project goal and required fields for each workflow step.')
      return
    }
    onApply({
      version: design.version,
      goal: goal.trim(),
      users: participants,
      success_check: success.trim() || null,
      workflow: steps.map((step) => ({
        kind: step.kind,
        source: step.source,
        ...Object.fromEntries(stepFields.map(([field]) => [field, step[field]?.trim() || null])),
      })),
    })
  }

  return (
    <form className="stack" onSubmit={submit} aria-label="Edit draft design">
      <FormField id="trial-edit-goal" label="Project goal">
        <textarea
          className="field-control"
          required
          maxLength={400}
          rows={2}
          value={goal}
          onChange={(event) => setGoal(event.target.value)}
        />
      </FormField>
      <div className="form-grid">
        <FormField id="trial-edit-users" label="Users" optional hint="One per line.">
          <textarea
            className="field-control"
            rows={3}
            maxLength={1266}
            value={users}
            onChange={(event) => setUsers(event.target.value)}
          />
        </FormField>
        <FormField id="trial-edit-success" label="Project success check" optional>
          <textarea
            className="field-control"
            rows={3}
            maxLength={400}
            value={success}
            onChange={(event) => setSuccess(event.target.value)}
          />
        </FormField>
      </div>
      {steps.map((step, index) => (
        <fieldset className="trial-edit-step stack" key={step.editorId}>
          <legend>Workflow step {index + 1}</legend>
          <div className="form-grid">
            {stepFields.map(([field, label, maxLength]) => (
              <FormField
                id={`${step.editorId}-${field}`}
                key={field}
                label={label}
                optional={field === 'acceptance_check'}
              >
                <input
                  className="field-control"
                  maxLength={maxLength}
                  required={field !== 'acceptance_check'}
                  value={step[field] ?? ''}
                  onChange={(event) => update(step.editorId, field, event.target.value)}
                />
              </FormField>
            ))}
            <FormField id={`${step.editorId}-kind`} label="Workflow interaction">
              <select
                className="field-control"
                value={step.kind}
                onChange={(event) => update(step.editorId, 'kind', event.target.value)}
              >
                {Object.entries(kinds).map(([value, title]) => (
                  <option key={value} value={value}>
                    {title}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
          <div className="form-actions">
            <button
              className="button"
              type="button"
              disabled={index === 0}
              onClick={() => move(index, -1)}
            >
              Move earlier
            </button>
            <button
              className="button"
              type="button"
              disabled={index === steps.length - 1}
              onClick={() => move(index, 1)}
            >
              Move later
            </button>
            <button
              className="button button--quiet"
              type="button"
              onClick={() => setSteps(steps.filter(({ editorId }) => editorId !== step.editorId))}
            >
              Remove step
            </button>
          </div>
        </fieldset>
      ))}
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button className="button" type="button" disabled={steps.length >= 6} onClick={add}>
          Add workflow step
        </button>
        <button className="button button--primary" type="submit">
          Apply design edits
        </button>
        <button className="button button--quiet" type="button" onClick={onCancel}>
          Cancel edits
        </button>
      </div>
    </form>
  )
}
