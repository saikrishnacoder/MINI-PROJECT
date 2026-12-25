import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'

import { api } from '../api/client.js'
import { useSessionEmail } from '../hooks/useSession.js'
import {
  buildMailtoUrl,
  buildStakeholderUpdate,
  defaultRecipients,
  teamMembers,
  updateToText,
} from '../lib/collaboration.js'

export default function CollaborationPanel({ project, health, notifications }) {
  const projectId = project.id
  const currentEmail = useSessionEmail()
  const [selection, setSelection] = useState(/** @type {string[]|null} */ (null))
  const [status, setStatus] = useState('')

  const teamQuery = useQuery({
    queryKey: ['project-team', projectId],
    queryFn: ({ signal }) => api.get(`/projects/${projectId}/team`, { signal }),
  })

  const members = useMemo(
    () => teamMembers(teamQuery.data, { currentEmail }),
    [currentEmail, teamQuery.data],
  )
  const recipients = selection ?? defaultRecipients(members)
  const update = useMemo(
    () =>
      buildStakeholderUpdate({
        project,
        health,
        notifications,
        senderEmail: currentEmail ?? '',
        projectUrl:
          typeof window !== 'undefined'
            ? `${window.location.origin}/projects/${projectId}/insights`
            : '',
      }),
    [currentEmail, health, notifications, project, projectId],
  )
  const mailtoUrl = buildMailtoUrl({ to: recipients, subject: update.subject, body: update.body })

  function toggle(email) {
    setStatus('')
    setSelection((current) => {
      const active = current ?? defaultRecipients(members)
      return active.includes(email) ? active.filter((item) => item !== email) : [...active, email]
    })
  }

  async function copyUpdate() {
    const text = updateToText(update, recipients)
    try {
      await navigator.clipboard.writeText(text)
      setStatus('Update copied.')
    } catch {
      setStatus('Copy failed. Select the preview text and copy it manually.')
    }
  }

  return (
    <section className="panel stack collaboration-panel" aria-labelledby="collaboration-heading">
      <h2 id="collaboration-heading">Stakeholder update</h2>
      <p className="note">
        Draft a status message from the current health score and open alerts, then open it in your
        email app or copy it into chat.
      </p>

      {teamQuery.isPending && <p role="status">Loading project team…</p>}
      {teamQuery.isError && (
        <p role="alert">
          Project team could not be loaded: {teamQuery.error.message}{' '}
          <button type="button" className="button" onClick={() => teamQuery.refetch()}>
            Try again
          </button>
        </p>
      )}

      {members.length > 0 ? (
        <fieldset className="collaboration-team">
          <legend>Send to</legend>
          <ul className="collaboration-member-list">
            {members.map((member) => (
              <li key={member.id}>
                <label className="collaboration-checkbox">
                  <input
                    type="checkbox"
                    checked={recipients.includes(member.email)}
                    disabled={member.isCurrentUser}
                    onChange={() => toggle(member.email)}
                  />
                  <span>
                    {member.name}
                    {member.isCurrentUser ? ' (you)' : ''} · {member.roleLabel}
                    {!member.isCurrentUser && <span className="note"> · {member.email}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      ) : (
        !teamQuery.isPending && (
          <p className="note">
            No teammates are listed yet. <Link to="../team">Invite the project team</Link> to
            address updates to them.
          </p>
        )
      )}

      <div className="collaboration-preview">
        <p>
          <strong>Subject:</strong> {update.subject}
        </p>
        <pre role="region" tabIndex={0} className="collaboration-body" aria-label="Update preview">
          {update.body}
        </pre>
      </div>

      <div className="form-actions">
        {recipients.length > 0 ? (
          <a className="button button--primary" href={mailtoUrl}>
            Open in email app
          </a>
        ) : (
          <span className="note">Select at least one teammate to address the update.</span>
        )}
        <button type="button" className="button" onClick={copyUpdate}>
          Copy update
        </button>
      </div>
      {status && <p role="status">{status}</p>}
    </section>
  )
}
