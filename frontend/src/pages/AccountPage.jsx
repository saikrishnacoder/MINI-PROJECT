import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'

import { api, getSessionEmail } from '../api/client.js'
import { fetchAllPages } from '../api/pagination.js'
import AppHeader from '../components/AppHeader.jsx'
import PageHeader from '../components/PageHeader.jsx'
import {
  buildAccountExport,
  clearLocalPreferences,
  collectLocalPreferences,
} from '../lib/accountData.js'
import { downloadTextFile } from '../lib/projectInsights.js'

export default function AccountPage() {
  const email = getSessionEmail() ?? ''
  const [status, setStatus] = useState('')
  const preferences = collectLocalPreferences()
  const preferenceCount =
    Object.keys(preferences.local).length + Object.keys(preferences.session).length
  const errorCount = preferences.session['tenor.error-log.v1']
    ? (() => {
        try {
          const parsed = JSON.parse(preferences.session['tenor.error-log.v1'])
          return Array.isArray(parsed) ? parsed.length : 0
        } catch {
          return 0
        }
      })()
    : 0
  const projectsQuery = useQuery({
    queryKey: ['account-projects', email],
    queryFn: ({ signal }) => fetchAllPages('/projects/page', (url) => api.get(url, { signal })),
  })

  function exportData() {
    if (projectsQuery.isError) {
      setStatus('Projects could not be loaded, so the export was not created.')
      return
    }
    const payload = buildAccountExport({
      email,
      projects: Array.isArray(projectsQuery.data) ? projectsQuery.data : [],
    })
    const ok = downloadTextFile(
      'tenor-account-data.json',
      JSON.stringify(payload, null, 2),
      'application/json',
    )
    setStatus(
      ok
        ? `Export downloaded with ${payload.summary.projectCount} project${
            payload.summary.projectCount === 1 ? '' : 's'
          }.`
        : 'Downloads are not available in this browser.',
    )
  }

  function clearData() {
    const removed = clearLocalPreferences()
    setStatus(
      removed.length
        ? `Removed ${removed.length} saved setting${removed.length === 1 ? '' : 's'} from this browser.`
        : 'There were no saved settings on this browser.',
    )
  }

  return (
    <div className="app-shell app-shell--plain">
      <div className="app-main">
        <AppHeader context="Account" />
        <main className="page" id="main-content" tabIndex={-1}>
          <div className="section-stack account-page">
            <PageHeader
              title="Account and privacy"
              description="Download project summaries and control what this browser keeps."
            />
            <section className="panel stack" aria-labelledby="session-heading">
              <h2 id="session-heading">Session</h2>
              <p>
                Signed in as <strong>{email}</strong>.
              </p>
              <p className="note">
                Signing out from the header also clears this session in your other open Tenor tabs
                in this browser. On a shared computer, sign out before leaving.
              </p>
            </section>

            <section className="panel stack" aria-labelledby="export-heading">
              <h2 id="export-heading">Download my data</h2>
              <p className="note">
                Creates a JSON file with your account email, summaries of projects you can access
                and the settings saved in this browser.
              </p>
              {projectsQuery.isError && (
                <p role="alert">
                  Projects could not be loaded: {projectsQuery.error.message}{' '}
                  <button type="button" className="button" onClick={() => projectsQuery.refetch()}>
                    Try again
                  </button>
                </p>
              )}
              <div>
                <button
                  type="button"
                  className="button button--primary"
                  disabled={projectsQuery.isLoading}
                  aria-disabled={projectsQuery.isLoading}
                  onClick={exportData}
                >
                  {projectsQuery.isLoading ? 'Loading projects…' : 'Download account data'}
                </button>
              </div>
            </section>

            <section className="panel stack" aria-labelledby="local-heading">
              <h2 id="local-heading">Data stored on this device</h2>
              <p>
                This browser holds {preferenceCount} Tenor setting
                {preferenceCount === 1 ? '' : 's'} (theme choice, saved maps, drafts and integration
                links).
                {errorCount > 0 &&
                  ` It also keeps ${errorCount} recent error diagnostic${errorCount === 1 ? '' : 's'} for support.`}
              </p>
              <div className="form-actions">
                <button type="button" className="button" onClick={clearData}>
                  Clear data on this device
                </button>
              </div>
              <p className="note">
                Clearing device data does not delete projects on the server or sign you out.
              </p>
              {status && <p role="status">{status}</p>}
            </section>
          </div>
        </main>
      </div>
    </div>
  )
}
