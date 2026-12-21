import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { useUnsavedChanges } from '../hooks/useUnsavedChanges.js'
import useProject from '../hooks/useProject.js'

import { api } from '../api/client.js'
import DataTable from '../components/DataTable.jsx'
import FormField from '../components/FormField.jsx'
import PageHeader from '../components/PageHeader.jsx'
import StatusLabel from '../components/StatusLabel.jsx'
import { projectBriefLimit } from '../lib/projectStart.js'

const PROVENANCE_VARIANTS = {
  explicit: 'approved',
  derived: 'draft',
  assumption: 'suspect',
  recommendation: 'suggested',
  open_question: 'danger',
}

const STATUS_VARIANTS = {
  pending: 'suggested',
  accepted: 'approved',
  rejected: 'danger',
}

/**
 * Intake: paste free text, extract candidates with the AI task, and review each
 * candidate. Nothing becomes a requirement until a person accepts it here.
 *
 * @returns {import('react').ReactElement}
 */
export default function IntakePage() {
  const { projectId } = useParams()
  const project = useProject()
  const canEdit = ['editor', 'owner'].includes(project?.role)
  const canExtract = canEdit && project?.ai_enabled !== false
  const queryClient = useQueryClient()

  const brief = project?.description ?? ''
  const [text, setText] = useState(() => (brief.length <= projectBriefLimit ? brief : ''))
  const [formError, setFormError] = useState('')
  const [runError, setRunError] = useState('')
  const [notice, setNotice] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [draft, setDraft] = useState('')
  const [rationale, setRationale] = useState('')
  const [rowError, setRowError] = useState('')

  const [queue, setQueue] = useState('')
  useUnsavedChanges(Boolean(editingId))
  const suggestionsQuery = useQuery({
    queryKey: ['intake-suggestions', projectId, queue],
    queryFn: ({ signal }) =>
      api.get(`/projects/${projectId}/suggestions${queue ? '?status=' + queue : ''}`, { signal }),
  })

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['intake-suggestions', projectId] })
    queryClient.invalidateQueries({ queryKey: ['requirements', projectId] })
    queryClient.invalidateQueries({ queryKey: ['clarifications', projectId] })
    queryClient.invalidateQueries({ queryKey: ['baseline-candidate', projectId] })
    queryClient.invalidateQueries({ queryKey: ['project', projectId] })
  }

  const runMutation = useMutation({
    mutationFn: () => api.post(`/projects/${projectId}/intake`, { text }),
    onSuccess: (data) => {
      setRunError('')
      setNotice(
        `${data.suggestions.length} candidate${data.suggestions.length === 1 ? '' : 's'} ` +
          'stored as pending suggestions. Review each one.',
      )
      refresh()
    },
    onError: (error) => {
      setNotice('')
      setRunError(error.message)
    },
  })

  const acceptMutation = useMutation({
    /** @param {{id: string, editedText?: string, adoptionRationale?: string}} input */
    mutationFn: ({ id, editedText, adoptionRationale }) =>
      api.post(`/projects/${projectId}/suggestions/${id}/accept`, {
        ...(editedText ? { text: editedText } : {}),
        ...(adoptionRationale ? { rationale: adoptionRationale } : {}),
      }),
    onSuccess: (data) => {
      setEditingId(null)
      setDraft('')
      setRowError('')
      setNotice(
        `Created ${data.requirement.key} version ` +
          `${data.requirement.current_version.version_number}.`,
      )
      refresh()
    },
    onError: (error) => setRowError(error.message),
  })

  const resolveMutation = useMutation({
    /** @param {{id: string, answer: string}} input */
    mutationFn: ({ id, answer }) =>
      api.post(`/projects/${projectId}/suggestions/${id}/resolve`, { answer }),
    onSuccess: () => {
      setEditingId(null)
      setDraft('')
      setRowError('')
      setNotice('Clarification resolved.')
      refresh()
    },
    onError: (error) => setRowError(error.message),
  })

  const rejectMutation = useMutation({
    mutationFn: (id) => api.post(`/projects/${projectId}/suggestions/${id}/reject`, {}),
    onSuccess: () => {
      setEditingId(null)
      setDraft('')
      setRowError('')
      setNotice('Suggestion rejected. No requirement was created.')
      refresh()
    },
    onError: (error) => setRowError(error.message),
  })

  const submit = (event) => {
    event.preventDefault()
    if (!canExtract) return
    if (!text.trim()) {
      setFormError('Paste the intake text first.')
      return
    }
    setFormError('')
    runMutation.mutate()
  }

  const startEdit = (row) => {
    setEditingId(row.id)
    setDraft(row.payload.provenance === 'open_question' ? '' : row.payload.text)
    setRationale('')
    setRowError('')
    setNotice('')
  }

  const saveEdited = (row) => {
    if (row.payload.provenance === 'open_question') {
      if (draft.trim()) resolveMutation.mutate({ id: row.id, answer: draft.trim() })
      return
    }
    if (!draft.trim()) {
      setRowError('The requirement text cannot be empty.')
      return
    }
    acceptMutation.mutate({
      id: row.id,
      editedText: draft.trim(),
      adoptionRationale: rationale.trim(),
    })
  }

  const columns = [
    {
      key: 'text',
      header: 'Candidate',
      sortValue: (row) => row.payload.text,
      render: (row) =>
        editingId === row.id ? (
          <div className="field">
            <label className="field-label" htmlFor={`edit-${row.id}`}>
              {row.payload.provenance === 'open_question'
                ? 'Clarification answer'
                : 'Edited requirement text'}
            </label>
            <textarea
              className="field-control"
              id={`edit-${row.id}`}
              value={draft}
              rows={3}
              onChange={(event) => setDraft(event.target.value)}
            />
            {row.payload.provenance === 'recommendation' && (
              <FormField id={`rationale-${row.id}`} label="Why adopt this recommendation?">
                <input
                  className="field-control"
                  value={rationale}
                  maxLength={4000}
                  onChange={(event) => setRationale(event.target.value)}
                />
              </FormField>
            )}
          </div>
        ) : (
          <div>
            <span>{row.payload.text}</span>
            <p className="note">
              {row.payload.source_quote ? (
                <>
                  Quote: <q>{row.payload.source_quote}</q>
                </>
              ) : (
                'No quote (recommendation)'
              )}
            </p>
            {row.payload.blocks ? <p className="note">Blocks: {row.payload.blocks}</p> : null}
            {row.clarification_answer && (
              <p className="workspace-text">Answer · {row.clarification_answer}</p>
            )}
          </div>
        ),
    },
    {
      key: 'type',
      header: 'Type / priority',
      sortValue: (row) => `${row.payload.type} ${row.payload.priority}`,
      render: (row) => (
        <div>
          <code>{row.payload.type}</code>
          <p className="note">{row.payload.priority}</p>
        </div>
      ),
    },
    {
      key: 'provenance',
      header: 'Provenance',
      sortValue: (row) => row.payload.provenance,
      render: (row) => (
        <StatusLabel variant={PROVENANCE_VARIANTS[row.payload.provenance] ?? 'draft'}>
          {String(row.payload.provenance).replace('_', ' ')}
        </StatusLabel>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: false,
      render: (row) => (
        <StatusLabel variant={STATUS_VARIANTS[row.status] ?? 'draft'}>
          {row.clarification_answer ? 'Resolved' : row.status}
        </StatusLabel>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      sortable: false,
      render: (row) => {
        if (row.status !== 'pending') return <span className="note">Reviewed</span>
        if (!canEdit) return null
        const question = row.payload.provenance === 'open_question'
        const recommendation = row.payload.provenance === 'recommendation'
        const busy =
          acceptMutation.isPending || rejectMutation.isPending || resolveMutation.isPending
        if (editingId === row.id) {
          return (
            <div className="form-actions">
              <button
                type="button"
                className="button button--primary"
                disabled={busy || !draft.trim() || (recommendation && !rationale.trim())}
                onClick={() => saveEdited(row)}
              >
                {question
                  ? 'Save answer'
                  : recommendation
                    ? 'Adopt recommendation'
                    : 'Accept edited'}
              </button>
              <button
                type="button"
                className="button button--quiet"
                onClick={() => {
                  setEditingId(null)
                  setRowError('')
                }}
              >
                Cancel
              </button>
            </div>
          )
        }
        return (
          <div className="form-actions">
            {!question && !recommendation && (
              <button
                type="button"
                className="button button--primary"
                disabled={busy || Boolean(editingId)}
                onClick={() => acceptMutation.mutate({ id: row.id })}
              >
                Accept
              </button>
            )}
            <button
              type="button"
              className="button button--quiet"
              disabled={busy || Boolean(editingId)}
              onClick={() => startEdit(row)}
            >
              {question ? 'Answer question' : recommendation ? 'Review recommendation' : 'Edit'}
            </button>
            <button
              type="button"
              className="button button--danger"
              disabled={busy || Boolean(editingId)}
              onClick={() => rejectMutation.mutate(row.id)}
            >
              {question ? 'Dismiss question' : 'Reject'}
            </button>
          </div>
        )
      },
    },
  ]

  return (
    <div className="section-stack">
      <PageHeader
        title="Intake"
        description="Raw requirements captured before the AI audit and human review."
      />

      {canExtract ? (
        <form className="panel" onSubmit={submit}>
          <FormField
            id="intake-text"
            label="Intake text"
            hint="Paste a paragraph from a brief, a meeting note or an email. Candidates are only suggestions until you accept them."
            error={formError}
          >
            <textarea
              className="field-control"
              rows={8}
              maxLength={projectBriefLimit}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          </FormField>
          <div className="form-actions">
            <button
              type="submit"
              className="button button--primary"
              disabled={runMutation.isPending || Boolean(editingId)}
            >
              {runMutation.isPending ? 'Extracting...' : 'Extract candidates'}
            </button>
          </div>
          {runError ? (
            <p className="field-error" role="alert">
              {runError}
            </p>
          ) : null}
        </form>
      ) : (
        <p className="note">
          {canEdit ? 'AI extraction is disabled. ' : 'Intake is read-only for your role. '}
          <Link to="../requirements">Open Requirements</Link>
        </p>
      )}
      {notice ? (
        <p className="inline-message" role="status">
          {notice}
        </p>
      ) : null}

      <section>
        <h2 className="panel-title">Review queue</h2>
        <FormField id="intake-status" label="Suggestion status">
          <select
            className="field-control"
            value={queue}
            disabled={Boolean(editingId)}
            onChange={(event) => setQueue(event.target.value)}
          >
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="accepted">Accepted</option>
            <option value="rejected">Rejected</option>
          </select>
        </FormField>
        {suggestionsQuery.data?.length === 200 && (
          <p className="note" role="status">
            Showing the newest 200 matching suggestions. Older entries may be outside this view.
          </p>
        )}
        {suggestionsQuery.isPending ? (
          <p className="note" role="status">
            Loading suggestions...
          </p>
        ) : suggestionsQuery.isError ? (
          <p className="field-error" role="alert">
            {suggestionsQuery.error.message}
          </p>
        ) : (
          <>
            {rowError ? (
              <p className="field-error" role="alert">
                {rowError}
              </p>
            ) : null}
            <DataTable
              columns={columns}
              rows={suggestionsQuery.data}
              emptyText={
                queue
                  ? 'No suggestions match this status.'
                  : 'No candidates yet. Paste intake text above and run extraction.'
              }
            />
            {suggestionsQuery.data.some(({ status }) => status === 'accepted') && (
              <div className="form-actions">
                <Link to="../requirements" className="button button--primary">
                  Review accepted requirements
                </Link>
                <Link to="../ideas" className="button">
                  Explore follow-on ideas
                </Link>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
