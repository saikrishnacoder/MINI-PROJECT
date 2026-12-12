import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'

import FormField from './FormField.jsx'
import { prototypeIssueLink } from '../lib/prototypeIssues.js'

export default function PrototypeRetest({ issue, model, attempt, onSubmit, onCancel, save }) {
  const notesField = useRef(null)
  const original = model.screens.find(({ id }) => id === issue.screen_id)
  const reachedOriginal = attempt?.path.includes(issue.screen_id)
  const latest = issue.latest_retest
  const resolved = latest?.outcome === 'passed'
  useEffect(() => {
    if (attempt) notesField.current?.focus()
  }, [attempt])

  return (
    <section className="panel stack" aria-label="Issue retest">
      <h2>Retest {issue.title}</h2>
      <p className="workspace-text">{issue.description}</p>
      {resolved ? (
        <p role="status">
          Issue resolved. The retest passed on prototype revision {latest.prototype_revision}.
        </p>
      ) : (
        <p className="note">
          {original
            ? `Play from the start through ${original.title}, then record what happened.`
            : 'The original screen was removed. Test the replacement flow before recording your result.'}
        </p>
      )}
      {latest?.outcome === 'failed' && (
        <p role="status">Last retest failed. The issue is still open.</p>
      )}
      {latest?.note && <p className="workspace-text">{latest.note}</p>}
      <div className="form-actions">
        <Link to={prototypeIssueLink(issue)}>View original issue</Link>
        <Link to={`../changes?change=${issue.change_id}`}>View applied change</Link>
        <Link to={`?baseline=${issue.result_baseline_id}`}>Open prototype workspace</Link>
      </div>
      {attempt && !resolved && (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault()
            const outcome = event.nativeEvent.submitter?.value
            const note = new FormData(event.currentTarget).get('note')
            if (outcome) onSubmit(outcome, note.trim() || null)
          }}
        >
          <p>
            Recording the path ending at <strong>{attempt.screen.title}</strong>.
          </p>
          <FormField id="prototype-retest-note" label="Retest notes" optional>
            <textarea
              ref={notesField}
              className="field-control"
              name="note"
              maxLength={4000}
              rows={3}
            />
          </FormField>
          {save.isError && (
            <p className="field-error" role="alert">{save.error.message}</p>
          )}
          <div className="form-actions">
            <button
              type="submit"
              value="passed"
              className="button button--primary"
              disabled={save.isPending || Boolean(original && !reachedOriginal)}
            >
              Pass and resolve issue
            </button>
            <button type="submit" value="failed" className="button" disabled={save.isPending}>
              Record failed retest
            </button>
            <button type="button" className="button" disabled={save.isPending} onClick={onCancel}>
              Keep testing
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
