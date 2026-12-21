import { useState } from 'react'
import DataTable from './DataTable.jsx'
import FormField from './FormField.jsx'
import StatusLabel from './StatusLabel.jsx'
import { readable, severityVariant, originLabel } from '../lib/auditLabels.js'

export function QualityBreakdown({ quality }) {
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

export function FindingReview({ finding, canEdit, pending, decide, close }) {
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
