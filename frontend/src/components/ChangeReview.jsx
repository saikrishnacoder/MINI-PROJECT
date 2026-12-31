import ChangeDecisionSummary from './ChangeDecisionSummary.jsx'
import { trackPilotStep } from '../lib/pilotAnalytics.js'
import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api/client.js'
import { changeImpactSummary } from '../lib/changes.js'
import ChangeImpactReport from './ChangeImpactReport.jsx'
import ConfirmDialog from './ConfirmDialog.jsx'
import FormField from './FormField.jsx'

export function ChangeReview({
  projectId,
  path,
  request,
  canApprove,
  testedScope,
  save,
  projectTitle,
  appliedVersion,
}) {
  const [selection, setSelection] = useSearchParams()
  const [decisionNote, setDecisionNote] = useState('')
  const [confirm, setConfirm] = useState(null)
  const history = useQuery({
    queryKey: ['change-impact-runs', projectId, request.id],
    queryFn: ({ signal }) => api.get(`${path}/${request.id}/impact-runs`, { signal }),
    staleTime: 0,
  })
  const impactRuns = history.data ?? []
  const viewedRun = selection.has('run')
    ? impactRuns.find((item) => item.id === selection.get('run'))
    : (request?.current_run ?? impactRuns[0])
  const currentRun = request?.current_run?.id === viewedRun?.id && Boolean(viewedRun)
  const hasReport = Boolean(viewedRun)
  useEffect(() => {
    if (hasReport) trackPilotStep('pilot_first_impact_opened', projectId)
  }, [hasReport, projectId])
  return (
    <>
      <p className="visually-hidden" role="status" aria-atomic="true">
        {viewedRun
          ? `Proposal revision ${viewedRun.snapshot.proposal_revision}. ${changeImpactSummary(viewedRun.snapshot.impacts)}`
          : ''}
      </p>
      {viewedRun?.decision && (
        <ChangeDecisionSummary
          key={viewedRun.id}
          run={viewedRun}
          number={request.number}
          projectId={projectId}
          projectTitle={projectTitle}
          appliedVersion={currentRun ? appliedVersion : undefined}
        />
      )}
      {history.isPending && <p role="status">Loading impact reports…</p>}
      {history.isError && <p role="alert">{history.error.message}</p>}
      {impactRuns.length > 0 && (
        <section className="panel">
          <FormField id="impact-revision" label="Impact report revision">
            <select
              className="field-control"
              value={viewedRun?.id ?? ''}
              onChange={(event) => setSelection({ change: request.id, run: event.target.value })}
            >
              {!viewedRun && (
                <option value="" disabled>
                  Choose an impact report
                </option>
              )}
              {impactRuns.map((run) => (
                <option value={run.id} key={run.id}>
                  Proposal revision {run.snapshot.proposal_revision}
                </option>
              ))}
            </select>
          </FormField>
        </section>
      )}
      {!viewedRun && history.isSuccess && (
        <p className="note">Analyze the proposal from Change requests.</p>
      )}
      {viewedRun && (
        <ChangeImpactReport run={viewedRun} number={request.number} scope={testedScope} />
      )}
      {canApprove && currentRun && request.status === 'analyzed' && (
        <section className="panel stack">
          <FormField id="decision-note" label="Decision note" optional>
            <textarea
              className="field-control"
              value={decisionNote}
              maxLength={4000}
              onChange={(event) => setDecisionNote(event.target.value)}
            />
          </FormField>
          <div className="form-actions">
            <button
              type="button"
              className="button button--primary"
              disabled={save.isPending || Boolean(request.stale_reason)}
              onClick={() =>
                setConfirm({ action: 'approved', hash: viewedRun.hash, id: request.id })
              }
            >
              Approve analyzed change
            </button>
            <button
              type="button"
              className="button button--danger"
              disabled={save.isPending}
              onClick={() =>
                setConfirm({ action: 'rejected', hash: viewedRun.hash, id: request.id })
              }
            >
              Reject change
            </button>
          </div>
        </section>
      )}
      {canApprove && currentRun && request.status === 'approved' && !request.stale_reason && (
        <div className="form-actions">
          <button
            type="button"
            className="button button--primary"
            disabled={save.isPending}
            onClick={() =>
              setConfirm({
                action: 'apply',
                hash: viewedRun.hash,
                id: request.id,
                version: viewedRun.snapshot.baseline_version + 1,
              })
            }
          >
            Apply change and seal B{viewedRun.snapshot.baseline_version + 1}
          </button>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirm)}
        title={
          confirm?.action === 'apply'
            ? `Seal baseline B${confirm.version}?`
            : confirm?.action === 'rejected'
              ? 'Reject this change?'
              : 'Approve this change?'
        }
        message={
          confirm?.action === 'apply'
            ? 'Seal the approved requirements and carry the architecture and editable prototype forward with updated trace links.'
            : 'Record your decision against the exact proposal and impact report shown here.'
        }
        confirmLabel={
          confirm?.action === 'apply'
            ? `Seal B${confirm.version}`
            : confirm?.action === 'rejected'
              ? 'Reject proposal'
              : 'Approve proposal'
        }
        danger={confirm?.action === 'rejected'}
        confirmDisabled={save.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          const apply = confirm.action === 'apply'
          save.mutate({
            method: 'post',
            url: `${path}/${confirm.id}/${apply ? 'apply' : 'review'}`,
            body: {
              expected_hash: confirm.hash,
              ...(apply ? {} : { decision: confirm.action, note: decisionNote.trim() || null }),
            },
          })
          setConfirm(null)
        }}
      />
    </>
  )
}
