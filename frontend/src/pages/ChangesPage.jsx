import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom'

import { api } from '../api/client.js'
import ChangeImpactReport from '../components/ChangeImpactReport.jsx'
import ChangeDiscussion from '../components/ChangeDiscussion.jsx'
import ChangeDecisionSummary from '../components/ChangeDecisionSummary.jsx'
import ChangeProposalEditor from '../components/ChangeProposalEditor.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import CursorPagination from '../components/CursorPagination.jsx'
import FormField from '../components/FormField.jsx'
import PageHeader from '../components/PageHeader.jsx'
import PrototypeIssueSource from '../components/PrototypeIssueSource.jsx'
import StatusLabel from '../components/StatusLabel.jsx'
import { changeCode, changeStatus } from '../lib/changes.js'
import { trackPilotStep } from '../lib/pilotAnalytics.js'
import { prototypeRetestSearch } from '../lib/prototypeIssues.js'

export default function ChangesPage({ impact = false }) {
  const { projectId } = useParams()
  const project = useOutletContext()
  const navigate = useNavigate()
  const [selection, setSelection] = useSearchParams()
  const [manualEditor, setEditing] = useState(null)
  const [decisionNote, setDecisionNote] = useState('')
  const [recommendation, setRecommendation] = useState('')
  const [confirm, setConfirm] = useState(null)
  const [cursors, setCursors] = useState([null])
  const queryClient = useQueryClient()
  const root = `/projects/${projectId}`
  const path = `${root}/changes`
  const canEdit = ['editor', 'developer', 'owner'].includes(project?.role)
  const canApprove = ['approver', 'owner'].includes(project?.role)
  const issueId = !impact ? selection.get('issue') : null
  const startNew = !impact && !issueId && selection.get('new') === '1'
  const issueQuery = useQuery({
    queryKey: ['prototype-issue', projectId, issueId],
    queryFn: () => api.get(`${root}/prototypes/issues/${issueId}`),
    enabled: Boolean(issueId),
  })
  const issue = issueQuery.data
  const listKey = ['change-requests', projectId]
  const cursor = cursors.at(-1)
  const list = useQuery({
    queryKey: [...listKey, cursor],
    queryFn: () => api.get(`${path}/page${cursor ? `?after=${encodeURIComponent(cursor)}` : ''}`),
    placeholderData: (previous) => previous,
    staleTime: 0,
  })
  const items = list.data?.items ?? []
  const baselineQuery = useQuery({
    queryKey: ['baselines', projectId],
    queryFn: () => api.get(`${root}/baselines`),
    staleTime: 0,
  })
  const selectedId = issueId || startNew ? null : (selection.get('change') ?? items[0]?.id)
  const detail = useQuery({
    queryKey: ['change-request', projectId, selectedId],
    queryFn: () => api.get(`${path}/${selectedId}`),
    enabled: Boolean(selectedId),
    staleTime: 0,
  })
  const request = detail.data
  const feedback = request?.prototype_issue
  const retestSearch = feedback?.result_baseline_id ? prototypeRetestSearch(feedback) : ''
  const feedbackResolved = feedback?.latest_retest?.outcome === 'passed'
  const activeBaseline = baselineQuery.data?.at(-1)
  const source = baselineQuery.data?.find((item) => item.id === request?.source_baseline_id)
  const appliedBaseline = baselineQuery.data?.find(
    (item) => item.id === request?.result_baseline_id,
  )
  const feedbackBaseline = (issue ?? request?.prototype_issue)?.baseline_id
  const testedScope =
    baselineQuery.data?.find((item) => item.id === feedbackBaseline)?.manifest?.requirements ?? []
  const testedRequirementIds = new Set(
    testedScope
      .filter(({ version_id }) => issue?.requirement_version_ids.includes(version_id))
      .map(({ requirement_id }) => requirement_id),
  )
  const currentFeedbackVersions = activeBaseline?.manifest?.requirements
    .filter(({ requirement_id }) => testedRequirementIds.has(requirement_id))
    .map(({ version_id }) => version_id)
  const pin = source ?? activeBaseline
  const revisions = useQuery({
    queryKey: ['architecture-revisions', projectId, pin?.id],
    queryFn: () => api.get(`${root}/architecture/revisions?baseline_id=${pin.id}`),
    enabled: !impact && Boolean(pin?.manifest && pin?.sealed_by_id),
    staleTime: 0,
  })
  const activeRevisions = useQuery({
    queryKey: ['architecture-revisions', projectId, activeBaseline?.id],
    queryFn: () => api.get(`${root}/architecture/revisions?baseline_id=${activeBaseline.id}`),
    enabled: !impact && Boolean(activeBaseline?.manifest && activeBaseline?.sealed_by_id),
    staleTime: 0,
  })
  const issueCanDraft =
    canEdit &&
    issue &&
    !issue.change_id &&
    (activeBaseline?.id === issue.baseline_id || issue.guest_feedback) &&
    activeRevisions.data?.[0]
  const activeRevision = activeRevisions.data?.[0]
  const activeBaselineId = activeBaseline?.id
  useEffect(() => {
    if (
      !startNew ||
      !canEdit ||
      !activeBaselineId ||
      !activeRevision ||
      activeRevisions.isFetching
    ) {
      return
    }
    setEditing({ mode: 'new', baselineId: activeBaselineId, architecture: activeRevision })
    setSelection({}, { replace: true })
  }, [
    startNew,
    canEdit,
    activeBaselineId,
    activeRevision,
    activeRevisions.isFetching,
    setSelection,
  ])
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
  const proposedVersionIds = new Set(
    request?.proposal.operations.flatMap((item) =>
      item.operation === 'add' ? item.related_version_ids : [item.version_id],
    ),
  )
  const directlyLinked = pinnedModel.data
    ? [...pinnedModel.data.model.nodes, ...pinnedModel.data.model.tests].filter((item) =>
        item.requirement_version_ids.some((id) => proposedVersionIds.has(id)),
      )
    : []
  const history = useQuery({
    queryKey: ['change-impact-runs', projectId, selectedId],
    queryFn: () => api.get(`${path}/${selectedId}/impact-runs`),
    enabled: impact && Boolean(selectedId),
    staleTime: 0,
  })
  const impactRuns = history.data ?? []
  const viewedRun = selection.has('run')
    ? impactRuns.find((item) => item.id === selection.get('run'))
    : (request?.current_run ?? impactRuns[0])
  const currentRun = request?.current_run?.id === viewedRun?.id && Boolean(viewedRun)
  const currentBaseline = request?.source_baseline_id === activeBaseline?.id
  const hasImpactReport = Boolean(impact && request && viewedRun)

  useEffect(() => {
    if (hasImpactReport) trackPilotStep('pilot_first_impact_opened', projectId)
  }, [hasImpactReport, projectId])

  function selectRequest(id) {
    setSelection(id ? { change: id } : {})
    setEditing(null)
    setDecisionNote('')
    setRecommendation('')
  }

  const save = useMutation({
    mutationFn: ({ method, url, body }) => api[method](url, body),
    onSuccess: async (result, requestOptions) => {
      if (requestOptions.url.endsWith('/review')) {
        trackPilotStep('pilot_first_impact_reviewed', projectId)
      }
      queryClient.setQueryData(['change-request', projectId, result.id], result)
      setEditing(null)
      setDecisionNote('')
      if (requestOptions.url.endsWith('/analyze')) navigate(`../impact?change=${result.id}`)
      else setSelection({ change: result.id })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: listKey }),
        queryClient.invalidateQueries({ queryKey: ['project', projectId] }),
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
        <p className="note">
          {issue.guest_feedback
            ? 'The feedback keeps the original screen. Impact uses the current approved versions of its linked requirements.'
            : 'This issue was reported against an earlier baseline. Test the current prototype before drafting a change for the current scope.'}
        </p>
      )}
      {issue && !issue.change_id && activeBaseline && activeRevisions.data?.length === 0 && (
        <p>
          <Link to={`../architecture?baseline=${activeBaseline.id}`}>
            Review architecture for the current baseline
          </Link>{' '}
          to draft this change.
        </p>
      )}
      {(items.length > 0 || cursors.length > 1) && (
        <section className="panel stack" aria-label="Select a proposal">
          {items.length > 0 && (
            <FormField id="change-selection" label="Change request">
              <select
                className="field-control"
                value={selectedId ?? ''}
                onChange={(event) => selectRequest(event.target.value)}
              >
                {!items.some((item) => item.id === selectedId) && (
                  <option value={selectedId ?? ''} disabled>
                    {request
                      ? `${changeCode(request.number)} · ${request.description}`
                      : selectedId
                        ? 'Selected change request'
                        : 'Choose a change request'}
                  </option>
                )}
                {items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {changeCode(item.number)} · {item.description}
                  </option>
                ))}
              </select>
            </FormField>
          )}
          {!issueId && (
            <CursorPagination
              label="Change request pages"
              page={cursors.length}
              nextCursor={list.data?.next_cursor}
              busy={list.isPlaceholderData}
              onPrevious={() => {
                setCursors((current) => current.slice(0, -1))
                selectRequest(null)
              }}
              onNext={(next) => {
                setCursors((current) => [...current, next])
                selectRequest(null)
              }}
            />
          )}
        </section>
      )}
      {!impact && !editing && !issueId && (
        <>
          {activeRevision && !startNew && (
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
          {activeBaseline &&
            (!activeBaseline.manifest ||
              (!activeRevisions.isFetching && activeRevisions.data?.length === 0)) && (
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
      {impact && list.isSuccess && items.length === 0 && cursors.length === 1 && (
        <p>
          <Link to="../changes">Create a change request</Link> to analyze its impact.
        </p>
      )}
      {editing && baselineForEditor && (
        <div className="section-stack">
          {editing.issue && <PrototypeIssueSource issue={editing.issue} scope={testedScope} />}
          <ChangeProposalEditor
            key={editing.change?.id ?? editing.issue?.id ?? 'new'}
            proposal={editing.change?.proposal}
            initialIssue={editing.issue}
            relatedIssueVersionIds={currentFeedbackVersions}
            scope={baselineForEditor.manifest.requirements}
            baselineVersion={baselineForEditor.version}
            architectureNumber={editing.architecture.number}
            saving={save.isPending}
            error={save.error?.message}
            onSave={saveProposal}
            onCancel={() => {
              setEditing(null)
              if (issueId || startNew) setSelection({})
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
            <PrototypeIssueSource issue={request.prototype_issue} scope={testedScope} />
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
                  The approved requirements are sealed
                  {appliedBaseline ? ` in B${appliedBaseline.version}` : ''}, with the architecture
                  and prototype carried forward. Review the design and save any changes the fix
                  needs before retesting.
                </p>
                {feedback && (
                  <p role="status">
                    {feedback.guest_feedback ? 'Guest feedback' : 'Prototype issue'}{' '}
                    {feedbackResolved
                      ? 'resolved after a passing retest.'
                      : 'open until the fix passes a retest.'}
                  </p>
                )}
                <div className="form-actions">
                  <Link to={`../baselines#baseline-${request.result_baseline_id}`}>
                    View sealed baseline
                  </Link>
                  <Link
                    to={`../architecture${retestSearch || `?baseline=${request.result_baseline_id}`}`}
                  >
                    Review architecture
                  </Link>
                  <Link to={`../prototype?baseline=${request.result_baseline_id}`}>
                    Open updated prototype
                  </Link>
                  {retestSearch && (
                    <Link className="button button--primary" to={`../prototype${retestSearch}`}>
                      {feedbackResolved ? 'View retest result' : 'Retest affected flow'}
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
                {directlyLinked.length > 0 && (
                  <section aria-label="Directly linked components and tests">
                    <h3>Directly linked components and tests</h3>
                    <ul className="workspace-list">
                      {directlyLinked.map((item) => (
                        <li key={item.id}>{item.name}</li>
                      ))}
                    </ul>
                  </section>
                )}
                {canEdit && !request.stale_reason && request.status === 'draft' && (
                  <FormField id="change-recommendation" label="Analysis recommendation" optional>
                    <textarea
                      className="field-control"
                      rows={3}
                      maxLength={4000}
                      value={recommendation}
                      onChange={(event) => setRecommendation(event.target.value)}
                    />
                  </FormField>
                )}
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
                          body: {
                            expected_revision: request.revision,
                            recommendation: recommendation.trim() || null,
                          },
                        })
                      }
                    >
                      Analyze impact
                    </button>
                  )}
                  <Link to={`../impact?change=${request.id}`}>
                    {canApprove && request.status === 'approved'
                      ? 'Review approved impact and apply'
                      : 'View impact reports'}
                  </Link>
                </div>
              </>
            )}
            {impact && <Link to={`../changes?change=${request.id}`}>View change proposal</Link>}
          </section>
          {impact && (
            <>
              {viewedRun?.decision && (
                <ChangeDecisionSummary
                  key={viewedRun.id}
                  run={viewedRun}
                  number={request.number}
                  projectId={projectId}
                  projectTitle={project.title}
                  appliedVersion={currentRun ? appliedBaseline?.version : undefined}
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
      {request && !editing && (
        <ChangeDiscussion key={request.id} path={`${path}/${request.id}/comments`} />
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
    </div>
  )
}
