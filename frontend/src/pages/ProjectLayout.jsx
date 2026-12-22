import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, NavLink, Outlet, useMatch, useParams, useSearchParams } from 'react-router-dom'

import { api } from '../api/client.js'
import AppHeader from '../components/AppHeader.jsx'
import CopilotPanel from '../components/CopilotPanel.jsx'
import PageState from '../components/PageState.jsx'
import PrototypeSetupSteps from '../components/PrototypeSetupSteps.jsx'
import StatusLabel from '../components/StatusLabel.jsx'
import { TenorBrand } from '../components/TenorBrand.jsx'
import { PROJECT_SECTIONS } from '../lib/projectSections.js'
import { inPrototypeSetup } from '../lib/prototypeSetup.js'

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
  const section = useMatch('/projects/:projectId/:section')?.params.section
  const hasInspector = section === 'requirements'
  const nav = useRef(null)
  const { projectId } = useParams()
  const [search] = useSearchParams()
  const [copilotOpen, setCopilotOpen] = useState(false)

  const projectQuery = useQuery({
    queryKey: ['project', projectId],
    queryFn: ({ signal }) => api.get(`/projects/${projectId}`, { signal }),
  })

  const project = projectQuery.data
  useEffect(() => {
    const group = nav.current
    const active = group?.querySelector('[aria-current="page"]')
    if (!active || group.scrollWidth <= group.clientWidth) return
    const item = active.getBoundingClientRect()
    const bounds = group.getBoundingClientRect()
    if (item.left < bounds.left || item.right > bounds.right) {
      group.scrollLeft += item.left - bounds.left - (bounds.width - item.width) / 2
    }
  }, [section, project?.role])

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <TenorBrand className="sidebar-brand" to="/projects" label="Tenor projects" />
        <nav aria-label="Project sections">
          <p className="nav-label">Project sections</p>
          <div className="nav-group" ref={nav}>
            {PROJECT_SECTIONS.filter(
              ({ slug }) => slug !== 'settings' || project?.role === 'owner',
            ).map((section) => (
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
        <AppHeader
          context={project?.title ?? 'Project'}
          projectRole={project?.role}
          onOpenCopilot={project ? () => setCopilotOpen(true) : undefined}
        />

        {projectQuery.isLoading ? (
          <main className="page" id="main-content" tabIndex={-1}>
            <div className="loading-lines" role="status" aria-label="Loading project">
              <div className="loading-line" />
              <div className="loading-line loading-line--short" />
            </div>
          </main>
        ) : projectQuery.isError ? (
          <main className="page" id="main-content" tabIndex={-1}>
            <h1>Project unavailable</h1>
            <PageState
              title="This project could not be opened"
              error
              message={
                projectQuery.error.status === 404
                  ? 'The link may be outdated, or your account may need access. Open a project from your list.'
                  : projectQuery.error.message
              }
            >
              <div className="form-actions">
                {projectQuery.error.status !== 404 && (
                  <button type="button" className="button" onClick={() => projectQuery.refetch()}>
                    Try again
                  </button>
                )}
                <Link to="/projects" className="button button--quiet">
                  Back to projects
                </Link>
              </div>
            </PageState>
          </main>
        ) : (
          <div className={hasInspector ? 'page' : 'page with-panel'}>
            <main className="section-stack" id="main-content" tabIndex={-1}>
              {project.trial_design?.workflow.length > 0 && inPrototypeSetup(search) && (
                <PrototypeSetupSteps
                  projectId={projectId}
                  section={section}
                  baseline={search.get('baseline')}
                  revision={search.get('revision')}
                />
              )}
              <Outlet key={project.id} context={project} />
            </main>

            {!hasInspector && (
              <aside aria-label="Project facts">
                <div className="panel">
                  <h2 className="panel-title">Project facts</h2>
                  <dl className="facts">
                    {project.workflow_stage && (
                      <div className="fact">
                        <dt>Workflow stage</dt>
                        <dd>
                          <StatusLabel>{project.workflow_stage}</StatusLabel>
                        </dd>
                      </div>
                    )}
                    <div className="fact">
                      <dt>Status</dt>
                      <dd>
                        <StatusLabel
                          variant={
                            ['active', 'released'].includes(project.status) ? 'approved' : 'draft'
                          }
                        >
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
            )}
          </div>
        )}
      </div>
      {copilotOpen && project && (
        <CopilotPanel project={project} onClose={() => setCopilotOpen(false)} />
      )}
    </div>
  )
}
