import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useOutletContext, useParams } from 'react-router-dom'

import { api } from '../api/client.js'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import DataTable from '../components/DataTable.jsx'
import PageHeader from '../components/PageHeader.jsx'
import StatusLabel from '../components/StatusLabel.jsx'
import { changeCode } from '../lib/changes.js'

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

function Scope({ manifest }) {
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
              <div className="fact" key={item.suggestion_id}>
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

function BaselineDiff({ previous, current }) {
  const oldScope = new Map(previous.requirements.map((item) => [item.requirement_id, item]))
  const newScope = new Map(current.requirements.map((item) => [item.requirement_id, item]))
  const changes = []
  for (const item of current.requirements) {
    const before = oldScope.get(item.requirement_id)
    if (!before) changes.push({ key: item.key, label: 'Added', before: null, after: item })
    else if (before.version_id !== item.version_id) {
      changes.push({ key: item.key, label: 'Edited', before, after: item })
    }
  }
  for (const item of previous.requirements) {
    if (!newScope.has(item.requirement_id)) {
      changes.push({ key: item.key, label: 'Removed', before: item, after: null })
    }
  }
  return (
    <section className="panel stack" aria-label="Changes from parent baseline">
      <h3>Changes from B{current.change.parent_baseline_version}</h3>
      {changes.map(({ key, label, before, after }) => (
        <article key={key}>
          <h4>
            {label} {key}
          </h4>
          {before && (
            <p className="workspace-text">
              v{before.version_number} · {before.text}
            </p>
          )}
          {after && (
            <p className="workspace-text">
              v{after.version_number} · {after.text}
            </p>
          )}
        </article>
      ))}
    </section>
  )
}

export default function BaselinesPage() {
  const { projectId } = useParams()
  const project = useOutletContext()
  const canSeal = ['owner', 'approver'].includes(project?.role)
  const path = `/projects/${projectId}/baselines`
  const queryClient = useQueryClient()
  const [expectedHash, setExpectedHash] = useState(null)
  const list = useQuery({ queryKey: ['baselines', projectId], queryFn: () => api.get(path) })
  const candidate = useQuery({
    queryKey: ['baseline-candidate', projectId],
    queryFn: () => api.get(`${path}/candidate`),
    enabled: list.data?.length === 0,
  })
  const seal = useMutation({
    mutationFn: (hash) => api.post(path, { expected_hash: hash }),
    onSuccess: async (baseline) => {
      queryClient.setQueryData(['baselines', projectId], [baseline])
      await queryClient.invalidateQueries({ queryKey: ['baselines', projectId] })
    },
    onError: async () => {
      await Promise.all([list.refetch(), candidate.refetch()])
    },
  })

  return (
    <div className="section-stack">
      <PageHeader
        title="Baselines"
        description="Inspect sealed scope and the approved changes between baselines."
      />
      {list.isPending && <p role="status">Loading baselines…</p>}
      {list.isError && <p role="alert">{list.error.message}</p>}
      {seal.isError && (
        <p className="inline-message inline-message--error" role="alert">
          {seal.error.message}
        </p>
      )}
      {list.data?.map((baseline) => (
        <section
          className="section-stack"
          key={baseline.id}
          id={`baseline-${baseline.id}`}
          aria-label={`Baseline B${baseline.version}`}
        >
          <div className="panel stack">
            <h2>
              B{baseline.version} <StatusLabel variant="approved">Sealed</StatusLabel>
            </h2>
            <dl className="facts">
              <div className="fact">
                <dt>Sealed on</dt>
                <dd>
                  <time dateTime={baseline.created_at}>
                    {new Date(baseline.created_at).toLocaleString()}
                  </time>
                </dd>
              </div>
              {baseline.sealed_by_id && (
                <div className="fact">
                  <dt>Approver ID</dt>
                  <dd className="mono">{baseline.sealed_by_id}</dd>
                </div>
              )}
              <div className="fact">
                <dt>Scope hash</dt>
                <dd className="mono">{baseline.hash}</dd>
              </div>
            </dl>
            {baseline.manifest?.change && (
              <p>
                Sealed from B{baseline.manifest.change.parent_baseline_version} by applying{' '}
                <Link to={`../impact?change=${baseline.manifest.change.request_id}`}>
                  {changeCode(baseline.manifest.change.request_number)}
                </Link>
              </p>
            )}
          </div>
          {baseline.manifest?.change &&
            list.data.find((item) => item.id === baseline.manifest.change.parent_baseline_id)
              ?.manifest && (
              <BaselineDiff
                current={baseline.manifest}
                previous={
                  list.data.find((item) => item.id === baseline.manifest.change.parent_baseline_id)
                    .manifest
                }
              />
            )}
          {baseline.manifest ? (
            <Scope manifest={baseline.manifest} />
          ) : (
            <p className="note">This earlier baseline has no saved scope manifest.</p>
          )}
        </section>
      ))}
      {list.data?.length === 0 && (
        <>
          {candidate.isPending && <p role="status">Checking baseline readiness…</p>}
          {candidate.isError && <p role="alert">{candidate.error.message}</p>}
          {candidate.data && (
            <>
              <section className="panel stack">
                <h2>B1 candidate</h2>
                {candidate.data.blockers.length > 0 ? (
                  <>
                    <StatusLabel variant="suspect">Blocked</StatusLabel>
                    <ul className="workspace-list">
                      {candidate.data.blockers.map((message, index) => (
                        <li key={`${index}-${message}`}>{message}</li>
                      ))}
                    </ul>
                    <div className="form-actions">
                      <Link to="../requirements">Review requirements</Link>
                      <Link to="../intake">Resolve intake questions</Link>
                    </div>
                  </>
                ) : (
                  <>
                    <StatusLabel variant="approved">Ready for approval</StatusLabel>
                    {canSeal ? (
                      <div className="form-actions">
                        <button
                          type="button"
                          className="button button--primary"
                          disabled={seal.isPending || candidate.isFetching}
                          onClick={() => setExpectedHash(candidate.data.hash)}
                        >
                          {seal.isPending ? 'Sealing B1…' : 'Approve and seal B1'}
                        </button>
                      </div>
                    ) : (
                      <p className="note">A project owner or approver can seal B1.</p>
                    )}
                  </>
                )}
              </section>
              <Scope manifest={candidate.data.manifest} />
            </>
          )}
        </>
      )}
      <ConfirmDialog
        open={Boolean(expectedHash)}
        title="Seal baseline B1?"
        message="This records your approval of the requirement versions, constraints and answers shown in this candidate."
        confirmLabel="Seal B1"
        onCancel={() => setExpectedHash(null)}
        onConfirm={() => {
          seal.mutate(expectedHash)
          setExpectedHash(null)
        }}
      />
    </div>
  )
}
