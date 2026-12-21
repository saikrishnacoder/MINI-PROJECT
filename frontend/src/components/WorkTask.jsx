import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api } from '../api/client.js'
import FormField from './FormField.jsx'
import StatusLabel from './StatusLabel.jsx'
import WorkTaskReview from './WorkTaskReview.jsx'
import { useUnsavedChanges } from '../hooks/useUnsavedChanges.js'
import { statuses, memberName } from '../lib/workPlanLabels.js'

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

export function WorkTask({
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
