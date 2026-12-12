import DataTable from './DataTable.jsx'
import { changeCode } from '../lib/changes.js'

const impactColumns = [
  { key: 'name', header: 'Artifact' },
  { key: 'artifact_type', header: 'Type' },
  { key: 'reach', header: 'Trace relationship' },
  {
    key: 'path',
    header: 'Explanation path',
    sortable: false,
    render: (row) => row.path.join(' → '),
  },
]
const rangeFormat = (range, suffix = '') =>
  `${range.low} / ${range.expected} / ${range.high}${suffix}`

export default function ChangeImpactReport({ run, number }) {
  const { snapshot } = run
  const estimate = snapshot.estimate
  const differingDrafts = snapshot.working_versions.filter(
    (item) => item.version_id !== item.baseline_version_id,
  )
  return (
    <div className="section-stack">
      <section className="panel stack" aria-label="Impact report">
        <h2>
          {changeCode(number)} · Proposal revision {snapshot.proposal_revision}
        </h2>
        <p>
          B{snapshot.baseline_version} · Architecture revision {snapshot.architecture_number}
        </p>
        <p className="workspace-text">{snapshot.proposal.rationale}</p>
        <dl className="facts">
          <div className="fact">
            <dt>Reviewed graph hash</dt>
            <dd className="mono">{snapshot.graph_hash}</dd>
          </div>
          <div className="fact">
            <dt>Impact report hash</dt>
            <dd className="mono">{run.hash}</dd>
          </div>
          {run.decision && (
            <div className="fact">
              <dt>Recorded decision</dt>
              <dd>
                {run.decision.decision} · {new Date(run.decision.created_at).toLocaleString()}
              </dd>
              {run.decision.note && <dd className="workspace-text">{run.decision.note}</dd>}
            </div>
          )}
        </dl>
      </section>
      <section className="stack">
        <h3>Proposed changes</h3>
        {snapshot.differences.map((item, index) => (
          <article className="panel stack" key={`${item.key ?? 'new'}-${index}`}>
            <h4>{item.key ? `${item.operation} ${item.key}` : 'Add requirement'}</h4>
            {item.before && (
              <div>
                <p className="note">Sealed wording</p>
                <p className="workspace-text">{item.before}</p>
                <p className="note workspace-text">Criterion · {item.criterion_before}</p>
              </div>
            )}
            {item.after && (
              <div>
                <p className="note">Proposed wording</p>
                <p className="workspace-text">{item.after}</p>
                <p className="note workspace-text">Criterion · {item.criterion_after}</p>
              </div>
            )}
            {item.operation === 'add' &&
              (() => {
                const addition = snapshot.proposal.operations[index]
                return (
                  <p className="note">
                    Type · {addition.type.replaceAll('_', ' ')} · Priority · {addition.priority}
                  </p>
                )
              })()}
          </article>
        ))}
      </section>
      {differingDrafts.length > 0 && (
        <section className="panel stack">
          <h3>Working versions outside the source baseline</h3>
          <p className="note">Applying this proposal preserves these versions in history.</p>
          {differingDrafts.map((item) => (
            <div key={item.version_id}>
              <h4>
                {item.key} v{item.number}
              </h4>
              <p className="workspace-text">{item.text}</p>
              {item.acceptance_criterion && (
                <p className="note workspace-text">Criterion · {item.acceptance_criterion}</p>
              )}
            </div>
          ))}
        </section>
      )}
      <section className="stack">
        <h3>Artifacts to review</h3>
        <p className="note">
          Direct and transitive paths follow reviewed links. Related paths start from scope selected
          for a proposed addition.
        </p>
        <DataTable
          caption="Affected artifacts"
          columns={impactColumns}
          rows={snapshot.impacts.map((item) => ({
            ...item,
            id: `${item.artifact_type}:${item.artifact_id}`,
          }))}
          emptyText="The reviewed graph supplies no affected artifacts for this proposal."
        />
      </section>
      {snapshot.coverage_gaps.length > 0 && (
        <section className="panel stack">
          <h3 className="panel-title">Coverage gaps</h3>
          <ul className="workspace-list">
            {snapshot.coverage_gaps.map((gap, index) => (
              <li key={`${index}-${gap}`}>{gap}</li>
            ))}
          </ul>
        </section>
      )}
      {estimate && (
        <section className="panel stack">
          <h3>Change estimate</h3>
          <p className="note">
            Low / expected / high. Effort and cost estimates reflect the assumptions entered for
            this proposal.
          </p>
          <dl className="facts">
            <div className="fact">
              <dt>Effort</dt>
              <dd>{rangeFormat(estimate.hours, ' h')}</dd>
            </div>
            <div className="fact">
              <dt>One-time cost</dt>
              <dd>
                {estimate.currency} {rangeFormat(estimate.one_time_cost)}
              </dd>
            </div>
            <div className="fact">
              <dt>Recurring monthly cost</dt>
              <dd>
                {estimate.currency} {estimate.recurring_monthly_cost}
              </dd>
            </div>
            <div className="fact">
              <dt>Elapsed time from capacity</dt>
              <dd>
                {estimate.elapsed_weeks
                  ? rangeFormat(estimate.elapsed_weeks, ' weeks')
                  : 'Weekly capacity was not supplied.'}
              </dd>
            </div>
            <div className="fact">
              <dt>Rate and external cost assumptions</dt>
              <dd>
                {estimate.currency} {snapshot.proposal.estimate.hourly_rate} per hour ·{' '}
                {estimate.currency} {snapshot.proposal.estimate.one_time_cost} external one-time
                cost
              </dd>
            </div>
          </dl>
        </section>
      )}
    </div>
  )
}
