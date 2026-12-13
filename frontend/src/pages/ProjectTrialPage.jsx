import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link, Navigate, useNavigate } from 'react-router-dom'

import { api, getSessionEmail } from '../api/client.js'
import FormField from '../components/FormField.jsx'
import TrialDesignEditor from '../components/TrialDesignEditor.jsx'
import TrialDesignViews from '../components/TrialDesignViews.jsx'
import { TenorBrand } from '../components/TenorBrand.jsx'
import { Button } from '../components/ui/Button.jsx'
import { trackEvent } from '../lib/analytics.js'
import {
  projectBriefLimit,
  projectStartPath,
  projectStartSignIn,
  readProjectDraft,
  reviewedBrief,
  saveProjectDraft,
  trialFields,
} from '../lib/projectStart.js'
import { designTrial } from '../lib/trialDesign.js'

const wordingPattern = /\b(quickly|easily|user[- ]friendly|as needed|reasonable)\b/gi
const placeholderPattern = /\b(TBD|TODO|to be decided|to be determined)\b/gi

export default function ProjectTrialPage() {
  const [draft, setDraft] = useState(readProjectDraft)
  const [message, setMessage] = useState('')
  const [creating, setCreating] = useState(false)
  const [editingDesign, setEditingDesign] = useState(false)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const signedIn = Boolean(getSessionEmail())

  if (!draft?.title.trim() || !draft?.brief.trim())
    return <Navigate to={projectStartPath} replace />

  const description = reviewedBrief(draft)
  const design = draft.design ?? designTrial(draft)
  const vagueWords = [...new Set(description.toLowerCase().match(wordingPattern) ?? [])]
  const placeholders = [...new Set(description.toLowerCase().match(placeholderPattern) ?? [])]

  function update(key, value) {
    const next = { ...draft, trial: { ...draft.trial, [key]: value } }
    setDraft(next)
    saveProjectDraft(next)
  }

  function applyDesign(value) {
    const next = { ...draft, design: value }
    setDraft(next)
    saveProjectDraft(next)
    setEditingDesign(false)
  }

  async function submit(event) {
    event.preventDefault()
    if (creating || editingDesign) return
    setMessage('')
    if (description.length > projectBriefLimit) {
      setMessage('Shorten the brief or review notes to fit within 20,000 characters.')
      return
    }
    saveProjectDraft(draft)
    if (!signedIn) {
      navigate(projectStartSignIn)
      return
    }

    setCreating(true)
    try {
      const project = await api.post('/projects', {
        title: draft.title.trim(),
        description,
        trial_design: design,
      })
      saveProjectDraft(null)
      void queryClient.invalidateQueries({ queryKey: ['projects'] })
      trackEvent('project_created')
      navigate(`/projects/${project.id}/overview`, { replace: true })
    } catch (error) {
      if (error.status === 401) navigate(projectStartSignIn, { replace: true })
      else setMessage(error.message)
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="studio">
      <header className="studio-nav studio-wrap">
        <TenorBrand />
        <Button asChild variant="outline" size="small">
          <Link to={projectStartPath}>
            <ArrowLeft size={15} aria-hidden="true" /> Edit brief
          </Link>
        </Button>
      </header>
      <main className="project-start project-trial studio-wrap" id="main-content" tabIndex={-1}>
        <section className="project-start-intro" aria-labelledby="trial-heading">
          <h1 id="trial-heading">Review your brief</h1>
          <p>Explore a draft of your system, then try how people would use it.</p>
          {draft.designOrigin === 'gemini' && (
            <p className="note">This design started with Gemini.</p>
          )}
          {draft.designOrigin === 'basic' && (
            <p className="note">Created with Tenor’s basic review.</p>
          )}
          <section className="project-trial-brief" aria-label="Your brief">
            <h2>{draft.title}</h2>
            <p>{draft.brief}</p>
          </section>
          <section className="project-trial-checks" aria-labelledby="trial-checks">
            <h2 id="trial-checks">Wording checks</h2>
            <ul aria-live="polite">
              {vagueWords.length > 0 && (
                <li>
                  Clarify what {vagueWords.map((word) => `“${word}”`).join(', ')} means in a way you
                  can test.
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
        </section>
        {editingDesign ? (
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
          />
        )}
        <form className="project-start-form form" onSubmit={submit}>
          <h2>Scope notes</h2>
          {trialFields.map(({ key, label, hint }) => (
            <FormField key={key} id={`trial-${key}`} label={label} hint={hint} optional>
              <textarea
                className="field-control"
                rows={2}
                maxLength={1000}
                disabled={creating}
                value={draft.trial?.[key] ?? ''}
                onChange={(event) => update(key, event.target.value)}
              />
            </FormField>
          ))}
          <p className="note">
            {signedIn
              ? 'Your design opens in Overview. Your brief and notes are ready in Intake.'
              : 'Save the design in your project and carry the brief and notes into Intake.'}
          </p>
          {message && (
            <p className="inline-message inline-message--error" role="alert">
              {message}
            </p>
          )}
          <Button type="submit" disabled={creating || editingDesign}>
            {creating
              ? 'Creating project…'
              : signedIn
                ? 'Create project and open design'
                : 'Sign in to save project'}{' '}
            <ArrowRight size={17} aria-hidden="true" />
          </Button>
        </form>
      </main>
    </div>
  )
}
