import { Link } from 'react-router-dom'

import { prototypeSetupSearch } from '../lib/prototypeSetup.js'

const steps = [
  ['requirements', 'Review requirements'],
  ['baselines', 'Seal requirements'],
  ['architecture', 'Review architecture'],
  ['prototype', 'Save prototype'],
]

export default function PrototypeSetupSteps({ projectId, section, baseline, revision }) {
  const current = steps.findIndex(([slug]) => slug === section)
  if (current < 0) return null

  return (
    <nav className="panel stack" aria-label="Prototype setup">
      <h2 className="panel-title">Prototype setup</h2>
      <ol className="prototype-setup-steps">
        {steps.map(([slug, label], index) => (
          <li key={slug} aria-current={index === current ? 'step' : undefined}>
            {index < current ? (
              <Link
                to={`/projects/${projectId}/${slug}${prototypeSetupSearch(
                  slug === 'architecture' && baseline
                    ? { baseline, ...(revision ? { revision } : {}) }
                    : {},
                )}`}
              >
                {label}
              </Link>
            ) : index === current ? (
              <strong>{label}</strong>
            ) : (
              label
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}
