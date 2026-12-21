import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'

import { api } from '../api/client.js'
import ConfirmDialog from './ConfirmDialog.jsx'
import FormField from './FormField.jsx'
import StatusLabel from './StatusLabel.jsx'

function blockerLink(blocker, planId) {
  switch (blocker.kind) {
    case 'baseline':
      return '../baselines'
    case 'architecture':
      return `../architecture?baseline=${blocker.baseline_id}`
    case 'audit':
      return '../audit'
    case 'clarification':
      return '../clarifications'
    case 'change':
      return `../impact?change=${blocker.target_id}`
    case 'issue':
      return `../prototype?baseline=${blocker.baseline_id}&revision=${blocker.architecture_revision_id}&issue=${blocker.target_id}`
    case 'task':
      return `?plan=${planId}&task=${blocker.target_id}`
    default:
      return null
  }
}

export default function ReleaseReadiness({
  readiness,
  projectId,
  source,
  isLatestPlan,
  canSignOff,
  resetFilter,
  canGenerate,
  onRefresh,
}) {
  const { blockers, approved_tasks: approved, total_tasks: total, plan_id: planId } = readiness
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const path = `/projects/${projectId}/releases`
  const records = useQuery({
    queryKey: ['releases', projectId],
    queryFn: ({ signal }) => api.get(path, { signal }),
  })
  const signed = records.data?.find((record) => record.plan_id === planId)
  const [pendingPlan, setPendingPlan] = useState(null)
  const [summary, setSummary] = useState('')
  const save = useMutation({
    mutationFn: () => api.post(path, { expected_plan_id: pendingPlan, summary: summary.trim() }),
    onSuccess: (record) => {
      queryClient.setQueryData(['release', projectId, record.id], record)
      queryClient.setQueryData(
        ['releases', projectId],
        /** @param {ApiModels['ReleaseSummary'][]} current */ (current = []) => [
          record,
          ...current.filter(({ id }) => id !== record.id),
        ],
      )
      setPendingPlan(null)
      void queryClient.invalidateQueries({ queryKey: ['project', projectId] })
      void queryClient.invalidateQueries({ queryKey: ['projects'] })
      void queryClient.invalidateQueries({ queryKey: ['releases', projectId] })
      navigate(`../releases?release=${record.id}`)
    },
    onError: (error) => {
      if (error.status === 409) {
        void onRefresh()
        void records.refetch()
      }
    },
  })
  const currentReady = Boolean(planId) && blockers.length === 0
  const canConfirm = currentReady && pendingPlan === planId && !signed && isLatestPlan
  return (
    <section className="panel stack" aria-labelledby="release-readiness-heading">
      <h2 id="release-readiness-heading">Release readiness</h2>
      <p>
        <StatusLabel variant={!signed && blockers.length ? 'suspect' : 'approved'}>
          {signed
            ? `Released as R${signed.number}`
            : blockers.length
              ? 'Blocked'
              : 'Ready in Tenor'}
        </StatusLabel>
        {planId && ` · ${approved} of ${total} tasks approved on the latest plan`}
      </p>
      {blockers.length ? (
        <details open={blockers.length <= 8}>
          <summary>
            {blockers.length} {blockers.length === 1 ? 'blocker' : 'blockers'}
            {signed && ' found after release'}
          </summary>
          <ul className="workspace-list">
            {blockers.map((blocker, index) => {
              const to = blockerLink(blocker, planId)
              return (
                <li key={blocker.target_id ?? `${blocker.kind}-${index}`}>
                  {to ? (
                    <Link to={to} onClick={blocker.kind === 'task' ? resetFilter : undefined}>
                      {blocker.message}
                    </Link>
                  ) : blocker.kind === 'plan' && canGenerate ? (
                    <a href="#plan-sources-heading">{blocker.message}</a>
                  ) : (
                    blocker.message
                  )}
                </li>
              )
            })}
          </ul>
        </details>
      ) : (
        <p className="note">
          All work is approved and there are no open release blockers tracked in Tenor.
        </p>
      )}
      {records.isError && (
        <p role="alert">
          {records.error.message}{' '}
          <button type="button" className="button" onClick={() => records.refetch()}>
            Reload release status
          </button>
        </p>
      )}
      <div className="form-actions">
        {signed ? (
          <Link className="button" to={`../releases?release=${signed.id}`}>
            View release record
          </Link>
        ) : (
          records.isSuccess &&
          canSignOff &&
          currentReady &&
          (isLatestPlan ? (
            <button
              className="button button--primary"
              type="button"
              onClick={() => {
                save.reset()
                setSummary('')
                setPendingPlan(planId)
              }}
            >
              Sign off release
            </button>
          ) : (
            <Link to={`?plan=${planId}`}>Open the current plan to sign off</Link>
          ))
        )}
      </div>
      <ConfirmDialog
        open={pendingPlan !== null}
        title="Sign off this release?"
        message={`Your approval and the verification evidence for baseline B${source?.baseline_version ?? ''} will be saved in the release record.`}
        confirmLabel={save.isPending ? 'Recording release…' : 'Sign off and mark released'}
        confirmDisabled={!canConfirm || !summary.trim() || save.isPending}
        onConfirm={() => save.mutate()}
        onCancel={() => {
          if (!save.isPending) setPendingPlan(null)
        }}
      >
        <FormField id="release-summary" label="What shipped">
          <textarea
            className="field-control"
            value={summary}
            maxLength={4000}
            rows={4}
            required
            onChange={(event) => setSummary(event.target.value)}
          />
        </FormField>
        {save.isError && (
          <p className="field-error" role="alert">
            {save.error.message}
          </p>
        )}
      </ConfirmDialog>
    </section>
  )
}
