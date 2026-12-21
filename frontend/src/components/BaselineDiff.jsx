import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client.js'
import DataTable from './DataTable.jsx'
import FormField from './FormField.jsx'
import StatusLabel from './StatusLabel.jsx'

const DIFF_STATUS = {
  added: ['Added', 'approved'],
  removed: ['Removed', 'danger'],
  changed: ['Changed', 'suspect'],
  unchanged: ['Unchanged', 'draft'],
}

function BaselineSelect({ baselines, id, label, value, onChange }) {
  return (
    <FormField id={id} label={label}>
      <select
        className="field-control"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {baselines.map((baseline) => (
          <option key={baseline.id} value={baseline.id}>
            B{baseline.version}
          </option>
        ))}
      </select>
    </FormField>
  )
}

function DiffText({ text, version }) {
  if (text === null) return <span className="note">—</span>
  return (
    <div className="stack">
      <span className="note">v{version}</span>
      <span className="workspace-text">{text}</span>
    </div>
  )
}

export function BaselineDiff({ projectId, path, baselines, from, to, setFrom, setTo }) {
  const diff = useQuery({
    queryKey: ['baseline-diff', projectId, from, to],
    queryFn: ({ signal }) =>
      api.get(`${path}/${to}/diff?${new URLSearchParams({ against: from })}`, { signal }),
    enabled: Boolean(from && to && from !== to),
  })
  const columns = diff.data && [
    {
      key: 'key',
      header: 'Requirement',
      sortable: false,
      render: (row) => {
        const [label, variant] = DIFF_STATUS[row.status]
        return (
          <div className="stack">
            <code>{row.key}</code>
            <StatusLabel variant={variant}>{label}</StatusLabel>
          </div>
        )
      },
    },
    {
      key: 'old_text',
      header: `B${diff.data.from_version} · Before`,
      sortable: false,
      render: (row) => <DiffText text={row.old_text} version={row.old_version} />,
    },
    {
      key: 'new_text',
      header: `B${diff.data.to_version} · After`,
      sortable: false,
      render: (row) => <DiffText text={row.new_text} version={row.new_version} />,
    },
  ]
  return (
    <section id="baseline-comparison" className="panel stack" aria-label="Compare baselines">
      <h2>Compare baselines</h2>
      <div className="form-grid">
        <BaselineSelect
          baselines={baselines}
          id="diff-from"
          label="From baseline"
          value={from}
          onChange={setFrom}
        />
        <BaselineSelect
          baselines={baselines}
          id="diff-to"
          label="To baseline"
          value={to}
          onChange={setTo}
        />
      </div>
      {from === to && <p className="note">Choose two different baselines.</p>}
      {diff.isFetching && !diff.data && <p role="status">Verifying both baselines…</p>}
      {diff.isError && <p role="alert">{diff.error.message}</p>}
      {diff.data && (
        <div className="baseline-diff stack">
          <StatusLabel variant="approved">Both baselines verified</StatusLabel>
          <DataTable
            caption={`B${diff.data.from_version} to B${diff.data.to_version} differences`}
            columns={columns}
            rows={diff.data.differences}
            rowKey="key"
            emptyText="No requirements in either baseline."
          />
        </div>
      )}
    </section>
  )
}

export function IntegrityBadge({ baseline, projectId, path }) {
  const integrity = useQuery({
    queryKey: ['baseline-integrity', projectId, baseline.id],
    queryFn: ({ signal }) => api.get(`${path}/${baseline.id}/verify`, { signal }),
  })
  if (integrity.isPending) return <StatusLabel>Checking integrity</StatusLabel>
  if (integrity.isError) return <StatusLabel variant="suspect">Verification failed</StatusLabel>
  if (integrity.data.valid) return <StatusLabel variant="approved">SHA-256 verified</StatusLabel>
  return (
    <StatusLabel variant={integrity.data.status === 'mismatch' ? 'danger' : 'suspect'}>
      {integrity.data.status === 'mismatch' ? 'Integrity mismatch' : 'Verification unavailable'}
    </StatusLabel>
  )
}
