import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'

import { api } from '../api/client.js'
import { fetchAllPages } from '../api/pagination.js'
import CollaborationPanel from '../components/CollaborationPanel.jsx'
import PageHeader from '../components/PageHeader.jsx'
import StatusLabel from '../components/StatusLabel.jsx'
import useProject from '../hooks/useProject.js'
import { integrationLinks, readIntegrations } from '../lib/integrations.js'
import {
  buildActivityFeed,
  buildHealth,
  buildNotifications,
  buildProjectReport,
  downloadTextFile,
  formatDateTime,
  relativeTime,
  reportFilename,
  reportToCsv,
  reportToHtml,
} from '../lib/projectInsights.js'

const TONE_VARIANT = { ok: 'approved', warn: 'suspect', risk: 'danger' }
const SEVERITY_VARIANT = { high: 'danger', medium: 'suspect', low: 'suggested' }
const ACTIVITY_FILTERS = [
  { id: 'all', label: 'All activity' },
  { id: 'requirement', label: 'Requirements' },
  { id: 'clarification', label: 'Questions' },
  { id: 'change', label: 'Changes' },
  { id: 'baseline', label: 'Baselines' },
  { id: 'release', label: 'Releases' },
]

export default function ProjectInsightsPage() {
  const project = useProject()
  const projectId = project.id
  const root = `/projects/${projectId}`
  const [activityFilter, setActivityFilter] = useState('all')
  const [exportStatus, setExportStatus] = useState('')

  const requirementsQuery = useQuery({
    queryKey: ['requirements', projectId],
    queryFn: ({ signal }) => api.get(`${root}/requirements`, { signal }),
  })
  const clarificationsQuery = useQuery({
    queryKey: ['clarifications', projectId, null],
    queryFn: ({ signal }) => api.get(`${root}/clarifications`, { signal }),
  })
  const auditQuery = useQuery({
    queryKey: ['audit-summary', projectId],
    queryFn: ({ signal }) => api.get(`${root}/audit/summary`, { signal }),
  })
  const baselinesQuery = useQuery({
    queryKey: ['baselines', projectId],
    queryFn: ({ signal }) => api.get(`${root}/baselines`, { signal }),
  })
  const workPlanQuery = useQuery({
    queryKey: ['work-plan', projectId, null],
    queryFn: ({ signal }) => api.get(`${root}/work-plan`, { signal }),
  })
  const releasesQuery = useQuery({
    queryKey: ['releases', projectId],
    queryFn: ({ signal }) => api.get(`${root}/releases`, { signal }),
  })
  const changesQuery = useQuery({
    queryKey: ['change-requests', projectId, 'all'],
    queryFn: async ({ signal }) => ({
      items: await fetchAllPages(`${root}/changes/page`, (url) => api.get(url, { signal })),
    }),
  })

  const queries = [
    requirementsQuery,
    clarificationsQuery,
    auditQuery,
    baselinesQuery,
    workPlanQuery,
    releasesQuery,
    changesQuery,
  ]
  const loading = queries.some((query) => query.isLoading)
  const failed = queries.filter((query) => query.isError)

  const data = useMemo(
    () => ({
      requirements: Array.isArray(requirementsQuery.data) ? requirementsQuery.data : [],
      clarifications: Array.isArray(clarificationsQuery.data) ? clarificationsQuery.data : [],
      audit: auditQuery.data,
      baselines: Array.isArray(baselinesQuery.data) ? baselinesQuery.data : [],
      workPlan: workPlanQuery.data,
      releases: Array.isArray(releasesQuery.data) ? releasesQuery.data : [],
      changes: changesQuery.data,
    }),
    [
      auditQuery.data,
      baselinesQuery.data,
      changesQuery.data,
      clarificationsQuery.data,
      releasesQuery.data,
      requirementsQuery.data,
      workPlanQuery.data,
    ],
  )

  const health = useMemo(() => buildHealth(data), [data])
  const notifications = useMemo(() => buildNotifications({ ...data, project }), [data, project])
  const activity = useMemo(() => buildActivityFeed(data), [data])
  const visibleActivity =
    activityFilter === 'all' ? activity : activity.filter(({ kind }) => kind === activityFilter)
  const integrationSettings = readIntegrations(projectId)
  const toolLinks = integrationLinks(integrationSettings)

  function exportReport(format) {
    const report = buildProjectReport(project, data)
    const filename = reportFilename(project, format === 'csv' ? 'csv' : 'html')
    const ok =
      format === 'csv'
        ? downloadTextFile(filename, reportToCsv(report), 'text/csv')
        : downloadTextFile(filename, reportToHtml(report), 'text/html')
    setExportStatus(
      ok
        ? format === 'csv'
          ? 'CSV report downloaded.'
          : 'Print-ready report downloaded. Open it and print or save as PDF.'
        : 'Downloads are not available in this browser.',
    )
  }

  return (
    <div className="section-stack insights-page">
      <PageHeader
        title="Insights"
        description="Project health, alerts, activity and shareable reports built from the latest saved records."
      />

      {failed.length > 0 && (
        <p className="field-error" role="alert">
          Some project records could not be loaded: {failed[0].error.message}{' '}
          <button
            type="button"
            className="button"
            onClick={() => failed.forEach((query) => query.refetch())}
          >
            Try again
          </button>
        </p>
      )}

      {loading ? (
        <p role="status">Loading project insights…</p>
      ) : failed.length ? (
        <p>Health scores and reports will be available when all project records load.</p>
      ) : (
        <>
          <section className="panel stack insights-health" aria-labelledby="health-heading">
            <div className="insights-section-head">
              <div>
                <h2 id="health-heading">Project health</h2>
                <p className="note">{health.summary}</p>
              </div>
              <div className={`health-score health-score--${health.band}`}>
                <span className="health-score-number">{health.score}</span>
                <span className="health-score-label">{health.label}</span>
              </div>
            </div>
            <div
              className="health-meter"
              role="progressbar"
              aria-label="Project health score"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={health.score}
            >
              <span style={{ width: `${health.score}%` }} />
            </div>
            <div className="metric-grid-wrap">
              <dl className="metric-grid insights-factors">
                {health.factors.map((factor) => (
                  <div className="metric-card" key={factor.id}>
                    <dt>{factor.label}</dt>
                    <dd className="metric-value">{factor.value}</dd>
                    <dd className="metric-detail">{factor.detail}</dd>
                    <dd className="insights-factor-foot">
                      <StatusLabel variant={TONE_VARIANT[factor.tone]}>
                        {factor.tone === 'ok'
                          ? 'On track'
                          : factor.tone === 'warn'
                            ? 'Watch'
                            : 'Needs action'}
                      </StatusLabel>
                      <Link to={factor.to}>Open</Link>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          <div className="insights-columns">
            <section className="panel stack" aria-labelledby="notifications-heading">
              <h2 id="notifications-heading">
                Notifications{notifications.length ? ` (${notifications.length})` : ''}
              </h2>
              {notifications.length ? (
                <ul className="notification-list">
                  {notifications.map((item) => (
                    <li className="notification-item" key={item.id}>
                      <div className="notification-head">
                        <StatusLabel variant={SEVERITY_VARIANT[item.severity]}>
                          {item.severity}
                        </StatusLabel>
                        <strong>{item.title}</strong>
                      </div>
                      {item.detail && <p className="note">{item.detail}</p>}
                      <Link to={item.to}>{item.action}</Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="note">Nothing needs attention right now.</p>
              )}
            </section>

            <section className="panel stack" aria-labelledby="reports-heading">
              <h2 id="reports-heading">Reports &amp; exports</h2>
              <p className="note">
                Export the current project state. CSV opens in Excel or Sheets; the print-ready
                report opens in a browser for printing or saving as PDF.
              </p>
              <div className="form-actions">
                <button
                  type="button"
                  className="button button--primary"
                  onClick={() => exportReport('csv')}
                >
                  Download CSV for Excel
                </button>
                <button type="button" className="button" onClick={() => exportReport('html')}>
                  Download print-ready report
                </button>
              </div>
              {exportStatus && <p role="status">{exportStatus}</p>}
              <div className="insights-integrations">
                <h3>Connected tools</h3>
                {toolLinks.length ? (
                  <ul className="insights-link-list">
                    {toolLinks.map((link) => (
                      <li key={link.id}>
                        <a href={link.href} target="_blank" rel="noreferrer">
                          {link.label}
                        </a>
                        <span className="note"> · {link.detail}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="note">
                    No GitHub or Jira links are set for this project.{' '}
                    {project.role === 'owner' ? (
                      <Link to="../settings">Configure them in Settings</Link>
                    ) : (
                      'A project owner can add them in Settings.'
                    )}
                  </p>
                )}
              </div>
            </section>
          </div>

          <CollaborationPanel project={project} health={health} notifications={notifications} />

          <section className="panel stack" aria-labelledby="activity-heading">
            <div className="insights-section-head">
              <h2 id="activity-heading">Activity timeline</h2>
              <div className="filter-chips" role="group" aria-label="Filter activity">
                {ACTIVITY_FILTERS.map((filter) => (
                  <button
                    key={filter.id}
                    type="button"
                    className="button button--quiet filter-chip"
                    aria-pressed={activityFilter === filter.id}
                    onClick={() => setActivityFilter(filter.id)}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
            </div>
            {visibleActivity.length ? (
              <ol className="activity-timeline">
                {visibleActivity.slice(0, 60).map((event) => (
                  <li className="activity-item" key={event.id}>
                    <span
                      className={`activity-dot activity-dot--${event.kind}`}
                      aria-hidden="true"
                    />
                    <div className="activity-body">
                      <div className="activity-head">
                        <Link to={event.to}>{event.title}</Link>
                        <time dateTime={event.timestamp} title={formatDateTime(event.timestamp)}>
                          {relativeTime(event.timestamp)}
                        </time>
                      </div>
                      {event.detail && <p className="note">{event.detail}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="note">No activity recorded for this filter yet.</p>
            )}
          </section>
        </>
      )}
    </div>
  )
}
