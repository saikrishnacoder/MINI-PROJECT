import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useOutletContext, useParams, useSearchParams } from 'react-router-dom'

import { api } from '../api/client.js'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import DataTable from '../components/DataTable.jsx'
import FormField from '../components/FormField.jsx'
import PageHeader from '../components/PageHeader.jsx'
import StatusLabel from '../components/StatusLabel.jsx'
import { changeCode } from '../lib/changes.js'
import { inPrototypeSetup, prototypeSetupSearch } from '../lib/prototypeSetup.js'
import { changeSetupSearch, inChangeSetup } from '../lib/changeSetup.js'
import { trackPilotStep } from '../lib/pilotAnalytics.js'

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

function BaselineDiff({ projectId, path, baselines, from, to, setFrom, setTo }) {
  const diff = useQuery({
    queryKey: ['baseline-diff', projectId, from, to],
    queryFn: () => api.get(`${path}/${to}/diff?${new URLSearchParams({ against: from })}`),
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

function IntegrityBadge({ baseline, projectId, path }) {
  const integrity = useQuery({
    queryKey: ['baseline-integrity', projectId, baseline.id],
    queryFn: () => api.get(`${path}/${baseline.id}/verify`),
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

function BlockerList({ reasons }) {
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

export default function BaselinesPage() {
  const { projectId } = useParams()
  const project = useOutletContext()
  const [search] = useSearchParams()
  const setup = inPrototypeSetup(search)
  const changeSetup = inChangeSetup(search)
  const canSeal = ['owner', 'approver'].includes(project?.role)
  const path = `/projects/${projectId}/baselines`
  const queryClient = useQueryClient()
  const [approval, setApproval] = useState(null)
  const [returning, setReturning] = useState(null)
  const [returnNote, setReturnNote] = useState('')
  const [note, setNote] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const list = useQuery({
    queryKey: ['baselines', projectId],
    queryFn: () => api.get(path),
    staleTime: 0,
  })
  const candidate = useQuery({
    queryKey: ['baseline-candidate', projectId],
    queryFn: () => api.get(`${path}/candidate`),
    enabled: list.isSuccess,
    staleTime: 0,
  })
  const seal = useMutation({
    mutationFn: (preview) =>
      api.post(path, {
        expected_hash: preview.hash,
        expected_baseline_version: preview.next_version - 1,
        note: note.trim() || null,
      }),
    onSuccess: async (baseline) => {
      if (baseline.version === 1) trackPilotStep('pilot_first_baseline_sealed', projectId)
      queryClient.setQueryData(['baselines', projectId], (current = []) =>
        [...current.filter((item) => item.id !== baseline.id), baseline].sort(
          (a, b) => a.version - b.version,
        ),
      )
      setApproval(null)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['baselines', projectId] }),
        queryClient.invalidateQueries({ queryKey: ['baseline-candidate', projectId] }),
        queryClient.invalidateQueries({ queryKey: ['project', projectId] }),
      ])
    },
    onError: async () => {
      await Promise.all([list.refetch(), candidate.refetch()])
    },
  })
  const returnCandidate = useMutation({
    mutationFn: (preview) =>
      api.post(`${path}/candidate/return`, {
        expected_hash: preview.hash,
        expected_baseline_version: preview.next_version - 1,
        note: returnNote.trim(),
      }),
    onSuccess: () => {
      setReturning(null)
      setReturnNote('')
      void queryClient.invalidateQueries({ queryKey: ['baseline-candidate', projectId] })
      void queryClient.invalidateQueries({ queryKey: ['project', projectId] })
    },
  })
  const nextVersion = candidate.data?.next_version
  const reasons = candidate.data?.blocking_reasons ?? []
  const reviewedScopeIsSealed = reasons.some(({ code }) => code === 'scope_unchanged')
  const refusal = seal.error?.payload?.detail?.reasons
  const dialogReasons = refusal ?? approval?.blocking_reasons ?? []
  const latestSealed = list.data?.filter((item) => item.manifest && item.sealed_by_id).at(-1)
  const continueToArchitecture = latestSealed && (changeSetup || (setup && reviewedScopeIsSealed))
  const setupQuery = changeSetup ? changeSetupSearch : prototypeSetupSearch
  const previousRequirements = new Map(
    latestSealed?.manifest.requirements.map((item) => [item.key, item]),
  )
  const candidateRequirements = new Map(
    candidate.data?.manifest.requirements.map((item) => [item.key, item]),
  )
  const candidateChanges =
    candidate.data?.hash && latestSealed
      ? [
          ...[...candidateRequirements.values()].flatMap((item) => {
            const previous = previousRequirements.get(item.key)
            if (!previous) return [{ key: item.key, description: 'Added' }]
            return previous.version_id === item.version_id
              ? []
              : [{ key: item.key, description: 'Updated' }]
          }),
          ...[...previousRequirements.keys()]
            .filter((key) => !candidateRequirements.has(key))
            .map((key) => ({ key, description: 'Removed' })),
        ]
      : null

  function openApproval() {
    seal.reset()
    setNote('')
    setApproval(candidate.data)
  }

  function closeApproval() {
    if (seal.isPending) return
    seal.reset()
    setApproval(null)
  }

  return (
    <div className="section-stack">
      <PageHeader
        title="Baselines"
        description="Inspect sealed scope and the approved changes between baselines."
      />
      {continueToArchitecture && (
        <section
          className="panel stack"
          aria-label={changeSetup ? 'Approved scope' : 'Prototype baseline'}
        >
          <p>Baseline B{latestSealed.version} is sealed and ready for architecture review.</p>
          <div className="form-actions">
            <Link
              className="button button--primary"
              to={`../architecture${setupQuery({ baseline: latestSealed.id })}`}
            >
              Continue to architecture
            </Link>
          </div>
        </section>
      )}
      {list.isPending && <p role="status">Loading baselines…</p>}
      {list.isError && <p role="alert">{list.error.message}</p>}
      {list.isSuccess && candidate.isPending && <p role="status">Checking baseline readiness…</p>}
      {candidate.isError && <p role="alert">{candidate.error.message}</p>}
      {candidate.data && !(continueToArchitecture && reviewedScopeIsSealed) && (
        <section className="panel stack" aria-label={`B${nextVersion} candidate`}>
          <h2>B{nextVersion} candidate</h2>
          {candidate.data.review_comment && (
            <div className="stack">
              <h3>Review comments</h3>
              <p className="workspace-text">{candidate.data.review_comment}</p>
              <Link to="../requirements">Revise requirements</Link>
            </div>
          )}
          {reasons.length > 0 ? (
            <>
              <StatusLabel variant="suspect">Blocked</StatusLabel>
              <BlockerList reasons={reasons} />
              <div className="form-actions">
                {reasons.some((reason) => reason.requirement_key) && (
                  <Link to={`../requirements${setup || changeSetup ? setupQuery() : ''}`}>
                    Review requirements
                  </Link>
                )}
                {reasons.some((reason) => reason.finding_id) && (
                  <Link to="../audit">Review audit findings</Link>
                )}
                {reasons.some((reason) => reason.clarification_id) && (
                  <Link to="../clarifications">Resolve blocking clarifications</Link>
                )}
              </div>
            </>
          ) : (
            <StatusLabel variant="approved">Ready for approval</StatusLabel>
          )}
          {canSeal ? (
            <div className="form-actions">
              <button
                type="button"
                className="button button--primary"
                onClick={openApproval}
                disabled={seal.isPending || candidate.isFetching}
              >
                {candidate.data.hash
                  ? `Approve and seal B${nextVersion}`
                  : 'Review approval blockers'}
              </button>
              {candidate.data.hash && (
                <button
                  className="button"
                  disabled={candidate.isFetching}
                  type="button"
                  onClick={() => {
                    returnCandidate.reset()
                    setReturnNote('')
                    setReturning(candidate.data)
                  }}
                >
                  Return with comments
                </button>
              )}
            </div>
          ) : (
            <p className="note">A project owner or approver can seal a baseline.</p>
          )}
          <details className="baseline-scope">
            <summary>Review candidate scope</summary>
            <Scope manifest={candidate.data.manifest} />
          </details>
          {candidateChanges && (
            <details className="baseline-scope">
              <summary>Changes since B{latestSealed.version}</summary>
              {candidateChanges.length > 0 ? (
                <ul className="workspace-list">
                  {candidateChanges.map(({ key, description }) => (
                    <li key={key}>
                      {key} · {description}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No requirement versions changed.</p>
              )}
            </details>
          )}
        </section>
      )}
      <ConfirmDialog
        open={Boolean(returning)}
        title="Return baseline for revision?"
        message="The team will see your comments on the candidate. A revised scope must be reviewed before it can be sealed."
        confirmLabel="Return baseline"
        confirmDisabled={returnCandidate.isPending || !returnNote.trim()}
        onCancel={() => {
          if (!returnCandidate.isPending) setReturning(null)
        }}
        onConfirm={() => returnCandidate.mutate(returning)}
      >
        <FormField
          id="baseline-return-comment"
          label="Required revisions"
          error={returnCandidate.error?.message}
        >
          <textarea
            className="field-control"
            rows={3}
            maxLength={4000}
            value={returnNote}
            onChange={(event) => setReturnNote(event.target.value)}
          />
        </FormField>
      </ConfirmDialog>
      {list.data?.length > 1 && (
        <BaselineDiff
          projectId={projectId}
          path={path}
          baselines={list.data}
          from={from || list.data.at(-2).id}
          to={to || list.data.at(-1).id}
          setFrom={setFrom}
          setTo={setTo}
        />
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
            <IntegrityBadge baseline={baseline} path={path} projectId={projectId} />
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
                <dd className="mono workspace-text">{baseline.hash}</dd>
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
          {baseline.manifest && baseline.sealed_by_id && (
            <Link to={`../estimates?baseline=${baseline.id}`}>Estimate B{baseline.version}</Link>
          )}
          {baseline.manifest ? (
            <details className="panel baseline-scope" open={baseline.id === list.data.at(-1).id}>
              <summary>View B{baseline.version} sealed scope</summary>
              <Scope manifest={baseline.manifest} />
            </details>
          ) : (
            <p className="note">The scope manifest is unavailable.</p>
          )}
        </section>
      ))}
      <ConfirmDialog
        open={Boolean(approval)}
        title={`Seal baseline B${approval?.next_version ?? nextVersion}?`}
        message="This records your approval of the requirement versions, constraints and answers shown in this candidate."
        confirmLabel={
          seal.isPending ? 'Sealing…' : `Seal B${approval?.next_version ?? nextVersion}`
        }
        confirmDisabled={!approval?.hash || seal.isPending || seal.isError}
        onCancel={closeApproval}
        onConfirm={() => seal.mutate(approval)}
      >
        {approval && (
          <div className="baseline-dialog-content stack">
            {seal.isError && <p role="alert">{seal.error.message}</p>}
            {dialogReasons.length > 0 && <BlockerList reasons={dialogReasons} />}
            {approval.hash && (
              <FormField id="baseline-approval-note" label="Approval note" optional>
                <textarea
                  className="field-control"
                  rows={2}
                  maxLength={4000}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </FormField>
            )}
          </div>
        )}
      </ConfirmDialog>
    </div>
  )
}
