import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useOutletContext, useParams, useSearchParams } from 'react-router-dom'

import { api } from '../api/client.js'
import DataTable from '../components/DataTable.jsx'
import CursorPagination from '../components/CursorPagination.jsx'
import FormField from '../components/FormField.jsx'
import PageHeader from '../components/PageHeader.jsx'
import StatusLabel from '../components/StatusLabel.jsx'
import { useUnsavedChanges } from '../hooks/useUnsavedChanges.js'
import { changeSetupSearch, inChangeSetup } from '../lib/changeSetup.js'
import { inPrototypeSetup, prototypeSetupSearch } from '../lib/prototypeSetup.js'

const TYPES = {
  functional: 'Functional',
  non_functional: 'Non-functional',
  constraint: 'Constraint',
}
const PRIORITIES = ['low', 'medium', 'high', 'critical']
const REVIEW_LABELS = { confirmed: 'Confirmed', rejected: 'Rejected', unvalidated: 'Draft' }
const REVIEW_STYLES = { confirmed: 'approved', rejected: 'danger', unvalidated: 'draft' }
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function ReviewStatus({ version }) {
  return (
    <StatusLabel variant={REVIEW_STYLES[version.validation_status]}>
      {REVIEW_LABELS[version.validation_status]}
    </StatusLabel>
  )
}

function Provenance({ value }) {
  return <StatusLabel variant="suggested">{value.replaceAll('_', ' ')}</StatusLabel>
}

function DraftForm({ draft, pending, onSubmit, onCancel }) {
  const version = draft?.current_version
  const [text, setText] = useState(version?.text ?? '')
  const [criterion, setCriterion] = useState(version?.acceptance_criterion ?? '')
  const [type, setType] = useState(draft?.type ?? 'functional')
  const [priority, setPriority] = useState(draft?.priority ?? 'medium')
  const [rationale, setRationale] = useState('')
  const fields = JSON.stringify([text, criterion, type, priority, rationale])
  const [originalFields] = useState(fields)
  useUnsavedChanges(fields !== originalFields)
  const textField = useRef(null)

  useEffect(() => {
    textField.current?.focus()
  }, [])

  function submit(event) {
    event.preventDefault()
    onSubmit({
      text: text.trim(),
      acceptance_criterion: criterion.trim() || null,
      type,
      priority,
      rationale: rationale.trim() || null,
      ...(version ? { expected_version: version.version_number } : {}),
    })
  }

  return (
    <form className="panel stack" aria-labelledby="requirement-form-title" onSubmit={submit}>
      <h2 id="requirement-form-title" className="panel-title">
        {draft ? `Edit ${draft.key}` : 'New requirement'}
      </h2>
      <FormField id="requirement-text" label="Requirement text">
        <textarea
          ref={textField}
          className="field-control"
          required
          maxLength={4000}
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={3}
        />
      </FormField>
      <div className="form-grid">
        <FormField id="requirement-type" label="Type">
          <select
            className="field-control"
            value={type}
            onChange={(event) => setType(event.target.value)}
          >
            {Object.entries(TYPES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id="requirement-priority" label="Priority">
          <select
            className="field-control"
            value={priority}
            onChange={(event) => setPriority(event.target.value)}
          >
            {PRIORITIES.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </FormField>
      </div>
      <FormField
        id="requirement-criterion"
        label="Acceptance criterion"
        hint="Describe how to verify this requirement. Required to seal a baseline."
      >
        <textarea
          className="field-control"
          maxLength={4000}
          value={criterion}
          onChange={(event) => setCriterion(event.target.value)}
          rows={2}
        />
      </FormField>
      <FormField id="requirement-rationale" label="Rationale" optional={!draft}>
        <textarea
          className="field-control"
          required={Boolean(draft)}
          maxLength={4000}
          value={rationale}
          onChange={(event) => setRationale(event.target.value)}
          rows={2}
        />
      </FormField>
      <div className="form-actions">
        <button
          type="submit"
          className="button button--primary"
          disabled={pending || !text.trim() || Boolean(draft && !rationale.trim())}
        >
          {draft ? 'Save new version' : 'Create draft'}
        </button>
        <button type="button" className="button" disabled={pending} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}

function RequirementHistory({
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

export default function RequirementsPage() {
  const { projectId } = useParams()
  const project = useOutletContext()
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
    queryFn: () => api.get(`${path}/page?${params}`),
    placeholderData: (previous) => previous,
    staleTime: 0,
  })
  const page = requirements.data
  const pageSelection = page?.items.find((item) => item.id === selectedId)
  const selectedQuery = useQuery({
    queryKey: ['requirements', projectId, 'item', selectedId],
    queryFn: () => api.get(`${path}/${selectedId}`),
    enabled: Boolean(selectedId && !requirements.isPending && !pageSelection),
  })
  const selected = pageSelection ?? selectedQuery.data
  const selectedRequirementId = selected?.id
  const versions = useQuery({
    queryKey: ['requirement-versions', projectId, selectedId],
    queryFn: () => api.get(`${path}/${selectedId}/versions`),
    enabled: Boolean(selected),
    staleTime: 0,
  })
  const clarifications = useQuery({
    queryKey: ['clarifications', projectId, selectedId],
    queryFn: () => api.get(`/projects/${projectId}/clarifications?requirement_id=${selectedId}`),
    enabled: Boolean(selected),
  })

  useEffect(() => {
    if (selectedRequirementId) detailAnchor.current?.focus()
  }, [selectedRequirementId])

  function selectRequirement(id) {
    const selection = { requirement_id: id }
    if (setup || changeSetup) selection.setup = search.get('setup')
    setSearch(selection)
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
    },
    onSuccess: async (result) => {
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
          onClick={() => {
            if (selectedId !== item.id) selectRequirement(item.id)
            setDraft(null)
            setError('')
            if (selectedId === item.id) detailAnchor.current?.focus()
          }}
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
      <PageHeader
        title="Requirements"
        description="Edit drafts, inspect previous versions, and record review decisions."
        actions={
          canEdit && (
            <button
              type="button"
              className="button button--primary"
              disabled={busy}
              onClick={() => {
                setError('')
                setDraft('new')
              }}
            >
              New requirement
            </button>
          )
        }
      />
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
          key={draft.id ?? 'new'}
          draft={draft === 'new' ? null : draft}
          pending={busy}
          onSubmit={save.mutate}
          onCancel={() => {
            setDraft(null)
            setError('')
          }}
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
                pending={busy || requirements.isFetching}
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
