import { useState } from 'react'
import { ArrowRight, Box, FileText, FlaskConical } from 'lucide-react'
import { Link } from 'react-router-dom'

import { demoProject, proposedDemoPath } from '../lib/demoProject.js'
import { waitlistRehearsal } from '../lib/sampleWorkflows.js'
import { useMedia } from '../lib/useMedia.js'
import SampleImpactGraph from './SampleImpactGraph.jsx'
import WaitlistHoldOptions from './WaitlistHoldOptions.jsx'

const {
  workflow,
  changedRequirement: hold,
  impact,
  approvedImpact,
  components,
  tests,
} = demoProject
const groups = [
  { kind: 'requirement', label: 'Requirement', Icon: FileText, nodes: [hold] },
  { kind: 'component', label: 'Components', Icon: Box, nodes: components },
  { kind: 'test', label: 'Tests', Icon: FlaskConical, nodes: tests },
]

export default function WaitlistImpactPreview({ shortened, setShortened }) {
  const [exploring, setExploring] = useState(false)
  const showGraph = useMedia(
    '(min-width: 900px) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
  )
  const requirement = shortened ? hold.proposed : hold.detail

  return (
    <section
      className="waitlist-preview"
      id="waitlist-preview"
      tabIndex={-1}
      aria-labelledby="waitlist-preview-title"
    >
      <div className="waitlist-copy">
        <div className="trace-kicker">
          <span />
          Interactive example
        </div>
        <h3 id="waitlist-preview-title">Change the waitlist hold</h3>
        <WaitlistHoldOptions
          shortened={shortened}
          onChange={(value) => {
            setExploring(true)
            setShortened(value)
          }}
        />
        <p className="waitlist-preview-status" role="status" aria-atomic="true">
          {shortened
            ? `Review ${impact.components} components and rerun ${impact.tests} tests.`
            : `Choose ${waitlistRehearsal.proposedMinutes} minutes to see what needs review.`}
        </p>
        {shortened && (
          <Link className="sample-report-link" to={proposedDemoPath}>
            Review and approve the sample change <ArrowRight size={15} aria-hidden="true" />
          </Link>
        )}
      </div>
      <div className="waitlist-outcome" data-changed={shortened}>
        <div className="waitlist-preview-slot">
          {showGraph && (
            <SampleImpactGraph
              className="sample-graph waitlist-preview-graph"
              workflow={workflow}
              impact={shortened ? impact : approvedImpact}
              selected={hold.id}
              stepDuration={330}
              show3D={exploring}
              version={shortened ? 'proposed' : 'approved'}
            />
          )}
        </div>
        <ol className="waitlist-preview-trace" aria-label="Waitlist impact trace" role="list">
          {groups.map(({ kind, label, Icon, nodes }, index) => (
            <li
              key={kind}
              data-affected={shortened}
              style={{ '--trace-delay': `${index * 140}ms` }}
            >
              <span className="waitlist-preview-icon">
                <Icon size={17} aria-hidden="true" />
              </span>
              <div>
                <h4>{label}</h4>
                <p>
                  {kind === 'requirement'
                    ? requirement
                    : nodes.map(({ title }) => title).join(' · ')}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
