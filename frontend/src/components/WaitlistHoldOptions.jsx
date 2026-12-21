import { useId } from 'react'

import { waitlistRehearsal } from '../lib/sampleWorkflows.js'

export default function WaitlistHoldOptions({ shortened, onChange, children = undefined }) {
  const id = useId()
  const { approvedMinutes, proposedMinutes } = waitlistRehearsal

  return (
    <fieldset className="sample-rehearsal">
      <legend>Rehearse a hold change</legend>
      <div className="sample-hold-options">
        {[approvedMinutes, proposedMinutes].map((minutes) => {
          const isProposed = minutes === proposedMinutes
          return (
            <label key={minutes}>
              <input
                type="radio"
                name={`${id}-hold`}
                value={minutes}
                checked={shortened === isProposed}
                onChange={() => onChange(isProposed)}
              />
              <strong>{minutes} minutes</strong>
              <span>{isProposed ? 'Proposed' : 'Approved'}</span>
            </label>
          )
        })}
      </div>
      {children}
    </fieldset>
  )
}
