import { useQuery } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router-dom'

import { api } from '../api/client.js'
import FormField from '../components/FormField.jsx'
import PageHeader from '../components/PageHeader.jsx'
import StatusLabel from '../components/StatusLabel.jsx'

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function personName(person) {
  return person?.full_name || person?.email || 'Account unavailable'
}

function ReleaseRecord({ record }) {
  const { snapshot, source } = record
  const tasks = new Map(snapshot.tasks.map((task) => [task.id, task]))
  const people = new Map(snapshot.people.map((person) => [person.id, person]))
  const screens = new Map(snapshot.prototype.screens.map((screen) => [screen.id, screen]))
  return (
    <>
      <section className="panel stack" aria-label="Release record">
        <h2>
          R{record.number} · {snapshot.project_title}
        </h2>
        <p>
          <StatusLabel variant="approved">Released</StatusLabel>{' '}
          <time dateTime={record.created_at}>{dateTime.format(new Date(record.created_at))}</time>
        </p>
        <p>
          <strong>Signed off by</strong> {personName(record.approver)} · {snapshot.approver_role}
        </p>
        {record.approver.full_name && <p className="note">{record.approver.email}</p>}
        <div>
          <h3>What shipped</h3>
          <p className="workspace-text">{record.summary}</p>
        </div>
        <p>
          Baseline B{source.baseline_version} · Architecture revision {source.architecture_number}
          {' · '}
          {source.prototype_revision
            ? `Prototype revision ${source.prototype_revision}`
            : 'Starter prototype'}
        </p>
        <div className="form-actions">
          <Link to={`../work-plan?plan=${record.plan_id}`}>View signed work plan</Link>
          <Link to={`../baselines#baseline-${source.baseline_id}`}>View sealed baseline</Link>
        </div>
        <details>
          <summary>Released components and screens</summary>
          <div className="stack">
            <div>
              <h4>Architecture components</h4>
              <ul className="workspace-list">
                {snapshot.architecture.nodes.map((node) => (
                  <li key={node.id}>
                    {node.name} · {node.responsibility}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4>Prototype screens</h4>
              <ul className="workspace-list">
                {snapshot.prototype.screens.map((screen) => (
                  <li key={screen.id}>{screen.title}</li>
                ))}
              </ul>
            </div>
          </div>
        </details>
      </section>
      <section className="panel stack" aria-labelledby="release-requirements">
        <h2 id="release-requirements">Verified requirements ({snapshot.requirements.length})</h2>
        <ul className="workspace-list">
          {snapshot.requirements.map((requirement) => (
            <li key={requirement.version_id}>
              <code>
                {requirement.key} v{requirement.version_number}
              </code>{' '}
              {requirement.text}
              <p className="workspace-text">
                <strong>Acceptance criterion</strong> {requirement.acceptance_criterion}
              </p>
              <ul className="workspace-list">
                {requirement.verified_task_ids.map((taskId) => (
                  <li key={taskId}>
                    <a href={`#release-task-${taskId}`}>{tasks.get(taskId).title}</a>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>
      <section className="stack" aria-labelledby="release-tasks">
        <h2 id="release-tasks">Verified tasks ({snapshot.tasks.length})</h2>
        {snapshot.tasks.map((task) => {
          const review = task.latest_review
          return (
            <article
              key={task.id}
              className="panel stack"
              aria-labelledby={`release-task-${task.id}`}
            >
              <h3 id={`release-task-${task.id}`}>{task.title}</h3>
              <p>
                <strong>Approved by</strong> {personName(people.get(review.reviewer_id))}
                {' · '}
                <time dateTime={review.reviewed_at}>
                  {dateTime.format(new Date(review.reviewed_at))}
                </time>
              </p>
              {task.coverage.screen_ids.length > 0 && (
                <p>
                  <strong>Screens</strong>{' '}
                  {task.coverage.screen_ids.map((id) => screens.get(id).title).join(', ')}
                </p>
              )}
              {review.evidence && (
                <div>
                  <h4>Completion evidence</h4>
                  <p className="workspace-text">{review.evidence}</p>
                </div>
              )}
              {review.review_note && (
                <p className="workspace-text">
                  <strong>Review note</strong> {review.review_note}
                </p>
              )}
            </article>
          )
        })}
      </section>
    </>
  )
}

export default function ReleasesPage() {
  const { projectId } = useParams()
  const [params, select] = useSearchParams()
  const path = `/projects/${projectId}/releases`
  const releases = useQuery({
    queryKey: ['releases', projectId],
    queryFn: ({ signal }) => api.get(path, { signal }),
  })
  const selected = params.get('release') ?? releases.data?.[0]?.id
  const record = useQuery({
    queryKey: ['release', projectId, selected],
    queryFn: ({ signal }) => api.get(`${path}/${selected}`, { signal }),
    enabled: Boolean(selected),
    staleTime: Infinity,
  })
  return (
    <div className="section-stack">
      <PageHeader
        title="Releases"
        description="Signed records of what shipped and how it was verified."
      />
      {releases.isPending && <p role="status">Loading releases…</p>}
      {releases.isError && (
        <p role="alert">
          {releases.error.message}{' '}
          <button type="button" className="button" onClick={() => releases.refetch()}>
            Retry
          </button>
        </p>
      )}
      {releases.data?.length === 0 && !selected && (
        <p>
          There are no signed releases yet. <Link to="../work-plan">Open release readiness</Link>
        </p>
      )}
      {releases.data?.length > 0 && (
        <section className="panel">
          <FormField id="release-version" label="Release record">
            <select
              className="field-control"
              value={selected}
              onChange={(event) => select({ release: event.target.value })}
            >
              {releases.data.map((release) => (
                <option key={release.id} value={release.id}>
                  R{release.number} · B{release.source.baseline_version} ·{' '}
                  {dateTime.format(new Date(release.created_at))}
                </option>
              ))}
            </select>
          </FormField>
        </section>
      )}
      {selected && record.isPending && <p role="status">Loading release record…</p>}
      {selected && record.isError && (
        <p role="alert">
          {record.error.message}{' '}
          <button
            className="button"
            type="button"
            onClick={() => (record.error.status === 404 ? select({}) : record.refetch())}
          >
            {record.error.status === 404 ? 'Open latest release' : 'Retry'}
          </button>
        </p>
      )}
      {record.data && <ReleaseRecord record={record.data} />}
    </div>
  )
}
