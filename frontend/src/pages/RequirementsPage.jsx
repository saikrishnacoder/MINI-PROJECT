import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useOutletContext, useParams } from 'react-router-dom'

import { api } from '../api/client.js'
import DataTable from '../components/DataTable.jsx'
import FormField from '../components/FormField.jsx'
import PageHeader from '../components/PageHeader.jsx'
import StatusLabel from '../components/StatusLabel.jsx'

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

function DraftForm({ draft, pending, onSubmit, onCancel }) {
  const version = draft?.current_version
  const [text, setText] = useState(version?.text ?? '')
  const [criterion, setCriterion] = useState(version?.acceptance_criterion ?? '')
  const [type, setType] = useState(draft?.type ?? 'functional')
  const [priority, setPriority] = useState(draft?.priority ?? 'medium')
  const [rationale, setRationale] = useState(version?.rationale ?? '')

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
    <form className="panel stack" onSubmit={submit}>
      <h2 className="panel-title">{draft ? `Edit ${draft.key}` : 'New requirement'}</h2>
      <FormField id="requirement-text" label="Requirement text">
        <textarea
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
      <FormField id="requirement-rationale" label="Rationale" optional>
        <textarea
          className="field-control"
          value={rationale}
          onChange={(event) => setRationale(event.target.value)}
          rows={2}
        />
      </FormField>
      <div className="form-actions">
        <button type="submit" className="button button--primary" disabled={pending || !text.trim()}>
          {draft ? 'Save new version' : 'Create draft'}
        </button>
        <button type="button" className="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}

function RequirementHistory({ requirement, versions, onReview, canReview, pending }) {
  const [note, setNote] = useState('')
  const latest = requirement.current_version

  return (
    <section className="panel stack" aria-label={`${requirement.key} details`}>
      <h2>{requirement.key}</h2>
      <p className="workspace-text">{latest.text}</p>
      <dl className="facts">
        <div className="fact">
          <dt>Current version</dt>
          <dd>
            v{latest.version_number}{' '}
            {requirement.current_status === 'superseded' ? (
              <StatusLabel variant="draft">Retired</StatusLabel>
            ) : (
              <ReviewStatus version={latest} />
            )}
          </dd>
        </div>
        <div className="fact">
          <dt>Provenance</dt>
          <dd>{latest.provenance.replaceAll('_', ' ')}</dd>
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
      {canReview && latest.validation_status === 'unvalidated' && (
        <div className="stack">
          <FormField id="requirement-review-note" label="Review note" optional>
            <input
              className="field-control"
              value={note}
              maxLength={4000}
              onChange={(event) => setNote(event.target.value)}
            />
          </FormField>
          <div className="form-actions">
            <button
              type="button"
              className="button button--primary"
              disabled={
                pending || latest.provenance === 'open_question' || !latest.acceptance_criterion
              }
              onClick={() => onReview('confirmed', note)}
            >
              Confirm v{latest.version_number}
            </button>
            <button
              type="button"
              className="button button--danger"
              disabled={pending}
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
        const reviewed = versions.data.find((item) => item.id === version.reviewed_version_id)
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
            {version.review_note && (
              <p className="workspace-text">Review note · {version.review_note}</p>
            )}
            {reviewed && version.created_by_id && (
              <p className="note workspace-text">Reviewer ID · {version.created_by_id}</p>
            )}
          </details>
        )
      })}
    </section>
  )
}

export default function RequirementsPage() {
  const { projectId } = useParams()
  const project = useOutletContext()
  const canEdit = ['editor', 'approver', 'owner'].includes(project?.role)
  const canReview = ['approver', 'owner'].includes(project?.role)
  const path = `/projects/${projectId}/requirements`
  const queryClient = useQueryClient()
  const detailAnchor = useRef(null)
  const [selectedId, setSelectedId] = useState(null)
  const [draft, setDraft] = useState(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const requirements = useQuery({
    queryKey: ['requirements', projectId],
    queryFn: () => api.get(path),
  })
  const versions = useQuery({
    queryKey: ['requirement-versions', projectId, selectedId],
    queryFn: () => api.get(`${path}/${selectedId}/versions`),
    enabled: Boolean(selectedId),
  })
  const selected = requirements.data?.find((item) => item.id === selectedId)

  async function refresh(id) {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['requirements', projectId] }),
      queryClient.invalidateQueries({ queryKey: ['requirement-versions', projectId, id] }),
      queryClient.invalidateQueries({ queryKey: ['baseline-candidate', projectId] }),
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
      setSelectedId(result.id)
      setNotice(`Saved ${result.key} v${result.current_version.version_number}.`)
      await refresh(result.id)
      detailAnchor.current?.focus()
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
  const busy = save.isPending || review.isPending
  const columns = [
    { key: 'key', header: 'ID', render: (item) => <code>{item.key}</code> },
    {
      key: 'text',
      header: 'Requirement',
      sortValue: (item) => item.current_version.text,
      render: (item) => <span className="workspace-text">{item.current_version.text}</span>,
    },
    { key: 'priority', header: 'Priority' },
    {
      key: 'current_status',
      header: 'Review',
      render: (item) => (
        <>
          {item.current_status === 'superseded' ? (
            <StatusLabel variant="draft">Retired</StatusLabel>
          ) : (
            <ReviewStatus version={item.current_version} />
          )}{' '}
          <span className="note">v{item.current_version.version_number}</span>
        </>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      sortable: false,
      render: (item) => (
        <button
          type="button"
          className="button button--quiet"
          aria-label={`View ${item.key} history`}
          disabled={busy}
          onClick={() => {
            setSelectedId(item.id)
            setDraft(null)
            setError('')
            detailAnchor.current?.focus()
          }}
        >
          View history
        </button>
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
      <div ref={detailAnchor} tabIndex={-1}>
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
      </div>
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
      {requirements.isPending && <p role="status">Loading requirements…</p>}
      {requirements.isError && <p role="alert">{requirements.error.message}</p>}
      {requirements.data && (
        <DataTable
          caption="Project requirements"
          columns={columns}
          rows={requirements.data}
          emptyText="No requirements yet. Create a draft or accept a candidate in Intake."
        />
      )}
      {selected && (
        <>
          {canEdit && selected.current_status !== 'superseded' && (
            <div className="form-actions">
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={() => {
                  setError('')
                  setDraft(selected)
                }}
              >
                Edit {selected.key}
              </button>
            </div>
          )}
          <RequirementHistory
            key={selected.current_version.id}
            requirement={selected}
            versions={versions}
            canReview={canReview && selected.current_status !== 'superseded'}
            pending={busy}
            onReview={(decision, note) => review.mutate({ decision, note })}
          />
        </>
      )}
      <Link to="../baselines">Review baseline readiness</Link>
    </div>
  )
}
