import { useState } from 'react'
import { Box, FileText, FlaskConical } from 'lucide-react'

import { traceSampleImpact } from '../lib/sampleImpact.js'
import { sampleWorkflows, waitlistRehearsal } from '../lib/sampleWorkflows.js'
import WaitlistHoldOptions from './WaitlistHoldOptions.jsx'

const workflow = sampleWorkflows.find(({ slug }) => slug === waitlistRehearsal.workflowSlug)
const hold = workflow.nodes.find(({ id }) => id === waitlistRehearsal.requirementId)
const impact = traceSampleImpact(workflow.nodes, workflow.links, hold.id)
const affected = workflow.nodes.filter(({ id }) => impact.depth.has(id))
const groups = [
  { kind: 'requirement', label: 'Requirement', Icon: FileText },
  { kind: 'component', label: 'Components', Icon: Box },
  { kind: 'test', label: 'Tests', Icon: FlaskConical },
].map((group) => ({
  ...group,
  names: affected
    .filter(({ kind }) => kind === group.kind)
    .map(({ title }) => title)
    .join(' · '),
}))

export default function WaitlistImpactPreview() {
  const [shortened, setShortened] = useState(false)
  const requirement = shortened ? hold.proposed : hold.detail

  return (
    <section className="waitlist-preview" aria-labelledby="waitlist-preview-title">
      <h2 id="waitlist-preview-title">Change the waitlist hold</h2>
      <WaitlistHoldOptions shortened={shortened} onChange={setShortened} />
      <ol className="waitlist-preview-trace" aria-label="Waitlist impact trace" role="list">
        {groups.map(({ kind, label, Icon, names }, index) => (
          <li key={kind} data-affected={shortened} style={{ '--trace-delay': `${index * 140}ms` }}>
            <span className="waitlist-preview-icon">
              <Icon size={17} aria-hidden="true" />
            </span>
            <div>
              <h3>{label}</h3>
              <p>{kind === 'requirement' ? requirement : names}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="waitlist-preview-status" role="status">
        {shortened
          ? `Review ${impact.components} components and rerun ${impact.tests} tests.`
          : 'Choose 15 minutes to see what needs review.'}
      </p>
    </section>
  )
}
