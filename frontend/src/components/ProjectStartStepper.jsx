import { Check } from 'lucide-react'

const steps = ['Write', 'Draft', 'Save']
const labels = { Write: 'Write the brief', Draft: 'Draft my design', Save: 'Save your project' }
const states = {
  empty: 'Empty',
  writing: 'In progress',
  invalid: 'Check your brief',
  drafting: 'Drafting…',
  editing: 'Editing',
  failed: 'Needs retry',
  ready: 'Ready',
  signIn: 'Sign in to save',
  saving: 'Saving…',
}

export default function ProjectStartStepper({ step, state, manualRequirements = false }) {
  const currentIndex = steps.indexOf(step)

  return (
    <ol className="project-start-steps" aria-label="Project workflow">
      {steps.map((label, index) => {
        const current = label === step
        const skipped = label === 'Draft' && manualRequirements && !current
        const complete = index < currentIndex && !skipped
        const status = current
          ? states[state]
          : skipped
            ? 'Skipped'
            : complete
              ? 'Complete'
              : 'Waiting'
        const showSpinner = current && (state === 'drafting' || state === 'saving')

        return (
          <li
            key={label}
            aria-current={current ? 'step' : undefined}
            data-state={current ? state : complete ? 'complete' : undefined}
          >
            <span className="project-step-marker" aria-hidden="true">
              {showSpinner ? (
                <span className="project-progress-spinner" />
              ) : complete ? (
                <Check size={14} />
              ) : (
                index + 1
              )}
            </span>
            <span>
              <strong>{labels[label]}</strong>
              <span className="project-step-status">{status}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}
