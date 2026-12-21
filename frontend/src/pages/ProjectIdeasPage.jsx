import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { hasEditorLevel } from '../lib/projectRoles.js'
import useProject from '../hooks/useProject.js'

import { api } from '../api/client.js'
import PageHeader from '../components/PageHeader.jsx'
import ProjectIdeaCard from '../components/ProjectIdeaCard.jsx'
import '../styles/project-ideas.css'

export default function ProjectIdeasPage() {
  const project = useProject()
  const { projectId } = useParams()
  const queryClient = useQueryClient()
  const key = ['project-ideas', projectId]
  const path = `/projects/${projectId}/ai`
  const latest = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api.get(`${path}/ideas`, { signal }),
  })
  const generate = useMutation({
    mutationFn: () => api.post(`${path}/run`, { task: 'project_ideas' }),
    onSuccess: async (result) => {
      await queryClient.cancelQueries({ queryKey: key })
      queryClient.setQueryData(key, result)
    },
  })
  const items = latest.data?.output.items ?? []
  const canGenerate = hasEditorLevel(project.role) && project.ai_enabled

  return (
    <div className="section-stack">
      <PageHeader
        title="Project ideas"
        description="Turn current requirements and clarifications into possible follow-on projects."
      />
      <section className="panel section-stack" aria-label="Generate project ideas">
        <p>
          Each idea includes a workflow and a first pilot. You can open it as a separate project
          brief.
        </p>
        {canGenerate ? (
          <div className="form-actions">
            <button
              type="button"
              className="button button--primary"
              disabled={generate.isPending || latest.isPending}
              onClick={() => generate.mutate()}
            >
              {generate.isPending ? 'Generating ideas…' : 'Generate from current review'}
            </button>
            <Link to="../requirements" className="button">
              Review requirements
            </Link>
          </div>
        ) : (
          <p className="note">
            {!project.ai_enabled
              ? 'AI is disabled for this project.'
              : 'An editor, approver or owner can generate project ideas.'}
          </p>
        )}
        {generate.error && (
          <p role="alert" className="field-error">
            {generate.error.message}
          </p>
        )}
        {latest.isPending && (
          <p role="status" className="note">
            Loading saved ideas…
          </p>
        )}
        {latest.isError && (
          <p role="alert" className="field-error">
            {latest.error.message}{' '}
            <button type="button" className="button" onClick={() => latest.refetch()}>
              Retry loading
            </button>
          </p>
        )}
        {latest.data && !items.length && (
          <p role="status" className="note">
            The review did not yield a new idea. Add a requirement or clarification and try again.
          </p>
        )}
        {latest.data?.execution.model === 'fake' && (
          <p className="note">Generated from your review using the local rules provider.</p>
        )}
      </section>
      {items.length > 0 && (
        <section className="project-idea-grid" aria-label="Ideas from the latest review">
          {items.map((idea, index) => (
            <ProjectIdeaCard key={`${latest.data.execution.id}-${index}`} idea={idea} />
          ))}
        </section>
      )}
    </div>
  )
}
