import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'

import { api } from '../api/client.js'
import ArchitectureRevisionPicker from '../components/ArchitectureRevisionPicker.jsx'
import DataTable from '../components/DataTable.jsx'
import PageHeader from '../components/PageHeader.jsx'
import useArchitecture from '../hooks/useArchitecture.js'

function Artifacts({ items }) {
  return items.length ? (
    items.map((item) => <p key={item.id}>{item.name}</p>)
  ) : (
    <span className="note">Unlinked</span>
  )
}

const traceColumns = [
  {
    key: 'key',
    header: 'Requirement',
    render: (row) => (
      <>
        <code>
          {row.key} v{row.version_number}
        </code>
        <p>{row.text}</p>
      </>
    ),
  },
  { key: 'acceptance_criterion', header: 'Acceptance criterion' },
  {
    key: 'components',
    header: 'Components',
    sortable: false,
    render: (row) => <Artifacts items={row.components} />,
  },
  {
    key: 'planned_tests',
    header: 'Planned tests',
    sortable: false,
    render: (row) => <Artifacts items={row.planned_tests} />,
  },
]

export default function ArchitectureTracePage({ showTests = false }) {
  const workspace = useArchitecture()
  const { baseline, path, projectId, selected, revision } = workspace
  const coverage = useQuery({
    queryKey: ['architecture-coverage', projectId, selected?.id],
    queryFn: () => api.get(`${path}/${selected.id}/coverage`),
    enabled: Boolean(selected) && !showTests,
  })
  const scopeById = new Map(baseline?.manifest.requirements.map((item) => [item.version_id, item]))
  const testColumns = [
    { key: 'name', header: 'Planned test' },
    { key: 'procedure', header: 'Procedure' },
    { key: 'expected_result', header: 'Expected result' },
    {
      key: 'requirements',
      header: 'Verifies',
      sortable: false,
      render: (row) =>
        row.requirement_version_ids.map((id) => {
          const item = scopeById.get(id)
          return (
            <p key={id}>
              <code>
                {item.key} v{item.version_number}
              </code>
            </p>
          )
        }),
    },
  ]
  const revisionQuery = selected ? `?baseline=${baseline.id}&revision=${selected.id}` : ''

  return (
    <div className="section-stack">
      <PageHeader
        title={showTests ? 'Tests' : 'Trace links'}
        description={
          showTests
            ? 'Verification procedures planned for a specific architecture revision.'
            : 'Coverage of the exact requirement versions captured in the sealed baseline.'
        }
      />
      <ArchitectureRevisionPicker workspace={workspace} />
      {selected && (
        <>
          <section className="panel stack">
            <h2>
              B{baseline.version} · Revision {selected.number}
            </h2>
            {coverage.data && !showTests && (
              <p>
                {coverage.data.test_covered_count} of {coverage.data.requirement_count} requirements
                have a planned test.
              </p>
            )}
            <p className="note">Coverage reflects planned verification.</p>
            <div className="form-actions">
              <Link to={`../architecture${revisionQuery}`}>View architecture</Link>
              <Link to={`../${showTests ? 'trace-links' : 'tests'}${revisionQuery}`}>
                {showTests ? 'View trace matrix' : 'View planned tests'}
              </Link>
            </div>
          </section>
          {showTests ? (
            <>
              {revision.isPending && <p role="status">Loading planned tests…</p>}
              {revision.isError && <p role="alert">{revision.error.message}</p>}
              {revision.data && (
                <DataTable
                  columns={testColumns}
                  rows={revision.data.model.tests}
                  caption="Planned verification tests"
                  emptyText="No planned tests in this revision."
                />
              )}
            </>
          ) : (
            <>
              {coverage.isPending && <p role="status">Loading trace coverage…</p>}
              {coverage.isError && <p role="alert">{coverage.error.message}</p>}
              {coverage.data && (
                <DataTable
                  columns={traceColumns}
                  rows={coverage.data.requirements}
                  caption="Requirement trace matrix"
                  rowKey="version_id"
                />
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
