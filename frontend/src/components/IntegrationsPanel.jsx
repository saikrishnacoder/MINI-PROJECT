import { useState } from 'react'

import FormField from './FormField.jsx'
import {
  integrationLinks,
  readIntegrations,
  saveIntegrations,
  validateIntegrations,
} from '../lib/integrations.js'

export default function IntegrationsPanel({ projectId }) {
  const initial = readIntegrations(projectId)
  const [draft, setDraft] = useState(initial)
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}))
  const [status, setStatus] = useState('')
  const saved = readIntegrations(projectId)
  const preview = integrationLinks(initial, 'REQ-1')

  function update(field, value) {
    setDraft((current) => ({ ...current, [field]: value }))
    setStatus('')
  }

  function submit(event) {
    event.preventDefault()
    const result = validateIntegrations(draft)
    setErrors(result.errors)
    if (!result.ok) return
    const ok = saveIntegrations(projectId, result.settings)
    setStatus(
      ok ? 'Integration links saved for this browser.' : 'This browser blocked local storage.',
    )
  }

  function clear() {
    saveIntegrations(projectId, {})
    setDraft({ githubRepo: '', jiraSite: '', jiraProject: '' })
    setErrors({})
    setStatus('Integration links removed.')
  }

  return (
    <section className="panel stack" aria-labelledby="integrations-heading">
      <h2 id="integrations-heading">GitHub and Jira links</h2>
      <p className="note">
        Store repository and project links in this browser to open matching issues from Tenor.
        Access tokens are never kept on this device.
      </p>
      <form className="stack" onSubmit={submit} noValidate>
        <FormField
          id="integration-github"
          label="GitHub repository"
          hint="For example owner/repo or https://github.com/owner/repo"
          error={errors.githubRepo}
        >
          <input
            id="integration-github"
            className="field-control"
            value={draft.githubRepo}
            placeholder="owner/repo"
            autoComplete="off"
            onChange={(event) => update('githubRepo', event.target.value)}
          />
        </FormField>
        <FormField
          id="integration-jira-site"
          label="Jira site"
          hint="Your Jira Cloud site, such as your-team.atlassian.net"
          error={errors.jiraSite}
        >
          <input
            id="integration-jira-site"
            className="field-control"
            value={draft.jiraSite}
            placeholder="your-team.atlassian.net"
            autoComplete="off"
            onChange={(event) => update('jiraSite', event.target.value)}
          />
        </FormField>
        <FormField
          id="integration-jira-project"
          label="Jira project key"
          hint="Project key such as TENOR"
          error={errors.jiraProject}
        >
          <input
            id="integration-jira-project"
            className="field-control"
            value={draft.jiraProject}
            placeholder="TENOR"
            autoComplete="off"
            onChange={(event) => update('jiraProject', event.target.value)}
          />
        </FormField>
        <div className="form-actions">
          <button type="submit" className="button button--primary">
            Save integration links
          </button>
          {(saved.githubRepo || saved.jiraSite || saved.jiraProject) && (
            <button type="button" className="button button--quiet" onClick={clear}>
              Remove links
            </button>
          )}
        </div>
        {status && <p role="status">{status}</p>}
      </form>
      {preview.length > 0 && (
        <div className="stack">
          <h3>Preview for REQ-1</h3>
          <ul className="insights-link-list">
            {preview.map((link) => (
              <li key={link.id}>
                <a href={link.href} target="_blank" rel="noreferrer">
                  {link.label}
                </a>
                <span className="note"> · {link.detail}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
