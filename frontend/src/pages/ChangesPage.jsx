import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom'

import { api } from '../api/client.js'
import ChangeImpactReport from '../components/ChangeImpactReport.jsx'
import ChangeProposalEditor from '../components/ChangeProposalEditor.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import FormField from '../components/FormField.jsx'
import PageHeader from '../components/PageHeader.jsx'
import PrototypeIssueSource from '../components/PrototypeIssueSource.jsx'
import StatusLabel from '../components/StatusLabel.jsx'
import { changeCode, changeStatus } from '../lib/changes.js'

export default function ChangesPage({ impact = false }) {
  const { projectId } = useParams()
  const project = useOutletContext()
  const navigate = useNavigate()
  const [selection, setSelection] = useSearchParams()
  const [manualEditor, setEditing] = useState(null)
  const [decisionNote, setDecisionNote] = useState('')
  const [confirm, setConfirm] = useState(null)
  const queryClient = useQueryClient()
  const root = `/projects/${projectId}`
  const path = `${root}/changes`
  const canEdit = ['editor', 'approver', 'owner'].includes(project?.role)
  const canApprove = ['approver', 'owner'].includes(project?.role)
  const issueId = !impact ? selection.get('issue') : null
  const issueQuery = useQuery({
    queryKey: ['prototype-issue', projectId, issueId],
    queryFn: () => api.get(`${root}/prototypes/issues/${issueId}`),
    enabled: Boolean(issueId),
  })
  const issue = issueQuery.data
  const listKey = ['change-requests', projectId]
  const list = useQuery({ queryKey: listKey, queryFn: () => api.get(path) })
  const baselineQuery = useQuery({
    queryKey: ['baselines', projectId],
    queryFn: () => api.get(`${root}/baselines`),
  })
  const selectedId = issueId ? null : (selection.get('change') ?? list.data?.[0]?.id)
  const detail = useQuery({
    queryKey: ['change-request', projectId, selectedId],
    queryFn: () => api.get(`${path}/${selectedId}`),
    enabled: Boolean(selectedId),
  })
  const request = detail.data
  const activeBaseline = baselineQuery.data?.at(-1)
  const source = baselineQuery.data?.find((item) => item.id === request?.source_baseline_id)
  const pin = source ?? activeBaseline
  const revisions = useQuery({
    queryKey: ['architecture-revisions', projectId, pin?.id],
    queryFn: () => api.get(`${root}/architecture/revisions?baseline_id=${pin.id}`),
    enabled: !impact && Boolean(pin?.manifest && pin?.sealed_by_id),
  })
  const activeRevisions = useQuery({
    queryKey: ['architecture-revisions', projectId, activeBaseline?.id],
    queryFn: () => api.get(`${root}/architecture/revisions?baseline_id=${activeBaseline.id}`),
    enabled: !impact && Boolean(activeBaseline?.manifest && activeBaseline?.sealed_by_id),
  })
  const issueCanDraft =
    canEdit &&
    issue &&
    !issue.change_id &&
    activeBaseline?.id === issue.baseline_id &&
    activeRevisions.data?.[0]
  const editing =
    manualEditor ??
    (issueCanDraft
      ? {
          mode: 'new',
          baselineId: activeBaseline.id,
          architecture: activeRevisions.data[0],
          issue,
        }
      : null)
  const pinnedModel = useQuery({
    queryKey: ['architecture-revision', projectId, request?.architecture_revision_id],
    queryFn: () => api.get(`${root}/architecture/revisions/${request.architecture_revision_id}`),
    enabled: !impact && Boolean(request?.architecture_revision_id),
    staleTime: Infinity,
  })
  const history = useQuery({
    queryKey: ['change-impact-runs', projectId, selectedId],
    queryFn: () => api.get(`${path}/${selectedId}/impact-runs`),
    enabled: impact && Boolean(selectedId),
  })
  const impactRuns = history.data ?? []
  const viewedRun = selection.has('run')
    ? impactRuns.find((item) => item.id === selection.get('run'))
    : (request?.current_run ?? impactRuns[0])
  const currentRun = request?.current_run?.id === viewedRun?.id && Boolean(viewedRun)
  const currentBaseline = request?.source_baseline_id === activeBaseline?.id

  function selectRequest(id) {
    setSelection({ change: id })
    setEditing(null)
    setDecisionNote('')
  }

  const save = useMutation({
    mutationFn: ({ method, url, body }) => api[method](url, body),
    onSuccess: async (result, requestOptions) => {
      queryClient.setQueryData(['change-request', projectId, result.id], result)
      setEditing(null)
      setDecisionNote('')
      if (requestOptions.url.endsWith('/analyze')) navigate(`../impact?change=${result.id}`)
      else setSelection({ change: result.id })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: listKey }),
        queryClient.invalidateQueries({ queryKey: ['change-impact-runs', projectId, result.id] }),
        ...(result.prototype_issue
          ? [
              queryClient.invalidateQueries({ queryKey: ['prototype-issues', projectId] }),
              queryClient.invalidateQueries({
                queryKey: ['prototype-issue', projectId, result.prototype_issue.id],
              }),
            ]
          : []),
        ...(result.status === 'applied'
          ? [
              queryClient.invalidateQueries({ queryKey: ['baselines', projectId] }),
              queryClient.invalidateQueries({ queryKey: ['requirements', projectId] }),
              queryClient.invalidateQueries({ queryKey: ['requirement-versions', projectId] }),
              queryClient.invalidateQueries({
                queryKey: ['architecture-revisions', projectId, result.result_baseline_id],
              }),
            ]
          : []),
      ])
    },
    onError: (error) => {
      if (error.status === 409) {
        queryClient.invalidateQueries({ queryKey: ['change-request', projectId, selectedId] })
        queryClient.invalidateQueries({ queryKey: ['baselines', projectId] })
        queryClient.invalidateQueries({ queryKey: ['architecture-revisions', projectId, pin?.id] })
      }
    },
  })

  function openEditor(mode) {
    save.reset()
    const isNew = mode === 'new'
    setEditing({
      mode,
      baselineId: isNew ? activeBaseline.id : pin.id,
      architecture: isNew ? activeRevisions.data[0] : revisions.data[0],
      change: mode === 'edit' ? request : null,
    })
  }

  function saveProposal(proposal) {
    const data = { architecture_revision_id: editing.architecture.id, proposal }
    save.mutate(
      editing.mode === 'new'
        ? {
            method: 'post',
            url: path,
            body: {
              baseline_id: editing.baselineId,
              ...data,
              ...(editing.issue ? { prototype_issue_id: editing.issue.id } : {}),
            },
          }
        : {
            method: 'patch',
            url: `${path}/${editing.change.id}`,
            body: { expected_revision: editing.change.revision, ...data },
          },
    )
  }

  const baselineForEditor = baselineQuery.data?.find((item) => item.id === editing?.baselineId)

  return (
    <div className="section-stack">
      <PageHeader
        title={impact ? 'Impact analysis' : 'Change requests'}
        description={
          impact
            ? 'Review the frozen proposal, trace paths, and coverage gaps before approval.'
            : 'Propose additions, edits, and removals against the current sealed baseline and its reviewed architecture.'
        }
      />
      {list.isPending && <p role="status">Loading change requests…</p>}
      {list.isError && <p role="alert">{list.error.message}</p>}
      {issueId && issueQuery.isPending && <p role="status">Loading the flagged prototype issue…</p>}
      {issueQuery.isError && <p role="alert">{issueQuery.error.message}</p>}
      {issue?.change_id && (
        <p>
          <Link to={`../changes?change=${issue.change_id}`}>
            Open the change request for this issue
          </Link>
        </p>
      )}
      {issue && activeBaseline && !issue.change_id && issue.baseline_id !== activeBaseline.id && (
        <p role="alert">
          This issue was reported against an earlier baseline. Test the current prototype before
          drafting a change for the current scope.
        </p>
      )}
      {list.data?.length > 0 && (
        <section className="panel stack" aria-label="Select a proposal">
          <FormField id="change-selection" label="Change request">
            <select
              className="field-control"
              value={selectedId ?? ''}
              onChange={(event) => selectRequest(event.target.value)}
            >
              {!list.data.some((item) => item.id === selectedId) && (
                <option value="" disabled>
                  Choose a change request
                </option>
              )}
              {list.data.map((item) => (
                <option key={item.id} value={item.id}>
                  {changeCode(item.number)} · {item.description}
                </option>
              ))}
            </select>
          </FormField>
        </section>
      )}
      {!impact && canEdit && !editing && !issueId && (
        <>
          {Boolean(activeRevisions.data?.length) && (
            <div className="form-actions">
              <button
                type="button"
                className="button button--primary"
                disabled={save.isPending}
                onClick={() => openEditor('new')}
              >
                New change request
              </button>
            </div>
          )}
          {activeRevisions.isError && <p role="alert">{activeRevisions.error.message}</p>}
          {activeBaseline && (!activeBaseline.manifest || activeRevisions.data?.length === 0) && (
            <p className="note">
              <Link to={`../architecture?baseline=${activeBaseline.id}`}>
                Review architecture for the current baseline
              </Link>{' '}
              before proposing a change.
            </p>
          )}
          {baselineQuery.isSuccess && !activeBaseline && (
            <p>
              <Link to="../baselines">Seal a baseline</Link> to begin.
            </p>
          )}
        </>
      )}
      {impact && list.data?.length === 0 && (
        <p>
          <Link to="../changes">Create a change request</Link> to analyze its impact.
        </p>
      )}
      {editing && baselineForEditor && (
        <div className="section-stack">
          {editing.issue && (
            <PrototypeIssueSource
              issue={editing.issue}
              scope={baselineForEditor.manifest.requirements}
            />
          )}
          <ChangeProposalEditor
            key={editing.change?.id ?? editing.issue?.id ?? 'new'}
            proposal={editing.change?.proposal}
            initialIssue={editing.issue}
            scope={baselineForEditor.manifest.requirements}
            baselineVersion={baselineForEditor.version}
            architectureNumber={editing.architecture.number}
            saving={save.isPending}
            error={save.error?.message}
            onSave={saveProposal}
            onCancel={() => {
              setEditing(null)
              if (issueId) setSelection({})
            }}
          />
        </div>
      )}
      {selectedId && detail.isPending && <p role="status">Loading proposal…</p>}
      {detail.isError && <p role="alert">{detail.error.message}</p>}
      {save.isError && !editing && (
        <p className="inline-message inline-message--error" role="alert">
          {save.error.message}
        </p>
      )}
      {request && !editing && (
        <>
          {!impact && request.prototype_issue && (
            <PrototypeIssueSource
              issue={request.prototype_issue}
              scope={source?.manifest?.requirements ?? []}
            />
          )}
          <section className="panel stack">
            <h2>
              {changeCode(request.number)} · {request.description}
            </h2>
            <p>
              <StatusLabel variant={changeStatus[request.status][1]}>
                {changeStatus[request.status][0]}
              </StatusLabel>
            </p>
            <p className="note">
              Proposal revision {request.revision}
              {source && ` · B${source.version}`}
              {pinnedModel.data && ` · Architecture revision ${pinnedModel.data.number}`}
            </p>
            {request.stale_reason && (
              <p className="inline-message" role="status">
                {request.stale_reason}
              </p>
            )}
            {request.result_baseline_id && (
              <>
                <p>
                  The approved requirements are sealed. Review the carried-forward trace links
                  and edit the design or screen behavior where the fix calls for it.
                </p>
                <div className="form-actions">
                  <Link to={`../baselines#baseline-${request.result_baseline_id}`}>
                    View sealed baseline
                  </Link>
                  <Link to={`../architecture?baseline=${request.result_baseline_id}`}>
                    Review architecture
                  </Link>
                  <Link to={`../prototype?baseline=${request.result_baseline_id}`}>
                    Open updated prototype
                  </Link>
                  {request.prototype_issue && (
                    <Link
                      className="button button--primary"
                      to={`../prototype?baseline=${request.result_baseline_id}&retest=${request.prototype_issue.id}`}
                    >
                      Retest affected flow
                    </Link>
                  )}
                </div>
              </>
            )}
            {!impact && (
              <>
                <p className="workspace-text">{request.proposal.rationale}</p>
                <ul className="workspace-list">
                  {request.proposal.operations.map((item, index) => (
                    <li key={`${item.operation}-${index}`}>
                      {item.operation === 'remove'
                        ? `Remove ${source?.manifest.requirements.find((entry) => entry.version_id === item.version_id)?.key ?? 'requirement'}`
                        : `${item.operation === 'add' ? 'Add' : 'Edit'} · ${item.text}`}
                    </li>
                  ))}
                </ul>
                <div className="form-actions">
                  {canEdit &&
                    currentBaseline &&
                    revisions.data?.length > 0 &&
                    ['draft', 'analyzed', 'approved'].includes(request.status) && (
                      <button
                        type="button"
                        className="button"
                        disabled={save.isPending}
                        onClick={() => openEditor('edit')}
                      >
                        Edit change draft
                      </button>
                    )}
                  {canEdit && !request.stale_reason && request.status === 'draft' && (
                    <button
                      type="button"
                      className="button button--primary"
                      disabled={save.isPending}
                      onClick={() =>
                        save.mutate({
                          method: 'post',
                          url: `${path}/${request.id}/analyze`,
                          body: { expected_revision: request.revision },
                        })
                      }
                    >
                      Analyze impact
                    </button>
                  )}
                  <Link to={`../impact?change=${request.id}`}>View impact reports</Link>
                </div>
              </>
            )}
            {impact && <Link to={`../changes?change=${request.id}`}>View change proposal</Link>}
          </section>
          {impact && (
            <>
              {history.isPending && <p role="status">Loading impact reports…</p>}
              {history.isError && <p role="alert">{history.error.message}</p>}
              {impactRuns.length > 0 && (
                <section className="panel">
                  <FormField id="impact-revision" label="Impact report revision">
                    <select
                      className="field-control"
                      value={viewedRun?.id ?? ''}
                      onChange={(event) =>
                        setSelection({ change: request.id, run: event.target.value })
                      }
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
                <ChangeImpactReport
                  run={viewedRun}
                  number={request.number}
                  scope={source?.manifest?.requirements ?? []}
                />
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
              {canApprove &&
                currentRun &&
                request.status === 'approved' &&
                !request.stale_reason && (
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
            </>
          )}
        </>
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
    </div>
  )
}
