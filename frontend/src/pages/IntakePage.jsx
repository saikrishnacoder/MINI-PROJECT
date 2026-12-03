import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'

import { api } from '../api/client.js'
import DataTable from '../components/DataTable.jsx'
import FormField from '../components/FormField.jsx'
import PageHeader from '../components/PageHeader.jsx'
import StatusLabel from '../components/StatusLabel.jsx'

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
  const queryClient = useQueryClient()

  const [text, setText] = useState('')
  const [formError, setFormError] = useState('')
  const [runError, setRunError] = useState('')
  const [notice, setNotice] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [draft, setDraft] = useState('')
  const [rowError, setRowError] = useState('')

  const suggestionsQuery = useQuery({
    queryKey: ['intake-suggestions', projectId],
    queryFn: () => api.get(`/projects/${projectId}/suggestions`),
  })

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['intake-suggestions', projectId] })
    queryClient.invalidateQueries({ queryKey: ['requirements', projectId] })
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
    mutationFn: ({ id, editedText }) =>
      api.post(
        `/projects/${projectId}/suggestions/${id}/accept`,
        editedText ? { text: editedText } : {},
      ),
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
    if (!text.trim()) {
      setFormError('Paste the intake text first.')
      return
    }
    setFormError('')
    runMutation.mutate()
  }

  const startEdit = (row) => {
    setEditingId(row.id)
    setDraft(row.payload.text)
    setRowError('')
    setNotice('')
  }

  const saveEdited = (row) => {
    if (!draft.trim()) {
      setRowError('The requirement text cannot be empty.')
      return
    }
    acceptMutation.mutate({ id: row.id, editedText: draft })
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
              Edited requirement text
            </label>
            <textarea
              className="field-control"
              id={`edit-${row.id}`}
              value={draft}
              rows={3}
              onChange={(event) => setDraft(event.target.value)}
            />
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
        <StatusLabel variant={STATUS_VARIANTS[row.status] ?? 'draft'}>{row.status}</StatusLabel>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      sortable: false,
      render: (row) => {
        if (row.status !== 'pending') return <span className="note">Reviewed</span>
        if (editingId === row.id) {
          return (
            <div className="form-actions">
              <button
                type="button"
                className="button button--primary"
                disabled={acceptMutation.isPending}
                onClick={() => saveEdited(row)}
              >
                Accept edited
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
            <button
              type="button"
              className="button button--primary"
              disabled={acceptMutation.isPending || rejectMutation.isPending}
              onClick={() => acceptMutation.mutate({ id: row.id })}
            >
              Accept
            </button>
            <button type="button" className="button button--quiet" onClick={() => startEdit(row)}>
              Edit
            </button>
            <button
              type="button"
              className="button button--danger"
              disabled={acceptMutation.isPending || rejectMutation.isPending}
              onClick={() => rejectMutation.mutate(row.id)}
            >
              Reject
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
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </FormField>
        <div className="form-actions">
          <button type="submit" className="button button--primary" disabled={runMutation.isPending}>
            {runMutation.isPending ? 'Extracting...' : 'Extract candidates'}
          </button>
        </div>
        {runError ? (
          <p className="field-error" role="alert">
            {runError}
          </p>
        ) : null}
        {notice ? <p className="note">{notice}</p> : null}
      </form>

      <section>
        <h2 className="panel-title">Review queue</h2>
        {suggestionsQuery.isPending ? (
          <p className="note">Loading suggestions...</p>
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
              emptyText="No candidates yet. Paste intake text above and run extraction."
            />
          </>
        )}
      </section>
    </div>
  )
}
