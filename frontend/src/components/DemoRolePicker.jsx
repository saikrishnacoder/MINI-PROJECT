import { useRef } from 'react'
import { ArrowRight, ArrowUpRight, Compass, FileSearch, GitBranch, Stamp } from 'lucide-react'
import { Link } from 'react-router-dom'
import { demoRoles, roleDemoPath, viewRoles } from '../lib/viewRoles.js'

const icons = { founder: Compass, analyst: FileSearch, developer: GitBranch, approver: Stamp }

export default function DemoRolePicker({ onChoose, search, hash }) {
  const cards = useRef([])

  function moveFocus(event, index) {
    const columns = window.matchMedia?.('(max-width: 600px)').matches
      ? 1
      : window.matchMedia?.('(max-width: 900px)').matches
        ? 2
        : 4
    const row = Math.floor(index / columns)
    const column = index % columns
    let nextIndex

    if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = demoRoles.length - 1
    else if (columns === 1 && event.key === 'ArrowDown' && index < demoRoles.length - 1)
      nextIndex = index + 1
    else if (columns === 1 && event.key === 'ArrowUp' && index > 0) nextIndex = index - 1
    else if (event.key === 'ArrowRight' && column < columns - 1 && index < demoRoles.length - 1)
      nextIndex = index + 1
    else if (event.key === 'ArrowLeft' && column > 0) nextIndex = index - 1
    else if (event.key === 'ArrowDown' && index + columns < demoRoles.length)
      nextIndex = index + columns
    else if (event.key === 'ArrowUp' && row > 0) nextIndex = index - columns
    else return

    event.preventDefault()
    cards.current[nextIndex].focus()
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
        {demoRoles.map((id, index) => {
          const { title, description } = viewRoles[id]
          const Icon = icons[id]
          return (
            <Link
              to={{ pathname: roleDemoPath(id), search, hash }}
              className="role-card"
              aria-labelledby={`choose-${id} about-${id}`}
              data-role={id}
              key={id}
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
                <strong id={`choose-${id}`}>{`${title} `}</strong>
                <span id={`about-${id}`}>{description}</span>
                <ArrowUpRight className="role-card-arrow" size={19} aria-hidden="true" />
              </span>
            </Link>
          )
        })}
      </div>
      <Link
        to={{ pathname: roleDemoPath('overview'), search, hash }}
        className="role-skip"
        onClick={() => onChoose('overview')}
      >
        Skip and explore the full demo <ArrowRight size={17} aria-hidden="true" />
      </Link>
    </section>
  )
}
