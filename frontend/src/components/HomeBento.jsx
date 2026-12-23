import { useMemo, useState } from 'react'
import { ArrowRight, Check, Circle, GitCompareArrows, ListChecks } from 'lucide-react'

import { demoProject } from '../lib/demoProject.js'
import { waitlistRehearsal } from '../lib/sampleWorkflows.js'
import SampleMapExplorer from './SampleMapExplorer.jsx'
import WaitlistImpactPreview from './WaitlistImpactPreview.jsx'
import AnimatedHeadline from './AnimatedHeadline.jsx'
import Reveal from './Reveal.jsx'

const { workflow, changedRequirement: requirement, components, tests } = demoProject

const { approvedMinutes, proposedMinutes } = waitlistRehearsal
const cutoff = proposedMinutes * 60

function asTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

function HoldTimeline() {
  const [elapsed, setElapsed] = useState(cutoff - 1)
  const expired = elapsed >= cutoff
  const outcome = expired
    ? `The proposed rule releases the slot. The approved rule holds it until ${approvedMinutes}:00.`
    : 'Both rules still hold the slot. The customer can confirm.'
  return (
    <div className="hold-timeline">
      <label htmlFor="hold-time">
        Time since the offer
        <strong aria-hidden="true">{asTime(elapsed)}</strong>
      </label>
      <input
        id="hold-time"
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

function BaselineDiffCard({ shortened, setShortened }) {
  const view = shortened ? 'proposed' : 'approved'
  return (
    <div className="bento-demo">
      <div className="bento-demo-head">
        <span className="bento-demo-icon">
          <GitCompareArrows size={18} aria-hidden="true" />
        </span>
        <div>
          <h3>Compare a baseline</h3>
          <p>Switch between the approved rule and the proposed change.</p>
        </div>
      </div>
      <div className="bento-segment" role="group" aria-label="Compare baseline version">
        <button
          type="button"
          aria-pressed={view === 'approved'}
          onClick={() => setShortened(false)}
        >
          Approved
        </button>
        <button type="button" aria-pressed={view === 'proposed'} onClick={() => setShortened(true)}>
          Proposed
        </button>
      </div>
      <div className="bento-diff" data-view={view}>
        <p className="bento-diff-line bento-diff-old">
          <span aria-hidden="true">−</span>
          <span>
            Customers have <del>{approvedMinutes} minutes</del> to confirm before the slot is
            released.
          </span>
        </p>
        <p className="bento-diff-line bento-diff-new">
          <span aria-hidden="true">+</span>
          <span>
            Customers have <ins>{proposedMinutes} minutes</ins> to confirm before the slot is
            released.
          </span>
        </p>
      </div>
      <HoldTimeline />
      <p className="bento-demo-caption">
        {view === 'proposed'
          ? `Proposed against ${requirement.key}. Review ${demoProject.impact.components} components and ${demoProject.impact.tests} tests.`
          : `Approved baseline for ${requirement.key}. Select Proposed to see the diff.`}
      </p>
    </div>
  )
}

function TraceComponentCard() {
  const [selected, setSelected] = useState(components[1].id)
  const byId = useMemo(() => Object.fromEntries(workflow.nodes.map((node) => [node.id, node])), [])
  const incoming = workflow.links
    .filter(({ to }) => to === selected)
    .map(({ from }) => byId[from])
    .filter((node) => node?.kind === 'requirement')
  const reachableTests = []
  const queue = [selected]
  const visited = new Set(queue)
  while (queue.length) {
    const current = queue.shift()
    for (const { from, to } of workflow.links) {
      if (from !== current || visited.has(to)) continue
      visited.add(to)
      if (byId[to]?.kind === 'test') reachableTests.push(byId[to])
      else queue.push(to)
    }
  }
  return (
    <div className="bento-demo">
      <div className="bento-demo-head">
        <span className="bento-demo-icon">
          <ListChecks size={18} aria-hidden="true" />
        </span>
        <div>
          <h3>Trace a component</h3>
          <p>Pick a component to see the requirement behind it and the checks ahead.</p>
        </div>
      </div>
      <div className="bento-chip-row" role="group" aria-label="Choose a component">
        {components.map((component) => (
          <button
            key={component.id}
            type="button"
            aria-pressed={selected === component.id}
            onClick={() => setSelected(component.id)}
          >
            {component.title}
          </button>
        ))}
      </div>
      <div className="bento-trace">
        <div>
          <span>Requirement</span>
          {incoming.map((node) => (
            <strong key={node.id}>{node.title}</strong>
          ))}
        </div>
        <ArrowRight size={17} aria-hidden="true" />
        <div>
          <span>Component</span>
          <strong>{byId[selected].title}</strong>
        </div>
        <ArrowRight size={17} aria-hidden="true" />
        <div>
          <span>Tests</span>
          {reachableTests.length ? (
            reachableTests.map((node) => <strong key={node.id}>{node.title}</strong>)
          ) : (
            <strong>No test linked</strong>
          )}
        </div>
      </div>
    </div>
  )
}

function ReadinessCard() {
  const [checked, setChecked] = useState([])
  const ready = checked.length === tests.length
  const toggle = (id) =>
    setChecked((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
  return (
    <div className="bento-demo">
      <div className="bento-demo-head">
        <span className="bento-demo-icon">
          <ListChecks size={18} aria-hidden="true" />
        </span>
        <div>
          <h3>Check release readiness</h3>
          <p>Mark each affected test as you verify it.</p>
        </div>
      </div>
      <div className="bento-readiness" role="group" aria-label="Affected tests">
        {tests.map((test) => {
          const done = checked.includes(test.id)
          return (
            <button key={test.id} type="button" aria-pressed={done} onClick={() => toggle(test.id)}>
              {done ? (
                <Check size={15} aria-hidden="true" />
              ) : (
                <Circle size={15} aria-hidden="true" />
              )}
              {test.title}
            </button>
          )
        })}
      </div>
      <div className="bento-meter" aria-hidden="true">
        <span style={{ width: `${(checked.length / tests.length) * 100}%` }} />
      </div>
      <p className="bento-demo-caption" aria-live="polite">
        {ready
          ? 'All affected tests are marked. The change is ready for review.'
          : `${checked.length} of ${tests.length} affected tests marked.`}
      </p>
      {ready ? (
        <button className="bento-reset" type="button" onClick={() => setChecked([])}>
          Reset checks
        </button>
      ) : null}
    </div>
  )
}

export default function HomeBento({ shortened, setShortened }) {
  return (
    <section
      className="home-bento home-section"
      id="walkthrough"
      aria-labelledby="walkthrough-title"
    >
      <div className="home-section-head">
        <div className="home-kicker">
          <span />
          Interactive product walkthrough
        </div>
        <AnimatedHeadline
          as="h2"
          id="walkthrough-title"
          text="Try the product before you sign up."
          className="home-section-title"
        />
        <p className="home-section-lede">
          Every card below is a working slice of the waitlist sample project — the same workflow
          graph, impact trace, and test coverage you will use inside Tenor.
        </p>
      </div>

      <div className="bento-grid">
        <Reveal className="bento-card bento-card-impact">
          <WaitlistImpactPreview shortened={shortened} setShortened={setShortened} />
        </Reveal>

        <Reveal className="bento-card bento-card-diff" delay={0.06}>
          <BaselineDiffCard shortened={shortened} setShortened={setShortened} />
        </Reveal>

        <Reveal className="bento-card bento-card-map" delay={0.04}>
          <div className="bento-map-head">
            <div>
              <div className="home-kicker">
                <span />
                Architecture mapping
              </div>
              <h3>Follow the ripple through a live map.</h3>
            </div>
            <p>
              Select a requirement, component, or test. Switch between workflows, open the list
              view, and inspect every directed link.
            </p>
          </div>
          <SampleMapExplorer
            rehearsal={{ shortened, onChange: setShortened }}
            showRehearsalControls={false}
          />
        </Reveal>

        <Reveal className="bento-card bento-card-trace" delay={0.04}>
          <TraceComponentCard />
        </Reveal>

        <Reveal className="bento-card bento-card-readiness" delay={0.08}>
          <ReadinessCard key={String(shortened)} />
        </Reveal>
      </div>
    </section>
  )
}
