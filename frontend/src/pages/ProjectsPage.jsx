import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'

import { createProject } from '../api/projects.js'
import { api } from '../api/client.js'
import AppHeader from '../components/AppHeader.jsx'
import DataTable from '../components/DataTable.jsx'
import FormField from '../components/FormField.jsx'
import MetricGrid from '../components/MetricGrid.jsx'
import PageHeader from '../components/PageHeader.jsx'
import PageState from '../components/PageState.jsx'
import StatusLabel from '../components/StatusLabel.jsx'
import { trackEvent } from '../lib/analytics.js'
import { trackPilotStep } from '../lib/pilotAnalytics.js'

const amountFormat = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/**
 * @param {string} status
 * @returns {'draft'|'approved'|'suspect'|'suggested'|'danger'}
 */
function statusVariant(status) {
  if (status === 'active' || status === 'released') return 'approved'
  if (status === 'archived') return 'draft'
  return 'suggested'
}

const columns = [
  {
    key: 'title',
    header: 'Project',
    render: (row) => (
      <Link className="table-link" to={`/projects/${row.id}`}>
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
    align: /** @type {const} */ ('right'),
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
  const queryClient = useQueryClient()
  const [formOpen, setFormOpen] = useState(false)
  const titleInput = useRef(null)
  const [values, setValues] = useState(EMPTY_VALUES)
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}))
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [createdTitle, setCreatedTitle] = useState('')
  const [cursors, setCursors] = useState([null])
  const cursor = cursors.at(-1)

  const projectsQuery = useQuery({
    queryKey: ['projects', cursor],
    queryFn: ({ signal }) =>
      api.get(cursor ? `/projects/page?after=${encodeURIComponent(cursor)}` : '/projects/page', {
        signal,
      }),
  })

  const projects = projectsQuery.data?.items ?? []
  const nextCursor = projectsQuery.data?.next_cursor
  const trackedBudgets = projects
    .map((project) => project.budget_limit)
    .filter((value) => value !== null && value !== undefined)
  const summaryItems = [
    {
      label: 'Projects shown',
      value: projects.length,
      detail: cursor ? 'On this page' : 'In your workspace',
    },
    {
      label: 'AI audits on',
      value: projects.filter((project) => project.ai_enabled).length,
      detail: 'Enabled for these projects',
    },
    {
      label: 'Budget tracked',
      value:
        trackedBudgets.length > 0
          ? amountFormat.format(trackedBudgets.reduce((total, value) => total + Number(value), 0))
          : '—',
      detail: 'Combined budget limit',
    },
    {
      label: 'Deadlines set',
      value: projects.filter((project) => project.deadline).length,
      detail: 'Projects with a deadline',
    },
  ]

  useEffect(() => {
    if (formOpen) titleInput.current?.focus()
  }, [formOpen])

  const update = (field) => (event) => {
    const value = field === 'ai_enabled' ? event.target.checked : event.target.value
    setValues((current) => ({ ...current, [field]: value }))
  }

  const handleCreate = async (event) => {
    event.preventDefault()
    const nextErrors = /** @type {Record<string, string>} */ ({})
    if (!values.title.trim()) nextErrors.title = 'Give the project a title.'
    if (values.budget_limit !== '' && Number(values.budget_limit) < 0) {
      nextErrors.budget_limit = 'Use zero or a positive amount.'
    }
    setErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    try {
      const project = await createProject({
        title: values.title.trim(),
        description: values.description.trim() || null,
        budget_limit: values.budget_limit === '' ? null : Number(values.budget_limit),
        deadline: values.deadline === '' ? null : values.deadline,
        ai_enabled: values.ai_enabled,
      })
      setValues(EMPTY_VALUES)
      setFormOpen(false)
      setCreatedTitle(values.title.trim())
      trackEvent('project_created')
      trackPilotStep('pilot_project_created', project?.id)
      setCursors([null])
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
        <main className="page" id="main-content" tabIndex={-1}>
          <PageHeader
            title="Projects"
            description="Each project holds its own requirements, baselines, trace links and change history."
            actions={
              <>
                {projects.length > 0 && (
                  <Link
                    className="button"
                    to="/start"
                    onClick={() => trackEvent('guided_project_creation_started')}
                  >
                    Guided setup
                  </Link>
                )}
                {(formOpen || projects.length > 0) && (
                  <button
                    type="button"
                    className={formOpen ? 'button' : 'button button--primary'}
                    onClick={() => setFormOpen((open) => !open)}
                  >
                    {formOpen ? 'Cancel' : 'New project'}
                  </button>
                )}
              </>
            }
          />
          {createdTitle && (
            <p className="inline-message" role="status">
              Created {createdTitle}.
            </p>
          )}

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
                    ref={titleInput}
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
            <div className="panel loading-lines" role="status" aria-label="Loading projects">
              <div className="loading-line" />
              <div className="loading-line" />
              <div className="loading-line loading-line--short" />
            </div>
          ) : projectsQuery.isError ? (
            <PageState title="Projects could not load" message={projectsQuery.error.message} error>
              <div className="form-actions">
                <button
                  type="button"
                  className="button button--quiet"
                  onClick={() => projectsQuery.refetch()}
                >
                  Try again
                </button>
                {cursor && (
                  <button
                    className="button button--quiet"
                    type="button"
                    onClick={() => setCursors([null])}
                  >
                    First page
                  </button>
                )}
              </div>
            </PageState>
          ) : !projects.length && !cursor ? (
            <PageState
              title="No projects yet"
              message="Start with a short guided brief and get help shaping your first project, or create a blank project and add details later."
            >
              <div className="form-actions">
                <Link
                  className="button button--primary"
                  to="/start"
                  onClick={() => trackEvent('guided_project_creation_started')}
                >
                  Start guided setup
                </Link>
                {!formOpen && (
                  <button type="button" className="button" onClick={() => setFormOpen(true)}>
                    Create a blank project
                  </button>
                )}
              </div>
            </PageState>
          ) : (
            <>
              <MetricGrid items={summaryItems} />
              <div className="table-meta">
                <span>
                  {projects.length} {projects.length === 1 ? 'project' : 'projects'}
                </span>
                {projects.length > 1 ? (
                  <span>Click a column heading to sort this page.</span>
                ) : null}
              </div>
              <DataTable
                caption="Projects you belong to"
                columns={columns}
                rows={projects}
                emptyText="No projects on this page. Use Previous to go back."
              />
              {(nextCursor || cursor) && (
                <nav className="form-actions" aria-label="Project pages">
                  <button
                    className="button"
                    type="button"
                    disabled={!cursor}
                    onClick={() => setCursors((pages) => pages.slice(0, -1))}
                  >
                    Previous
                  </button>
                  <span aria-live="polite">Page {cursors.length}</span>
                  <button
                    className="button"
                    type="button"
                    disabled={!nextCursor}
                    onClick={() => setCursors((pages) => [...pages, nextCursor])}
                  >
                    Next
                  </button>
                </nav>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  )
}
