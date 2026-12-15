import { useState } from 'react'
import { Box, FileText, FlaskConical, GitPullRequest, Pause, Play, Workflow } from 'lucide-react'

import { demoProject } from '../lib/demoProject.js'

const { change, requirements } = demoProject
const requirement = requirements.find(({ id }) => id === change.requirementId)
const nodes = [
  ['change', GitPullRequest, 'Proposed change', change.title],
  ['requirement', FileText, `Requirement · ${requirement.id}`, requirement.title],
  ['component', Box, 'Component', change.component.title],
  ['test', FlaskConical, 'Planned test', change.test.title],
]

export default function ChangeImpactDemo() {
  const [paused, setPaused] = useState(false)
  const PlaybackIcon = paused ? Play : Pause

  return (
    <figure className="impact-demo" aria-labelledby="impact-demo-title" data-paused={paused}>
      <div className="impact-demo-header">
        <h2 id="impact-demo-title">
          <Workflow size={17} aria-hidden="true" /> Change impact
        </h2>
        <button
          className="impact-demo-playback"
          type="button"
          onClick={() => setPaused(!paused)}
          aria-label={paused ? 'Resume demo' : 'Pause demo'}
        >
          <PlaybackIcon size={15} aria-hidden="true" />
        </button>
      </div>
      <div className="impact-demo-graph">
        <div className="impact-demo-stem" aria-hidden="true" />
        <div className="impact-demo-branch" aria-hidden="true" />
        {nodes.map(([id, Icon, label, name]) => (
          <div key={id} className={`impact-demo-node impact-demo-node--${id}`}>
            <Icon size={17} aria-hidden="true" />
            <div>
              <span>{label}</span>
              <strong>{name}</strong>
            </div>
          </div>
        ))}
      </div>
      <figcaption>
        A shorter hold affects the slot confirmation requirement, the waitlist service, and the test
        that checks when an offer expires.
      </figcaption>
    </figure>
  )
}
