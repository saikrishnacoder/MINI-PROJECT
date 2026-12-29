import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, Outlet, useMatch, useParams, useSearchParams } from 'react-router-dom'
import { ClipboardList } from 'lucide-react'

import { api } from '../api/client.js'
import AppHeader from '../components/AppHeader.jsx'
import CopilotPanel from '../components/CopilotPanel.jsx'
import PageState from '../components/PageState.jsx'
import PrototypeSetupSteps from '../components/PrototypeSetupSteps.jsx'
import StatusLabel from '../components/StatusLabel.jsx'
import ProjectNavigation from '../components/ProjectNavigation.jsx'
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
  const { projectId } = useParams()
  const [search] = useSearchParams()
  const [copilotOpen, setCopilotOpen] = useState(false)

  const projectQuery = useQuery({
    queryKey: ['project', projectId],
    queryFn: ({ signal }) => api.get(`/projects/${projectId}`, { signal }),
  })

  const project = projectQuery.data
  return (
    <div className="app-shell">
      <ProjectNavigation projectId={projectId} role={project?.role} />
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
              <Outlet key={section} context={project} />
            </main>

            {!hasInspector && (
              <aside aria-label="Project facts">
                <section className="panel project-facts-card" aria-labelledby="project-facts-title">
                  <header>
                    <ClipboardList size={19} aria-hidden="true" />
                    <h2 className="panel-title" id="project-facts-title">
                      Project facts
                    </h2>
                  </header>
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
                </section>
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
