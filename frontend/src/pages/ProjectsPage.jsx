import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'

import { api } from '../api/client.js'
import AppHeader from '../components/AppHeader.jsx'
import DataTable from '../components/DataTable.jsx'
import FormField from '../components/FormField.jsx'
import PageHeader from '../components/PageHeader.jsx'
import StatusLabel from '../components/StatusLabel.jsx'

const amountFormat = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/**
 * @param {string} status
 * @returns {'draft'|'approved'|'suspect'|'suggested'|'danger'}
 */
function statusVariant(status) {
  if (status === 'active') return 'approved'
  if (status === 'archived') return 'draft'
  return 'suggested'
}

const columns = [
  {
    key: 'title',
    header: 'Project',
    render: (row) => (
      <Link className="table-link" to={`/projects/${row.id}/overview`}>
        {row.title}
      </Link>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    render: (row) => <StatusLabel variant={statusVariant(row.status)}>{row.status}</StatusLabel>,
  },
  {
    key: 'budget_limit',
    header: 'Budget limit',
    align: 'right',
    sortValue: (row) => (row.budget_limit === null ? null : Number(row.budget_limit)),
    render: (row) =>
      row.budget_limit === null ? '—' : amountFormat.format(Number(row.budget_limit)),
  },
  {
    key: 'deadline',
    header: 'Deadline',
    className: 'mono',
    render: (row) => row.deadline ?? '—',
  },
  {
    key: 'ai_enabled',
    header: 'AI audit',
    sortValue: (row) => (row.ai_enabled ? 1 : 0),
    render: (row) => (row.ai_enabled ? 'On' : 'Off'),
  },
]

const EMPTY_VALUES = {
  title: '',
  description: '',
  budget_limit: '',
  deadline: '',
  ai_enabled: true,
}

/**
 * Project list and inline create form.
 *
 * @returns {import('react').ReactElement}
 */
export default function ProjectsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [formOpen, setFormOpen] = useState(false)
  const [values, setValues] = useState(EMPTY_VALUES)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const projectsQuery = useQuery({
    queryKey: ['projects'],
    queryFn: () => api.get('/projects'),
  })

  useEffect(() => {
    if (projectsQuery.error?.status === 401) {
      navigate('/login', { replace: true })
    }
  }, [projectsQuery.error, navigate])

  const projects = projectsQuery.data ?? []

  const update = (field) => (event) => {
    const value = field === 'ai_enabled' ? event.target.checked : event.target.value
    setValues((current) => ({ ...current, [field]: value }))
  }

  const handleCreate = async (event) => {
    event.preventDefault()
    const nextErrors = {}
    if (!values.title.trim()) nextErrors.title = 'Give the project a title.'
    if (values.budget_limit !== '' && Number(values.budget_limit) < 0) {
      nextErrors.budget_limit = 'Use zero or a positive amount.'
    }
    setErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    try {
      await api.post('/projects', {
        title: values.title.trim(),
        description: values.description.trim() || null,
        budget_limit: values.budget_limit === '' ? null : Number(values.budget_limit),
        deadline: values.deadline === '' ? null : values.deadline,
        ai_enabled: values.ai_enabled,
      })
      setValues(EMPTY_VALUES)
      setFormOpen(false)
      await queryClient.invalidateQueries({ queryKey: ['projects'] })
    } catch (error) {
      setFormError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="app-shell app-shell--plain">
      <div className="app-main">
        <AppHeader context="Projects" />
        <div className="page">
          <PageHeader
            title="Projects"
            description="Each project holds its own requirements, baselines, trace links and change history."
            actions={
              <button
                type="button"
                className={formOpen ? 'button' : 'button button--primary'}
                onClick={() => setFormOpen((open) => !open)}
              >
                {formOpen ? 'Cancel' : 'New project'}
              </button>
            }
          />

          {formOpen ? (
            <div className="panel section-stack">
              <h2 className="panel-title">New project</h2>
              <form className="form form--wide" onSubmit={handleCreate} noValidate>
                {formError ? (
                  <p className="inline-message inline-message--error" role="alert">
                    {formError}
                  </p>
                ) : null}

                <FormField id="project-title" label="Title" error={errors.title}>
                  <input
                    className="field-control"
                    type="text"
                    maxLength={200}
                    value={values.title}
                    onChange={update('title')}
                  />
                </FormField>

                <FormField id="project-description" label="Description" optional>
                  <textarea
                    className="field-control"
                    rows={3}
                    value={values.description}
                    onChange={update('description')}
                  />
                </FormField>

                <div className="form-grid">
                  <FormField
                    id="project-budget"
                    label="Budget limit"
                    optional
                    error={errors.budget_limit}
                    hint="No currency symbol is applied."
                  >
                    <input
                      className="field-control mono"
                      type="number"
                      min="0"
                      step="0.01"
                      value={values.budget_limit}
                      onChange={update('budget_limit')}
                    />
                  </FormField>

                  <FormField id="project-deadline" label="Deadline" optional>
                    <input
                      className="field-control mono"
                      type="date"
                      value={values.deadline}
                      onChange={update('deadline')}
                    />
                  </FormField>
                </div>

                <div className="checkbox-field">
                  <input
                    id="project-ai"
                    type="checkbox"
                    checked={values.ai_enabled}
                    onChange={update('ai_enabled')}
                  />
                  <label htmlFor="project-ai">
                    AI audit enabled. Suggestions are stored for review and never change
                    requirements on their own.
                  </label>
                </div>

                <div className="form-actions">
                  <button type="submit" className="button button--primary" disabled={submitting}>
                    {submitting ? 'Creating…' : 'Create project'}
                  </button>
                </div>
              </form>
            </div>
          ) : null}

          {projectsQuery.isLoading ? (
            <div className="panel loading-lines" aria-label="Loading projects">
              <div className="loading-line" />
              <div className="loading-line" />
              <div className="loading-line loading-line--short" />
            </div>
          ) : projectsQuery.isError ? (
            <div className="inline-message inline-message--error" role="alert">
              {projectsQuery.error.message}{' '}
              <button
                type="button"
                className="button button--quiet"
                onClick={() => projectsQuery.refetch()}
              >
                Try again
              </button>
            </div>
          ) : (
            <>
              <div className="table-meta">
                <span>
                  {projects.length} {projects.length === 1 ? 'project' : 'projects'}
                </span>
                {projects.length > 1 ? <span>Click a column heading to sort.</span> : null}
              </div>
              <DataTable
                caption="Projects you belong to"
                columns={columns}
                rows={projects}
                emptyText="No projects yet. Use New project to create the first one."
              />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
