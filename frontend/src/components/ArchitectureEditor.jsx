import { useState } from 'react'

import { NODE_KINDS } from '../lib/architecture.js'
import FormField from './FormField.jsx'

const emptyModel = { schema_version: 1, nodes: [], connections: [], tests: [] }

function TextControl({ id, label, value, onChange, long = false }) {
  return (
    <FormField id={id} label={label}>
      {long ? (
        <textarea
          className="field-control"
          required
          maxLength={4000}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input
          className="field-control"
          required
          maxLength={160}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </FormField>
  )
}

function ScopePicker({ scope, artifact, onChange }) {
  function toggle(id) {
    const ids = artifact.requirement_version_ids
    onChange(ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id])
  }
  return (
    <fieldset className="workspace-scope-picker">
      <legend>Baseline requirements</legend>
      {scope.map((item) => (
        <label className="checkbox-field" key={item.version_id}>
          <input
            type="checkbox"
            checked={artifact.requirement_version_ids.includes(item.version_id)}
            onChange={() => toggle(item.version_id)}
          />
          <span>
            <code>
              {item.key} v{item.version_number}
            </code>{' '}
            {item.text}
          </span>
        </label>
      ))}
    </fieldset>
  )
}

function DraftArtifact({ artifact, collection, scope, update, remove, index }) {
  const isNode = collection === 'nodes'
  const label = isNode ? 'Component' : 'Test'
  return (
    <section className="panel stack" aria-label={`${label} ${index + 1}`}>
      <TextControl
        id={`${artifact.id}-name`}
        label={`${label} name`}
        value={artifact.name}
        onChange={(value) => update({ name: value })}
      />
      {isNode ? (
        <>
          <FormField id={`${artifact.id}-kind`} label="Component type">
            <select
              className="field-control"
              value={artifact.kind}
              onChange={(event) => update({ kind: event.target.value })}
            >
              {Object.entries(NODE_KINDS).map(([kind, title]) => (
                <option key={kind} value={kind}>
                  {title}
                </option>
              ))}
            </select>
          </FormField>
          <TextControl
            id={`${artifact.id}-responsibility`}
            label="Responsibility"
            value={artifact.responsibility}
            onChange={(value) => update({ responsibility: value })}
            long
          />
        </>
      ) : (
        <>
          <TextControl
            id={`${artifact.id}-procedure`}
            label="Test procedure"
            value={artifact.procedure}
            onChange={(value) => update({ procedure: value })}
            long
          />
          <TextControl
            id={`${artifact.id}-expected`}
            label="Expected result"
            value={artifact.expected_result}
            onChange={(value) => update({ expected_result: value })}
            long
          />
        </>
      )}
      <ScopePicker
        scope={scope}
        artifact={artifact}
        onChange={(ids) => update({ requirement_version_ids: ids })}
      />
      <div className="form-actions">
        <button className="button" type="button" onClick={remove}>
          Remove {label.toLowerCase()}
        </button>
      </div>
    </section>
  )
}

export default function ArchitectureEditor({ model, scope, onSave, onCancel, saving, error }) {
  const [draft, setDraft] = useState(() => ({
    ...(model ?? emptyModel),
    connections: (model?.connections ?? []).map((edge) => ({
      ...edge,
      editorId: crypto.randomUUID(),
    })),
  }))
  const [validation, setValidation] = useState('')

  function add(collection, item) {
    setDraft((value) => ({ ...value, [collection]: [...value[collection], item] }))
  }

  function update(collection, index, changes) {
    setDraft((value) => ({
      ...value,
      [collection]: value[collection].map((item, position) =>
        position === index ? { ...item, ...changes } : item,
      ),
    }))
  }

  function remove(collection, index) {
    setDraft((value) => {
      const removed = value[collection][index]
      const next = {
        ...value,
        [collection]: value[collection].filter((_, position) => position !== index),
      }
      if (collection === 'nodes')
        next.connections = next.connections.filter(
          (edge) => edge.source_id !== removed.id && edge.target_id !== removed.id,
        )
      return next
    })
  }

  function submit(event) {
    event.preventDefault()
    if (
      !draft.nodes.length ||
      [...draft.nodes, ...draft.tests].some((item) => !item.requirement_version_ids.length)
    ) {
      setValidation(
        'Add a component and link every component and test to at least one baseline requirement.',
      )
      return
    }
    setValidation('')
    onSave({
      ...draft,
      connections: draft.connections.map(({ source_id, target_id, label }) => ({
        source_id,
        target_id,
        label,
      })),
    })
  }

  const artifactSections = [
    {
      collection: 'nodes',
      heading: 'Components',
      button: 'Add component',
      defaults: { kind: 'service', responsibility: '' },
    },
    {
      collection: 'tests',
      heading: 'Planned tests',
      button: 'Add planned test',
      defaults: { procedure: '', expected_result: '' },
    },
  ]

  return (
    <form className="section-stack" onSubmit={submit}>
      <h2>Review architecture draft</h2>
      {artifactSections.map(({ collection, heading, button, defaults }) => (
        <section className="section-stack" key={collection}>
          <h3>{heading}</h3>
          {draft[collection].map((artifact, index) => (
            <DraftArtifact
              key={artifact.id}
              artifact={artifact}
              collection={collection}
              scope={scope}
              index={index}
              update={(changes) => update(collection, index, changes)}
              remove={() => remove(collection, index)}
            />
          ))}
          <div className="form-actions">
            <button
              type="button"
              className="button"
              onClick={() =>
                add(collection, {
                  id: crypto.randomUUID(),
                  name: '',
                  requirement_version_ids: [],
                  ...defaults,
                })
              }
            >
              {button}
            </button>
          </div>
        </section>
      ))}

      <section className="section-stack">
        <h3>Connections</h3>
        {draft.connections.map((edge, index) => (
          <section
            className="panel stack"
            aria-label={`Connection ${index + 1}`}
            key={edge.editorId}
          >
            <div className="form-grid">
              {Object.entries({ source_id: 'From component', target_id: 'To component' }).map(
                ([field, label]) => (
                  <FormField key={field} id={`${edge.editorId}-${field}`} label={label}>
                    <select
                      className="field-control"
                      required
                      value={edge[field]}
                      onChange={(event) =>
                        update('connections', index, { [field]: event.target.value })
                      }
                    >
                      <option value="">Choose a component</option>
                      {draft.nodes.map((node, nodeIndex) => (
                        <option key={node.id} value={node.id}>
                          {node.name || `Component ${nodeIndex + 1}`}
                        </option>
                      ))}
                    </select>
                  </FormField>
                ),
              )}
            </div>
            <TextControl
              id={`${edge.editorId}-label`}
              label="Connection label"
              value={edge.label}
              onChange={(value) => update('connections', index, { label: value })}
            />
            <div className="form-actions">
              <button type="button" className="button" onClick={() => remove('connections', index)}>
                Remove connection
              </button>
            </div>
          </section>
        ))}
        <div className="form-actions">
          <button
            type="button"
            className="button"
            disabled={draft.nodes.length < 2}
            onClick={() =>
              add('connections', {
                editorId: crypto.randomUUID(),
                source_id: '',
                target_id: '',
                label: '',
              })
            }
          >
            Add connection
          </button>
        </div>
      </section>
      {(validation || error) && (
        <p className="inline-message inline-message--error" role="alert">
          {validation || error}
        </p>
      )}
      <div className="form-actions">
        <button type="submit" className="button button--primary" disabled={saving}>
          Approve and save revision
        </button>
        <button type="button" className="button" disabled={saving} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
