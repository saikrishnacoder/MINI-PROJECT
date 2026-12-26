import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import useProject from '../hooks/useProject.js'
import { api } from '../api/client.js'
import DataTable from '../components/DataTable.jsx'
import FormField from '../components/FormField.jsx'
import PageHeader from '../components/PageHeader.jsx'
import StatusLabel from '../components/StatusLabel.jsx'
import { readable, severityVariant, originLabel } from '../lib/auditLabels.js'
import { QualityBreakdown, FindingReview } from '../components/AuditFindings.jsx'

const pageSize = 50
const filterOptions = {
  severity: ['low', 'medium', 'high', 'critical'],
  origin: ['rule', 'ai'],
  status: ['open', 'accepted', 'dismissed', 'applied'],
}
const emptyFilters = { severity: '', origin: '', status: '' }
export default function AuditPage() {
  const { projectId } = useParams()
  const project = useProject()
  const canEdit = ['editor', 'owner'].includes(project?.role)
  const aiEnabled = Boolean(project?.ai_enabled)
  const basePath = `/projects/${projectId}`
  const queryClient = useQueryClient()
  const [filters, setFilters] = useState(emptyFilters)
  const [page, setPage] = useState(0)
  const [versionId, setVersionId] = useState('')
  const [selectedFinding, setSelectedFinding] = useState(null)
  const [notice, setNotice] = useState('')

  const summary = useQuery({
    queryKey: ['audit-summary', projectId],
    queryFn: ({ signal }) => api.get(`${basePath}/audit/summary`, { signal }),
  })
  const requirements = useQuery({
    queryKey: ['requirements', projectId],
    queryFn: ({ signal }) => api.get(`${basePath}/requirements`, { signal }),
    enabled: canEdit && aiEnabled,
  })
  const findings = useQuery({
    queryKey: ['audit-findings', projectId, filters, page],
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({
        offset: String(page * pageSize),
        limit: String(pageSize + 1),
      })
      for (const [name, value] of Object.entries(filters)) if (value) params.set(name, value)
      return api.get(`${basePath}/findings?${params}`, { signal })
    },
  })
  const active =
    requirements.data?.filter(
      (item) => !['superseded', 'rejected'].includes(item.current_status),
    ) ?? []
  const currentVersion =
    active.find((item) => item.current_version.id === versionId)?.current_version.id ??
    active[0]?.current_version.id ??
    ''
  const selected = findings.data?.find((row) => row.id === selectedFinding)

  const mutate = useMutation({
    /** @param {{url: string, data: object, kind?: string}} input */
    mutationFn: ({ url, data }) => api.post(`${basePath}${url}`, data),
    onMutate: () => setNotice(''),
    onSuccess: async (data, variables) => {
      if (data.new_version) {
        setNotice(
          `Created ${data.finding.requirement_key} v${data.new_version.version_number} as a new draft.`,
        )
      } else if (data.finding) {
        setNotice(`Finding ${data.finding.status}.`)
      } else if (variables.kind === 'nfr') {
        setNotice(`Saved ${data.recommendations.length} project NFR recommendations.`)
      } else if (variables.kind === 'semantic') {
        setNotice(
          `Saved ${data.new_findings} AI and ${data.new_rule_findings} rule findings. Discarded ${data.discarded_findings} unsupported quotes.`,
        )
      } else {
        setNotice(`Saved ${data.new_findings} rule findings.`)
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['audit-findings', projectId] }),
        queryClient.invalidateQueries({ queryKey: ['audit-summary', projectId] }),
        queryClient.invalidateQueries({ queryKey: ['project', projectId] }),
        queryClient.invalidateQueries({ queryKey: ['work-plan', projectId] }),
        queryClient.invalidateQueries({ queryKey: ['baseline-candidate', projectId] }),
        queryClient.invalidateQueries({ queryKey: ['requirements', projectId] }),
        ...(data.new_version
          ? [queryClient.invalidateQueries({ queryKey: ['requirement-versions', projectId] })]
          : []),
      ])
    },
    onError: (error) => {
      if (error.status === 409)
        queryClient.invalidateQueries({ queryKey: ['audit-findings', projectId] })
    },
  })

  const columns = [
    {
      key: 'requirement_key',
      header: 'Requirement',
      render: (row) => (
        <>
          <code>
            {row.requirement_key} v{row.version_number}
          </code>
          {!row.is_current && <p className="note">Historical</p>}
        </>
      ),
    },
    { key: 'type', header: 'Criterion', render: (row) => readable(row.type) },
    {
      key: 'origin',
      header: 'Origin',
      render: (row) => (
        <StatusLabel variant={row.origin === 'ai' ? 'suggested' : 'draft'}>
          {originLabel[row.origin]}
        </StatusLabel>
      ),
    },
    {
      key: 'severity',
      header: 'Severity',
      render: (row) => (
        <StatusLabel variant={severityVariant[row.severity]}>{readable(row.severity)}</StatusLabel>
      ),
    },
    { key: 'status', header: 'Status', render: (row) => readable(row.status) },
    {
      key: 'action',
      header: 'Action',
      sortable: false,
      render: (row) => (
        <button
          className="button button--quiet"
          type="button"
          onClick={() => setSelectedFinding(row.id)}
          aria-label={`Review ${originLabel[row.origin]} finding for ${row.requirement_key}: ${readable(row.type)}`}
        >
          Review finding
        </button>
      ),
    },
  ]

  return (
    <div className="section-stack">
      <PageHeader
        title="Audit"
        description="Check requirement quality, review grounded AI findings, and identify missing non-functional requirements."
      />
      {canEdit && (
        <section className="panel stack" aria-label="Run audits">
          <div className="form-actions">
            <button
              type="button"
              className="button"
              disabled={mutate.isPending}
              onClick={() => mutate.mutate({ url: '/audit/rules', data: {}, kind: 'rules' })}
            >
              Run rule checks
            </button>
            {aiEnabled && (
              <button
                type="button"
                className="button"
                disabled={mutate.isPending || !active.length}
                onClick={() => mutate.mutate({ url: '/audit/ai', data: {}, kind: 'nfr' })}
              >
                Check missing NFRs
              </button>
            )}
          </div>
          {aiEnabled ? (
            <>
              <FormField id="audit-version" label="Requirement version for semantic audit">
                <select
                  className="field-control"
                  value={currentVersion}
                  onChange={(event) => setVersionId(event.target.value)}
                >
                  {!active.length && <option value="">No active requirements</option>}
                  {active.map((item) => (
                    <option key={item.current_version.id} value={item.current_version.id}>
                      {item.key} v{item.current_version.version_number} ·{' '}
                      {item.current_version.text.slice(0, 90)}
                    </option>
                  ))}
                </select>
              </FormField>
              {requirements.isError && (
                <p className="field-error" role="alert">
                  {requirements.error.message}
                </p>
              )}
              <div className="form-actions">
                <button
                  type="button"
                  className="button button--primary"
                  disabled={mutate.isPending || !currentVersion}
                  onClick={() =>
                    mutate.mutate({
                      url: '/audit/ai',
                      data: { requirement_version_id: currentVersion },
                      kind: 'semantic',
                    })
                  }
                >
                  Run semantic audit
                </button>
              </div>
            </>
          ) : (
            <p className="note">AI is disabled for this project. Rule checks are available.</p>
          )}
        </section>
      )}
      {notice && (
        <p className="inline-message" role="status">
          {notice}
        </p>
      )}
      {mutate.isError && (
        <p className="inline-message inline-message--error" role="alert">
          {mutate.error.message}
        </p>
      )}
      <section className="section-stack" aria-label="Audit findings">
        <h2>Findings</h2>
        <div className="form-grid">
          {Object.entries(filterOptions).map(([field, values]) => (
            <FormField key={field} id={`audit-filter-${field}`} label={readable(field)}>
              <select
                className="field-control"
                value={filters[field]}
                onChange={(event) => {
                  setFilters((previous) => ({ ...previous, [field]: event.target.value }))
                  setPage(0)
                  setSelectedFinding(null)
                }}
              >
                <option value="">All</option>
                {values.map((value) => (
                  <option key={value} value={value}>
                    {originLabel[value] ?? readable(value)}
                  </option>
                ))}
              </select>
            </FormField>
          ))}
        </div>
        {findings.isPending && <p role="status">Loading findings…</p>}
        {findings.isError && <p role="alert">{findings.error.message}</p>}
        {findings.data && (
          <div className="table-section">
            <p className="note">Sorting applies to the current page.</p>
            <DataTable
              columns={columns}
              rows={findings.data.slice(0, pageSize)}
              caption="Rule and AI findings"
              emptyText="No findings match these filters."
            />
          </div>
        )}
        {(page > 0 || findings.data?.length > pageSize) && (
          <div className="form-actions">
            <button
              type="button"
              className="button"
              disabled={page === 0 || findings.isFetching}
              onClick={() => setPage(page - 1)}
            >
              Previous findings
            </button>
            <button
              type="button"
              className="button"
              disabled={findings.isFetching || !(findings.data?.length > pageSize)}
              onClick={() => setPage(page + 1)}
            >
              Next findings
            </button>
          </div>
        )}
        {selected && (
          <FindingReview
            key={selected.id}
            finding={selected}
            canEdit={canEdit}
            pending={mutate.isPending}
            close={() => setSelectedFinding(null)}
            decide={(decision, reason) =>
              mutate.mutate({
                url: `/findings/${selected.id}/decision`,
                data: { decision, ...(reason ? { reason } : {}) },
              })
            }
          />
        )}
      </section>
      {summary.isPending && <p role="status">Loading audit summary…</p>}
      {summary.isError && <p role="alert">{summary.error.message}</p>}
      {summary.data && (
        <>
          <QualityBreakdown quality={summary.data.quality} />
          <section className="section-stack" aria-label="Missing NFR recommendations">
            <h2>Project NFR recommendations</h2>
            {!summary.data.nfr_execution_id && (
              <p className="note">Run a project NFR check to review potential gaps.</p>
            )}
            {summary.data.nfr_execution_id && !summary.data.recommendations.length && (
              <p className="note">The latest check returned no recommendations.</p>
            )}
            {summary.data.recommendations.map(({ id, recommendation }) => (
              <article key={id} className="panel stack">
                <h3>
                  {readable(recommendation.category)}{' '}
                  <StatusLabel variant="suggested">Recommendation</StatusLabel>
                </h3>
                <p className="workspace-text">{recommendation.gap}</p>
                <p className="workspace-text">{recommendation.suggestion}</p>
              </article>
            ))}
          </section>
        </>
      )}
      <Link to="../requirements">View requirements and version history</Link>
    </div>
  )
}
