import { useId, useState } from 'react'
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react'

import FormField from './FormField.jsx'

export default function PrototypePlayer({
  model,
  scope = [],
  components = [],
  initialScreenId = undefined,
  onFlagIssue = undefined,
  onRetest = undefined,
  showCoverage = true,
}) {
  const [visits, setVisits] = useState(() => [
    { id: initialScreenId ?? model.start_screen_id, values: {} },
  ])
  const instance = useId()
  const visit = visits.at(-1)
  const screen = model.screens.find(({ id }) => id === visit.id)
  const linkedRequirements = scope.filter(({ version_id }) =>
    screen.requirement_version_ids.includes(version_id),
  )
  const linkedComponents = components.filter(({ id }) => screen.component_ids.includes(id))

  function update(inputId, value) {
    setVisits((current) => [
      ...current.slice(0, -1),
      { ...visit, values: { ...visit.values, [inputId]: value } },
    ])
  }

  function navigate(event) {
    event.preventDefault()
    const target =
      event.nativeEvent instanceof SubmitEvent && event.nativeEvent.submitter?.getAttribute('value')
    if (target) setVisits((current) => [...current, { id: target, values: {} }])
  }

  return (
    <div className={showCoverage ? 'prototype-player' : undefined}>
      <section className="panel stack prototype-preview" aria-labelledby={`${instance}-screen`}>
        <div className="prototype-toolbar">
          <span>
            Screen {model.screens.indexOf(screen) + 1} of {model.screens.length}
          </span>
          <div className="form-actions">
            <button
              type="button"
              className="button button--quiet"
              disabled={visits.length < 2}
              onClick={() => setVisits((current) => current.slice(0, -1))}
            >
              <ArrowLeft size={15} aria-hidden="true" /> Back
            </button>
            <button
              type="button"
              className="button button--quiet"
              onClick={() => setVisits([{ id: model.start_screen_id, values: {} }])}
            >
              <RotateCcw size={15} aria-hidden="true" /> Start again
            </button>
            {onFlagIssue && (
              <button type="button" className="button" onClick={() => onFlagIssue(screen)}>
                {showCoverage ? 'Flag issue' : 'Leave feedback'}
              </button>
            )}
            {onRetest && (
              <button
                type="button"
                className="button"
                onClick={() => onRetest({ screen, path: visits.map(({ id }) => id) })}
              >
                Record retest result
              </button>
            )}
          </div>
        </div>
        <form key={visits.length} className="stack prototype-screen" onSubmit={navigate}>
          <h2 id={`${instance}-screen`} aria-live="polite">
            {screen.title.trim() || 'Untitled screen'}
          </h2>
          {screen.body && <p className="workspace-text">{screen.body}</p>}
          {screen.inputs.map((input) => (
            <FormField
              key={input.id}
              id={`${instance}-${input.id}`}
              label={input.label.trim() || 'Sample input'}
              optional={!input.required}
            >
              <input
                className="field-control"
                type={input.kind}
                step={input.kind === 'number' ? 'any' : undefined}
                required={input.required}
                value={visit.values[input.id] ?? ''}
                onChange={(event) => update(input.id, event.target.value)}
              />
            </FormField>
          ))}
          {screen.actions.length > 0 ? (
            <div className="form-actions">
              {screen.actions.map((action, index) => (
                <button
                  key={action.id}
                  type="submit"
                  className={index === 0 ? 'button button--primary' : 'button'}
                  value={action.target_screen_id}
                >
                  {action.label.trim() || 'Continue'} <ArrowRight size={15} aria-hidden="true" />
                </button>
              ))}
            </div>
          ) : (
            <p className="note">End of this path.</p>
          )}
        </form>
        <p className="note">Use sample inputs to test navigation and required fields.</p>
      </section>
      {showCoverage && (
        <aside className="panel stack prototype-screen-coverage" aria-label="Screen coverage">
          <h2>Screen coverage</h2>
          {linkedRequirements.length === 0 && (
            <p className="note">This screen has no requirement links.</p>
          )}
          {linkedRequirements.map((item) => (
            <details key={item.version_id} className="prototype-requirement">
              <summary>
                <code>
                  {item.key} v{item.version_number}
                </code>{' '}
                {item.text}
              </summary>
              <p>
                <strong>Acceptance criterion</strong> {item.acceptance_criterion}
              </p>
            </details>
          ))}
          {linkedComponents.length > 0 && (
            <div>
              <h3>Architecture components</h3>
              <ul>
                {linkedComponents.map((item) => (
                  <li key={item.id}>{item.name}</li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      )}
    </div>
  )
}
