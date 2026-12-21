import { useState } from 'react'

import { useUnsavedChanges } from '../hooks/useUnsavedChanges.js'
import FormField from './FormField.jsx'

const emptyOperation = {
  operation: 'add',
  text: '',
  acceptance_criterion: '',
  related_version_ids: [],
  type: 'functional',
  priority: 'medium',
}
const estimateFields = {
  low_hours: 'Low effort (hours)',
  expected_hours: 'Expected effort (hours)',
  high_hours: 'High effort (hours)',
  hourly_rate: 'Hourly rate',
  one_time_cost: 'External one-time cost',
  recurring_monthly_cost: 'Additional monthly cost',
  weekly_capacity_hours: 'Available hours per week',
}
const emptyEstimate = {
  low_hours: '',
  expected_hours: '',
  high_hours: '',
  hourly_rate: '',
  one_time_cost: '0',
  recurring_monthly_cost: '0',
  weekly_capacity_hours: '',
  currency: 'INR',
}

function OperationEditor({ item, index, scope, update, remove, canRemove }) {
  const prefix = `operation-${index}`
  const isAdd = item.operation === 'add'
  return (
    <section className="panel stack" aria-label={`Operation ${index + 1}`}>
      <FormField id={`${prefix}-type`} label="Operation">
        <select
          className="field-control"
          value={item.operation}
          onChange={(event) =>
            update({ ...emptyOperation, operation: event.target.value, version_id: '' })
          }
        >
          <option value="add">Add requirement</option>
          <option value="edit">Edit requirement</option>
          <option value="remove">Remove requirement</option>
        </select>
      </FormField>
      {!isAdd && (
        <FormField id={`${prefix}-target`} label="Target requirement version">
          <select
            className="field-control"
            required
            value={item.version_id ?? ''}
            onChange={(event) => {
              const original = scope.find((entry) => entry.version_id === event.target.value)
              update({
                version_id: event.target.value,
                text: original?.text ?? '',
                acceptance_criterion: original?.acceptance_criterion ?? '',
              })
            }}
          >
            <option value="">Choose a baseline requirement</option>
            {scope.map((entry) => (
              <option key={entry.version_id} value={entry.version_id}>
                {entry.key} v{entry.version_number} · {entry.text}
              </option>
            ))}
          </select>
        </FormField>
      )}
      {item.operation !== 'remove' && (
        <>
          <FormField id={`${prefix}-wording`} label="Proposed requirement text">
            <textarea
              className="field-control"
              required
              maxLength={4000}
              value={item.text}
              onChange={(event) => update({ text: event.target.value })}
            />
          </FormField>
          <FormField id={`${prefix}-criterion`} label="Proposed acceptance criterion">
            <textarea
              className="field-control"
              required
              maxLength={4000}
              value={item.acceptance_criterion}
              onChange={(event) => update({ acceptance_criterion: event.target.value })}
            />
          </FormField>
        </>
      )}
      {isAdd && (
        <>
          <div className="form-grid">
            <FormField id={`${prefix}-classification`} label="Requirement type">
              <select
                className="field-control"
                value={item.type}
                onChange={(event) => update({ type: event.target.value })}
              >
                <option value="functional">Functional</option>
                <option value="non_functional">Non-functional</option>
                <option value="constraint">Constraint</option>
              </select>
            </FormField>
            <FormField id={`${prefix}-priority`} label="Priority">
              <select
                className="field-control"
                value={item.priority}
                onChange={(event) => update({ priority: event.target.value })}
              >
                {['low', 'medium', 'high', 'critical'].map((priority) => (
                  <option key={priority}>{priority}</option>
                ))}
              </select>
            </FormField>
          </div>
          <fieldset className="workspace-scope-picker">
            <legend>Related baseline requirements</legend>
            <p className="note">
              Select related scope to identify possible review work for this addition.
            </p>
            {scope.map((entry) => (
              <label className="checkbox-field" key={entry.version_id}>
                <input
                  type="checkbox"
                  checked={item.related_version_ids.includes(entry.version_id)}
                  onChange={(event) =>
                    update({
                      related_version_ids: event.target.checked
                        ? [...item.related_version_ids, entry.version_id]
                        : item.related_version_ids.filter((id) => id !== entry.version_id),
                    })
                  }
                />
                <span>
                  <code>
                    {entry.key} v{entry.version_number}
                  </code>{' '}
                  {entry.text}
                </span>
              </label>
            ))}
          </fieldset>
        </>
      )}
      {canRemove && (
        <div className="form-actions">
          <button type="button" className="button" onClick={remove}>
            Remove operation
          </button>
        </div>
      )}
    </section>
  )
}

export default function ChangeProposalEditor({
  proposal,
  initialIssue,
  relatedIssueVersionIds,
  scope,
  onSave,
  onCancel,
  onDirtyChange,
  saving,
  error,
  baselineVersion,
  architectureNumber,
}) {
  const [title, setTitle] = useState(proposal?.title ?? initialIssue?.title ?? '')
  const [rationale, setRationale] = useState(proposal?.rationale ?? initialIssue?.description ?? '')
  const [includeEstimate, setIncludeEstimate] = useState(Boolean(proposal?.estimate))
  const [estimate, setEstimate] = useState(proposal?.estimate ?? emptyEstimate)
  const [operations, setOperations] = useState(() =>
    (
      proposal?.operations ?? [
        {
          ...emptyOperation,
          related_version_ids: (
            relatedIssueVersionIds ??
            initialIssue?.requirement_version_ids ??
            []
          ).slice(0, 20),
        },
      ]
    ).map((item) => ({
      ...item,
      editorId: crypto.randomUUID(),
    })),
  )
  const draft = JSON.stringify([title, rationale, includeEstimate, estimate, operations])
  const [originalDraft] = useState(draft)
  useUnsavedChanges(draft !== originalDraft, onDirtyChange)

  function submit(event) {
    event.preventDefault()
    onSave({
      title,
      rationale,
      operations: operations.map((item) => {
        const {
          operation,
          text,
          acceptance_criterion,
          version_id,
          type,
          priority,
          related_version_ids,
        } = item
        if (operation === 'add')
          return { operation, text, acceptance_criterion, type, priority, related_version_ids }
        if (operation === 'remove') return { operation, version_id }
        return { operation, version_id, text, acceptance_criterion }
      }),
      estimate: includeEstimate
        ? { ...estimate, weekly_capacity_hours: estimate.weekly_capacity_hours || null }
        : null,
    })
  }

  return (
    <form className="section-stack" onSubmit={submit}>
      <fieldset className="editor-fields" disabled={saving}>
        <section className="panel stack">
          <h2>{proposal ? 'Edit change proposal' : 'New change proposal'}</h2>
          <p className="note">
            Source B{baselineVersion} · Architecture revision {architectureNumber}
          </p>
          <FormField id="change-title" label="Change title">
            <input
              className="field-control"
              required
              maxLength={160}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </FormField>
          <FormField id="change-rationale" label="Reason for change">
            <textarea
              className="field-control"
              required
              maxLength={4000}
              value={rationale}
              onChange={(event) => setRationale(event.target.value)}
            />
          </FormField>
        </section>
        {operations.map((item, index) => (
          <OperationEditor
            key={item.editorId}
            item={item}
            index={index}
            scope={scope}
            canRemove={operations.length > 1}
            update={(changes) =>
              setOperations((items) =>
                items.map((entry) =>
                  entry.editorId === item.editorId ? { ...entry, ...changes } : entry,
                ),
              )
            }
            remove={() =>
              setOperations((items) => items.filter((entry) => entry.editorId !== item.editorId))
            }
          />
        ))}
        <div className="form-actions">
          <button
            type="button"
            className="button"
            disabled={operations.length >= 30}
            onClick={() =>
              setOperations((items) => [
                ...items,
                { ...emptyOperation, editorId: crypto.randomUUID() },
              ])
            }
          >
            Add operation
          </button>
        </div>
        <section className="panel stack">
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={includeEstimate}
              onChange={(event) => setIncludeEstimate(event.target.checked)}
            />
            Include a change estimate
          </label>
          {includeEstimate && (
            <div className="form-grid">
              {Object.entries(estimateFields).map(([name, label]) => (
                <FormField
                  key={name}
                  id={`change-estimate-${name}`}
                  label={label}
                  optional={name === 'weekly_capacity_hours'}
                >
                  <input
                    className="field-control"
                    type="number"
                    step="0.01"
                    min={name === 'weekly_capacity_hours' ? 0.01 : 0}
                    required={name !== 'weekly_capacity_hours'}
                    value={estimate[name] ?? ''}
                    onChange={(event) =>
                      setEstimate((values) => ({ ...values, [name]: event.target.value }))
                    }
                  />
                </FormField>
              ))}
              <FormField id="change-estimate-currency" label="Currency code">
                <input
                  className="field-control"
                  required
                  pattern="[A-Z]{3}"
                  value={estimate.currency}
                  maxLength={3}
                  onChange={(event) =>
                    setEstimate((values) => ({
                      ...values,
                      currency: event.target.value.toUpperCase(),
                    }))
                  }
                />
              </FormField>
            </div>
          )}
        </section>
        {error && (
          <p className="inline-message inline-message--error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="submit" className="button button--primary" disabled={saving}>
            Save change draft
          </button>
          <button type="button" className="button" disabled={saving} onClick={onCancel}>
            Cancel
          </button>
        </div>
      </fieldset>
    </form>
  )
}
