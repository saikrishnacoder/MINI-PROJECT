import { useQuery } from '@tanstack/react-query'
import { useParams, useSearchParams } from 'react-router-dom'

import { api } from '../api/client.js'
import { inChangeSetup } from '../lib/changeSetup.js'
import { inPrototypeSetup } from '../lib/prototypeSetup.js'

export default function useArchitecture({ latestOnly = false } = {}) {
  const { projectId } = useParams()
  const [selection, setSelection] = useSearchParams()
  const path = `/projects/${projectId}/architecture/revisions`
  const baselines = useQuery({
    queryKey: ['baselines', projectId],
    queryFn: ({ signal }) => api.get(`/projects/${projectId}/baselines`, { signal }),
    select: (data) => data.filter((item) => item.manifest && item.sealed_by_id),
  })
  const baseline = selection.has('baseline')
    ? baselines.data?.find((item) => item.id === selection.get('baseline'))
    : baselines.data?.at(-1)
  const revisionsKey = ['architecture-revisions', projectId, baseline?.id]
  const revisions = useQuery({
    queryKey: revisionsKey,
    queryFn: ({ signal }) => api.get(`${path}?baseline_id=${baseline.id}`, { signal }),
    enabled: Boolean(baseline),
  })
  const latest = revisions.data?.[0]
  const selected =
    !latestOnly && selection.has('revision')
      ? revisions.data?.find((item) => item.id === selection.get('revision'))
      : latest
  const revision = useQuery({
    queryKey: ['architecture-revision', projectId, selected?.id],
    queryFn: ({ signal }) => api.get(`${path}/${selected.id}`, { signal }),
    enabled: Boolean(selected),
    staleTime: Infinity,
  })

  function selectRevision(revisionId, baselineId = baseline.id, options) {
    setArchitectureSelection({ baseline: baselineId, revision: revisionId }, options)
  }

  function setArchitectureSelection(next, options) {
    const retest = selection.get('retest')
    if (retest && next.baseline === baseline?.id) next.retest = retest
    if (inPrototypeSetup(selection)) next.setup = 'prototype'
    if (inChangeSetup(selection)) next.setup = 'change'
    setSelection(next, options)
  }

  return {
    projectId,
    path,
    baseline,
    baselines,
    revisions,
    latest,
    selected,
    revision,
    selectRevision,
    selectBaseline: (id) => setArchitectureSelection({ baseline: id }),
    setup: inPrototypeSetup(selection),
  }
}
