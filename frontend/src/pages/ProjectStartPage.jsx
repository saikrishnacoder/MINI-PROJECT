import { useEffect, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Box, ClipboardList, Layers, ListChecks } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { api, getSessionEmail } from '../api/client.js'
import FormField from '../components/FormField.jsx'
import { TenorBrand } from '../components/TenorBrand.jsx'
import { Button } from '../components/ui/Button.jsx'
import useFieldErrors from '../hooks/useFieldErrors.js'
import { briefRules, briefSchema, designSchema } from '../lib/brief.js'
import {
  projectStartPath,
  projectTrialPath,
  readProjectDraft,
  saveProjectDraft,
} from '../lib/projectStart.js'
import { ideaDraft, startupIdeas } from '../lib/startupIdeas.js'
import '../styles/project-start.css'
import '../styles/welcome.css'

export default function ProjectStartPage() {
  const { search, state } = useLocation()
  const slug = new URLSearchParams(search).get('idea')
  const preset = startupIdeas.find((item) => item.slug === slug || item.legacySlug === slug)
  const idea = preset ? { ...ideaDraft(preset), ideaSlug: preset.slug } : null
  return (
    <StartForm
      key={slug === null ? 'plain' : `idea:${slug}`}
      idea={slug === null ? state?.idea : idea}
      unknownIdea={slug !== null && !preset}
      focusIdea={state?.focusIdea === true}
    />
  )
}

function StartForm({ idea, unknownIdea, focusIdea }) {
  const navigate = useNavigate()
  const [saved] = useState(readProjectDraft)
  const resume = idea?.ideaSlug && saved?.ideaSlug === idea.ideaSlug
  const [draft, setDraft] = useState(() => {
    if (unknownIdea) return { title: '', brief: '' }
    if (idea && !resume) return idea
    return saved ?? { title: '', brief: '' }
  })
  const [ideaDecided, setIdeaDecided] = useState(false)
  const needsChoice = Boolean(
    idea &&
    !resume &&
    !ideaDecided &&
    (saved?.title || saved?.brief) &&
    (idea.title !== saved.title || idea.brief !== saved.brief),
  )
  const { formRef, errors, setErrors } = useFieldErrors()
  const ideaPicker = useRef(null)
  const retryPanel = useRef(null)

  useEffect(() => {
    if (focusIdea) ideaPicker.current?.focus()
  }, [focusIdea])
  const action = draft.design ? 'Open my design' : 'Draft my design'
  const signedIn = Boolean(getSessionEmail())

  const inFlight = useRef(false)
  const generate = useMutation({
    retry: false,
    networkMode: 'always',
    mutationFn: async (input) => {
      const result = await api.post('/trial/design', input, { auth: false })
      const parsed = designSchema.safeParse(result)
      if (!parsed.success)
        throw new Error('The design could not be read. Your text is still here. Try again.')
      return parsed.data
    },
    onSettled: () => {
      inFlight.current = false
    },
  })

  useEffect(() => {
    if (generate.isError) retryPanel.current?.querySelector('button')?.focus()
  }, [generate.isError])

  function update(field, value) {
    generate.reset()
    if (errors[field]) setErrors({ ...errors, [field]: undefined })
    const next = { ...draft, [field]: value, design: undefined, designOrigin: undefined }
    setDraft(next)
    saveProjectDraft(next)
  }

  function openTrial(next) {
    saveProjectDraft(next)
    navigate(projectTrialPath)
  }

  function reviewBrief(basic = false) {
    if (inFlight.current || generate.isPending || needsChoice) return
    if (draft.design && !basic) {
      openTrial(draft)
      return
    }
    const parsed = briefSchema.safeParse(draft)
    if (!parsed.success) {
      const nextErrors = {}
      for (const issue of parsed.error.issues) nextErrors[issue.path[0]] = issue.message
      setErrors(nextErrors)
      return
    }
    setErrors({})
    if (basic) {
      openTrial({ ...draft, ...parsed.data, design: undefined, designOrigin: 'basic' })
      return
    }
    // Lock synchronously, before React renders the disabled button.
    inFlight.current = true
    generate.mutate(parsed.data, {
      onSuccess: (design) =>
        openTrial({ ...draft, ...parsed.data, design, designOrigin: 'gemini' }),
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
          <div className="form-actions">
            <Button asChild variant="outline">
              <Link to="/product#homepage-map">
                <Box size={16} aria-hidden="true" /> Edit the 3D map
              </Link>
            </Button>
            <Link to="/ideas" className="project-start-ideas">
              Browse startup ideas <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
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
                <strong>{action}</strong>
                <p>Review the proposed users, workflow steps and success checks.</p>
              </div>
            </li>
            <li>
              <Layers aria-hidden="true" />
              <div>
                <strong>Save your project</strong>
                <p>Save the brief and design to your workspace after you sign in.</p>
              </div>
            </li>
          </ol>
        </section>
        <form
          ref={formRef}
          className="project-start-form form"
          onSubmit={(event) => {
            event.preventDefault()
            reviewBrief()
          }}
          noValidate
        >
          <FormField id="start-idea" label="Start from an idea" optional>
            <select
              ref={ideaPicker}
              className="field-control"
              value={draft.ideaSlug ?? ''}
              disabled={generate.isPending}
              onChange={(event) => {
                const slug = event.target.value
                if (!slug) update('ideaSlug', undefined)
                navigate(
                  { search: slug ? `?idea=${encodeURIComponent(slug)}` : '' },
                  { replace: true, state: { focusIdea: true } },
                )
              }}
            >
              <option value="">Write your own brief</option>
              {startupIdeas.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.title}
                </option>
              ))}
            </select>
          </FormField>
          {needsChoice && (
            <div className="inline-message project-start-choice">
              <p>
                Use <strong>{idea.title}</strong> instead of your saved brief?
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
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setDraft(saved)
                    setIdeaDecided(true)
                    navigate(projectStartPath, { replace: true })
                  }}
                >
                  Keep current brief
                </Button>
              </div>
            </div>
          )}
          <FormField
            id="start-title"
            label="Project name"
            error={errors.title}
            hint={`${briefRules.title.min}–${briefRules.title.max} characters`}
          >
            <input
              className="field-control"
              value={draft.title}
              onChange={(event) => update('title', event.target.value)}
              disabled={generate.isPending || needsChoice}
              required
            />
          </FormField>
          <FormField
            id="start-brief"
            label="Project brief"
            hint={`Who will use it and what should they be able to do? Use ${briefRules.brief.min}–${briefRules.brief.max} characters.`}
            error={errors.brief}
          >
            <textarea
              className="field-control"
              value={draft.brief}
              onChange={(event) => update('brief', event.target.value)}
              rows={9}
              disabled={generate.isPending || needsChoice}
              required
            />
          </FormField>
          <p id="ai-note" className="note">
            {draft.design ? (
              'Open the design saved in this tab. Nothing will be sent to Gemini.'
            ) : (
              <>
                “Draft my design” sends your project name and brief to Google’s Gemini to draft a
                workflow with users and success checks. Google may use your input and the design to
                improve its products. Human reviewers may read both.{' '}
                <strong>Leave out personal, sensitive and confidential information.</strong>
              </>
            )}{' '}
            <Link to="/privacy">Privacy</Link>
          </p>
          {generate.isPending && <p role="status">Gemini is drafting your design…</p>}
          {generate.isError && (
            <p className="inline-message inline-message--error" role="alert">
              {generate.error.status === 0
                ? 'Check your connection and try again. Your text is still here.'
                : generate.error.message}
            </p>
          )}
          <div className="form-actions" ref={retryPanel}>
            <Button
              type="submit"
              aria-describedby="ai-note"
              disabled={generate.isPending || needsChoice}
            >
              {generate.isPending ? 'Drafting your design…' : action}
              <ArrowRight size={17} aria-hidden="true" />
            </Button>
            {!draft.design && (
              <Button
                type="button"
                variant="outline"
                disabled={generate.isPending || needsChoice}
                onClick={() => reviewBrief(true)}
              >
                Continue with basic review
              </Button>
            )}
          </div>
        </form>
      </main>
    </div>
  )
}
