import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, Navigate } from 'react-router-dom'
import useProject from '../hooks/useProject.js'

import { api } from '../api/client.js'
import IntegrationsPanel from '../components/IntegrationsPanel.jsx'
import PageHeader from '../components/PageHeader.jsx'

export default function ProjectSettingsPage() {
  const project = useProject()
  const queryClient = useQueryClient()
  const save = useMutation({
    /** @param {boolean} enabled */
    mutationFn: (enabled) => api.patch(`/projects/${project.id}`, { ai_enabled: enabled }),
    onSuccess: async (result) => {
      queryClient.setQueryData(
        ['project', project.id],
        /** @param {ApiModels['ProjectDetail']} current */ (current) =>
          current && { ...current, ai_enabled: result.ai_enabled },
      )
      await queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })

  if (project.role !== 'owner') return <Navigate to="../overview" replace />
  return (
    <div className="section-stack">
      <PageHeader title="Settings" />
      <p className="note">
        Edit the project brief in <Link to="../overview">Overview</Link> or manage access in{' '}
        <Link to="../team">Project team</Link>.
      </p>
      <section className="panel stack" aria-labelledby="project-ai-setting">
        <h2 id="project-ai-setting">AI assistance</h2>
        <p>AI assistance is {project.ai_enabled ? 'enabled' : 'disabled'} for this project.</p>
        <div>
          <button
            className="button button--primary"
            type="button"
            aria-disabled={save.isPending}
            onClick={() => {
              if (!save.isPending) save.mutate(!project.ai_enabled)
            }}
          >
            {save.isPending
              ? 'Saving…'
              : project.ai_enabled
                ? 'Disable AI assistance'
                : 'Enable AI assistance'}
          </button>
        </div>
        {save.isSuccess && <p role="status">AI assistance setting saved.</p>}
        {save.isError && <p role="alert">{save.error.message}</p>}
      </section>
      <IntegrationsPanel projectId={project.id} />
    </div>
  )
}
