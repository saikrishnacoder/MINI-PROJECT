import { Link } from 'react-router-dom'
import { prototypeIssueLink } from '../lib/prototypeIssues.js'

export default function PrototypeIssueSource({ issue, scope }) {
  const linked = scope.filter(({ version_id }) =>
    issue.requirement_version_ids.includes(version_id),
  )
  return (
    <section className="panel stack" aria-label="Prototype issue source">
      <h3>{issue.guest_feedback ? 'Guest feedback' : 'Prototype issue'}</h3>
      <p>
        <strong>{issue.title}</strong>
      </p>
      <p className="workspace-text">{issue.description}</p>
      <p>
        <Link to={prototypeIssueLink(issue)}>{issue.screen_title}</Link> ·{' '}
        {issue.prototype_revision
          ? `Prototype revision ${issue.prototype_revision}`
          : 'Starter prototype'}
      </p>
      {linked.length ? (
        <ul aria-label="Requirements linked to the issue screen">
          {linked.map(({ key, version_number, version_id, text }) => (
            <li key={version_id}>
              <code>
                {key} v{version_number}
              </code>{' '}
              {text}
            </li>
          ))}
        </ul>
      ) : (
        <p className="note">
          {issue.requirement_version_ids.length
            ? `${issue.requirement_version_ids.length} approved requirements were linked to this screen.`
            : 'The flagged screen had no requirement links.'}
        </p>
      )}
    </section>
  )
}
