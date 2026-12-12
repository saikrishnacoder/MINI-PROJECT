import { useState } from 'react'
import { ArrowLeft, ArrowRight, ClipboardList, Layers, ListChecks } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { getSessionEmail } from '../api/client.js'
import FormField from '../components/FormField.jsx'
import { TenorBrand } from '../components/TenorBrand.jsx'
import { Button } from '../components/ui/Button.jsx'
import {
  projectBriefLimit,
  projectTrialPath,
  readProjectDraft,
  saveProjectDraft,
} from '../lib/projectStart.js'
import '../styles/project-start.css'
import '../styles/welcome.css'

export default function ProjectStartPage() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const idea = state?.idea
  const [draft, setDraft] = useState(() => {
    const saved = readProjectDraft()
    return saved?.title || saved?.brief ? saved : (idea ?? { title: '', brief: '' })
  })
  const [ideaDecided, setIdeaDecided] = useState(
    () => idea?.title === draft.title && idea?.brief === draft.brief,
  )
  const [errors, setErrors] = useState({})
  const signedIn = Boolean(getSessionEmail())

  function update(field, value) {
    const next = { ...draft, [field]: value }
    setDraft(next)
    saveProjectDraft(next)
  }

  function submit(event) {
    event.preventDefault()
    const title = draft.title.trim()
    const brief = draft.brief.trim()
    const nextErrors = {}
    if (!title || title.length > 200)
      nextErrors.title = 'Enter a project name of up to 200 characters.'
    if (!brief || brief.length > projectBriefLimit)
      nextErrors.brief = 'Enter a brief of up to 20,000 characters.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    saveProjectDraft({ ...draft, title, brief })
    navigate(projectTrialPath)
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
        <form className="project-start-form form" onSubmit={submit} noValidate>
          {idea && !ideaDecided && (idea.title !== draft.title || idea.brief !== draft.brief) && (
            <div className="inline-message project-start-choice">
              <p>
                Your current brief is open. Use <strong>{idea.title}</strong> instead?
              </p>
              <div className="form-actions">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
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
              required
            />
          </FormField>
          <Button type="submit">
            Try the brief review
            <ArrowRight size={17} aria-hidden="true" />
          </Button>
        </form>
      </main>
    </div>
  )
}
