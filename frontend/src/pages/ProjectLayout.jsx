import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router-dom'

import { api } from '../api/client.js'
import AppHeader from '../components/AppHeader.jsx'
import PageHeader from '../components/PageHeader.jsx'
import StatusLabel from '../components/StatusLabel.jsx'
import { PROJECT_SECTIONS } from '../lib/projectSections.js'

const amountFormat = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/**
 * Shell for one project: 220px section nav, main area and a 320px facts panel.
 *
 * @returns {import('react').ReactElement}
 */
export default function ProjectLayout() {
  const { projectId } = useParams()
  const navigate = useNavigate()

  const projectQuery = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => api.get(`/projects/${projectId}`),
  })

  useEffect(() => {
    if (projectQuery.error?.status === 401) {
      navigate('/login', { replace: true })
    }
  }, [projectQuery.error, navigate])

  const project = projectQuery.data

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="sidebar-brand" to="/projects">
          Tenor
        </Link>
        <nav aria-label="Project sections">
          <p className="nav-label">Project sections</p>
          <div className="nav-group">
            {PROJECT_SECTIONS.map((section) => (
              <NavLink
                key={section.slug}
                className="nav-link"
                to={`/projects/${projectId}/${section.slug}`}
              >
                {section.label}
              </NavLink>
            ))}
          </div>
        </nav>
        <div className="sidebar-footer">
          <Link to="/projects">All projects</Link>
        </div>
      </aside>

      <div className="app-main">
        <AppHeader context={project?.title ?? 'Project'} />

        {projectQuery.isLoading ? (
          <div className="page">
            <div className="loading-lines" aria-label="Loading project">
              <div className="loading-line" />
              <div className="loading-line loading-line--short" />
            </div>
          </div>
        ) : projectQuery.isError ? (
          <div className="page">
            <PageHeader title="Project" description="This project could not be opened." />
            <div className="inline-message inline-message--error" role="alert">
              {projectQuery.error.status === 404
                ? 'The project does not exist, or you are not a member of it.'
                : projectQuery.error.message}
            </div>
            <p>
              <Link to="/projects">Back to projects</Link>
            </p>
          </div>
        ) : (
          <div className="page with-panel">
            <main>
              <Outlet key={project.id} context={project} />
            </main>

            <aside aria-label="Project facts">
              <div className="panel">
                <h2 className="panel-title">Project facts</h2>
                <dl className="facts">
                  <div className="fact">
                    <dt>Status</dt>
                    <dd>
                      <StatusLabel variant={project.status === 'active' ? 'approved' : 'draft'}>
                        {project.status}
                      </StatusLabel>
                    </dd>
                  </div>
                  <div className="fact">
                    <dt>Budget limit</dt>
                    <dd className="mono">
                      {project.budget_limit === null
                        ? 'Not set'
                        : amountFormat.format(Number(project.budget_limit))}
                    </dd>
                  </div>
                  <div className="fact">
                    <dt>Deadline</dt>
                    <dd className="mono">{project.deadline ?? 'Not set'}</dd>
                  </div>
                  <div className="fact">
                    <dt>AI audit</dt>
                    <dd>{project.ai_enabled ? 'Enabled' : 'Disabled'}</dd>
                  </div>
                  <div className="fact">
                    <dt>Project ID</dt>
                    <dd className="mono" title={project.id}>
                      {project.id.slice(0, 8)}
                    </dd>
                  </div>
                </dl>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  )
}
