import { useState } from 'react'
import { Link } from 'react-router-dom'

import FormField from './FormField.jsx'
import { prototypeIssueLink } from '../lib/prototypeIssues.js'

export function PrototypeIssueForm({
  screen,
  savingPrototype,
  savingIssue,
  error,
  onSubmit,
  onCancel,
}) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const disabled = savingIssue || !title.trim() || !description.trim()
  return (
    <form
      className="panel stack"
      aria-label="Flag prototype issue"
      onSubmit={(event) => {
        event.preventDefault()
        if (!disabled) onSubmit({ title: title.trim(), description: description.trim() })
      }}
    >
      <h2>Flag an issue on {screen.title}</h2>
      <p className="note">The report captures this screen and its linked requirements.</p>
      <FormField id="prototype-issue-title" label="Issue title">
        <input
          className="field-control"
          required
          maxLength={160}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </FormField>
      <FormField
        id="prototype-issue-description"
        label="What went wrong?"
        hint="Describe the steps you took, what happened, and what you expected."
      >
        <textarea
          className="field-control"
          required
          maxLength={4000}
          rows={4}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </FormField>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button className="button button--primary" disabled={disabled} type="submit">
          {savingIssue
            ? 'Flagging…'
            : savingPrototype
              ? 'Save prototype and flag issue'
              : 'Save issue'}
        </button>
        <button className="button" type="button" disabled={savingIssue} onClick={onCancel}>
          Cancel issue
        </button>
      </div>
    </form>
  )
}

export default function PrototypeIssues({ query, canEdit, reported }) {
  return (
    <section className="panel stack" aria-labelledby="prototype-issues-heading">
      <h2 id="prototype-issues-heading">Flagged issues</h2>
      {reported && (
        <p role="status">
          Issue saved.{' '}
          {canEdit && <Link to={`../changes?issue=${reported.id}`}>Draft a change request</Link>}
        </p>
      )}
      {query.isPending && <p role="status">Loading issues…</p>}
      {query.isError && (
        <p role="alert">
          {query.error.message}{' '}
          <button className="button" type="button" onClick={() => query.refetch()}>
            Retry
          </button>
        </p>
      )}
      {query.isSuccess && query.data.length === 0 && (
        <p className="note">Flag issues as you test the flow.</p>
      )}
      {query.data?.map((issue) => (
        <article className="panel stack" key={issue.id}>
          <h3>{issue.title}</h3>
          <p className="workspace-text">{issue.description}</p>
          <p className="note">
            {issue.latest_retest?.outcome === 'passed' ? 'Resolved' : 'Open'}
          </p>
          <div className="form-actions">
            <Link className="button" to={prototypeIssueLink(issue)}>
              Review {issue.screen_title}
            </Link>
            {issue.change_id ? (
              <Link className="button" to={`../changes?change=${issue.change_id}`}>
                Open change request
              </Link>
            ) : (
              canEdit && (
                <Link className="button" to={`../changes?issue=${issue.id}`}>
                  Draft change request
                </Link>
              )
            )}
            {issue.result_baseline_id && (
              <Link
                className="button"
                to={`?baseline=${issue.result_baseline_id}&retest=${issue.id}`}
              >
                {issue.latest_retest?.outcome === 'passed' ? 'View retest result' : 'Retest affected flow'}
              </Link>
            )}
          </div>
        </article>
      ))}
    </section>
  )
}
