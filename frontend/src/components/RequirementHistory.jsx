import { useState } from 'react'
import { Link } from 'react-router-dom'
import FormField from './FormField.jsx'
import StatusLabel from './StatusLabel.jsx'
import { REVIEW_LABELS } from '../lib/requirementLabels.js'
import { ReviewStatus, Provenance } from './RequirementStatus.jsx'

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function RequirementHistory({
  requirement,
  versions,
  clarifications,
  onEdit,
  onReview,
  canReview,
  pending,
}) {
  const [note, setNote] = useState('')
  const latest = requirement.current_version
  const retired = requirement.current_status === 'superseded'
  const byVersionId = new Map(versions.data?.map((version) => [version.id, version]))

  return (
    <section className="panel stack" aria-label={`${requirement.key} details`}>
      <h2>{requirement.key}</h2>
      <p className="workspace-text">{latest.text}</p>
      {onEdit && (
        <button type="button" className="button" disabled={pending} onClick={onEdit}>
          Edit {requirement.key}
        </button>
      )}
      <dl className="facts">
        <div className="fact">
          <dt>Current version</dt>
          <dd>
            v{latest.version_number}{' '}
            {retired ? (
              <StatusLabel variant="draft">Retired</StatusLabel>
            ) : (
              <ReviewStatus version={latest} />
            )}
          </dd>
        </div>
        <div className="fact">
          <dt>Provenance</dt>
          <dd>
            <Provenance value={latest.provenance} />
          </dd>
        </div>
        <div className="fact">
          <dt>Acceptance criterion</dt>
          <dd className="workspace-text">
            {latest.acceptance_criterion ?? 'Add a criterion before sealing B1.'}
          </dd>
        </div>
        {latest.rationale && (
          <div className="fact">
            <dt>Rationale</dt>
            <dd className="workspace-text">{latest.rationale}</dd>
          </div>
        )}
      </dl>
      {!retired && latest.validation_status === 'unvalidated' && (
        <div className="stack">
          {canReview ? (
            <FormField id="requirement-review-note" label="Review note" optional>
              <input
                className="field-control"
                value={note}
                maxLength={4000}
                onChange={(event) => setNote(event.target.value)}
              />
            </FormField>
          ) : (
            <p className="note">An approver or owner can review this draft.</p>
          )}
          <div className="form-actions">
            <button
              type="button"
              className="button button--primary"
              disabled={
                !canReview ||
                pending ||
                latest.provenance === 'open_question' ||
                !latest.acceptance_criterion
              }
              onClick={() => onReview('confirmed', note)}
            >
              Confirm v{latest.version_number}
            </button>
            <button
              type="button"
              className="button button--danger"
              disabled={!canReview || pending}
              onClick={() => onReview('rejected', note)}
            >
              Reject v{latest.version_number}
            </button>
          </div>
        </div>
      )}
      <h3 className="panel-title">Version history</h3>
      {versions.isPending && <p role="status">Loading version history…</p>}
      {versions.isError && (
        <p className="field-error" role="alert">
          {versions.error.message}
        </p>
      )}
      {versions.data?.toReversed().map((version) => {
        const reviewed = byVersionId.get(version.reviewed_version_id)
        return (
          <details key={version.id} className="workspace-version">
            <summary>
              v{version.version_number} · {REVIEW_LABELS[version.validation_status]}
            </summary>
            <p className="note">
              <time dateTime={version.created_at}>
                {dateFormat.format(new Date(version.created_at))}
              </time>
              {reviewed && ` · Decision on v${reviewed.version_number}`}
            </p>
            <p className="workspace-text">{version.text}</p>
            {version.acceptance_criterion && (
              <p className="workspace-text">
                Acceptance criterion · {version.acceptance_criterion}
              </p>
            )}
            {version.rationale && <p className="workspace-text">Rationale · {version.rationale}</p>}
            <p className="note workspace-text">
              <Provenance value={version.provenance} />
              {version.source && ` · ${version.source}`}
            </p>
            {version.review_note && (
              <p className="workspace-text">Review note · {version.review_note}</p>
            )}
            {reviewed && version.created_by_id && (
              <p className="note workspace-text">Reviewer ID · {version.created_by_id}</p>
            )}
          </details>
        )
      })}
      <h3 className="panel-title">Linked clarifications</h3>
      {clarifications.isPending && <p role="status">Loading clarifications…</p>}
      {clarifications.isError && <p role="alert">{clarifications.error.message}</p>}
      {clarifications.data?.length === 0 && <p className="note">No linked questions.</p>}
      {clarifications.data?.length > 0 && (
        <ul className="requirement-questions">
          {clarifications.data.map((question) => (
            <li key={question.id}>
              <p className="workspace-text">{question.question}</p>
              <StatusLabel variant={question.status === 'resolved' ? 'approved' : 'draft'}>
                {question.status === 'resolved' ? 'Resolved' : 'Open'}
              </StatusLabel>
              {question.blocking && question.status === 'open' && (
                <>
                  {' '}
                  <StatusLabel variant="danger">Blocking</StatusLabel>
                </>
              )}
              {question.answer && <p className="workspace-text">{question.answer}</p>}
            </li>
          ))}
        </ul>
      )}
      <Link to={`../clarifications?requirement_id=${requirement.id}`}>
        View linked clarifications
      </Link>
    </section>
  )
}
