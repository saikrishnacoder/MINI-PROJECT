import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import useProject from '../hooks/useProject.js'

import { api } from '../api/client.js'
import PageHeader from '../components/PageHeader.jsx'
import ProjectBriefPanel from '../components/ProjectBriefPanel.jsx'
import TrialDesignViews from '../components/TrialDesignViews.jsx'
import { changeSetupSearch } from '../lib/changeSetup.js'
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

function nextStep(project, hasWorkflow) {
  const kind = project.next_action?.kind ?? 'prepare_scope'
  const change = project.next_action?.change_id
  const canWrite = ['owner', 'editor'].includes(project.role)
  const canApprove = ['owner', 'approver'].includes(project.role)
  const canDraftChange = canWrite || project.role === 'developer'
  const setup = changeSetupSearch()
  const steps = {
    prepare_scope: [
      canWrite ? 'Write your first requirement' : 'View requirements',
      `../requirements${setup}`,
      'Start with one action a user needs to complete. Give it a check your team can verify.',
    ],
    review_requirements: [
      canApprove ? 'Review requirements' : canWrite ? 'Refine requirements' : 'View requirements',
      `../requirements${setup}`,
      'Check the wording and acceptance criteria so the first scope can be approved.',
    ],
    resolve_clarification: [
      canWrite ? 'Resolve a blocking question' : 'View blocking clarifications',
      '../clarifications',
      'The scope needs an answer before it can be sealed.',
    ],
    review_audit: [
      'Review audit findings',
      '../audit',
      'Resolve the findings that block approval.',
    ],
    seal_scope: [
      canApprove ? 'Review and seal the first baseline' : 'View baseline readiness',
      `../baselines${setup}`,
      'Record the exact requirements that will be used to assess future changes.',
    ],
    review_architecture: [
      project.role === 'owner'
        ? 'Assign or check the project developer'
        : project.role === 'developer'
          ? 'Review architecture'
          : 'View architecture status',
      project.role === 'owner' ? '../team' : `../architecture${setup}`,
      'A project developer links the sealed requirements to components and planned tests.',
    ],
    draft_change: [
      canDraftChange ? 'Propose your first change' : 'View change requests',
      canDraftChange ? `../changes${changeSetupSearch({ new: '1' })}` : '../changes',
      'Pick one update to approved scope and check what it affects.',
    ],
    analyze_change: [
      canDraftChange ? 'Open the draft and analyze impact' : 'View the change proposal',
      `../changes?change=${change}`,
      'Use the reviewed links to find the components and tests that need attention.',
    ],
    review_change: [
      canApprove ? 'Review the analyzed change' : 'Read the impact report',
      `../impact?change=${change}`,
      'An owner or approver records the decision against this exact report.',
    ],
    share_change: [
      'Open the reviewed change summary',
      `../impact?change=${change}`,
      'Copy the recorded decision, affected components, and planned verification for your team.',
    ],
  }

  if (kind === 'prepare_scope' && hasWorkflow && canWrite) {
    return [
      'Draft requirements from your design',
      null,
      'Review the draft requirements and acceptance checks from your saved workflow.',
    ]
  }
  return steps[kind] ?? steps.prepare_scope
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

  return (
    <div className="section-stack">
      <PageHeader title="Overview" description="From your project brief to a reviewed change." />
      <section className="panel stack" aria-labelledby="project-next-action">
        <h2 id="project-next-action">Next action</h2>
        <p>{description}</p>
        <div className="form-actions">
          {destination ? (
            <Link className="button button--primary" to={destination}>
              {action}
            </Link>
          ) : (
            <button
              className="button button--primary"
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
