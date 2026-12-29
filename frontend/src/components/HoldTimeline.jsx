import { useId, useState } from 'react'

import { waitlistRehearsal } from '../lib/sampleWorkflows.js'

const { approvedMinutes, proposedMinutes } = waitlistRehearsal
const cutoff = proposedMinutes * 60

function asTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export default function HoldTimeline() {
  const id = useId()
  const [elapsed, setElapsed] = useState(cutoff - 1)
  const expired = elapsed >= cutoff
  const outcome = expired
    ? `The proposed rule releases the slot. The approved rule holds it until ${approvedMinutes}:00.`
    : 'Both rules still hold the slot. The customer can confirm.'
  return (
    <div className="hold-timeline">
      <label htmlFor={id}>
        Time since the offer
        <strong aria-hidden="true">{asTime(elapsed)}</strong>
      </label>
      <input
        id={id}
        type="range"
        min={cutoff - 10}
        max={cutoff + 10}
        value={elapsed}
        aria-valuetext={`${asTime(elapsed)} — ${outcome}`}
        onChange={(event) => setElapsed(event.currentTarget.valueAsNumber)}
      />
      <div className="hold-jumps">
        {[cutoff - 1, cutoff].map((time) => (
          <button
            type="button"
            key={time}
            aria-pressed={time === elapsed}
            onClick={() => setElapsed(time)}
          >
            {asTime(time)} · {time === cutoff ? 'At expiry' : 'Just before'}
          </button>
        ))}
      </div>
      <p aria-live="polite">{outcome}</p>
    </div>
  )
}
