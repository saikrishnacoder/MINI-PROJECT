import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import useProject from '../hooks/useProject.js'
import { api } from '../api/client.js'
import FormField from '../components/FormField.jsx'
import PageHeader from '../components/PageHeader.jsx'
import ReleaseReadiness from '../components/ReleaseReadiness.jsx'
import { sourceLabel } from '../lib/workPlanLabels.js'
import { WorkTask } from '../components/WorkTask.jsx'
import { Team } from '../components/WorkPlanTeam.jsx'

export default function WorkPlanPage() {
  const { projectId } = useParams()
  const project = useProject()
  const [params, select] = useSearchParams()
  const [filter, setFilter] = useState(() => (params.get('filter') === 'mine' ? 'mine' : 'all'))
  const queryClient = useQueryClient()
  const planId = params.get('plan')
  const taskTarget = params.get('task')
  const path = `/projects/${projectId}/work-plan`
  const key = ['work-plan', projectId, planId]
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api.get(planId ? `${path}?plan_id=${planId}` : path, { signal }),
    staleTime: 0,
  })
  const data = query.data
  const canEdit = ['owner', 'approver', 'developer', 'editor'].includes(project.role)
  const canReview = ['owner', 'approver'].includes(project.role)
  const generate = useMutation({
    mutationFn: () => api.post(path, data.latest_source),
    onSuccess: (result) => {
      queryClient.setQueryData(['work-plan', projectId, result.selected.id], result)
      select({ plan: result.selected.id })
      setFilter('all')
      void queryClient.invalidateQueries({ queryKey: ['work-plan', projectId] })
    },
    onError: (error) => {
      if (error.status === 409) void query.refetch()
    },
  })
  const selected = data?.selected
  const displayedPlan = selected?.id
  const planForLatest = data?.plans.find(
    ({ source }) =>
      source.architecture_revision_id === data.latest_source?.architecture_revision_id &&
      source.prototype_revision === data.latest_source.prototype_revision,
  )
  const visibleTasks = selected?.tasks.filter((task) => {
    if (filter === 'mine') return task.assignee_id === data.current_user_id
    if (filter === 'unassigned') return !task.assignee_id
    if (filter === 'review') return task.status === 'submitted'
    if (filter === 'returned') return task.status === 'changes_requested'
    return true
  })
  useEffect(() => {
    if (taskTarget && displayedPlan && filter === 'all') {
      document.getElementById(`task-${taskTarget}`)?.focus()
    }
  }, [displayedPlan, taskTarget, filter])
  return (
    <div className="section-stack">
      <PageHeader
        title="Work plan"
        description="Assign implementation work and see the approved criteria each task needs to meet."
      />
      {query.isPending && <p role="status">Loading work plan…</p>}
      {query.isError && (
        <p role="alert">
          {query.error.message} <Link to="?">Open project work plan</Link>
        </p>
      )}
      {data && (
        <>
          <ReleaseReadiness
            readiness={data.release_readiness}
            projectId={projectId}
            source={data.latest_source}
            isLatestPlan={data.release_readiness.plan_id === selected?.id}
            canSignOff={canReview && project.status !== 'archived'}
            resetFilter={() => setFilter('all')}
            canGenerate={canEdit}
            onRefresh={() => query.refetch()}
          />
          <section className="panel stack" aria-labelledby="plan-sources-heading">
            <h2 id="plan-sources-heading">Plan sources</h2>
            {data.blocker === 'baseline' && (
              <p>
                <Link to="../baselines">Seal a requirements baseline</Link> to generate a plan.
              </p>
            )}
            {data.blocker === 'architecture' && (
              <p>
                <Link to={`../architecture?baseline=${data.baseline_id}`}>Review architecture</Link>{' '}
                for the latest baseline to generate a plan.
              </p>
            )}
            {data.latest_source && (
              <p>
                <strong>Latest inputs</strong> · {sourceLabel(data.latest_source)}
              </p>
            )}
            {selected && (
              <>
                <FormField id="work-plan-version" label="Work plan version">
                  <select
                    className="field-control"
                    value={selected.id}
                    onChange={(event) => {
                      select({ plan: event.target.value })
                      setFilter('all')
                    }}
                  >
                    {data.plans.map((plan) => (
                      <option key={plan.id} value={plan.id}>
                        {sourceLabel(plan.source)}
                      </option>
                    ))}
                  </select>
                </FormField>
                {selected.id !== planForLatest?.id && (
                  <p className="note">You’re viewing a plan from earlier project inputs.</p>
                )}
                <div className="form-actions">
                  <Link to={`../baselines#baseline-${selected.source.baseline_id}`}>
                    View baseline
                  </Link>
                  <Link
                    to={`../architecture?baseline=${selected.source.baseline_id}&revision=${selected.source.architecture_revision_id}`}
                  >
                    View architecture
                  </Link>
                  <Link
                    to={`../prototype?baseline=${selected.source.baseline_id}&revision=${selected.source.architecture_revision_id}`}
                  >
                    Open editable prototype
                  </Link>
                </div>
              </>
            )}
            {canEdit && data.latest_source && !planForLatest && (
              <div className="form-actions">
                <button
                  className="button button--primary"
                  type="button"
                  disabled={generate.isPending}
                  onClick={() => generate.mutate()}
                >
                  {generate.isPending
                    ? 'Generating…'
                    : selected
                      ? 'Generate plan from latest inputs'
                      : 'Generate work plan'}
                </button>
              </div>
            )}
            {generate.isError && (
              <p role="alert" className="field-error">
                {generate.error.message}
              </p>
            )}
          </section>
          <Team
            members={data.members}
            canAdd={project.role === 'owner'}
            path={path}
            onAdded={(member) => {
              queryClient.setQueryData(
                key,
                /** @param {ApiModels['PlanWorkspace']} current */ (current) => ({
                  ...current,
                  members: [
                    ...current.members.filter(({ user_id }) => user_id !== member.user_id),
                    member,
                  ].sort((a, b) => a.email.localeCompare(b.email)),
                }),
              )
              void queryClient.invalidateQueries({ queryKey: ['work-plan', projectId] })
            }}
          />
          {selected && (
            <section className="stack" aria-labelledby="work-plan-tasks">
              <h2 id="work-plan-tasks">Tasks</h2>
              <p>
                {selected.tasks.filter(({ status }) => status === 'approved').length} of{' '}
                {selected.tasks.length} approved
              </p>
              <FormField id="work-plan-filter" label="Show tasks">
                <select
                  className="field-control"
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                >
                  <option value="all">All tasks</option>
                  <option value="mine">My tasks</option>
                  <option value="unassigned">Unassigned</option>
                  <option value="review">Awaiting review</option>
                  <option value="returned">Changes requested</option>
                </select>
              </FormField>
              {visibleTasks.length === 0 && <p className="note">No tasks match this filter.</p>}
              {visibleTasks.map((task) => (
                <WorkTask
                  key={`${task.id}:${task.revision}`}
                  task={task}
                  snapshot={selected.snapshot}
                  members={data.members}
                  canEdit={canEdit}
                  isAssignee={task.assignee_id === data.current_user_id}
                  canReview={canReview}
                  isLatestPlan={planForLatest?.id === selected.id}
                  path={path}
                  onReload={() => query.refetch()}
                  onSaved={(updated) => {
                    queryClient.setQueryData(
                      key,
                      /** @param {ApiModels['PlanWorkspace']} current */ (current) => ({
                        ...current,
                        selected: {
                          ...current.selected,
                          tasks: current.selected.tasks.map((item) =>
                            item.id === updated.id ? updated : item,
                          ),
                        },
                      }),
                    )
                    void queryClient.invalidateQueries({ queryKey: ['work-plan', projectId] })
                  }}
                />
              ))}
            </section>
          )}
        </>
      )}
    </div>
  )
}
