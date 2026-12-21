import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'

import { api } from '../api/client.js'
import FormField from './FormField.jsx'

function ReviewError({ mutation, onReload }) {
  if (!mutation.isError) return null
  return (
    <div>
      <p className="field-error" role="alert">
        {mutation.error.message}
      </p>
      {mutation.error.status === 409 && (
        <button type="button" className="button" onClick={onReload}>
          Reload task
        </button>
      )}
    </div>
  )
}

export default function WorkTaskReview({
  task,
  requirements,
  canSubmit,
  canReview,
  dirty,
  path,
  onSaved,
  onReload,
}) {
  const [evidence, setEvidence] = useState('')
  const [note, setNote] = useState('')
  const [checked, setChecked] = useState([])
  const [verified, setVerified] = useState(false)
  const latest = task.latest_review
  const submit = useMutation({
    mutationFn: () =>
      api.post(`${path}/submit`, {
        expected_revision: task.revision,
        evidence: evidence.trim(),
      }),
    onSuccess: onSaved,
  })
  const review = useMutation({
    /** @param {ApiModels['ReviewTask']['decision']} decision */
    mutationFn: (decision) =>
      api.post(`${path}/review`, {
        expected_revision: task.revision,
        decision,
        checked_version_ids: checked,
        verified_result: verified,
        note: note.trim() || null,
      }),
    onSuccess: onSaved,
  })
  const canApprove = requirements.length ? checked.length === requirements.length : verified
  return (
    <>
      {latest && (
        <div className="stack">
          <div>
            <h4>Completion evidence</h4>
            <p className="workspace-text">
              {latest.evidence ?? 'This task was marked done before review was introduced.'}
            </p>
          </div>
          {latest.decision && (
            <div>
              <h4>{latest.decision === 'approved' ? 'Accepted' : 'Reviewer feedback'}</h4>
              {latest.review_note && <p className="workspace-text">{latest.review_note}</p>}
              <p className="note">
                {requirements.length
                  ? `${latest.checked_version_ids.length} of ${requirements.length} acceptance criteria verified.`
                  : latest.verified_result
                    ? 'Task result verified.'
                    : 'Task result needs verification.'}
              </p>
            </div>
          )}
        </div>
      )}
      {canSubmit && (
        <details>
          <summary>Submit completed work</summary>
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault()
              if (!dirty && evidence.trim() && !submit.isPending) submit.mutate()
            }}
          >
            <FormField
              id={`evidence-${task.id}`}
              label="Completion evidence"
              hint="Describe what you delivered and how the reviewer can verify it. Include relevant test results or links."
            >
              <textarea
                className="field-control"
                required
                maxLength={4000}
                rows={3}
                value={evidence}
                onChange={(event) => setEvidence(event.target.value)}
              />
            </FormField>
            {dirty && <p className="note">Save task edits before submitting.</p>}
            <ReviewError mutation={submit} onReload={onReload} />
            <div className="form-actions">
              <button
                className="button button--primary"
                type="submit"
                disabled={dirty || !evidence.trim() || submit.isPending}
              >
                {submit.isPending ? 'Submitting…' : 'Submit for review'}
              </button>
            </div>
          </form>
        </details>
      )}
      {canReview && (
        <details>
          <summary>Review submission</summary>
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault()
              const decision =
                event.nativeEvent instanceof SubmitEvent &&
                event.nativeEvent.submitter?.getAttribute('value')
              if (review.isPending) return
              if (decision === 'approved' && canApprove) review.mutate(decision)
              if (decision === 'changes_requested' && note.trim()) review.mutate(decision)
            }}
          >
            <fieldset className="stack">
              <legend>Acceptance verification</legend>
              {requirements.length ? (
                requirements.map((requirement) => (
                  <label key={requirement.version_id}>
                    <input
                      type="checkbox"
                      checked={checked.includes(requirement.version_id)}
                      onChange={(event) => {
                        const verified = event.target.checked
                        setChecked((ids) =>
                          verified
                            ? [...ids, requirement.version_id]
                            : ids.filter((id) => id !== requirement.version_id),
                        )
                      }}
                    />{' '}
                    <strong>
                      {requirement.key} v{requirement.version_number}
                    </strong>{' '}
                    {requirement.acceptance_criterion}
                  </label>
                ))
              ) : (
                <label>
                  <input
                    type="checkbox"
                    checked={verified}
                    onChange={(event) => setVerified(event.target.checked)}
                  />{' '}
                  I verified the task result against its scope.
                </label>
              )}
            </fieldset>
            <FormField
              id={`note-${task.id}`}
              label="Review note"
              hint="Required when requesting changes."
            >
              <textarea
                className="field-control"
                maxLength={4000}
                rows={3}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </FormField>
            <ReviewError mutation={review} onReload={onReload} />
            <div className="form-actions">
              <button
                className="button button--primary"
                type="submit"
                value="approved"
                disabled={!canApprove || review.isPending}
              >
                Approve task
              </button>
              <button
                className="button"
                type="submit"
                value="changes_requested"
                disabled={!note.trim() || review.isPending}
              >
                Request changes
              </button>
            </div>
          </form>
        </details>
      )}
    </>
  )
}
