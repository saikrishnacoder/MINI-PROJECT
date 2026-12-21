import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import useProject from '../hooks/useProject.js'
import { api } from '../api/client.js'
import PrototypePlayer from './PrototypePlayer.jsx'
import { prototypeRetestSearch } from '../lib/prototypeIssues.js'

export function CapturedPrototype({ projectId, issueId, requestedScreenId, baseline, revision }) {
  const project = useProject()
  const canDraft = ['editor', 'developer', 'owner'].includes(project.role)
  const capture = useQuery({
    queryKey: ['prototype-issue', projectId, issueId],
    queryFn: ({ signal }) =>
      api.get(`/projects/${projectId}/prototypes/issues/${issueId}`, { signal }),
  })
  if (capture.isPending) return <p role="status">Loading captured prototype…</p>
  if (capture.isError) return <p role="alert">{capture.error.message}</p>
  const issue = capture.data
  if (issue.architecture_revision_id !== revision.id)
    return <p role="alert">Choose the architecture revision linked to this issue.</p>
  const initialScreenId =
    issue.model.screens.find(({ id }) => id === requestedScreenId)?.id ?? issue.screen_id
  return (
    <>
      <section className="panel stack" aria-label="Captured prototype issue">
        <h2>{issue.title}</h2>
        <p className="note">
          Prototype as tested ·{' '}
          {issue.prototype_revision ? `Revision ${issue.prototype_revision}` : 'Starter prototype'}
        </p>
        <p className="workspace-text">{issue.description}</p>
        {issue.latest_retest && (
          <p role="status">
            {issue.latest_retest.outcome === 'passed'
              ? 'Resolved after a passing retest.'
              : 'Still open after a failed retest.'}
          </p>
        )}
        <div className="form-actions">
          <Link to={`?baseline=${baseline.id}&revision=${revision.id}`}>
            Open editable prototype
          </Link>
          {issue.change_id && (
            <Link to={`../changes?change=${issue.change_id}`}>Open change request</Link>
          )}
          {!issue.change_id && canDraft && (
            <Link to={`../changes?issue=${issue.id}`}>Draft a change request</Link>
          )}
          {issue.result_baseline_id && (
            <Link to={prototypeRetestSearch(issue)}>
              {issue.latest_retest?.outcome === 'passed'
                ? 'View retest result'
                : 'Retest affected flow'}
            </Link>
          )}
        </div>
      </section>
      <PrototypePlayer
        key={initialScreenId}
        initialScreenId={initialScreenId}
        model={issue.model}
        scope={baseline.manifest.requirements}
        components={revision.model.nodes}
      />
    </>
  )
}
