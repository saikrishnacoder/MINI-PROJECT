import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useDraftSwitch } from '../hooks/useDraftSwitch.jsx'
import useProject from '../hooks/useProject.js'
import { api } from '../api/client.js'
import DataTable from '../components/DataTable.jsx'
import CursorPagination from '../components/CursorPagination.jsx'
import FormField from '../components/FormField.jsx'
import PageHeader from '../components/PageHeader.jsx'
import StatusLabel from '../components/StatusLabel.jsx'
import { changeSetupSearch, inChangeSetup } from '../lib/changeSetup.js'
import { inPrototypeSetup, prototypeSetupSearch } from '../lib/prototypeSetup.js'
import { TYPES, PRIORITIES } from '../lib/requirementLabels.js'
import { ReviewStatus, Provenance } from '../components/RequirementStatus.jsx'
import { DraftForm } from '../components/RequirementDraftForm.jsx'
import { RequirementHistory } from '../components/RequirementHistory.jsx'

export default function RequirementsPage() {
  const { projectId } = useParams()
  const project = useProject()
  const draftSwitch = useDraftSwitch()
  const canEdit = ['editor', 'owner'].includes(project?.role)
  const canReview = ['approver', 'owner'].includes(project?.role)
  const path = `/projects/${projectId}/requirements`
  const queryClient = useQueryClient()
  const detailAnchor = useRef(null)
  const [search, setSearch] = useSearchParams()
  const selectedId = search.get('requirement_id')
  const setup = inPrototypeSetup(search)
  const changeSetup = inChangeSetup(search)
  const [draft, setDraft] = useState(null)
  const newButton = useRef(null)
  const wasEditing = useRef(false)
  useEffect(() => {
    if (wasEditing.current && !draft) {
      const destination = selectedId ? detailAnchor.current : newButton.current
      destination?.focus()
    }
    wasEditing.current = Boolean(draft)
  }, [draft, selectedId])
  useEffect(() => {
    setDraft(null)
  }, [selectedId])
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [cursors, setCursors] = useState([null])
  const params = new URLSearchParams()
  if (statusFilter) params.set('current_status', statusFilter)
  if (priorityFilter) params.set('priority', priorityFilter)
  if (cursors.at(-1)) params.set('after', cursors.at(-1))

  const requirements = useQuery({
    queryKey: ['requirements', projectId, 'page', params.toString()],
    queryFn: ({ signal }) => api.get(`${path}/page?${params}`, { signal }),
    placeholderData: (previous) => previous,
    staleTime: 0,
  })
  const page = requirements.data
  const pageSelection = page?.items.find((item) => item.id === selectedId)
  const selectedQuery = useQuery({
    queryKey: ['requirements', projectId, 'item', selectedId],
    queryFn: ({ signal }) => api.get(`${path}/${selectedId}`, { signal }),
    enabled: Boolean(selectedId && !requirements.isPending && !pageSelection),
  })
  const selected = pageSelection ?? selectedQuery.data
  const selectedRequirementId = selected?.id
  const versions = useQuery({
    queryKey: ['requirement-versions', projectId, selectedId],
    queryFn: ({ signal }) => api.get(`${path}/${selectedId}/versions`, { signal }),
    enabled: Boolean(selected),
    staleTime: 0,
  })
  const clarifications = useQuery({
    queryKey: ['clarifications', projectId, selectedId],
    queryFn: ({ signal }) =>
      api.get(`/projects/${projectId}/clarifications?requirement_id=${selectedId}`, { signal }),
    enabled: Boolean(selected),
  })

  useEffect(() => {
    if (selectedRequirementId) detailAnchor.current?.focus()
  }, [selectedRequirementId])

  function selectRequirement(id) {
    const selection = { requirement_id: id }
    if (setup || changeSetup) selection.setup = search.get('setup')
    setSearch(selection, { state: { editorChecked: true } })
  }

  async function refresh(id) {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['requirements', projectId] }),
      queryClient.invalidateQueries({ queryKey: ['requirement-versions', projectId, id] }),
      queryClient.invalidateQueries({ queryKey: ['baseline-candidate', projectId] }),
      queryClient.invalidateQueries({ queryKey: ['project', projectId] }),
    ])
  }

  const save = useMutation({
    mutationFn: (values) =>
      draft === 'new' ? api.post(path, values) : api.patch(`${path}/${draft.id}`, values),
    onMutate: () => {
      setError('')
      setNotice('')
      return draftSwitch.isCurrent
    },
    onSuccess: async (result, _input, isCurrent) => {
      if (!isCurrent()) return refresh(result.id)
      setDraft(null)
      if (result.id !== selectedId) selectRequirement(result.id)
      setNotice(`Saved ${result.key} v${result.current_version.version_number}.`)
      await refresh(result.id)
    },
    onError: async (failure) => {
      setError(failure.message)
      if (failure.status === 409) await refresh(draft.id)
    },
  })
  const review = useMutation({
    /** @param {{decision: string, note: string}} input */
    mutationFn: ({ decision, note }) =>
      api.post(
        `${path}/${selected.id}/versions/${selected.current_version.version_number}/review`,
        { decision, note: note.trim() || null },
      ),
    onMutate: () => {
      setError('')
      setNotice('')
    },
    onSuccess: async (result) => {
      setNotice(`Review saved. ${selected.key} is ${result.validation_status}.`)
      await refresh(selected.id)
    },
    onError: async (failure) => {
      setError(failure.message)
      if (failure.status === 409) await refresh(selected.id)
    },
  })
  const send = useMutation({
    mutationFn: () =>
      api.post(
        `${path}/${selected.id}/versions/${selected.current_version.version_number}/submit`,
        {},
      ),
    onSuccess: (item) => {
      setNotice(`${item.key} is ready for approval.`)
      setError('')
      return refresh(item.id)
    },
    onError: (failure) => setError(failure.message),
  })
  const busy = save.isPending || review.isPending || send.isPending
  const columns = [
    {
      key: 'key',
      header: 'ID',
      render: (item) => (
        <button
          type="button"
          className="button button--quiet requirement-key"
          aria-label={`View ${item.key} history`}
          aria-pressed={selectedId === item.id}
          disabled={busy}
          onClick={() =>
            draftSwitch.request(() => {
              if (selectedId !== item.id) selectRequirement(item.id)
              setDraft(null)
              setError('')
              if (selectedId === item.id) detailAnchor.current?.focus()
            })
          }
        >
          <code>{item.key}</code>
        </button>
      ),
    },
    {
      key: 'text',
      header: 'Requirement',
      sortValue: (item) => item.current_version.text,
      render: (item) => <span className="workspace-text">{item.current_version.text}</span>,
    },
    { key: 'type', header: 'Type', render: (item) => TYPES[item.type] },
    { key: 'priority', header: 'Priority' },
    {
      key: 'provenance',
      header: 'Provenance',
      sortValue: (item) => item.current_version.provenance,
      render: (item) => <Provenance value={item.current_version.provenance} />,
    },
    {
      key: 'quality',
      header: 'Check',
      sortValue: (item) => item.rule_quality_score ?? item.current_version.quality_score ?? -1,
      render: (item) => {
        const labels = {
          ambiguity: 'Vague wording',
          testability: 'Missing acceptance criterion',
          duplication: 'Duplicate',
          consistency: 'Potential conflict',
          atomicity: 'Multiple obligations',
          completeness: 'Incomplete',
          provenance: 'Missing source',
        }
        const score = item.rule_quality_score ?? item.current_version.quality_score
        return (
          <>
            <span>
              {item.checks?.length
                ? item.checks.map((check) => labels[check] ?? check).join(', ')
                : score == null
                  ? '—'
                  : 'OK'}
            </span>
            {score != null && (
              <span className="note mono" title="Quality score out of 100">
                {' '}
                {score}
              </span>
            )}
          </>
        )
      },
    },
    {
      key: 'current_status',
      header: 'Validation',
      sortValue: (item) =>
        item.current_status === 'superseded' ? 'retired' : item.current_version.validation_status,
      render: (item) => (
        <>
          {item.current_status === 'superseded' ? (
            <StatusLabel variant="draft">Retired</StatusLabel>
          ) : item.current_status === 'in_review' ? (
            <StatusLabel>In review</StatusLabel>
          ) : (
            <ReviewStatus version={item.current_version} />
          )}{' '}
          <span className="note">v{item.current_version.version_number}</span>
        </>
      ),
    },
  ]

  return (
    <div className="section-stack">
      {draftSwitch.dialog}
      <PageHeader
        title="Requirements"
        description="Edit drafts, inspect previous versions, and record review decisions."
        actions={
          canEdit && (
            <button
              type="button"
              className="button button--primary"
              ref={newButton}
              disabled={busy || draft === 'new'}
              onClick={() =>
                draftSwitch.request(() => {
                  setError('')
                  setDraft('new')
                })
              }
            >
              New requirement
            </button>
          )
        }
      />
      {page?.active_count > 0 && !setup && !changeSetup && (
        <section
          className="panel requirement-coverage"
          aria-labelledby="requirement-coverage-title"
        >
          <div>
            <h2 id="requirement-coverage-title" className="panel-title">
              Review coverage
            </h2>
            <p>
              {page.active_count - page.pending_count} of {page.active_count} active requirements
              confirmed with acceptance criteria.
            </p>
          </div>
          <progress
            aria-labelledby="requirement-coverage-title"
            value={page.active_count - page.pending_count}
            max={page.active_count}
          />
        </section>
      )}
      {page && (setup || (changeSetup && page.active_count > 0)) && (
        <section className="panel stack" aria-label="Requirements review progress">
          <p>
            {page.active_count - page.pending_count} of {page.active_count} active requirements
            confirmed with acceptance criteria. Open each draft to check its wording and acceptance
            criterion before confirming it.
          </p>
          <div className="form-actions">
            {page.pending_count > 0 && (
              <button
                type="button"
                className="button button--primary"
                disabled={busy || Boolean(draft)}
                onClick={() => {
                  const next =
                    page.next_pending_ids.find((id) => id !== selectedId) ??
                    page.next_pending_ids[0]
                  if (next === selectedId) detailAnchor.current?.focus()
                  else selectRequirement(next)
                }}
              >
                Review next requirement
              </button>
            )}
            <Link
              className={page.pending_count === 0 ? 'button button--primary' : 'button'}
              to={`../baselines${changeSetup ? changeSetupSearch() : prototypeSetupSearch()}`}
            >
              Continue to baseline review
            </Link>
          </div>
        </section>
      )}
      {notice && (
        <p className="inline-message" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="inline-message inline-message--error" role="alert">
          {error}
        </p>
      )}
      {draft && (
        <DraftForm
          onDirtyChange={draftSwitch.setDirty}
          key={draft.id ?? 'new'}
          draft={draft === 'new' ? null : draft}
          pending={busy}
          onSubmit={save.mutate}
          onCancel={() =>
            draftSwitch.request(() => {
              setDraft(null)
              setError('')
            })
          }
        />
      )}
      <div className="with-panel">
        <div className="section-stack">
          {requirements.isPending && <p role="status">Loading requirements…</p>}
          {requirements.isError && <p role="alert">{requirements.error.message}</p>}
          {requirements.data && (
            <div className="requirements-register">
              <div className="form-grid">
                <FormField id="requirements-status" label="Filter by status">
                  <select
                    className="field-control"
                    value={statusFilter}
                    onChange={(event) => {
                      setStatusFilter(event.target.value)
                      setCursors([null])
                    }}
                  >
                    <option value="">All statuses</option>
                    <option value="draft">Draft</option>
                    <option value="in_review">In review</option>
                    <option value="approved">Confirmed</option>
                    <option value="rejected">Returned</option>
                    <option value="superseded">Retired</option>
                  </select>
                </FormField>
                <FormField id="requirements-priority" label="Filter by priority">
                  <select
                    className="field-control"
                    value={priorityFilter}
                    onChange={(event) => {
                      setPriorityFilter(event.target.value)
                      setCursors([null])
                    }}
                  >
                    <option value="">All priorities</option>
                    {PRIORITIES.map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </FormField>
              </div>
              <div className="table-section">
                <p className="note">Sorting applies to the current page.</p>
                <DataTable
                  caption="Project requirements"
                  columns={columns}
                  rows={page.items}
                  emptyText={
                    statusFilter || priorityFilter
                      ? 'No requirements match these filters.'
                      : 'No requirements yet. Create a draft or accept a candidate in Intake.'
                  }
                />
              </div>
              <CursorPagination
                label="Requirement pages"
                page={cursors.length}
                nextCursor={page.next_cursor}
                busy={requirements.isPlaceholderData}
                onPrevious={() => setCursors((current) => current.slice(0, -1))}
                onNext={(cursor) => setCursors((current) => [...current, cursor])}
              />
            </div>
          )}
          {!setup && <Link to="../baselines">Review baseline readiness</Link>}
        </div>
        <aside ref={detailAnchor} tabIndex={-1} aria-label="Requirement inspector">
          {selectedQuery.isError && <p role="alert">{selectedQuery.error.message}</p>}
          {selected ? (
            <>
              {canEdit && selected.current_status !== 'superseded' && (
                <div className="form-actions">
                  <Link
                    to={`../clarifications?${new URLSearchParams({ requirement_id: selected.id, ask: '1' })}`}
                  >
                    Ask founder
                  </Link>
                  {selected.current_status === 'draft' && (
                    <button
                      className="button"
                      type="button"
                      disabled={
                        busy ||
                        Boolean(draft) ||
                        requirements.isFetching ||
                        !selected.current_version.acceptance_criterion
                      }
                      onClick={() => send.mutate()}
                    >
                      Send for approval
                    </button>
                  )}
                </div>
              )}
              <RequirementHistory
                key={selected.current_version.id}
                requirement={selected}
                versions={versions}
                clarifications={clarifications}
                canReview={canReview}
                onEdit={
                  canEdit && selected.current_status !== 'superseded'
                    ? () => {
                        setError('')
                        setDraft(selected)
                      }
                    : undefined
                }
                pending={busy || Boolean(draft) || requirements.isFetching}
                onReview={(decision, note) => review.mutate({ decision, note })}
              />
            </>
          ) : (
            <p className="panel note">
              Select a requirement to inspect its history and review status.
            </p>
          )}
        </aside>
      </div>
    </div>
  )
}
