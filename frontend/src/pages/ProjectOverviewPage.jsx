import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import useProject from '../hooks/useProject.js'

import { api } from '../api/client.js'
import PageHeader from '../components/PageHeader.jsx'
import ProjectBriefPanel from '../components/ProjectBriefPanel.jsx'
import TrialDesignViews from '../components/TrialDesignViews.jsx'
import { prototypeSetupSearch } from '../lib/prototypeSetup.js'

function DeveloperHome({ project }) {
  const plan = useQuery({
    queryKey: ['work-plan', project.id, null],
    queryFn: ({ signal }) => api.get(`/projects/${project.id}/work-plan`, { signal }),
    select: (data) =>
      data.selected?.tasks.filter(({ assignee_id }) => assignee_id === data.current_user_id) ?? [],
  })
  return (
    <div className="section-stack">
      <PageHeader
        title="Design and tests"
        description="Map sealed requirements to components and record verification results."
      />
      <section className="panel stack">
        <h2>My items{plan.data ? ` (${plan.data.length})` : ''}</h2>
        {plan.isPending && <p role="status">Loading assignments…</p>}
        {plan.isError && <p role="alert">{plan.error.message}</p>}
        {plan.data?.length === 0 && <p>No assignments yet.</p>}
        <Link to="../work-plan?filter=mine">Open my work</Link>
      </section>
      <section className="panel stack">
        <h2>Technical workspace</h2>
        <div className="form-actions">
          <Link className="button button--primary" to="../architecture">
            Architecture map and component list
          </Link>
          <Link to="../trace-links">Linked requirements</Link>
          <Link to="../tests">Test cases</Link>
          <Link to="../impact">Change impact</Link>
        </div>
      </section>
    </div>
  )
}

export default function ProjectOverviewPage() {
  const project = useProject()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const reviewPath = `../requirements${prototypeSetupSearch()}`
  const hasWorkflow = project.trial_design?.workflow.length > 0
  const requirements = useMutation({
    mutationFn: () => api.post(`/projects/${project.id}/requirements/from-trial`, {}),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['requirements', project.id] }),
        queryClient.invalidateQueries({ queryKey: ['baseline-candidate', project.id] }),
      ])
    },
  })

  if (project.role === 'developer') return <DeveloperHome project={project} />

  return (
    <div className="section-stack">
      <PageHeader
        title="Overview"
        description="Review your brief and use it to start requirements intake."
        actions={
          <Link className={hasWorkflow ? 'button' : 'button button--primary'} to="../intake">
            Open Intake
          </Link>
        }
      />
      {hasWorkflow && (
        <section className="panel stack" aria-labelledby="draft-from-trial">
          <h2 id="draft-from-trial">Build a prototype from your design</h2>
          <p>
            Draft requirements from your saved workflow, review the architecture, then test and save
            a clickable prototype.
          </p>
          <div className="form-actions">
            {['owner', 'editor'].includes(project.role) && (
              <button
                className="button button--primary"
                type="button"
                disabled={requirements.isPending}
                onClick={() =>
                  requirements.mutate(undefined, { onSuccess: () => navigate(reviewPath) })
                }
              >
                {requirements.isPending
                  ? 'Drafting requirements…'
                  : 'Start or resume prototype setup'}
              </button>
            )}
            {!['owner', 'editor'].includes(project.role) && (
              <Link className="button" to={reviewPath}>
                Open prototype setup
              </Link>
            )}
          </div>
          {requirements.isError && (
            <p className="field-error" role="alert">
              {requirements.error.message}
            </p>
          )}
        </section>
      )}
      {project.trial_design && <TrialDesignViews design={project.trial_design} />}
      {project.role === 'owner' && <ProjectBriefPanel project={project} />}
      {project.role !== 'owner' && project.description && (
        <section className="panel stack" aria-labelledby="overview-brief">
          <h2 id="overview-brief">Project brief</h2>
          <p className="workspace-text">{project.description}</p>
        </section>
      )}
    </div>
  )
}
