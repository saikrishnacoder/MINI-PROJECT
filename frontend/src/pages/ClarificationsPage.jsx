import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import useProject from '../hooks/useProject.js'

import { api } from '../api/client.js'
import FormField from '../components/FormField.jsx'
import PageHeader from '../components/PageHeader.jsx'
import StatusLabel from '../components/StatusLabel.jsx'

function RequirementSelect({ id, label, value, onChange, requirements, projectLabel }) {
  return (
    <FormField id={id} label={label}>
      <select
        className="field-control"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{projectLabel}</option>
        {requirements.map((item) => (
          <option key={item.id} value={item.id}>
            {item.key}
          </option>
        ))}
      </select>
    </FormField>
  )
}

function NewQuestion({ path, requirementFilter, requirements, onClose, onChange }) {
  const [question, setQuestion] = useState('')
  const [blocking, setBlocking] = useState(true)
  const [requirement, setRequirement] = useState(requirementFilter)
  const create = useMutation({
    mutationFn: () =>
      api.post(path, {
        question: question.trim(),
        blocking,
        requirement_id: requirement || null,
      }),
    onSuccess: async () => {
      await onChange('Clarification created.')
      onClose()
    },
  })

  return (
    <form
      className="panel stack"
      aria-label="New clarification"
      onSubmit={(event) => {
        event.preventDefault()
        if (question.trim()) create.mutate()
      }}
    >
      <FormField id="new-clarification-question" label="Question">
        <textarea
          className="field-control"
          required
          rows={2}
          maxLength={4000}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
        />
      </FormField>
      <RequirementSelect
        id="new-clarification-requirement"
        label="Linked requirement"
        value={requirement}
        onChange={setRequirement}
        requirements={requirements}
        projectLabel="Project-wide"
      />
      <label>
        <input
          type="checkbox"
          checked={blocking}
          onChange={(event) => setBlocking(event.target.checked)}
        />{' '}
        Blocks baseline sealing
      </label>
      {create.isError && (
        <p className="field-error" role="alert">
          {create.error.message}
        </p>
      )}
      <div className="form-actions">
        <button
          className="button button--primary"
          type="submit"
          disabled={create.isPending || !question.trim()}
        >
          Create clarification
        </button>
        <button className="button" type="button" onClick={onClose} disabled={create.isPending}>
          Cancel
        </button>
      </div>
    </form>
  )
}

function QuestionCard({ question, path, canEdit, requirements, onChange }) {
  const [answer, setAnswer] = useState('')
  const [link, setLink] = useState(null)
  const linked = requirements.find((item) => item.id === question.requirement_id)
  const resolved = question.status === 'resolved'
  const decision = useMutation({
    mutationFn: () => api.post(`${path}/${question.id}/resolve`, { answer: answer.trim() }),
    onSuccess: () => onChange('Clarification resolved.'),
    onError: (error) => {
      if (error.status === 409) return onChange()
    },
  })
  const updateLink = useMutation({
    mutationFn: () => api.patch(`${path}/${question.id}`, { requirement_id: link || null }),
    onSuccess: async () => {
      setLink(null)
      await onChange('Requirement link updated.')
    },
  })

  return (
    <article className="panel stack" aria-labelledby={`question-${question.id}`}>
      <div className="form-actions">
        <StatusLabel variant={resolved ? 'approved' : 'draft'}>
          {resolved ? 'Resolved' : 'Open'}
        </StatusLabel>
        {question.blocking && (
          <StatusLabel variant={resolved ? 'draft' : 'danger'}>Blocking</StatusLabel>
        )}
        {question.source_suggestion_id && <StatusLabel variant="suggested">Intake</StatusLabel>}
        <span className="note">
          {linked?.key ?? (question.requirement_id ? 'Linked requirement' : 'Project-wide')}
        </span>
      </div>
      <h3 id={`question-${question.id}`} className="workspace-text">
        {question.question}
      </h3>
      {question.blocking_context && (
        <p className="note workspace-text">{question.blocking_context}</p>
      )}
      {resolved && (
        <p className="workspace-text">
          <strong>Answer </strong>
          {question.answer}
        </p>
      )}
      {canEdit && !resolved && (
        <form
          className="stack"
          aria-label="Resolve clarification"
          onSubmit={(event) => {
            event.preventDefault()
            if (answer.trim()) decision.mutate()
          }}
        >
          <FormField id={`answer-${question.id}`} label="Answer">
            <textarea
              className="field-control"
              required
              rows={2}
              maxLength={4000}
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
            />
          </FormField>
          {decision.isError && (
            <p className="field-error" role="alert">
              {decision.error.message}
            </p>
          )}
          <div className="form-actions">
            <button
              className="button button--primary"
              type="submit"
              disabled={decision.isPending || !answer.trim()}
            >
              Resolve
            </button>
          </div>
        </form>
      )}
      {canEdit && (
        <div>
          {link === null ? (
            <button
              className="button button--quiet"
              type="button"
              onClick={() => setLink(question.requirement_id ?? '')}
            >
              {linked ? 'Change requirement link' : 'Link a requirement'}
            </button>
          ) : (
            <form
              className="stack"
              onSubmit={(event) => {
                event.preventDefault()
                updateLink.mutate()
              }}
            >
              <RequirementSelect
                id={`link-${question.id}`}
                label="Linked requirement"
                value={link}
                onChange={setLink}
                requirements={requirements}
                projectLabel="Project-wide"
              />
              {updateLink.isError && (
                <p className="field-error" role="alert">
                  {updateLink.error.message}
                </p>
              )}
              <div className="form-actions">
                <button className="button" type="submit" disabled={updateLink.isPending}>
                  Save link
                </button>
                <button
                  className="button button--quiet"
                  type="button"
                  disabled={updateLink.isPending}
                  onClick={() => {
                    updateLink.reset()
                    setLink(null)
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </article>
  )
}

export default function ClarificationsPage() {
  const { projectId } = useParams()
  const project = useProject()
  const canEdit = ['editor', 'owner'].includes(project?.role)
  const [search, setSearch] = useSearchParams()
  const requirementFilter = search.get('requirement_id') ?? ''
  const [showCreate, setShowCreate] = useState(() => search.has('ask'))
  const [notice, setNotice] = useState('')
  const queryClient = useQueryClient()
  const path = `/projects/${projectId}/clarifications`
  const questions = useQuery({
    queryKey: ['clarifications', projectId, requirementFilter || null],
    queryFn: ({ signal }) =>
      api.get(
        requirementFilter
          ? `${path}?${new URLSearchParams({ requirement_id: requirementFilter })}`
          : path,
        { signal },
      ),
  })
  const requirements = useQuery({
    queryKey: ['requirements', projectId],
    queryFn: ({ signal }) => api.get(`/projects/${projectId}/requirements`, { signal }),
  })

  async function refresh(message) {
    setNotice(message ?? '')
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['clarifications', projectId] }),
      queryClient.invalidateQueries({ queryKey: ['intake-suggestions', projectId] }),
      queryClient.invalidateQueries({ queryKey: ['baseline-candidate', projectId] }),
    ])
  }

  return (
    <div className="section-stack">
      <PageHeader
        title="Clarifications"
        description="Track open questions and record answers."
        actions={
          canEdit &&
          !showCreate && (
            <button
              className="button button--primary"
              type="button"
              onClick={() => setShowCreate(true)}
            >
              New clarification
            </button>
          )
        }
      />
      {notice && (
        <p className="inline-message" role="status">
          {notice}
        </p>
      )}
      {requirements.isError && <p role="alert">{requirements.error.message}</p>}
      <RequirementSelect
        id="clarification-scope"
        label="Filter by requirement"
        value={requirementFilter}
        onChange={(value) => setSearch(value ? { requirement_id: value } : {})}
        requirements={requirements.data ?? []}
        projectLabel="All clarifications"
      />
      {requirementFilter && (
        <Link to={`../requirements?${new URLSearchParams({ requirement_id: requirementFilter })}`}>
          Back to requirements
        </Link>
      )}
      {showCreate && (
        <NewQuestion
          key={requirementFilter}
          path={path}
          requirementFilter={requirementFilter}
          requirements={requirements.data ?? []}
          onClose={() => setShowCreate(false)}
          onChange={refresh}
        />
      )}
      {questions.isPending && <p role="status">Loading clarifications…</p>}
      {questions.isError && <p role="alert">{questions.error.message}</p>}
      {questions.data &&
        ['open', 'resolved'].map((status) => {
          const items = questions.data.filter((question) => question.status === status)
          const label = status === 'open' ? 'Open' : 'Resolved'
          return (
            <section className="section-stack" key={status} aria-label={`${label} clarifications`}>
              <h2>
                {label} <span className="note">({items.length})</span>
              </h2>
              {items.length === 0 && <p className="note">No {status} questions.</p>}
              {items.map((question) => (
                <QuestionCard
                  key={question.id}
                  question={question}
                  path={path}
                  canEdit={canEdit}
                  requirements={requirements.data ?? []}
                  onChange={refresh}
                />
              ))}
            </section>
          )
        })}
    </div>
  )
}
