import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import useProject from '../hooks/useProject.js'

import { api } from '../api/client.js'
import DataTable from '../components/DataTable.jsx'
import FormField from '../components/FormField.jsx'
import PageHeader from '../components/PageHeader.jsx'
import StatusLabel from '../components/StatusLabel.jsx'

const pageSize = 50
const filterOptions = {
  severity: ['low', 'medium', 'high', 'critical'],
  origin: ['rule', 'ai'],
  status: ['open', 'accepted', 'dismissed', 'applied'],
}
const emptyFilters = { severity: '', origin: '', status: '' }
const originLabel = { rule: 'Rule', ai: 'AI' }
const severityVariant = { low: 'draft', medium: 'suggested', high: 'suspect', critical: 'danger' }

function readable(value) {
  return value.replaceAll('_', ' ').replace(/^./, (initial) => initial.toUpperCase())
}

function QualityBreakdown({ quality }) {
  const columns = [
    { key: 'criterion', header: 'Criterion', render: (row) => readable(row.criterion) },
    { key: 'weight', header: 'Weight', align: /** @type {const} */ ('right') },
    { key: 'checked', header: 'Versions checked', align: /** @type {const} */ ('right') },
    {
      key: 'passed',
      header: 'Versions passed',
      align: /** @type {const} */ ('right'),
      render: (row) => (row.checked ? row.passed : '—'),
    },
  ]
  return (
    <section className="section-stack" aria-label="Quality score breakdown">
      <div className="panel stack">
        <h2>Deterministic quality score</h2>
        <p>
          {quality.score === null
            ? 'Add requirements to calculate a score.'
            : `${quality.score} / 100 across ${quality.requirement_count} active requirement version${quality.requirement_count === 1 ? '' : 's'}.`}
        </p>
        <p className="note">
          The score weights applicable rule checks. Criteria with zero checked versions are
          excluded.
        </p>
      </div>
      <DataTable
        columns={columns}
        rows={quality.breakdown}
        rowKey="criterion"
        caption="Weighted rule checks"
      />
    </section>
  )
}

function FindingReview({ finding, canEdit, pending, decide, close }) {
  const [reason, setReason] = useState('')
  return (
    <section className="panel stack" aria-label="Finding review">
      <h2>
        {finding.requirement_key} v{finding.version_number} · {readable(finding.type)}
      </h2>
      <p>
        <StatusLabel variant={finding.origin === 'ai' ? 'suggested' : 'draft'}>
          {originLabel[finding.origin]}
        </StatusLabel>{' '}
        <StatusLabel variant={severityVariant[finding.severity]}>
          {readable(finding.severity)}
        </StatusLabel>{' '}
        <StatusLabel variant="draft">{readable(finding.status)}</StatusLabel>
      </p>
      <dl className="facts">
        {finding.evidence && (
          <div className="fact">
            <dt>Evidence</dt>
            <dd className="workspace-text">
              {finding.origin === 'ai' ? <q>{finding.evidence}</q> : finding.evidence}
            </dd>
          </div>
        )}
        {finding.suggestion && (
          <div className="fact">
            <dt>Suggestion</dt>
            <dd className="workspace-text">{finding.suggestion}</dd>
          </div>
        )}
        {finding.confidence !== null && (
          <div className="fact">
            <dt>Model confidence</dt>
            <dd>{Math.round(finding.confidence * 100)}%</dd>
          </div>
        )}
        {finding.ears_rewrite && (
          <div className="fact">
            <dt>Proposed EARS rewrite</dt>
            <dd className="workspace-text">{finding.ears_rewrite}</dd>
          </div>
        )}
        {finding.decision_reason && (
          <div className="fact">
            <dt>Decision reason</dt>
            <dd className="workspace-text">{finding.decision_reason}</dd>
          </div>
        )}
      </dl>
      {!finding.is_current && (
        <p className="note">
          Historical finding. Audit the current version to obtain a rewrite it can use.
        </p>
      )}
      {canEdit && finding.status === 'open' && (
        <>
          <FormField
            id="audit-dismiss-reason"
            label="Dismissal reason"
            hint="Required when dismissing a finding."
          >
            <input
              className="field-control"
              maxLength={4000}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </FormField>
          <div className="form-actions">
            {finding.ears_rewrite && finding.is_current && (
              <button
                className="button button--primary"
                type="button"
                disabled={pending}
                onClick={() => decide('apply_rewrite')}
              >
                Apply EARS Rewrite
              </button>
            )}
            <button
              type="button"
              className="button"
              disabled={pending}
              onClick={() => decide('accept')}
            >
              Accept finding
            </button>
            <button
              type="button"
              className="button button--danger"
              disabled={pending || !reason.trim()}
              onClick={() => decide('dismiss', reason.trim())}
            >
              Dismiss finding
            </button>
          </div>
        </>
      )}
      <div className="form-actions">
        <button className="button button--quiet" type="button" onClick={close}>
          Close finding
        </button>
      </div>
    </section>
  )
}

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
    queryFn: () => api.get(`${basePath}/audit/summary`),
  })
  const requirements = useQuery({
    queryKey: ['requirements', projectId],
    queryFn: () => api.get(`${basePath}/requirements`),
    enabled: canEdit && aiEnabled,
  })
  const findings = useQuery({
    queryKey: ['audit-findings', projectId, filters, page],
    queryFn: () => {
      const params = new URLSearchParams({
        offset: String(page * pageSize),
        limit: String(pageSize),
      })
      for (const [name, value] of Object.entries(filters)) if (value) params.set(name, value)
      return api.get(`${basePath}/findings?${params}`)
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
        ...(data.new_version
          ? [
              queryClient.invalidateQueries({ queryKey: ['requirements', projectId] }),
              queryClient.invalidateQueries({ queryKey: ['requirement-versions', projectId] }),
              queryClient.invalidateQueries({ queryKey: ['baseline-candidate', projectId] }),
            ]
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
          <DataTable
            columns={columns}
            rows={findings.data}
            caption="Rule and AI findings"
            emptyText="No findings match these filters."
          />
        )}
        {(page > 0 || findings.data?.length === pageSize) && (
          <div className="form-actions">
            <button
              type="button"
              className="button"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              Previous findings
            </button>
            <button
              type="button"
              className="button"
              disabled={findings.data?.length !== pageSize}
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
