import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import useProject from '../hooks/useProject.js'

import { api } from '../api/client.js'
import ArchitectureRevisionPicker from '../components/ArchitectureRevisionPicker.jsx'
import DataTable from '../components/DataTable.jsx'
import FormField from '../components/FormField.jsx'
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
  const project = useProject()
  const queryClient = useQueryClient()
  const workspace = useArchitecture()
  const { baseline, path, projectId, selected, revision } = workspace
  const coverage = useQuery({
    queryKey: ['architecture-coverage', projectId, selected?.id],
    queryFn: ({ signal }) => api.get(`${path}/${selected.id}/coverage`, { signal }),
    enabled: Boolean(selected) && !showTests,
  })
  const scopeById = new Map(baseline?.manifest.requirements.map((item) => [item.version_id, item]))
  const resultKey = ['architecture-test-results', projectId, selected?.id]
  const resultPath = `${path}/${selected?.id}/test-results`
  const results = useQuery({
    queryKey: resultKey,
    queryFn: ({ signal }) => api.get(resultPath, { signal }),
    enabled: Boolean(selected) && showTests,
  })
  const record = useMutation({
    /** @param {{id: string, outcome: string}} input */
    mutationFn: ({ id, outcome }) => api.put(`${resultPath}/${id}`, { outcome }),
    onSuccess: (_, { id, outcome }) => {
      queryClient.setQueryData(
        resultKey,
        /** @param {Record<string, string>} current */ (current) => ({ ...current, [id]: outcome }),
      )
    },
  })
  const testColumns = [
    { key: 'name', header: 'Planned test' },
    { key: 'procedure', header: 'Procedure' },
    { key: 'expected_result', header: 'Expected result' },
    {
      key: 'outcome',
      header: 'Result',
      sortable: false,
      render: (row) => {
        const outcome = results.data?.[row.id]
        if (project.role !== 'developer') return outcome ?? 'Not run'
        return (
          <FormField id={`test-result-${row.id}`} label={`Result for ${row.name}`}>
            <select
              className="field-control"
              value={outcome ?? ''}
              disabled={!results.isSuccess || record.isPending}
              onChange={(event) => record.mutate({ id: row.id, outcome: event.target.value })}
            >
              <option value="" disabled>
                Not run
              </option>
              <option value="passed">Pass</option>
              <option value="failed">Fail</option>
            </select>
          </FormField>
        )
      },
    },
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
              {results.isError && <p role="alert">{results.error.message}</p>}
              {record.isError && <p role="alert">{record.error.message}</p>}
              {record.isSuccess && <p role="status">Test result saved.</p>}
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
