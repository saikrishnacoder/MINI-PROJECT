import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import useProject from '../hooks/useProject.js'

import { api } from '../api/client.js'
import FormField from '../components/FormField.jsx'
import PageHeader from '../components/PageHeader.jsx'
import ReleaseReadiness from '../components/ReleaseReadiness.jsx'
import StatusLabel from '../components/StatusLabel.jsx'
import WorkTaskReview from '../components/WorkTaskReview.jsx'
import { useUnsavedChanges } from '../hooks/useUnsavedChanges.js'

const statuses = /** @type {const} */ ([
  { value: 'todo', label: 'To do', variant: 'draft' },
  { value: 'in_progress', label: 'In progress', variant: 'suggested' },
  { value: 'submitted', label: 'Awaiting review', variant: 'suggested' },
  { value: 'changes_requested', label: 'Changes requested', variant: 'suspect' },
  { value: 'approved', label: 'Approved', variant: 'approved' },
])

function sourceLabel(source) {
  const prototype = source.prototype_revision
    ? `Prototype revision ${source.prototype_revision}`
    : 'Starter prototype'
  return `B${source.baseline_version} · Architecture revision ${source.architecture_number} · ${prototype}`
}

function memberName(member) {
  return member?.full_name || member?.email || 'Unassigned'
}

function TaskCoverage({ coverage, snapshot, requirements, isLatestPlan }) {
  const screens = snapshot.screens.filter(({ id }) => coverage.screen_ids.includes(id))
  const components = snapshot.components.filter(({ id }) => coverage.component_ids.includes(id))
  return (
    <details>
      <summary>
        {requirements.length} {requirements.length === 1 ? 'requirement' : 'requirements'} ·{' '}
        {screens.length} {screens.length === 1 ? 'screen' : 'screens'} · {components.length}{' '}
        {components.length === 1 ? 'component' : 'components'}
      </summary>
      <div className="stack">
        {screens.length > 0 && (
          <div>
            <h4>Prototype screens</h4>
            <ul className="workspace-list">
              {screens.map((screen) => (
                <li key={screen.id}>
                  {isLatestPlan ? (
                    <Link
                      to={`../prototype?baseline=${snapshot.source.baseline_id}&revision=${snapshot.source.architecture_revision_id}&screen=${screen.id}`}
                    >
                      {screen.title}
                    </Link>
                  ) : (
                    <strong>{screen.title}</strong>
                  )}
                  {screen.body && <p className="workspace-text">{screen.body}</p>}
                </li>
              ))}
            </ul>
          </div>
        )}
        {components.length > 0 && (
          <div>
            <h4>Architecture components</h4>
            <ul className="workspace-list">
              {components.map((component) => (
                <li key={component.id}>
                  <strong>{component.name}</strong>
                  <p className="workspace-text">{component.responsibility}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div>
          <h4>Requirements and acceptance criteria</h4>
          {requirements.length === 0 ? (
            <p className="note">No approved requirement is linked to this task’s source.</p>
          ) : (
            <ul className="workspace-list">
              {requirements.map((requirement) => (
                <li key={requirement.version_id}>
                  <code>
                    {requirement.key} v{requirement.version_number}
                  </code>{' '}
                  {requirement.text}
                  <p className="workspace-text">
                    <strong>Acceptance criterion</strong> {requirement.acceptance_criterion}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </details>
  )
}

function WorkTask({
  task,
  snapshot,
  members,
  canEdit,
  isAssignee,
  canReview,
  isLatestPlan,
  path,
  onSaved,
  onReload,
}) {
  const [title, setTitle] = useState(task.title)
  const [assignee, setAssignee] = useState(task.assignee_id ?? '')
  const [status, setStatus] = useState(task.status)
  const taskStatus = statuses.find(({ value }) => value === task.status)
  const editable = !['submitted', 'approved'].includes(task.status)
  const requirements = snapshot.requirements.filter(({ version_id }) =>
    task.coverage.requirement_version_ids.includes(version_id),
  )
  const save = useMutation({
    mutationFn: () =>
      api.patch(`${path}/tasks/${task.id}`, {
        expected_revision: task.revision,
        ...(status !== task.status ? { status } : {}),
        ...(canEdit ? { title: title.trim(), assignee_id: assignee || null } : {}),
      }),
    onSuccess: onSaved,
  })
  const dirty =
    title.trim() !== task.title || assignee !== (task.assignee_id ?? '') || status !== task.status
  useUnsavedChanges(editable && (canEdit || isAssignee) && dirty)
  return (
    <article className="panel stack" aria-labelledby={`task-${task.id}`}>
      <h3 id={`task-${task.id}`} tabIndex={-1}>
        {task.title}
      </h3>
      <p>
        <StatusLabel variant={taskStatus.variant}>{taskStatus.label}</StatusLabel> ·{' '}
        {memberName(members.find(({ user_id }) => user_id === task.assignee_id))}
      </p>
      <TaskCoverage
        coverage={task.coverage}
        snapshot={snapshot}
        requirements={requirements}
        isLatestPlan={isLatestPlan}
      />
      {editable && (canEdit || isAssignee) && (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault()
            if (dirty && title.trim() && !save.isPending) save.mutate()
          }}
        >
          <div className="form-grid">
            {canEdit && (
              <>
                <FormField id={`title-${task.id}`} label="Task title">
                  <input
                    className="field-control"
                    maxLength={180}
                    required
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                  />
                </FormField>
                <FormField id={`assignee-${task.id}`} label="Assignee">
                  <select
                    className="field-control"
                    value={assignee}
                    onChange={(event) => setAssignee(event.target.value)}
                  >
                    <option value="">Unassigned</option>
                    {members.map((member) => (
                      <option key={member.user_id} value={member.user_id}>
                        {member.full_name ? `${member.full_name} (${member.email})` : member.email}
                      </option>
                    ))}
                  </select>
                </FormField>
              </>
            )}
            <FormField id={`status-${task.id}`} label="Task status">
              <select
                className="field-control"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                {task.status === 'changes_requested' && (
                  <option value="changes_requested" disabled>
                    Changes requested
                  </option>
                )}
                {statuses.slice(0, 2).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
          {save.isError && (
            <p role="alert" className="field-error">
              {save.error.message}
            </p>
          )}
          <div className="form-actions">
            <button
              type="submit"
              className="button"
              disabled={!dirty || !title.trim() || save.isPending}
            >
              {save.isPending ? 'Saving…' : 'Save task'}
            </button>
            {save.error?.status === 409 && (
              <button type="button" className="button" onClick={onReload}>
                Reload task
              </button>
            )}
          </div>
        </form>
      )}
      <WorkTaskReview
        task={task}
        requirements={requirements}
        canSubmit={editable && (isAssignee || (canEdit && !task.assignee_id))}
        canReview={canReview && task.status === 'submitted'}
        dirty={dirty || save.isPending}
        path={`${path}/tasks/${task.id}`}
        onSaved={onSaved}
        onReload={onReload}
      />
    </article>
  )
}

function Team({ members, canAdd, path, onAdded }) {
  const [email, setEmail] = useState('')
  const add = useMutation({
    mutationFn: () => api.post(`${path}/members`, { email: email.trim() }),
    onSuccess: (member) => {
      onAdded(member)
      setEmail('')
    },
  })
  return (
    <details className="panel">
      <summary>Project team ({members.length})</summary>
      <div className="stack">
        <ul className="workspace-list">
          {members.map((member) => (
            <li key={member.user_id}>
              {memberName(member)} · {member.role}
            </li>
          ))}
        </ul>
        {canAdd && (
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault()
              if (!add.isPending && email.trim()) add.mutate()
            }}
          >
            <FormField
              id="work-plan-team-email"
              label="Teammate’s Tenor email"
              hint="Adds an existing Tenor account with read access and permission to update their own task status."
            >
              <input
                className="field-control"
                type="email"
                maxLength={320}
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </FormField>
            <div className="form-actions">
              <button type="submit" className="button" disabled={!email.trim() || add.isPending}>
                {add.isPending ? 'Adding…' : 'Add teammate'}
              </button>
            </div>
            {add.isSuccess && <p role="status">{memberName(add.data)} is on the project team.</p>}
            {add.isError && (
              <p role="alert" className="field-error">
                {add.error.message}
              </p>
            )}
          </form>
        )}
      </div>
    </details>
  )
}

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
    queryFn: () => api.get(planId ? `${path}?plan_id=${planId}` : path),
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
