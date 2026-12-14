import { useEffect, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, ClipboardList, Layers, ListChecks } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { api, getSessionEmail } from '../api/client.js'
import FormField from '../components/FormField.jsx'
import { TenorBrand } from '../components/TenorBrand.jsx'
import { Button } from '../components/ui/Button.jsx'
import useFieldErrors from '../hooks/useFieldErrors.js'
import {
  projectBriefLimit,
  projectTrialPath,
  readProjectDraft,
  saveProjectDraft,
} from '../lib/projectStart.js'
import { ideaDraft, startupIdeas } from '../lib/startupIdeas.js'
import '../styles/project-start.css'
import '../styles/welcome.css'

export default function ProjectStartPage() {
  const { key, search, state } = useLocation()
  const ideaId = new URLSearchParams(search).get('idea')
  const preset = startupIdeas.find(({ id }) => id === ideaId)
  const idea = preset ? { ...ideaDraft(preset), ideaId } : ideaId === null ? state?.idea : undefined

  return (
    <ProjectStartForm
      key={key}
      idea={idea}
      ignoreSaved={ideaId !== null && !preset}
      focusIdea={state?.focusIdea === true}
    />
  )
}

function ProjectStartForm({ idea, ignoreSaved, focusIdea }) {
  const navigate = useNavigate()
  const [draft, setDraft] = useState(() => {
    const saved = ignoreSaved ? null : readProjectDraft()
    return saved?.title || saved?.brief ? saved : (idea ?? { title: '', brief: '' })
  })
  const [ideaDecided, setIdeaDecided] = useState(
    () =>
      (idea?.ideaId && idea.ideaId === draft.ideaId) ||
      (idea?.title === draft.title && idea?.brief === draft.brief),
  )
  const { formRef, errors, setErrors } = useFieldErrors()
  const basicReview = useRef(null)
  const ideaPicker = useRef(null)
  const signedIn = Boolean(getSessionEmail())

  const generate = useMutation({
    mutationFn: ({ title, brief }) => api.post('/trial/design', { title, brief }, { auth: false }),
  })

  useEffect(() => {
    if (generate.isError)
      basicReview.current?.querySelector('button')?.focus({ focusVisible: true })
  }, [generate.isError])

  useEffect(() => {
    if (focusIdea) ideaPicker.current?.focus()
  }, [focusIdea])

  function update(field, value) {
    generate.reset()
    const next = { ...draft, [field]: value, design: undefined, designOrigin: undefined }
    setDraft(next)
    saveProjectDraft(next)
  }

  function openTrial(next) {
    saveProjectDraft(next)
    navigate(projectTrialPath)
  }

  function submit(event) {
    event.preventDefault()
    if (generate.isPending) return
    const title = draft.title.trim()
    const brief = draft.brief.trim()
    const nextErrors = {}
    if (!title || title.length > 200)
      nextErrors.title = 'Enter a project name of up to 200 characters.'
    if (!brief || brief.length > projectBriefLimit)
      nextErrors.brief = 'Enter a brief of up to 20,000 characters.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    const next = { ...draft, title, brief }
    if (next.design) {
      openTrial(next)
      return
    }
    generate.mutate(next, {
      onSuccess: (design) => openTrial({ ...next, design, designOrigin: 'gemini' }),
    })
  }

  return (
    <div className="studio">
      <header className="studio-nav studio-wrap">
        <TenorBrand />
        <nav aria-label="Main navigation">
          <Link to="/product">How Tenor works</Link>
          {signedIn && (
            <Button asChild variant="outline" size="small">
              <Link to="/projects">
                <ArrowLeft size={15} aria-hidden="true" /> My projects
              </Link>
            </Button>
          )}
        </nav>
      </header>
      <main className="project-start studio-wrap" id="main-content" tabIndex={-1}>
        <section className="project-start-intro" aria-labelledby="project-start-heading">
          <h1 id="project-start-heading">Start a project</h1>
          <p>
            Describe what you want to build. Use an early idea, a client brief, or requirements your
            team already has.
          </p>
          <Link to="/ideas" className="project-start-ideas">
            Browse startup ideas <ArrowRight size={15} aria-hidden="true" />
          </Link>
          <ol className="project-start-steps" aria-label="Project workflow">
            <li aria-current="step">
              <ClipboardList aria-hidden="true" />
              <div>
                <strong>Write the brief</strong>
                <p>Capture the users, goal, and constraints.</p>
              </div>
            </li>
            <li>
              <ListChecks aria-hidden="true" />
              <div>
                <strong>Try the brief review</strong>
                <p>Check the wording and add details for your first requirements.</p>
              </div>
            </li>
            <li>
              <Layers aria-hidden="true" />
              <div>
                <strong>Save your project</strong>
                <p>Bring the reviewed brief into your workspace and continue with Intake.</p>
              </div>
            </li>
          </ol>
        </section>
        <form ref={formRef} className="project-start-form form" onSubmit={submit} noValidate>
          <FormField id="start-idea" label="Start from an idea" optional>
            <select
              ref={ideaPicker}
              className="field-control"
              value={draft.ideaId ?? ''}
              disabled={generate.isPending}
              onChange={(event) => {
                const id = event.target.value
                const nextIdea = startupIdeas.find((item) => item.id === id)
                if (nextIdea) {
                  const next = { ...ideaDraft(nextIdea), ideaId: id }
                  setDraft(next)
                  saveProjectDraft(next)
                  setIdeaDecided(true)
                  setErrors({})
                  generate.reset()
                } else {
                  update('ideaId', undefined)
                }
                navigate(
                  { search: id ? `?idea=${encodeURIComponent(id)}` : '' },
                  { replace: true, state: { focusIdea: true } },
                )
              }}
            >
              <option value="">Write your own brief</option>
              {startupIdeas.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </FormField>
          {idea && !ideaDecided && (idea.title !== draft.title || idea.brief !== draft.brief) && (
            <div className="inline-message project-start-choice">
              <p>
                Your current brief is open. Use <strong>{idea.title}</strong> instead?
              </p>
              <div className="form-actions">
                <Button
                  type="button"
                  variant="outline"
                  disabled={generate.isPending}
                  onClick={() => {
                    generate.reset()
                    setDraft(idea)
                    saveProjectDraft(idea)
                    setIdeaDecided(true)
                    setErrors({})
                  }}
                >
                  Use selected idea
                </Button>
                <Button type="button" variant="ghost" onClick={() => setIdeaDecided(true)}>
                  Keep current brief
                </Button>
              </div>
            </div>
          )}
          <FormField id="start-title" label="Project name" error={errors.title}>
            <input
              className="field-control"
              value={draft.title}
              onChange={(event) => update('title', event.target.value)}
              maxLength={200}
              readOnly={generate.isPending}
              required
            />
          </FormField>
          <FormField
            id="start-brief"
            label="Project brief"
            hint="Who will use it? What should they be able to do? Include any fixed requirements or constraints."
            error={errors.brief}
          >
            <textarea
              className="field-control"
              value={draft.brief}
              onChange={(event) => update('brief', event.target.value)}
              rows={9}
              maxLength={projectBriefLimit}
              readOnly={generate.isPending}
              required
            />
          </FormField>
          {!draft.design && (
            <p className="note">Submitting sends your brief to Gemini to draft the design.</p>
          )}
          {generate.isPending && <p role="status">Gemini is drafting your design…</p>}
          {generate.isError && (
            <div className="stack" ref={basicReview}>
              <p className="inline-message inline-message--error" role="alert">
                {generate.error.message}
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => openTrial({ ...draft, designOrigin: 'basic' })}
              >
                Continue with basic review
              </Button>
            </div>
          )}
          <Button type="submit" aria-disabled={generate.isPending || undefined}>
            {generate.isPending ? 'Generating design…' : 'Try the brief review'}
            <ArrowRight size={17} aria-hidden="true" />
          </Button>
        </form>
      </main>
    </div>
  )
}
