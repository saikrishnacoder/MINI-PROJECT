import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useOutletContext } from 'react-router-dom'

import { api } from '../api/client.js'
import PageHeader from '../components/PageHeader.jsx'
import TrialDesignViews from '../components/TrialDesignViews.jsx'

export default function ProjectOverviewPage() {
  const project = useOutletContext()
  const queryClient = useQueryClient()
  const requirements = useMutation({
    mutationFn: () => api.post(`/projects/${project.id}/requirements/from-trial`, {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['requirements', project.id] })
      void queryClient.invalidateQueries({ queryKey: ['baseline-candidate', project.id] })
    },
  })

  return (
    <div className="section-stack">
      <PageHeader
        title="Overview"
        description="Review your brief and use it to start requirements intake."
        actions={
          <Link className="button button--primary" to="../intake">
            Open Intake
          </Link>
        }
      />
      {project.trial_design?.workflow.length > 0 && (
        <section className="panel stack" aria-labelledby="draft-from-trial">
          <h2 id="draft-from-trial">Use this design</h2>
          <p>
            Draft one requirement per workflow step. Once you review and seal those requirements,
            use the design to start an architecture revision.
          </p>
          <div className="form-actions">
            {project.role !== 'viewer' && (
              <button
                className="button button--primary"
                type="button"
                disabled={requirements.isPending}
                onClick={() => requirements.mutate()}
              >
                {requirements.isPending
                  ? 'Drafting requirements…'
                  : 'Draft requirements from design'}
              </button>
            )}
            <Link className="button" to="../requirements">
              Open Requirements
            </Link>
            <Link className="button" to="../architecture">
              Open Architecture
            </Link>
          </div>
          {requirements.isSuccess && (
            <p role="status">
              {requirements.data.created_count > 0
                ? `Created ${requirements.data.created_count} draft requirements.`
                : 'The workflow steps already have draft or reviewed requirements.'}
            </p>
          )}
          {requirements.isError && (
            <p className="field-error" role="alert">
              {requirements.error.message}
            </p>
          )}
        </section>
      )}
      {project.trial_design && <TrialDesignViews design={project.trial_design} />}
      {project.description && (
        <section className="panel stack" aria-labelledby="overview-brief">
          <h2 id="overview-brief">Project brief</h2>
          <p className="workspace-text">{project.description}</p>
        </section>
      )}
    </div>
  )
}
