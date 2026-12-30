import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useDraftSwitch } from '../hooks/useDraftSwitch.jsx'
import useProject from '../hooks/useProject.js'
import { api } from '../api/client.js'
import ChangeDiscussion from '../components/ChangeDiscussion.jsx'
import ChangeProposalEditor from '../components/ChangeProposalEditor.jsx'
import CursorPagination from '../components/CursorPagination.jsx'
import FormField from '../components/FormField.jsx'
import PageHeader from '../components/PageHeader.jsx'
import PrototypeIssueSource from '../components/PrototypeIssueSource.jsx'
import StatusLabel from '../components/StatusLabel.jsx'
import { changeCode, changeImpactSummary, changeStatus } from '../lib/changes.js'
import { ChangeReview } from '../components/ChangeReview.jsx'
import { AppliedChange } from '../components/AppliedChange.jsx'
import { trackPilotStep } from '../lib/pilotAnalytics.js'

export default function ChangesPage({ impact = false }) {
  const { projectId } = useParams()
  const project = useProject()
  const draftSwitch = useDraftSwitch()
  const navigate = useNavigate()
  const [selection, setSearch] = useSearchParams()
  const setSelection = (params) => setSearch(params, { state: { editorChecked: true } })
  const [manualEditor, setEditing] = useState(null)
  const [recommendation, setRecommendation] = useState('')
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
    queryFn: ({ signal }) => api.get(`${root}/prototypes/issues/${issueId}`, { signal }),
    enabled: Boolean(issueId),
  })
  const issue = issueQuery.data
  const listKey = ['change-requests', projectId]
  const cursor = cursors.at(-1)
  const list = useQuery({
    queryKey: [...listKey, cursor],
    queryFn: ({ signal }) =>
      api.get(`${path}/page${cursor ? `?after=${encodeURIComponent(cursor)}` : ''}`, { signal }),
    placeholderData: (previous) => previous,
    staleTime: 0,
  })
  const items = list.data?.items ?? []
  const baselineQuery = useQuery({
    queryKey: ['baselines', projectId],
    queryFn: ({ signal }) => api.get(`${root}/baselines`, { signal }),
    staleTime: 0,
  })
  const selectedId = issueId || startNew ? null : (selection.get('change') ?? items[0]?.id)
  const detail = useQuery({
    queryKey: ['change-request', projectId, selectedId],
    queryFn: ({ signal }) => api.get(`${path}/${selectedId}`, { signal }),
    enabled: Boolean(selectedId),
    staleTime: 0,
  })
  const request = detail.data
  const clientReview =
    impact &&
    project?.role === 'approver' &&
    request?.status === 'analyzed' &&
    request.current_run &&
    (!selection.has('run') || selection.get('run') === request.current_run.id) &&
    !request.stale_reason
  const feedback = request?.prototype_issue
  const activeBaseline = baselineQuery.data?.at(-1)
  const source = baselineQuery.data?.find((item) => item.id === request?.source_baseline_id)
  const appliedBaseline = baselineQuery.data?.find(
    (item) => item.id === request?.result_baseline_id,
  )
  const report = issue ?? feedback
  const feedbackBaseline = report?.baseline_id
  const testedScope =
    baselineQuery.data?.find((item) => item.id === feedbackBaseline)?.manifest?.requirements ?? []
  const testedRequirementIds = new Set(
    testedScope
      .filter(({ version_id }) => report?.requirement_version_ids.includes(version_id))
      .map(({ requirement_id }) => requirement_id),
  )
  const currentFeedbackVersions = activeBaseline?.manifest?.requirements
    .filter(({ requirement_id }) => testedRequirementIds.has(requirement_id))
    .map(({ version_id }) => version_id)
  const pin = source ?? activeBaseline
  const revisions = useQuery({
    queryKey: ['architecture-revisions', projectId, pin?.id],
    queryFn: ({ signal }) =>
      api.get(`${root}/architecture/revisions?baseline_id=${pin.id}`, { signal }),
    enabled: !impact && Boolean(pin?.manifest && pin?.sealed_by_id),
    staleTime: 0,
  })
  const activeRevisions = useQuery({
    queryKey: ['architecture-revisions', projectId, activeBaseline?.id],
    queryFn: ({ signal }) =>
      api.get(`${root}/architecture/revisions?baseline_id=${activeBaseline.id}`, { signal }),
    enabled: !impact && Boolean(activeBaseline?.manifest && activeBaseline?.sealed_by_id),
    staleTime: 0,
  })
  const issueCanDraft = canEdit && issue && !issue.change_id && activeRevisions.data?.[0]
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
    setSearch({}, { replace: true, state: { editorChecked: true } })
  }, [startNew, canEdit, activeBaselineId, activeRevision, activeRevisions.isFetching, setSearch])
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
    queryFn: ({ signal }) =>
      api.get(`${root}/architecture/revisions/${request.architecture_revision_id}`, { signal }),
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
  const currentBaseline = request?.source_baseline_id === activeBaseline?.id
  function selectRequest(id) {
    setSelection(id ? { change: id } : {})
    setEditing(null)
    setRecommendation('')
  }

  const changeId = selection.get('change')
  useEffect(() => {
    setEditing(null)
    setRecommendation('')
  }, [changeId, issueId])

  const save = useMutation({
    onMutate: () => draftSwitch.isCurrent,
    /** @param {{method: 'post'|'patch', url: string, body: object}} input */
    mutationFn: ({ method, url, body }) => api[method](url, body),
    onSuccess: async (result, requestOptions, isCurrent) => {
      if (requestOptions.url.endsWith('/review')) {
        trackPilotStep('pilot_first_impact_reviewed', projectId)
      }
      queryClient.setQueryData(['change-request', projectId, result.id], result)
      if (isCurrent()) {
        setEditing(null)
        if (requestOptions.url.endsWith('/analyze')) navigate(`../impact?change=${result.id}`)
        else setSelection({ change: result.id })
      }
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
    const useCurrent = mode !== 'edit'
    setEditing({
      mode,
      baselineId: useCurrent ? activeBaseline.id : pin.id,
      architecture: useCurrent ? activeRevisions.data[0] : revisions.data[0],
      change: mode === 'new' ? null : request,
      issue: mode === 'redraft' ? feedback : null,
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
            body: {
              expected_revision: editing.change.revision,
              ...(editing.mode === 'redraft' ? { redraft_baseline_id: editing.baselineId } : {}),
              ...data,
            },
          },
    )
  }

  const baselineForEditor = baselineQuery.data?.find((item) => item.id === editing?.baselineId)

  return (
    <div className="section-stack">
      {draftSwitch.dialog}
      <PageHeader
        showRelated={!clientReview}
        title={
          clientReview
            ? 'Change ready for approval'
            : impact
              ? 'Impact analysis'
              : 'Change requests'
        }
        description={
          impact
            ? 'Review the frozen proposal, trace paths, and coverage gaps before approval.'
            : 'Propose additions, edits, and removals against the current sealed baseline and its reviewed architecture.'
        }
      />
      {!impact && (
        <p className="visually-hidden" role="status" aria-atomic="true">
          {request?.current_run
            ? `Impact for ${changeCode(request.number)}. ${changeImpactSummary(request.current_run.snapshot.impacts)}`
            : ''}
        </p>
      )}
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
          This report keeps the original screen. Impact analysis uses the current approved versions
          of its linked requirements.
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
                disabled={save.isPending || list.isPlaceholderData}
                onChange={(event) => {
                  const id = event.target.value
                  draftSwitch.request(() => selectRequest(id))
                }}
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
              busy={save.isPending || list.isPlaceholderData}
              onPrevious={() =>
                draftSwitch.request(() => {
                  setCursors((current) => current.slice(0, -1))
                  selectRequest(null)
                })
              }
              onNext={(next) =>
                draftSwitch.request(() => {
                  setCursors((current) => [...current, next])
                  selectRequest(null)
                })
              }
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
            onDirtyChange={draftSwitch.setDirty}
            key={editing.change?.id ?? editing.issue?.id ?? 'new'}
            proposal={editing.mode === 'edit' ? editing.change.proposal : undefined}
            initialIssue={editing.issue}
            relatedIssueVersionIds={currentFeedbackVersions}
            scope={baselineForEditor.manifest.requirements}
            baselineVersion={baselineForEditor.version}
            architectureNumber={editing.architecture.number}
            saving={save.isPending}
            error={save.error?.message}
            onSave={saveProposal}
            onCancel={() =>
              draftSwitch.request(() => {
                setEditing(null)
                if (issueId || startNew) setSelection({})
              })
            }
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
              <AppliedChange request={request} appliedBaseline={appliedBaseline} />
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
                    feedback &&
                    !currentBaseline &&
                    !request.result_baseline_id &&
                    activeRevisions.data?.length > 0 && (
                      <button
                        type="button"
                        className="button"
                        disabled={save.isPending}
                        onClick={() => openEditor('redraft')}
                      >
                        Redraft issue for B{activeBaseline.version}
                      </button>
                    )}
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
            <ChangeReview
              key={request.id}
              projectId={projectId}
              path={path}
              request={request}
              canApprove={canApprove}
              testedScope={testedScope}
              save={save}
              projectTitle={project.title}
              appliedVersion={appliedBaseline?.version}
            />
          )}
        </>
      )}
      {request && !editing && (
        <ChangeDiscussion key={request.id} path={`${path}/${request.id}/comments`} />
      )}
    </div>
  )
}
