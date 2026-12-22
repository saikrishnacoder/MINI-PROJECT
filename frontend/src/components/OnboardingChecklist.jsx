import { useState } from 'react'
import { Check, Circle, X } from 'lucide-react'
import { Link } from 'react-router-dom'

import { buildOnboarding } from '../lib/onboarding.js'

function readDismissed(projectId) {
  try {
    return window.localStorage.getItem(`tenor.onboarding.dismissed.${projectId}`) === '1'
  } catch {
    return false
  }
}

export default function OnboardingChecklist({ project }) {
  const [dismissed, setDismissed] = useState(() => readDismissed(project.id))
  const { steps, completed, total } = buildOnboarding(project)

  if (dismissed || completed === total) return null

  function dismiss() {
    setDismissed(true)
    try {
      window.localStorage.setItem(`tenor.onboarding.dismissed.${project.id}`, '1')
    } catch {
      // Storage can be unavailable in private browsing; dismissing still works for this view.
    }
  }

  return (
    <section className="panel stack onboarding" aria-labelledby="onboarding-title">
      <div className="onboarding-head">
        <div>
          <h2 id="onboarding-title">Getting started</h2>
          <p className="note">
            {completed} of {total} complete
          </p>
        </div>
        <button
          type="button"
          className="button button--quiet onboarding-dismiss"
          aria-label="Hide checklist"
          onClick={dismiss}
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>
      <progress
        className="onboarding-progress"
        max={total}
        value={completed}
        aria-label="Getting started progress"
      />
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
              <Link className="onboarding-step-link" to={`/projects/${project.id}/${step.section}`}>
                {step.action}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}
