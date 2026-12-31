import { useState } from 'react'
import { useIsFetching, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'

import { createProject } from '../api/projects.js'
import { useSessionEmail } from '../hooks/useSession.js'
import FormField from '../components/FormField.jsx'
import ManualRequirementTree from '../components/ManualRequirementTree.jsx'
import ProjectStartStepper from '../components/ProjectStartStepper.jsx'
import TrialDesignEditor from '../components/TrialDesignEditor.jsx'
import TrialDesignViews from '../components/TrialDesignViews.jsx'
import SiteFrame from '../components/SiteFrame.jsx'
import { Button } from '../components/ui/Button.jsx'
import { trackEvent } from '../lib/analytics.js'
import { changeSetupSearch } from '../lib/changeSetup.js'
import { trackPilotStep } from '../lib/pilotAnalytics.js'
import {
  initialRequirementPayload,
  requirementTreeForDraft,
  validateRequirementTree,
} from '../lib/requirementTree.js'
import {
  projectBriefLimit,
  projectStartPath,
  projectStartSignIn,
  readProjectDraft,
  reviewedBrief,
  sampleProjectSlug,
  saveProjectDraft,
  trialFields,
} from '../lib/projectStart.js'
import { startupIdeas } from '../lib/startupIdeas.js'
import { designTrial } from '../lib/trialDesign.js'
import '../styles/project-start.css'
import '../styles/welcome.css'

const wordingPattern = /\b(quickly|easily|user[- ]friendly|as needed|reasonable)\b/gi
const placeholderPattern = /\b(TBD|TODO|to be decided|to be determined)\b/gi
const scopeNoteLimit = 1000
const sampleWorkflow = [
  'Customers must submit a waitlist request with their preferred time.',
  'Staff must notify a matching customer when a slot opens.',
  'Customers must reserve an offered slot before the hold expires.',
]

export default function ProjectTrialPage() {
  const [params] = useSearchParams()
  return params.get('sample') === sampleProjectSlug ? <SampleProject /> : <ProjectTrial />
}

function SampleProject() {
  const idea = startupIdeas.find(({ slug }) => slug === sampleProjectSlug)
  const design = designTrial({ title: idea.title, brief: sampleWorkflow.join('\n') })

  return (
    <SiteFrame className="studio">
      <main className="project-start project-trial studio-wrap" id="main-content" tabIndex={-1}>
        <section className="project-start-intro trial-intro" aria-labelledby="sample-title">
          <div>
            <h1 id="sample-title">{idea.title}</h1>
            <p>{idea.problem}</p>
            <Link className="tenor-back-link" to={projectStartPath}>
              Write your own brief <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <section className="project-trial-brief detail-dark-panel" aria-label="Sample workflow">
            <h2>Proposed workflow</h2>
            <ol className="workspace-list">
              {sampleWorkflow.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>
        </section>
        <TrialDesignViews design={design} />
      </main>
    </SiteFrame>
  )
}

function ProjectTrial() {
  const [initialDraft] = useState(readProjectDraft)
  const [draft, setDraft] = useState(initialDraft)
  const [requirementTree, setRequirementTree] = useState(() =>
    requirementTreeForDraft(initialDraft),
  )
  const [message, setMessage] = useState('')
  const [creating, setCreating] = useState(false)
  const [editingDesign, setEditingDesign] = useState(false)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const email = useSessionEmail()
  const checkingSession = useIsFetching({ queryKey: ['session'] }) > 0 && !email
  const signedIn = Boolean(email)

  if (!draft?.title.trim() || !draft?.brief.trim())
    return <Navigate to={projectStartPath} replace />

  const manualRequirements = draft.manualRequirements === true
  const description = reviewedBrief(draft)
  const design = manualRequirements ? undefined : (draft.design ?? designTrial(draft))
  const vagueWords = [...new Set(description.toLowerCase().match(wordingPattern) ?? [])]
  const placeholders = [...new Set(description.toLowerCase().match(placeholderPattern) ?? [])]
  const saveState = creating ? 'saving' : message ? 'failed' : signedIn ? 'ready' : 'signIn'
  const scopeFields = trialFields.map(({ key, label, hint }) => (
    <FormField
      key={key}
      id={`trial-${key}`}
      label={label}
      hint={hint}
      count={{ used: draft.trial?.[key]?.length ?? 0, max: scopeNoteLimit }}
      optional
    >
      <textarea
        className="field-control"
        rows={2}
        maxLength={scopeNoteLimit}
        disabled={creating}
        value={draft.trial?.[key] ?? ''}
        onChange={(event) => update(key, event.target.value)}
      />
    </FormField>
  ))

  function update(key, value) {
    const next = { ...draft, trial: { ...draft.trial, [key]: value } }
    setDraft(next)
    saveProjectDraft(next)
  }

  function updateRequirementTree(nextTree) {
    setRequirementTree(nextTree)
    const nextDraft = { ...draft, requirementTree: nextTree }
    setDraft(nextDraft)
    saveProjectDraft(nextDraft)
    setMessage('')
  }

  function applyDesign(value) {
    const next = { ...draft, design: value }
    setDraft(next)
    saveProjectDraft(next)
    setEditingDesign(false)
  }

  function updateReview(review) {
    applyDesign({ ...design, review })
  }

  async function submit(event) {
    event.preventDefault()
    if (creating || editingDesign || checkingSession) return
    setMessage('')
    if (description.length > projectBriefLimit) {
      setMessage('Shorten the brief or review notes to fit within 20,000 characters.')
      return
    }
    if (manualRequirements) {
      const treeError = validateRequirementTree(requirementTree)
      if (treeError) {
        setMessage(treeError)
        return
      }
    }
    saveProjectDraft(draft)
    if (!signedIn) {
      navigate(projectStartSignIn)
      return
    }

    setCreating(true)
    try {
      const project = await createProject({
        title: draft.title.trim(),
        description,
        ...(design ? { trial_design: design } : {}),
        ...(manualRequirements
          ? { initial_requirements: initialRequirementPayload(requirementTree) }
          : {}),
      })
      saveProjectDraft(null)
      void queryClient.invalidateQueries({ queryKey: ['projects'] })
      trackEvent('project_created')
      trackPilotStep('pilot_project_created', project.id)
      const destination = manualRequirements ? `requirements${changeSetupSearch()}` : 'overview'
      navigate(`/projects/${project.id}/${destination}`, {
        replace: true,
      })
    } catch (error) {
      if (error.status === 401) navigate(projectStartSignIn, { replace: true })
      else setMessage(error.message)
    } finally {
      setCreating(false)
    }
  }

  return (
    <SiteFrame className="studio">
      <main
        className={`project-start project-trial studio-wrap${manualRequirements ? ' project-trial--manual' : ''}`}
        id="main-content"
        tabIndex={-1}
      >
        <Link className="tenor-back-link" to={projectStartPath}>
          <ArrowLeft size={15} aria-hidden="true" /> Edit brief
        </Link>
        <ProjectStartStepper
          step={editingDesign ? 'Draft' : 'Save'}
          state={editingDesign ? 'editing' : saveState}
          manualRequirements={manualRequirements}
        />
        <section className="project-start-intro trial-intro" aria-labelledby="trial-heading">
          <div>
            <h1 id="trial-heading">
              {manualRequirements ? 'Write requirements manually' : 'Review your brief'}
            </h1>
            <p>
              {manualRequirements
                ? 'Shape your requirements as a simple tree. Your project and drafts will be saved together.'
                : 'Explore a draft of your system, then try how people would use it.'}
            </p>
            {!manualRequirements && draft.designOrigin === 'gemini' && (
              <p className="note">This design started with Gemini.</p>
            )}
            {!manualRequirements && draft.designOrigin === 'basic' && (
              <p className="note">Tenor drafted this design locally from your brief.</p>
            )}
          </div>
          <section className="project-trial-brief detail-dark-panel" aria-label="Your brief">
            <h2>{draft.title}</h2>
            <p>{draft.brief}</p>
          </section>
          {!manualRequirements && (
            <section className="project-trial-checks" aria-labelledby="trial-checks">
              <h2 id="trial-checks">Wording checks</h2>
              <ul aria-live="polite">
                {vagueWords.length > 0 && (
                  <li>
                    Clarify what {vagueWords.map((word) => `“${word}”`).join(', ')} means in a way
                    you can test.
                  </li>
                )}
                {placeholders.length > 0 && (
                  <li>
                    Record an answer or an open question for{' '}
                    {placeholders.map((word) => `“${word}”`).join(', ')}.
                  </li>
                )}
                {vagueWords.length === 0 && placeholders.length === 0 && (
                  <li>No vague terms or placeholders matched these checks.</li>
                )}
              </ul>
            </section>
          )}
        </section>
        {manualRequirements ? (
          <ManualRequirementTree
            groups={requirementTree}
            projectTitle={draft.title}
            onChange={updateRequirementTree}
            disabled={creating}
          />
        ) : editingDesign ? (
          <section className="trial-design panel stack" aria-labelledby="trial-edit-heading">
            <h2 id="trial-edit-heading">Edit design and workflow</h2>
            <TrialDesignEditor
              design={design}
              onApply={applyDesign}
              onCancel={() => setEditingDesign(false)}
            />
          </section>
        ) : (
          <TrialDesignViews
            design={design}
            onEdit={creating ? undefined : () => setEditingDesign(true)}
            onReviewChange={creating ? undefined : updateReview}
          />
        )}
        <form className="project-start-form form" onSubmit={submit}>
          <h2>{manualRequirements ? 'Create project' : 'Scope notes'}</h2>
          {manualRequirements ? (
            <details className="manual-tree-optional-context">
              <summary>Optional context</summary>
              <div className="form">{scopeFields}</div>
            </details>
          ) : (
            scopeFields
          )}
          <p className="note">
            {manualRequirements
              ? 'The project and requirement drafts are saved together. You can edit and review them next.'
              : signedIn
                ? 'Your design opens in Overview. Your brief and notes are ready in Intake.'
                : 'Save the design in your project and carry the brief and notes into Intake.'}
          </p>
          {design?.review?.constraints.some(({ acceptance_check }) => !acceptance_check) && (
            <p className="trial-scope-gap">
              Some constraints still need acceptance checks. You can save this as a draft.
            </p>
          )}
          {message && (
            <p className="inline-message inline-message--error" role="alert">
              {message}
            </p>
          )}
          {creating && (
            <p className="project-workflow-feedback" role="status">
              <span className="project-progress-spinner" aria-hidden="true" />
              Saving the project to your workspace…
            </p>
          )}
          <Button type="submit" disabled={creating || editingDesign || checkingSession}>
            {creating
              ? 'Creating project…'
              : checkingSession
                ? 'Checking your session…'
                : signedIn
                  ? manualRequirements
                    ? 'Create project and open requirements'
                    : 'Create project and open design'
                  : 'Sign in to save project'}{' '}
            <ArrowRight size={17} aria-hidden="true" />
          </Button>
        </form>
      </main>
    </SiteFrame>
  )
}
