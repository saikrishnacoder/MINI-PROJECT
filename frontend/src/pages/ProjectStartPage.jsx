import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  GitPullRequest,
  Layers,
  LockKeyhole,
  RotateCcw,
} from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { api, getSessionEmail } from '../api/client.js'
import FormField from '../components/FormField.jsx'
import ProjectStartStepper from '../components/ProjectStartStepper.jsx'
import { TenorBrand } from '../components/TenorBrand.jsx'
import { Button } from '../components/ui/Button.jsx'
import useFieldErrors from '../hooks/useFieldErrors.js'
import { briefCharacterCount, briefRules, briefSchema, designSchema } from '../lib/brief.js'
import { demoProjectPath } from '../lib/demoProject.js'
import {
  projectStartPath,
  projectTrialPath,
  readProjectDraft,
  saveProjectDraft,
} from '../lib/projectStart.js'
import { ideaDraft, startupIdeas } from '../lib/startupIdeas.js'
import { trackIdeaEvent } from '../lib/analytics.js'
import '../styles/project-start.css'
import '../styles/welcome.css'
import '../styles/brief-studio.css'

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
      fromIdeaPage={state?.fromIdeaPage === preset?.slug && Boolean(preset)}
    />
  )
}

function GeminiDraftStatus() {
  const [stillWorking, setStillWorking] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setStillWorking(true), 10000)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <div className="project-draft-pending">
      <p className="project-workflow-feedback" role="status">
        <span className="project-progress-spinner" aria-hidden="true" />
        {stillWorking
          ? 'Gemini is still drafting your design. Your brief is saved in this tab.'
          : 'Gemini is drafting your design. This can take a while.'}
      </p>
      <div className="project-draft-skeleton" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  )
}

const outcomes = [
  { title: 'Requirements', description: 'Define what to build', icon: Layers },
  { title: 'Baseline', description: 'Record approved scope', icon: LockKeyhole },
  { title: 'Change impact', description: 'Trace what needs review', icon: GitPullRequest },
]
const previewLabels = {
  complete: 'Design ready to review',
  drafting: 'Drafting the design',
  failed: 'Draft needs a retry',
  ready: 'Ready to draft',
  empty: 'Waiting for a complete brief',
}

const BriefAssembly = lazy(() =>
  import('../three/BriefAssemblyScene.jsx').catch(() => ({ default: () => null })),
)

function BriefPreview({ title, status }) {
  const [motion, setMotion] = useState(false)
  const [use3D, setUse3D] = useState(false)
  const [replay, setReplay] = useState(0)

  useEffect(() => {
    const preference = window.matchMedia?.('(prefers-reduced-motion: no-preference)')
    const desktop = window.matchMedia?.('(min-width: 921px) and (pointer: fine)')
    if (!preference || !desktop) return
    let frame

    function update() {
      cancelAnimationFrame(frame)
      setMotion(preference.matches)
      if (
        preference.matches &&
        desktop.matches &&
        window.WebGL2RenderingContext &&
        window.ResizeObserver &&
        window.IntersectionObserver &&
        !navigator.connection?.saveData
      ) {
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => setUse3D(true))
        })
      } else {
        setUse3D(false)
      }
    }

    update()
    preference.addEventListener('change', update)
    desktop.addEventListener('change', update)
    return () => {
      cancelAnimationFrame(frame)
      preference.removeEventListener('change', update)
      desktop.removeEventListener('change', update)
    }
  }, [])

  return (
    <figure className="brief-preview" data-state={status}>
      <div className="brief-preview-grid" aria-hidden="true" />
      <div className="brief-preview-source">
        <FileText size={20} aria-hidden="true" />
        <div>
          <span>Project brief</span>
          <strong>{title.trim() || 'Untitled project'}</strong>
        </div>
      </div>
      <div className="brief-preview-stage" data-depth={use3D || undefined}>
        {use3D && (
          <Suspense fallback={null}>
            <BriefAssembly status={status} replay={replay} />
          </Suspense>
        )}
        <div className="brief-preview-flow" key={`${status}:${replay}`}>
          <div className="brief-preview-wire" aria-hidden="true">
            <i />
          </div>
          <ul className="brief-preview-outcomes">
            {outcomes.map(({ title, description, icon: Icon }) => (
              <li key={title}>
                <Icon size={18} aria-hidden="true" />
                <strong>{title}</strong>
                <span>{description}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <figcaption>
        <span className="brief-preview-state">{previewLabels[status]}</span>
        <span className="brief-preview-actions">
          {motion && (
            <button
              className="brief-preview-replay"
              type="button"
              onClick={() => setReplay((value) => value + 1)}
            >
              <RotateCcw size={14} aria-hidden="true" /> Replay animation
            </button>
          )}
          <Link to={demoProjectPath}>
            See it in action <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </span>
      </figcaption>
    </figure>
  )
}

function StartForm({ idea, unknownIdea, focusIdea, fromIdeaPage }) {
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
  const trackedIdea = useRef(false)
  const startedIdea = useRef(null)
  useEffect(() => {
    if (!fromIdeaPage || needsChoice || draft.ideaSlug !== idea.ideaSlug || trackedIdea.current)
      return
    trackedIdea.current = true
    trackIdeaEvent('idea_editable_brief_opened', idea.ideaSlug)
  }, [fromIdeaPage, needsChoice, draft.ideaSlug, idea])
  const { formRef, errors, setErrors } = useFieldErrors()
  const [touched, setTouched] = useState({})
  const ideaPicker = useRef(null)
  const retryPanel = useRef(null)

  useEffect(() => {
    if (focusIdea) ideaPicker.current?.focus()
  }, [focusIdea])
  const signedIn = Boolean(getSessionEmail())

  const inFlight = useRef(false)
  const generate = useMutation({
    retry: false,
    networkMode: 'always',
    mutationFn: async (input) => {
      const result = await api.post('/trial/design', input, { auth: false })
      const parsed = designSchema.safeParse(result)
      if (!parsed.success) throw new Error('The design could not be read. Try again.')
      return parsed.data
    },
    onSettled: () => {
      inFlight.current = false
    },
  })

  useEffect(() => {
    if (generate.isError) retryPanel.current?.querySelector('button')?.focus()
  }, [generate.isError])

  const titleError = fieldError('title')
  const briefError = fieldError('brief')
  const empty = !draft.title.trim() && !draft.brief.trim()
  const writingState = titleError || briefError ? 'invalid' : empty ? 'empty' : 'writing'
  const titleCount = briefCharacterCount(draft.title)
  const briefCount = briefCharacterCount(draft.brief)
  const isReady =
    !needsChoice &&
    titleCount >= briefRules.title.min &&
    titleCount <= briefRules.title.max &&
    briefCount >= briefRules.brief.min &&
    briefCount <= briefRules.brief.max
  const draftState = generate.isPending
    ? 'drafting'
    : generate.isError
      ? 'failed'
      : draft.design
        ? 'ready'
        : null
  const previewState =
    draftState === 'ready' ? 'complete' : (draftState ?? (isReady ? 'ready' : 'empty'))

  function fieldError(field) {
    if (!touched[field] && !errors[field]) return undefined
    return briefSchema.shape[field].safeParse(draft[field]).error?.issues[0]?.message
  }

  function touch(field) {
    if (!touched[field]) setTouched((previous) => ({ ...previous, [field]: true }))
  }

  function update(field, value) {
    generate.reset()
    const next = { ...draft, [field]: value, design: undefined, designOrigin: undefined }
    setDraft(next)
    saveProjectDraft(next)
  }

  function openTrial(next) {
    if (next.ideaSlug && startedIdea.current !== next.ideaSlug) {
      startedIdea.current = next.ideaSlug
      trackIdeaEvent('idea_brief_started', next.ideaSlug)
    }
    saveProjectDraft(next)
    navigate(projectTrialPath)
  }

  function reviewBrief(manualRequirements = false) {
    if (inFlight.current || generate.isPending || needsChoice) return
    if (draft.design && !manualRequirements) {
      openTrial({ ...draft, manualRequirements: false })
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
    if (manualRequirements) {
      openTrial({ ...draft, ...parsed.data, manualRequirements: true })
      return
    }
    // Lock synchronously, before React renders the disabled button.
    inFlight.current = true
    saveProjectDraft({ ...draft, ...parsed.data })
    generate.mutate(parsed.data, {
      onSuccess: (design) =>
        openTrial({
          ...draft,
          ...parsed.data,
          design,
          designOrigin: 'gemini',
          manualRequirements: false,
        }),
    })
  }

  return (
    <div className="studio brief-studio">
      <header className="studio-nav studio-wrap">
        <TenorBrand />
        <nav aria-label="Main navigation">
          <Link to="/product">How Tenor works</Link>
          <Link to="/ideas">Startup ideas</Link>
          {signedIn && (
            <Button asChild variant="outline" size="small">
              <Link to="/projects">
                <ArrowLeft size={15} aria-hidden="true" /> My projects
              </Link>
            </Button>
          )}
        </nav>
      </header>
      <main className="brief-studio-layout studio-wrap" id="main-content" tabIndex={-1}>
        <section className="brief-studio-intro" aria-labelledby="project-start-heading">
          <h1 id="project-start-heading">Start with a clear brief.</h1>
          <p>Describe who will use the project and what they need to do.</p>
        </section>
        <form
          ref={formRef}
          className="project-start-form brief-studio-form form"
          aria-labelledby="brief-studio-form-title"
          onSubmit={(event) => {
            event.preventDefault()
            reviewBrief()
          }}
          noValidate
        >
          <div className="brief-form-heading">
            <h2 id="brief-studio-form-title">Your project brief</h2>
            <ProjectStartStepper
              step={draftState ? 'Draft' : 'Write'}
              state={draftState ?? writingState}
            />
          </div>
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
            error={titleError}
            hint={`${briefRules.title.min}–${briefRules.title.max} characters`}
            count={{ used: titleCount, max: briefRules.title.max }}
          >
            <input
              className="field-control"
              value={draft.title}
              onChange={(event) => update('title', event.target.value)}
              onBlur={() => touch('title')}
              disabled={generate.isPending || needsChoice}
              placeholder="e.g. Appointment waitlist"
              required
            />
          </FormField>
          <FormField
            id="start-brief"
            label="Project brief"
            hint={`Who will use it and what should they be able to do? Use ${briefRules.brief.min}–${briefRules.brief.max} characters.`}
            error={briefError}
            count={{ used: briefCount, max: briefRules.brief.max }}
          >
            <textarea
              className="field-control"
              value={draft.brief}
              onChange={(event) => update('brief', event.target.value)}
              onBlur={() => touch('brief')}
              rows={4}
              placeholder="When an appointment is canceled, staff need to offer the slot to the next person on the waitlist…"
              disabled={generate.isPending || needsChoice}
              required
            />
          </FormField>
          <div id="ai-note" className="note project-start-notice">
            {draft.design ? (
              <p>
                Open the design saved in this tab. Nothing will be sent to Gemini.{' '}
                <Link to="/privacy">Privacy</Link>
              </p>
            ) : (
              <>
                <p className="project-start-notice-warning">
                  <strong>Leave out personal, sensitive and confidential information.</strong>
                </p>
                <p>
                  Drafting sends your project name and brief to Google’s Gemini. Google may use both
                  the brief and the draft to improve its products. Human reviewers may read both.{' '}
                  <Link to="/privacy">Privacy</Link>
                </p>
              </>
            )}
          </div>
          {generate.isPending && <GeminiDraftStatus />}
          {generate.isError && (
            <p className="inline-message inline-message--error" role="alert">
              {generate.error.status === 0
                ? 'Check your connection and try again.'
                : generate.error.message}{' '}
              Choose Draft my design to retry, or write requirements manually.
            </p>
          )}
          <div className="form-actions" ref={retryPanel}>
            <Button
              type="submit"
              aria-describedby="ai-note"
              disabled={generate.isPending || needsChoice}
            >
              {generate.isPending ? 'Drafting your design…' : 'Draft my design'}
              <ArrowRight size={17} aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={generate.isPending || needsChoice}
              onClick={() => reviewBrief(true)}
            >
              Write requirements manually
            </Button>
          </div>
        </form>
        <BriefPreview title={draft.title} status={previewState} />
      </main>
    </div>
  )
}
