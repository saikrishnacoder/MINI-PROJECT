import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client.js'
import PrototypeEditor from './PrototypeEditor.jsx'
import PrototypeIssues, { PrototypeIssueForm } from './PrototypeIssues.jsx'
import PrototypePlayer from './PrototypePlayer.jsx'
import PrototypeRetest from './PrototypeRetest.jsx'
import PrototypeSharePanel from './PrototypeSharePanel.jsx'
import { useUnsavedChanges } from '../hooks/useUnsavedChanges.js'
import { CoverageMatrix } from './PrototypeCoverage.jsx'

export function PrototypeWorkspace({
  projectId,
  baseline,
  baselines,
  revision,
  canEdit,
  retestId,
  requestedScreen,
}) {
  const queryClient = useQueryClient()
  const path = `/projects/${projectId}/prototypes/${revision.id}`
  const key = ['project-prototype', projectId, revision.id]
  const query = useQuery({ queryKey: key, queryFn: ({ signal }) => api.get(path, { signal }) })
  const issuesKey = ['prototype-issues', projectId, revision.id]
  const issues = useQuery({
    queryKey: issuesKey,
    queryFn: ({ signal }) => api.get(`${path}/issues`, { signal }),
  })
  const [draft, setDraft] = useState(null)
  useUnsavedChanges(
    Boolean(draft && JSON.stringify(draft.model) !== JSON.stringify(query.data?.model)),
  )
  const [editing, setEditing] = useState(false)
  const [screenId, setScreenId] = useState(null)
  const [flaggedScreen, setFlaggedScreen] = useState(null)
  const [attempt, setAttempt] = useState(null)
  const retestPath = `/projects/${projectId}/prototypes/issues/${retestId}`
  const retestKey = ['prototype-issue', projectId, retestId]
  const retestIssue = useQuery({
    queryKey: retestKey,
    queryFn: ({ signal }) => api.get(retestPath, { signal }),
    enabled: Boolean(retestId),
  })
  const retest = useMutation({
    /** @param {Pick<ApiModels['RecordPrototypeRetest'], 'outcome'|'note'>} input */
    mutationFn: ({ outcome, note }) =>
      api.post(`${retestPath}/retests`, {
        architecture_revision_id: revision.id,
        prototype_revision: attempt.revision,
        screen_path: attempt.path,
        outcome,
        note,
      }),
    onSuccess: (issue) => {
      queryClient.setQueryData(retestKey, issue)
      void queryClient.invalidateQueries({ queryKey: ['prototype-issues', projectId] })
      void queryClient.invalidateQueries({
        queryKey: ['change-request', projectId, issue.change_id],
      })
      setAttempt(null)
    },
    onError: (error) => {
      if (error.status === 409) {
        void queryClient.invalidateQueries({ queryKey: key })
        void queryClient.invalidateQueries({
          queryKey: ['architecture-revisions', projectId, baseline.id],
        })
      }
    },
  })
  const save = useMutation({
    /** @param {{model: ApiModels['PrototypeModel'], expectedRevision: number}} input */
    mutationFn: ({ model, expectedRevision }) =>
      api.put(path, { expected_revision: expectedRevision, model }),
    onSuccess: (result) => {
      queryClient.setQueryData(key, result)
      setDraft(null)
      setEditing(false)
    },
    onError: (error, { expectedRevision }) => {
      if (error.status === 409 && expectedRevision === 0 && !draft) void query.refetch()
    },
  })
  const report = useMutation({
    /** @param {Pick<ApiModels['ReportPrototypeIssue'], 'title'|'description'>} details */
    mutationFn: async (details) => {
      const version = draft
        ? await save.mutateAsync({
            expectedRevision: draft.revision,
            model: {
              ...draft.model,
              screens: draft.model.screens.map((screen) => ({
                ...screen,
                body: screen.body?.trim() || null,
              })),
            },
          })
        : query.data
      return api.post(`${path}/issues`, {
        ...details,
        screen_id: flaggedScreen.id,
        prototype_revision: version.revision,
      })
    },
    onSuccess: (issue) => {
      queryClient.setQueryData(
        issuesKey,
        /** @param {ApiModels['PrototypeIssueState'][]} current */ (current = []) => [
          issue,
          ...current.filter(({ id }) => id !== issue.id),
        ],
      )
      setFlaggedScreen(null)
      void queryClient.invalidateQueries({ queryKey: issuesKey })
    },
  })
  const model = draft?.model ?? query.data?.model
  const initialScreen = !retestId && model?.screens.find(({ id }) => id === requestedScreen)?.id
  const scope = baseline.manifest.requirements
  const components = revision.model.nodes
  const issueToRetest =
    retestIssue.data?.result_baseline_id === baseline.id ? retestIssue.data : null
  const affectedScreen = model?.screens.find(({ id }) => id === issueToRetest?.screen_id)
  const testedScope = baselines.find(({ id }) => id === issueToRetest?.baseline_id)?.manifest
  const affectedKeys = new Set(
    testedScope?.requirements
      .filter(({ version_id }) => issueToRetest.requirement_version_ids.includes(version_id))
      .map(({ requirement_id }) => requirement_id),
  )
  const retestCriteria = scope.filter(
    ({ requirement_id, version_id }) =>
      affectedKeys.has(requirement_id) ||
      (attempt?.screen ?? affectedScreen)?.requirement_version_ids.includes(version_id),
  )

  function edit() {
    setDraft((current) => current ?? query.data)
    if (affectedScreen && issueToRetest.latest_retest?.outcome !== 'passed') {
      setScreenId(affectedScreen.id)
    }
    setEditing(true)
    save.reset()
  }

  if (!model && query.isPending) return <p role="status">Loading prototype…</p>
  if (!model && query.isError)
    return (
      <p role="alert">
        {query.error.message}{' '}
        <button className="button" type="button" onClick={() => query.refetch()}>
          Retry
        </button>
      </p>
    )

  return (
    <>
      <section className="panel stack" aria-label="Prototype controls">
        <h2>
          B{baseline.version} · Architecture revision {revision.number}
        </h2>
        <p className="note">
          {draft
            ? 'Unsaved prototype edits'
            : query.data.revision
              ? `Saved prototype revision ${query.data.revision}`
              : 'Starting prototype derived from reviewed components and approved requirements'}
        </p>
        <div className="form-actions">
          {canEdit && !query.data.revision && !draft && !flaggedScreen && !attempt && (
            <button
              type="button"
              className="button button--primary"
              disabled={save.isPending}
              onClick={() => save.mutate({ model: query.data.model, expectedRevision: 0 })}
            >
              {save.isPending ? 'Saving prototype…' : 'Save starter prototype'}
            </button>
          )}
          {canEdit &&
            !flaggedScreen &&
            !attempt &&
            (editing ? (
              <button
                type="button"
                className="button"
                disabled={save.isPending}
                onClick={() => setEditing(false)}
              >
                Try unsaved flow
              </button>
            ) : (
              <button type="button" className="button" disabled={save.isPending} onClick={edit}>
                {affectedScreen && issueToRetest.latest_retest?.outcome !== 'passed'
                  ? 'Edit affected screen'
                  : 'Edit prototype'}
              </button>
            ))}
          {draft && !flaggedScreen && (
            <button
              type="button"
              className="button button--quiet"
              disabled={save.isPending}
              onClick={async () => {
                if (save.error?.status === 409 && !(await query.refetch()).isSuccess) return
                setDraft(null)
                setEditing(false)
                save.reset()
              }}
            >
              {save.error?.status === 409 ? 'Open latest saved prototype' : 'Discard unsaved edits'}
            </button>
          )}
        </div>
        {save.isSuccess && <p role="status">Prototype saved.</p>}
        {save.isError && (
          <p className="field-error" role="alert">
            {save.error.message}
          </p>
        )}
      </section>
      {retestId && retestIssue.isPending && <p role="status">Loading issue for retest…</p>}
      {retestIssue.isError && <p role="alert">{retestIssue.error.message}</p>}
      {retestIssue.data && !issueToRetest && (
        <p role="alert">Open the applied baseline to retest this issue.</p>
      )}
      {issueToRetest && (
        <PrototypeRetest
          issue={issueToRetest}
          model={model}
          criteria={retestCriteria}
          revision={query.data.revision}
          attempt={attempt}
          onSubmit={(outcome, note) => retest.mutate({ outcome, note })}
          onCancel={() => setAttempt(null)}
          save={retest}
        />
      )}
      {flaggedScreen && (
        <PrototypeIssueForm
          key={flaggedScreen.id}
          screen={flaggedScreen}
          savingPrototype={Boolean(draft)}
          savingIssue={report.isPending}
          error={report.error?.message}
          onSubmit={(details) => report.mutate(details)}
          onCancel={() => {
            setFlaggedScreen(null)
            report.reset()
          }}
        />
      )}
      {editing ? (
        <PrototypeEditor
          model={model}
          scope={scope}
          components={components}
          selectedId={screenId}
          onSelect={setScreenId}
          onChange={(next) => setDraft((current) => ({ ...current, model: next }))}
          onSave={(next) => save.mutate({ model: next, expectedRevision: draft.revision })}
          saving={save.isPending}
        />
      ) : (
        <PrototypePlayer
          key={JSON.stringify([
            initialScreen,
            query.data.revision,
            issueToRetest?.latest_retest?.created_at,
            model,
          ])}
          initialScreenId={initialScreen || undefined}
          model={model}
          scope={scope}
          components={components}
          onFlagIssue={
            flaggedScreen || attempt
              ? undefined
              : (screen) => {
                  report.reset()
                  setFlaggedScreen(screen)
                }
          }
          onRetest={
            issueToRetest &&
            issueToRetest.latest_retest?.outcome !== 'passed' &&
            query.data.revision > 0 &&
            !draft &&
            !flaggedScreen &&
            !attempt
              ? (tested) => {
                  retest.reset()
                  setAttempt({ ...tested, revision: query.data.revision })
                }
              : undefined
          }
        />
      )}
      {canEdit && query.data?.revision > 0 && (
        <PrototypeSharePanel
          path={`${path}/share`}
          revision={query.data.revision}
          hasUnsavedEdits={Boolean(draft)}
          onConflict={() => query.refetch()}
        />
      )}
      <PrototypeIssues query={issues} canEdit={canEdit} reported={report.data} />
      <CoverageMatrix model={model} scope={scope} />
    </>
  )
}
