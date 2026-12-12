import { useState } from 'react'

import FormField from './FormField.jsx'

const inputKinds = { text: 'Text', email: 'Email', number: 'Number', date: 'Date' }

function Links({ title, selected, choices, onChange }) {
  return (
    <details className="prototype-link-picker">
      <summary>
        {title} ({selected.length})
      </summary>
      <div className="prototype-link-options">
        {choices.map(({ id, label }) => (
          <label className="checkbox-field" key={id}>
            <input
              type="checkbox"
              checked={selected.includes(id)}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...selected, id]
                    : selected.filter((value) => value !== id),
                )
              }
            />
            {label}
          </label>
        ))}
      </div>
    </details>
  )
}

function Inputs({ inputs, update }) {
  return (
    <section className="stack" aria-label="Screen inputs">
      <h3>Inputs</h3>
      {inputs.map((input, index) => (
        <fieldset className="prototype-edit-item stack" key={input.id}>
          <legend>Input {index + 1}</legend>
          <div className="form-grid">
            <FormField id={`${input.id}-label`} label="Input label">
              <input
                className="field-control"
                required
                maxLength={160}
                value={input.label}
                onChange={(event) => update(input.id, { label: event.target.value })}
              />
            </FormField>
            <FormField id={`${input.id}-kind`} label="Input type">
              <select
                className="field-control"
                value={input.kind}
                onChange={(event) => update(input.id, { kind: event.target.value })}
              >
                {Object.entries(inputKinds).map(([kind, label]) => (
                  <option value={kind} key={kind}>
                    {label}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
          <div className="form-actions">
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={input.required}
                onChange={(event) => update(input.id, { required: event.target.checked })}
              />{' '}
              Required to continue
            </label>
            <button
              type="button"
              className="button button--quiet"
              onClick={() => update(input.id, null)}
            >
              Remove input
            </button>
          </div>
        </fieldset>
      ))}
    </section>
  )
}

function Actions({ actions, screens, update }) {
  return (
    <section className="stack" aria-label="Screen actions">
      <h3>Actions</h3>
      {actions.map((action, index) => (
        <fieldset className="prototype-edit-item stack" key={action.id}>
          <legend>Action {index + 1}</legend>
          <div className="form-grid">
            <FormField id={`${action.id}-label`} label="Button label">
              <input
                className="field-control"
                required
                maxLength={160}
                value={action.label}
                onChange={(event) => update(action.id, { label: event.target.value })}
              />
            </FormField>
            <FormField id={`${action.id}-target`} label="Destination screen">
              <select
                className="field-control"
                value={action.target_screen_id}
                onChange={(event) => update(action.id, { target_screen_id: event.target.value })}
              >
                {screens.map(({ id, title }, position) => (
                  <option key={id} value={id}>
                    {position + 1}. {title || 'Untitled screen'}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
          <button
            type="button"
            className="button button--quiet"
            onClick={() => update(action.id, null)}
          >
            Remove action
          </button>
        </fieldset>
      ))}
    </section>
  )
}

export default function PrototypeEditor({
  model,
  scope,
  components,
  selectedId,
  onSelect,
  onChange,
  onSave,
  saving,
}) {
  const [error, setError] = useState('')
  const screen = model.screens.find(({ id }) => id === selectedId) ?? model.screens[0]

  function updateScreen(changes) {
    onChange({
      ...model,
      screens: model.screens.map((item) =>
        item.id === screen.id ? { ...item, ...changes } : item,
      ),
    })
  }

  function updateItem(collection, id, changes) {
    updateScreen({
      [collection]: changes
        ? screen[collection].map((item) => (item.id === id ? { ...item, ...changes } : item))
        : screen[collection].filter((item) => item.id !== id),
    })
  }

  function addScreen() {
    const id = crypto.randomUUID()
    const next = {
      id,
      title: 'New screen',
      body: null,
      component_ids: [],
      requirement_version_ids: [],
      inputs: [],
      actions: [],
    }
    onChange({ ...model, screens: [...model.screens, next] })
    onSelect(id)
  }

  function removeScreen() {
    const screens = model.screens
      .filter(({ id }) => id !== screen.id)
      .map((item) => ({
        ...item,
        actions: item.actions.filter(({ target_screen_id }) => target_screen_id !== screen.id),
      }))
    onChange({
      start_screen_id: model.start_screen_id === screen.id ? screens[0].id : model.start_screen_id,
      screens,
    })
    onSelect(screens[0].id)
  }

  function submit(event) {
    event.preventDefault()
    const incomplete = model.screens.find(
      (item) =>
        !item.title.trim() || [...item.inputs, ...item.actions].some(({ label }) => !label.trim()),
    )
    if (incomplete) {
      onSelect(incomplete.id)
      setError('Add a title and label every input and action on this screen.')
      return
    }
    setError('')
    onSave({
      ...model,
      screens: model.screens.map((item) => ({ ...item, body: item.body?.trim() || null })),
    })
  }

  return (
    <form className="panel stack" onSubmit={submit} aria-label="Edit prototype">
      <fieldset className="prototype-edit-fields stack" disabled={saving}>
        <div className="form-grid">
          <FormField id="prototype-edit-screen" label="Screen to edit">
            <select
              className="field-control"
              value={screen.id}
              onChange={(event) => onSelect(event.target.value)}
            >
              {model.screens.map(({ id, title }, index) => (
                <option key={id} value={id}>
                  {index + 1}. {title || 'Untitled screen'}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="prototype-start-screen" label="Starting screen">
            <select
              className="field-control"
              value={model.start_screen_id}
              onChange={(event) => onChange({ ...model, start_screen_id: event.target.value })}
            >
              {model.screens.map(({ id, title }, index) => (
                <option key={id} value={id}>
                  {index + 1}. {title || 'Untitled screen'}
                </option>
              ))}
            </select>
          </FormField>
        </div>
        <div className="form-actions">
          <button
            type="button"
            className="button"
            disabled={model.screens.length >= 100}
            onClick={addScreen}
          >
            Add screen
          </button>
          <button
            type="button"
            className="button button--quiet"
            disabled={model.screens.length === 1}
            onClick={removeScreen}
          >
            Remove screen and links to it
          </button>
        </div>
        <FormField id="prototype-title" label="Screen title">
          <input
            className="field-control"
            required
            maxLength={160}
            value={screen.title}
            onChange={(event) => updateScreen({ title: event.target.value })}
          />
        </FormField>
        <FormField id="prototype-body" label="Screen content" optional>
          <textarea
            className="field-control"
            maxLength={4000}
            rows={3}
            value={screen.body ?? ''}
            onChange={(event) => updateScreen({ body: event.target.value })}
          />
        </FormField>
        <Links
          title="Approved requirements"
          selected={screen.requirement_version_ids}
          choices={scope.map((item) => ({
            id: item.version_id,
            label: `${item.key} v${item.version_number} ${item.text}`,
          }))}
          onChange={(requirement_version_ids) => updateScreen({ requirement_version_ids })}
        />
        <Links
          title="Architecture components"
          selected={screen.component_ids}
          choices={components.map(({ id, name }) => ({ id, label: name }))}
          onChange={(component_ids) => updateScreen({ component_ids })}
        />
        <Inputs
          inputs={screen.inputs}
          update={(id, changes) => updateItem('inputs', id, changes)}
        />
        <div className="form-actions">
          <button
            type="button"
            className="button"
            disabled={screen.inputs.length >= 8}
            onClick={() =>
              updateScreen({
                inputs: [
                  ...screen.inputs,
                  { id: crypto.randomUUID(), label: 'New input', kind: 'text', required: false },
                ],
              })
            }
          >
            Add input
          </button>
        </div>
        <Actions
          actions={screen.actions}
          screens={model.screens}
          update={(id, changes) => updateItem('actions', id, changes)}
        />
        <div className="form-actions">
          <button
            type="button"
            className="button"
            disabled={screen.actions.length >= 12}
            onClick={() =>
              updateScreen({
                actions: [
                  ...screen.actions,
                  {
                    id: crypto.randomUUID(),
                    label: 'Continue',
                    target_screen_id:
                      model.screens.find(({ id }) => id !== screen.id)?.id ?? screen.id,
                  },
                ],
              })
            }
          >
            Add action
          </button>
        </div>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button className="button button--primary" type="submit">
            {saving ? 'Saving…' : 'Save prototype'}
          </button>
        </div>
      </fieldset>
    </form>
  )
}
