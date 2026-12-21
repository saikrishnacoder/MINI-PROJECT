import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'

import FormField from './FormField.jsx'
import { prototypeIssueLink, prototypeRetestSearch } from '../lib/prototypeIssues.js'

export default function PrototypeRetest({
  issue,
  model,
  criteria,
  revision,
  attempt,
  onSubmit,
  onCancel,
  save,
}) {
  const notesField = useRef(null)
  const original = model.screens.find(({ id }) => id === issue.screen_id)
  const reachedOriginal = attempt?.path.includes(issue.screen_id)
  const latest = issue.latest_retest
  const resolved = latest?.outcome === 'passed'
  const obsoleteAttempt = attempt && attempt.revision !== revision
  const report = issue.guest_feedback ? 'feedback' : 'issue'
  useEffect(() => {
    if (attempt) notesField.current?.focus()
  }, [attempt])

  return (
    <section className="panel stack" aria-label="Issue retest">
      <h2>Retest {issue.title}</h2>
      <p className="workspace-text">{issue.description}</p>
      {resolved ? (
        <p role="status">
          {issue.guest_feedback ? 'Guest feedback resolved.' : 'Issue resolved.'} The retest passed
          on prototype revision {latest.prototype_revision}.
        </p>
      ) : (
        <p className="note">
          {original
            ? `Play from the start through ${original.title}, then record what happened.`
            : 'The original screen was removed. End the test on its replacement and explain how it addresses the report.'}
        </p>
      )}
      {latest?.outcome === 'failed' && (
        <p role="status">Last retest failed. The {report} is still open.</p>
      )}
      {latest?.note && <p className="workspace-text">{latest.note}</p>}
      {criteria.length > 0 && (
        <details open={!resolved}>
          <summary>Acceptance criteria to verify</summary>
          <ul className="workspace-list">
            {criteria.map(({ version_id, key, version_number, acceptance_criterion }) => (
              <li key={version_id}>
                <code>
                  {key} v{version_number}
                </code>{' '}
                {acceptance_criterion}
              </li>
            ))}
          </ul>
        </details>
      )}
      {!resolved && revision === 0 && (
        <p className="note">Save the updated prototype to record a retest.</p>
      )}
      <div className="form-actions">
        <Link to={prototypeIssueLink(issue)}>View original {report}</Link>
        <Link to={`../changes?change=${issue.change_id}`}>View applied change</Link>
        {!resolved && (
          <Link to={`../architecture${prototypeRetestSearch(issue)}`}>
            Review architecture before retest
          </Link>
        )}
        <Link to={`?baseline=${issue.result_baseline_id}`}>Open prototype workspace</Link>
      </div>
      {attempt && !resolved && (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault()
            const outcome =
              event.nativeEvent instanceof SubmitEvent &&
              event.nativeEvent.submitter?.getAttribute('value')
            const note = new FormData(event.currentTarget).get('note')
            if (outcome && !obsoleteAttempt) onSubmit(outcome, String(note ?? '').trim() || null)
          }}
        >
          <p>
            Recording the path ending at <strong>{attempt.screen.title}</strong>.
          </p>
          {obsoleteAttempt && <p role="alert">The prototype changed. Test the saved flow again.</p>}
          <FormField
            id="prototype-retest-note"
            label={original ? 'Retest notes' : 'How does this screen replace the original?'}
            optional={Boolean(original)}
          >
            <textarea
              ref={notesField}
              className="field-control"
              name="note"
              maxLength={4000}
              required={!original}
              rows={3}
            />
          </FormField>
          {save.isError && (
            <p className="field-error" role="alert">
              {save.error.message}
            </p>
          )}
          <div className="form-actions">
            <button
              type="submit"
              value="passed"
              className="button button--primary"
              disabled={save.isPending || obsoleteAttempt || Boolean(original && !reachedOriginal)}
            >
              Pass and resolve {report}
            </button>
            <button
              type="submit"
              value="failed"
              className="button"
              disabled={save.isPending || obsoleteAttempt}
              formNoValidate
            >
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
