import { useEffect, useRef, useState } from 'react'
import { Check, Circle, X } from 'lucide-react'
import { Link } from 'react-router-dom'

import { buildOnboarding } from '../lib/onboarding.js'
import { trackEvent } from '../lib/analytics.js'

function readDismissed(projectId) {
  try {
    return window.localStorage.getItem(`tenor.onboarding.dismissed.${projectId}`) === '1'
  } catch {
    return false
  }
}

export default function OnboardingChecklist({ project }) {
  const [dismissed, setDismissed] = useState(() => readDismissed(project.id))
  const [tourStep, setTourStep] = useState(null)
  const trackedView = useRef(false)
  const { steps, completed, total } = buildOnboarding(project)

  useEffect(() => {
    if (dismissed || completed === total || trackedView.current) return
    trackedView.current = true
    trackEvent('onboarding_checklist_viewed')
  }, [completed, dismissed, total])

  if (dismissed || completed === total) return null

  function dismiss() {
    setDismissed(true)
    trackEvent('onboarding_checklist_dismissed')
    try {
      window.localStorage.setItem(`tenor.onboarding.dismissed.${project.id}`, '1')
    } catch {
      // Storage can be unavailable in private browsing; dismissing still works for this view.
    }
  }

  function startTour() {
    const firstIncomplete = steps.findIndex((step) => !step.done)
    setTourStep(Math.max(firstIncomplete, 0))
    trackEvent('onboarding_tour_started')
  }

  function exitTour() {
    setTourStep(null)
    trackEvent('onboarding_tour_dismissed')
  }

  function openStep() {
    trackEvent('onboarding_step_opened')
  }

  const currentTourStep = tourStep === null ? null : steps[tourStep]

  return (
    <section className="panel stack onboarding" aria-labelledby="onboarding-title">
      <div className="onboarding-head">
        <div>
          <h2 id="onboarding-title">Getting started</h2>
          <p className="note">
            {completed} of {total} complete
          </p>
        </div>
        <div className="onboarding-head-actions">
          {!currentTourStep && (
            <button type="button" className="button button--quiet" onClick={startTour}>
              Take the quick tour
            </button>
          )}
          <button
            type="button"
            className="button button--quiet onboarding-dismiss"
            aria-label="Hide checklist"
            onClick={dismiss}
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
      <progress
        className="onboarding-progress"
        max={total}
        value={completed}
        aria-label="Getting started progress"
      />
      {currentTourStep ? (
        <section
          className="onboarding-tour"
          role="group"
          aria-label="Guided project walkthrough"
          aria-live="polite"
        >
          <p className="onboarding-tour-count">
            Step {tourStep + 1} of {total}
          </p>
          <h3>{currentTourStep.label}</h3>
          <p>{currentTourStep.detail}</p>
          <div className="form-actions">
            <button
              type="button"
              className="button button--quiet"
              disabled={tourStep === 0}
              onClick={() => setTourStep((current) => current - 1)}
            >
              Previous
            </button>
            <Link
              className="button button--primary"
              to={`/projects/${project.id}/${currentTourStep.section}`}
              onClick={openStep}
            >
              {currentTourStep.action}
            </Link>
            {tourStep < total - 1 ? (
              <button
                type="button"
                className="button"
                onClick={() => setTourStep((current) => current + 1)}
              >
                Next
              </button>
            ) : (
              <button
                type="button"
                className="button"
                onClick={() => {
                  setTourStep(null)
                  trackEvent('onboarding_tour_completed')
                }}
              >
                Finish tour
              </button>
            )}
            <button type="button" className="button button--quiet" onClick={exitTour}>
              Exit tour
            </button>
          </div>
        </section>
      ) : (
        <ol className="onboarding-steps">
          {steps.map((step, index) => (
            <li key={step.id} className={`onboarding-step${step.done ? ' is-done' : ''}`}>
              {step.done ? (
                <Check size={16} aria-hidden="true" className="onboarding-step-icon" />
              ) : (
                <Circle size={16} aria-hidden="true" className="onboarding-step-icon" />
              )}
              <div className="onboarding-step-copy">
                <h3>
                  {index + 1}. {step.label}
                </h3>
                <p>{step.detail}</p>
              </div>
              {step.done ? (
                <span className="onboarding-done">Done</span>
              ) : (
                <Link
                  className="onboarding-step-link"
                  to={`/projects/${project.id}/${step.section}`}
                  onClick={openStep}
                >
                  {step.action}
                </Link>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
