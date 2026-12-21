import { useEffect, useRef, useState } from 'react'
import FormField from './FormField.jsx'
import { useUnsavedChanges } from '../hooks/useUnsavedChanges.js'
import { TYPES, PRIORITIES } from '../lib/requirementLabels.js'

export function DraftForm({ draft, pending, onDirtyChange, onSubmit, onCancel }) {
  const version = draft?.current_version
  const [text, setText] = useState(version?.text ?? '')
  const [criterion, setCriterion] = useState(version?.acceptance_criterion ?? '')
  const [type, setType] = useState(draft?.type ?? 'functional')
  const [priority, setPriority] = useState(draft?.priority ?? 'medium')
  const [rationale, setRationale] = useState('')
  const fields = JSON.stringify([text, criterion, type, priority, rationale])
  const [originalFields] = useState(fields)
  useUnsavedChanges(fields !== originalFields, onDirtyChange)
  const textField = useRef(null)

  useEffect(() => {
    textField.current?.focus()
  }, [])

  function submit(event) {
    event.preventDefault()
    onSubmit({
      text: text.trim(),
      acceptance_criterion: criterion.trim() || null,
      type,
      priority,
      rationale: rationale.trim() || null,
      ...(version ? { expected_version: version.version_number } : {}),
    })
  }

  return (
    <form className="panel stack" aria-labelledby="requirement-form-title" onSubmit={submit}>
      <fieldset className="editor-fields" disabled={pending}>
        <h2 id="requirement-form-title" className="panel-title">
          {draft ? `Edit ${draft.key}` : 'New requirement'}
        </h2>
        <FormField id="requirement-text" label="Requirement text">
          <textarea
            ref={textField}
            className="field-control"
            required
            maxLength={4000}
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={3}
          />
        </FormField>
        <div className="form-grid">
          <FormField id="requirement-type" label="Type">
            <select
              className="field-control"
              value={type}
              onChange={(event) => setType(event.target.value)}
            >
              {Object.entries(TYPES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="requirement-priority" label="Priority">
            <select
              className="field-control"
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
            >
              {PRIORITIES.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </FormField>
        </div>
        <FormField
          id="requirement-criterion"
          label="Acceptance criterion"
          hint="Describe how to verify this requirement. Required to seal a baseline."
        >
          <textarea
            className="field-control"
            maxLength={4000}
            value={criterion}
            onChange={(event) => setCriterion(event.target.value)}
            rows={2}
          />
        </FormField>
        <FormField id="requirement-rationale" label="Rationale" optional={!draft}>
          <textarea
            className="field-control"
            required={Boolean(draft)}
            maxLength={4000}
            value={rationale}
            onChange={(event) => setRationale(event.target.value)}
            rows={2}
          />
        </FormField>
        <div className="form-actions">
          <button
            type="submit"
            className="button button--primary"
            disabled={pending || !text.trim() || Boolean(draft && !rationale.trim())}
          >
            {draft ? 'Save new version' : 'Create draft'}
          </button>
          <button type="button" className="button" disabled={pending} onClick={onCancel}>
            Cancel
          </button>
        </div>
      </fieldset>
    </form>
  )
}
