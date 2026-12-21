import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import useProject from '../hooks/useProject.js'

import { api } from '../api/client.js'
import ArchitectureEditor from '../components/ArchitectureEditor.jsx'
import ArchitectureMap from '../components/ArchitectureMap.jsx'
import ArchitectureRevisionPicker from '../components/ArchitectureRevisionPicker.jsx'
import DataTable from '../components/DataTable.jsx'
import FormField from '../components/FormField.jsx'
import PageHeader from '../components/PageHeader.jsx'
import TrialDesignViews from '../components/TrialDesignViews.jsx'
import useArchitecture from '../hooks/useArchitecture.js'
import { NODE_KINDS } from '../lib/architecture.js'
import { changeSetupSearch, inChangeSetup } from '../lib/changeSetup.js'
import { prototypeSetupSearch } from '../lib/prototypeSetup.js'

function MermaidSource({ projectId, path, revision }) {
  const [view, setView] = useState('technical')
  const diagram = useQuery({
    queryKey: ['architecture-mermaid', projectId, revision.id, view],
    queryFn: ({ signal }) => api.get(`${path}/${revision.id}/mermaid?view=${view}`, { signal }),
  })

  function download() {
    const url = URL.createObjectURL(
      new Blob([diagram.data.source], { type: 'text/plain;charset=utf-8' }),
    )
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `architecture-r${revision.number}-${view}.mmd`
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  return (
    <section className="panel stack">
      <h3 className="panel-title">Mermaid source</h3>
      <FormField id="architecture-diagram-view" label="Diagram view">
        <select
          className="field-control"
          value={view}
          onChange={(event) => setView(event.target.value)}
        >
          <option value="technical">Technical</option>
          <option value="business">Business</option>
        </select>
      </FormField>
      {diagram.isPending && <p role="status">Loading diagram source…</p>}
      {diagram.isError && <p role="alert">{diagram.error.message}</p>}
      {diagram.data && (
        <>
          <pre
            className="workspace-diagram"
            tabIndex={0}
            role="region"
            aria-label="Mermaid diagram source"
          >
            <code>{diagram.data.source}</code>
          </pre>
          <div className="form-actions">
            <button type="button" className="button" onClick={download}>
              Download Mermaid
            </button>
          </div>
        </>
      )}
    </section>
  )
}

export default function ArchitecturePage() {
  const workspace = useArchitecture()
  const { baseline, latest, selected, revision, revisions, projectId, path, setup } = workspace
  const project = useProject()
  const [search] = useSearchParams()
  const changeSetup = inChangeSetup(search)
  const retest = search.get('retest')
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(null)
  const canEdit = project?.role === 'developer'
  const isEditing =
    editing && editing.baselineId === baseline?.id && editing.revisionId === selected?.id
  const canStart =
    canEdit &&
    Boolean(baseline) &&
    revisions.isSuccess &&
    (!latest || (latest.id === selected?.id && revision.isSuccess))
  const current = revision.data
  const layoutKey = `tenor.architecture.layout.${projectId}.${baseline?.id}`

  useEffect(() => {
    if (editing && !isEditing) setEditing(null)
  }, [editing, isEditing])

  function startEditing(selectedId) {
    save.reset()
    setEditing({
      baselineId: baseline.id,
      revisionId: selected?.id,
      number: selected?.number ?? 0,
      selectedId,
    })
  }

  const save = useMutation({
    /** @param {ApiModels['SaveArchitectureRevision']} draft */
    mutationFn: (draft) => api.post(path, draft),
    onSuccess: (result) => {
      const key = ['architecture-revisions', projectId, result.baseline_id]
      queryClient.setQueryData(
        key,
        /** @param {ApiModels['RevisionSummary'][]} items */ (items = []) => [
          result,
          ...items.filter((item) => item.id !== result.id),
        ],
      )
      queryClient.setQueryData(['architecture-revision', projectId, result.id], result)
      workspace.selectRevision(result.id, result.baseline_id, {
        state: { savedArchitectureRevision: result.id },
      })
      setEditing(null)
      queryClient.invalidateQueries({ queryKey: key })
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
    },
    onError: (error, draft) => {
      if (error.status === 409)
        queryClient.invalidateQueries({
          queryKey: ['architecture-revisions', projectId, draft.baseline_id],
        })
    },
  })
  const trialDraft = useMutation({
    mutationFn: (baselineId) => api.get(`${path}/trial-draft?baseline_id=${baselineId}`),
    onSuccess: (model, baselineId) => {
      save.reset()
      setEditing({ baselineId, number: 0, model })
    },
  })

  const scope = baseline?.manifest.requirements ?? []
  const scopeById = new Map(scope.map((item) => [item.version_id, item]))
  const nodeById = new Map(current?.model.nodes.map((item) => [item.id, item.name]))
  const components = [
    { key: 'name', header: 'Component' },
    { key: 'kind', header: 'Type', render: (row) => NODE_KINDS[row.kind] },
    { key: 'responsibility', header: 'Responsibility' },
    {
      key: 'requirements',
      header: 'Baseline requirements',
      sortable: false,
      render: (row) =>
        row.requirement_version_ids.map((id) => {
          const requirement = scopeById.get(id)
          return (
            <p key={id}>
              <code>
                {requirement.key} v{requirement.version_number}
              </code>
            </p>
          )
        }),
    },
  ]
  const connections = [
    { key: 'source_id', header: 'From', render: (row) => nodeById.get(row.source_id) },
    { key: 'target_id', header: 'To', render: (row) => nodeById.get(row.target_id) },
    { key: 'label', header: 'Connection' },
  ]
  const revisionQuery = current ? `?baseline=${baseline.id}&revision=${current.id}` : ''
  const fromTrial = !latest && project.trial_design?.workflow.length > 0
  const prototypeQuery =
    current && retest
      ? `?${new URLSearchParams({ baseline: baseline.id, retest })}`
      : current && setup
        ? prototypeSetupSearch({ baseline: baseline.id, revision: current.id })
        : revisionQuery

  return (
    <div className="section-stack">
      <PageHeader
        title="Architecture"
        description="Review components and planned tests against the exact requirement versions in a sealed baseline."
      />
      <ArchitectureRevisionPicker workspace={workspace} />
      {baseline && revisions.isSuccess && !latest && !canEdit && (
        <p className="note">
          A project developer can map this baseline to components and tests.
          {project.role === 'owner' && (
            <>
              {' '}
              <Link to="../team">Assign a developer in Team</Link>.
            </>
          )}
        </p>
      )}
      {project.trial_design?.workflow.length > 0 && workspace.baselines.isSuccess && !baseline && (
        <div className="section-stack">
          <p>
            Review and seal the trial requirements to link this design to an architecture revision.
          </p>
          <TrialDesignViews design={project.trial_design} initialView="technical" />
        </div>
      )}
      {canStart && !isEditing && (
        <div className="form-actions">
          {fromTrial && (
            <button
              className={setup || changeSetup ? 'button button--primary' : 'button'}
              type="button"
              disabled={trialDraft.isPending}
              onClick={() => trialDraft.mutate(baseline.id)}
            >
              {trialDraft.isPending ? 'Loading trial design…' : 'Draft architecture from trial'}
            </button>
          )}
          <button
            className={setup && fromTrial ? 'button' : 'button button--primary'}
            type="button"
            disabled={trialDraft.isPending}
            onClick={() => startEditing()}
          >
            {latest ? 'Draft next revision' : 'Draft first revision'}
          </button>
        </div>
      )}
      {trialDraft.isError && trialDraft.variables === baseline?.id && !isEditing && (
        <p className="field-error" role="alert">
          {trialDraft.error.message}
        </p>
      )}
      {isEditing && (
        <ArchitectureEditor
          key={`${editing.baselineId}-${editing.number}`}
          model={editing.model ?? current?.model}
          layoutKey={layoutKey}
          initialSelection={editing.selectedId}
          scope={scope}
          onSave={(model) =>
            save.mutate({
              baseline_id: editing.baselineId,
              expected_revision: editing.number,
              model,
            })
          }
          onCancel={() => setEditing(null)}
          saving={save.isPending}
          saveLabel="Save architecture revision"
          error={save.error?.message}
        />
      )}
      {selected && revision.isPending && <p role="status">Loading architecture…</p>}
      {revision.isError && <p role="alert">{revision.error.message}</p>}
      {current && !isEditing && (
        <>
          <section className="panel stack">
            <h2>
              B{baseline.version} · Revision {current.number}
            </h2>
            <p className="note workspace-text">
              Reviewed model hash · <code>{current.hash}</code>
            </p>
            <div className="form-actions">
              {changeSetup &&
                current.id === latest?.id &&
                baseline.id === workspace.baselines.data?.at(-1)?.id && (
                  <Link
                    className="button button--primary"
                    to={`../changes${changeSetupSearch({ new: '1' })}`}
                  >
                    Propose a change
                  </Link>
                )}
              <Link
                className={setup || retest ? 'button button--primary' : undefined}
                to={`../prototype${prototypeQuery}`}
              >
                {retest
                  ? 'Return to prototype retest'
                  : setup
                    ? 'Continue to prototype'
                    : 'Open prototype'}
              </Link>
              <Link to={`../trace-links${revisionQuery}`}>View trace matrix</Link>
              <Link to={`../tests${revisionQuery}`}>View planned tests</Link>
              <Link to={`../estimates?baseline=${baseline.id}`}>Estimate this baseline</Link>
            </div>
          </section>
          <ArchitectureMap
            key={current.id}
            model={current.model}
            layoutKey={layoutKey}
            onEdit={canStart ? startEditing : undefined}
          />
          <DataTable
            caption="Architecture components"
            columns={components}
            rows={current.model.nodes}
          />
          <DataTable
            caption="Component connections"
            columns={connections}
            rows={current.model.connections.map((edge) => ({
              ...edge,
              id: `${edge.source_id}-${edge.target_id}-${edge.label}`,
            }))}
            emptyText="No component connections in this revision."
          />
          <MermaidSource projectId={projectId} path={path} revision={current} />
        </>
      )}
    </div>
  )
}
