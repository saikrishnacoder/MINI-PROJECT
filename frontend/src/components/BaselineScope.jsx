import DataTable from './DataTable.jsx'

const scopeColumns = [
  {
    key: 'key',
    header: 'Version',
    render: (row) => (
      <code>
        {row.key} v{row.version_number}
      </code>
    ),
  },
  {
    key: 'text',
    header: 'Requirement',
    render: (row) => <span className="workspace-text">{row.text}</span>,
  },
  { key: 'acceptance_criterion', header: 'Acceptance criterion', sortable: false },
  {
    key: 'provenance',
    header: 'Classification',
    render: (row) => (
      <>
        <span>{row.type.replaceAll('_', ' ')}</span>
        <p className="note">{row.provenance.replaceAll('_', ' ')}</p>
      </>
    ),
  },
  { key: 'priority', header: 'Priority' },
]

export function Scope({ manifest }) {
  return (
    <div className="section-stack">
      <section className="panel stack">
        <h3 className="panel-title">Project constraints</h3>
        <dl className="facts">
          <div className="fact">
            <dt>Project</dt>
            <dd>{manifest.title}</dd>
          </div>
          {manifest.description && (
            <div className="fact">
              <dt>Brief</dt>
              <dd className="workspace-text">{manifest.description}</dd>
            </div>
          )}
          <div className="fact">
            <dt>Budget limit</dt>
            <dd>{manifest.budget_limit ?? 'Not set'}</dd>
          </div>
          <div className="fact">
            <dt>Deadline</dt>
            <dd>{manifest.deadline ?? 'Not set'}</dd>
          </div>
        </dl>
      </section>
      <section className="stack">
        <h3>Scope</h3>
        <DataTable
          caption="Baseline scope"
          columns={scopeColumns}
          rows={manifest.requirements}
          rowKey="version_id"
          emptyText="Eligible requirements will appear here after review."
        />
      </section>
      {manifest.clarifications.length > 0 && (
        <section className="panel stack">
          <h3 className="panel-title">Resolved clarifications</h3>
          <dl className="facts">
            {manifest.clarifications.map((item) => (
              <div className="fact" key={item.clarification_id ?? item.suggestion_id}>
                <dt>{item.question}</dt>
                <dd className="workspace-text">{item.answer}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  )
}

export function BlockerList({ reasons }) {
  return (
    <ul className="workspace-list">
      {reasons.map((reason, index) => (
        <li key={reason.finding_id ?? reason.clarification_id ?? `${reason.code}-${index}`}>
          {reason.message}
        </li>
      ))}
    </ul>
  )
}
