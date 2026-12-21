import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'

import { api } from '../api/client.js'
import { projectBriefLimit } from '../lib/projectStart.js'
import useFieldErrors from '../hooks/useFieldErrors.js'
import { useUnsavedChanges } from '../hooks/useUnsavedChanges.js'
import FormField from './FormField.jsx'
import StatusLabel from './StatusLabel.jsx'

export default function ProjectBriefPanel({ project }) {
  const [editing, setEditing] = useState(false)
  const [brief, setBrief] = useState(project.description ?? '')
  const [title, setTitle] = useState(project.title)
  const { formRef, errors, setErrors } = useFieldErrors()
  useUnsavedChanges(editing && (title !== project.title || brief !== (project.description ?? '')))
  const queryClient = useQueryClient()
  const path = '/projects/' + project.id
  const openQuestions = useQuery({
    queryKey: ['clarifications', project.id, null],
    queryFn: ({ signal }) => api.get(path + '/clarifications', { signal }),
    select: (questions) => questions.filter(({ status }) => status === 'open'),
  })
  const save = useMutation({
    mutationFn: () => api.patch(path, { title: title.trim(), description: brief.trim() }),
    onSuccess: () => {
      setEditing(false)
      void queryClient.invalidateQueries({ queryKey: ['project', project.id] })
      void queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })
  const stage = project.workflow_stage ?? 'Draft'
  const steps = ['Idea', 'Brief', 'Review', 'Approve', 'Build']
  const current = {
    Draft: 1,
    'In analysis': 2,
    'In review': 2,
    Baselined: 3,
    'In build': 4,
    'Change review': 4,
  }[stage]

  return (
    <section className="panel stack" aria-labelledby="founder-brief">
      <div className="form-actions">
        <h2 id="founder-brief">Project brief</h2>
        <StatusLabel>{stage}</StatusLabel>
      </div>
      <ol className="workspace-progress" aria-label="Project progress">
        {steps.map((step, index) => (
          <li aria-current={current === index ? 'step' : undefined} key={step}>
            {step}
          </li>
        ))}
      </ol>
      {editing ? (
        <form
          ref={formRef}
          noValidate
          className="stack"
          onSubmit={(event) => {
            event.preventDefault()
            const issues = /** @type {Record<string, string>} */ ({})
            if (!title.trim()) issues.title = 'Enter a project name.'
            if (!brief.trim()) issues.brief = 'Enter a project brief.'
            setErrors(issues)
            if (!save.isPending && !Object.keys(issues).length) save.mutate()
          }}
        >
          <FormField id="workspace-brief-title" error={errors.title} label="Project name">
            <input
              className="field-control"
              value={title}
              disabled={save.isPending}
              required
              maxLength={200}
              onChange={(event) => setTitle(event.target.value)}
            />
          </FormField>
          <FormField id="workspace-brief-text" error={errors.brief} label="Project brief">
            <textarea
              className="field-control"
              value={brief}
              disabled={save.isPending}
              required
              rows={5}
              maxLength={projectBriefLimit}
              onChange={(event) => setBrief(event.target.value)}
            />
          </FormField>
          <div className="form-actions">
            <button className="button button--primary" type="submit" aria-disabled={save.isPending}>
              Save brief
            </button>
            <button
              className="button"
              type="button"
              disabled={save.isPending}
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>
          </div>
          {save.isError && <p role="alert">{save.error.message}</p>}
        </form>
      ) : (
        <>
          <p className="workspace-text">
            {project.description || 'Add a brief to describe what you want to build.'}
          </p>
          <div className="form-actions">
            <button
              className="button"
              type="button"
              onClick={() => {
                setErrors({})
                save.reset()
                setBrief(project.description ?? '')
                setTitle(project.title)
                setEditing(true)
              }}
            >
              Edit brief
            </button>
            <Link className="button button--primary" to="../intake">
              Review my brief
            </Link>
          </div>
          {save.isSuccess && <p role="status">Brief saved.</p>}
        </>
      )}
      <div className="form-actions">
        <Link to="../clarifications">
          {openQuestions.data ? `Open questions (${openQuestions.data.length})` : 'Open questions'}
        </Link>
        <Link to="../team">Invite team</Link>
        <Link to="../changes">Changes and comments</Link>
      </div>
    </section>
  )
}
