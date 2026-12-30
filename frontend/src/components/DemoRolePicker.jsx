import { useRef } from 'react'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { demoRoles } from '../lib/demoRoles.js'

export default function DemoRolePicker({ onChoose }) {
  const cards = useRef([])

  function moveFocus(event, index) {
    const columns = getComputedStyle(event.currentTarget.parentElement).gridTemplateColumns.split(
      ' ',
    ).length
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns }[event.key]
    if (step === undefined) return
    event.preventDefault()
    // On a single row, vertical arrows still advance between choices.
    const offset = Math.abs(step) === demoRoles.length ? Math.sign(step) : step
    cards.current[(index + offset + demoRoles.length) % demoRoles.length].focus()
  }

  return (
    <section className="role-landing role-wrap" aria-labelledby="role-title">
      <div className="role-intro">
        <h1 id="role-title">
          Choose your <em>role.</em>
        </h1>
        <p>
          Explore the waitlist project from your side of the team. You can switch views at any time.
        </p>
      </div>
      <div className="role-cards" role="group" aria-label="Choose a demo role">
        {demoRoles.map(({ id, title, description, Icon }, index) => (
          <button
            type="button"
            className="role-card"
            data-role={id}
            key={id}
            aria-labelledby={`choose-${id}`}
            aria-describedby={`about-${id}`}
            ref={(element) => {
              cards.current[index] = element
            }}
            onKeyDown={(event) => moveFocus(event, index)}
            onClick={() => onChoose(id)}
          >
            <span className="role-card-art" aria-hidden="true">
              <span>
                <Icon size={32} strokeWidth={1.4} />
              </span>
            </span>
            <span className="role-card-body">
              <strong id={`choose-${id}`}>{title}</strong>
              <span id={`about-${id}`}>{description}</span>
              <ArrowUpRight className="role-card-arrow" size={19} aria-hidden="true" />
            </span>
          </button>
        ))}
      </div>
      <button type="button" className="role-skip" onClick={() => onChoose('all')}>
        Skip and explore the full demo <ArrowRight size={17} aria-hidden="true" />
      </button>
    </section>
  )
}
