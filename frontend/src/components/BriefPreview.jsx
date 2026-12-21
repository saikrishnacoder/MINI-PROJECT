import { lazy, Suspense, useEffect, useState } from 'react'
import { ArrowRight, FileText, GitPullRequest, Layers, LockKeyhole, RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { demoProjectPath } from '../lib/demoProject.js'

export function GeminiDraftStatus() {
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
  import('../three/BriefAssemblyScene.jsx').catch(() => ({
    default: /** @type {typeof import('../three/BriefAssemblyScene.jsx').default} */ (() => null),
  })),
)

export function BriefPreview({ title, status }) {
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
