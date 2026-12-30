import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import useProject from '../hooks/useProject.js'

import { api } from '../api/client.js'
import MetricGrid from '../components/MetricGrid.jsx'
import OnboardingChecklist from '../components/OnboardingChecklist.jsx'
import PageHeader from '../components/PageHeader.jsx'
import ProjectBriefPanel from '../components/ProjectBriefPanel.jsx'
import RecommendationsPanel from '../components/RecommendationsPanel.jsx'
import TrialDesignViews from '../components/TrialDesignViews.jsx'
import { changeSetupSearch } from '../lib/changeSetup.js'
import { clientApproval, nextStep } from '../lib/nextAction.js'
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
          <Link to="../architecture">Architecture map and component list</Link>
          <Link to="../trace-links">Linked requirements</Link>
          <Link to="../tests">Test cases</Link>
          <Link to="../impact">Change impact</Link>
        </div>
      </section>
    </div>
  )
}

export default function ProjectOverviewPage() {
  const initialProject = useProject()
  const projectQuery = useQuery({
    queryKey: ['project', initialProject.id],
    queryFn: ({ signal }) => api.get('/projects/' + initialProject.id, { signal }),
    staleTime: 0,
  })
  const project = projectQuery.data ?? initialProject
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const hasWorkflow = project.trial_design?.workflow.length > 0
  const [action, destination, description] = nextStep(project, hasWorkflow)
  const requirements = useMutation({
    mutationFn: () => api.post(`/projects/${project.id}/requirements/from-trial`, {}),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['requirements', project.id] }),
        queryClient.invalidateQueries({ queryKey: ['baseline-candidate', project.id] }),
        queryClient.invalidateQueries({ queryKey: ['project', project.id] }),
      ])
    },
  })

  function draftRequirements(search) {
    requirements.mutate(undefined, {
      onSuccess: () => navigate(`../requirements${search}`),
    })
  }

  if (project.role === 'approver') {
    const approval = clientApproval(project)
    const reviewDescription =
      project.next_action?.kind === 'prepare_scope'
        ? 'The team is preparing the scope. You can view the current requirements in the meantime.'
        : description
    const approvalPath = approval?.changeId
      ? `../impact?${new URLSearchParams({ change: approval.changeId })}`
      : '../baselines'
    return (
      <div className="section-stack">
        <PageHeader title="Project review" showRelated={false} />
        <section className="panel stack project-next-action" aria-labelledby="client-next-review">
          <h2 id="client-next-review">
            {approval?.title ??
              (project.next_action?.kind === 'review_requirements'
                ? 'Review requirements'
                : 'Waiting for the next approval')}
          </h2>
          <p>{approval?.description ?? reviewDescription}</p>
          <div className="form-actions">
            <Link
              className="button button--primary project-next-button"
              to={approval ? approvalPath : (destination ?? '../baselines')}
            >
              {approval?.changeId ? 'Review change impact' : approval ? 'Review baseline' : action}
            </Link>
          </div>
        </section>
        {project.description && (
          <section className="panel stack" aria-labelledby="overview-brief">
            <h2 id="overview-brief">Project brief</h2>
            <p className="workspace-text">{project.description}</p>
          </section>
        )}
      </div>
    )
  }

  return (
    <div className="section-stack">
      <PageHeader title="Overview" description="From your project brief to a reviewed change." />
      <section className="panel stack project-next-action" aria-labelledby="project-next-action">
        <h2 id="project-next-action">Next action</h2>
        <p>{description}</p>
        <div className="form-actions">
          {destination ? (
            <Link className="button button--primary project-next-button" to={destination}>
              {action}
            </Link>
          ) : (
            <button
              className="button button--primary project-next-button"
              type="button"
              disabled={requirements.isPending}
              onClick={() => draftRequirements(changeSetupSearch())}
            >
              {requirements.isPending ? 'Drafting requirements…' : action}
            </button>
          )}
        </div>
        {requirements.isError && (
          <p className="field-error" role="alert">
            {requirements.error.message}
          </p>
        )}
      </section>
      <MetricGrid
        label="Project at a glance"
        items={[
          { label: 'Your role', value: project.role, detail: 'Access level on this project' },
          {
            label: 'Budget limit',
            value:
              project.budget_limit === null || project.budget_limit === undefined
                ? '—'
                : Number(project.budget_limit).toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  }),
            detail: 'Recorded project budget',
          },
          {
            label: 'Deadline',
            value: project.deadline ?? 'Not set',
            detail: 'Target date for delivery',
          },
          {
            label: 'AI audit',
            value: project.ai_enabled ? 'On' : 'Off',
            detail: 'Suggestions need review',
          },
        ]}
      />
      <OnboardingChecklist project={project} />
      <RecommendationsPanel project={project} />
      {project.role === 'developer' ? (
        <DeveloperHome project={project} />
      ) : (
        <div className="form-actions">
          <Link to="../intake">Open Intake</Link>
          {hasWorkflow &&
            (destination ? (
              <Link to={`../requirements${prototypeSetupSearch()}`}>Open prototype setup</Link>
            ) : (
              <button
                className="button button--quiet"
                type="button"
                disabled={requirements.isPending}
                onClick={() => draftRequirements(prototypeSetupSearch())}
              >
                Start or resume prototype setup
              </button>
            ))}
        </div>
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
