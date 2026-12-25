import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Boxes, Check, FileText, FlaskConical } from 'lucide-react'

import { demoProject } from '../lib/demoProject.js'
import { useMedia } from '../lib/useMedia.js'
import AnimatedHeadline from './AnimatedHeadline.jsx'

const { changedRequirement: requirement, components, tests } = demoProject
const stages = [
  {
    id: 'requirement',
    index: '01',
    kicker: 'Requirement',
    Icon: FileText,
    title: 'One sentence changes.',
    text: `The hold window moves from ${requirement.detail.match(/\d+/)?.[0]} to ${requirement.proposed.match(/\d+/)?.[0]} minutes. Tenor keeps the old and new wording side by side.`,
  },
  {
    id: 'component',
    index: '02',
    kicker: 'Components',
    Icon: Boxes,
    title: 'The graph shows what carries it.',
    text: 'Follow the links from the changed requirement through the components that read, store, or enforce the rule.',
  },
  {
    id: 'test',
    index: '03',
    kicker: 'Tests',
    Icon: FlaskConical,
    title: 'The tests tell you what proves it.',
    text: 'See which checks cover the changed behaviour before anyone spends a sprint guessing.',
  },
]

function StoryVisual({ stage }) {
  if (stage === 0) {
    return (
      <div className="story-visual-card story-visual-requirement">
        <div className="story-visual-head">
          <span>{requirement.key} · Requirement</span>
          <span className="story-delta">30 min → 15 min</span>
        </div>
        <p className="story-quote story-quote-old">
          <span>Approved</span>
          Customers have <del>30 minutes</del> to confirm before the slot is released.
        </p>
        <div className="story-diff-arrow" aria-hidden="true">
          <ArrowRight size={17} />
        </div>
        <p className="story-quote story-quote-new">
          <span>Proposed</span>
          Customers have <ins>15 minutes</ins> to confirm before the slot is released.
        </p>
        <div className="story-visual-foot">
          <span className="story-status-dot" />
          {requirement.title}
        </div>
      </div>
    )
  }
  if (stage === 1) {
    return (
      <div className="story-visual-card story-visual-components">
        <div className="story-visual-head">
          <span>Impact path</span>
          <span className="story-delta">{components.length} components</span>
        </div>
        <div className="story-component-source">{requirement.title}</div>
        <div className="story-component-wire" aria-hidden="true" />
        <div className="story-component-grid">
          {components.map((component, index) => (
            <div className="story-component-node" key={component.id}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              {component.title}
            </div>
          ))}
        </div>
        <div className="story-visual-foot">
          <Check size={15} aria-hidden="true" />
          Connected through the workflow graph
        </div>
      </div>
    )
  }
  return (
    <div className="story-visual-card story-visual-tests">
      <div className="story-visual-head">
        <span>Coverage for this change</span>
        <span className="story-delta">{tests.length} tests</span>
      </div>
      <div className="story-test-list">
        {tests.map((test) => (
          <div className="story-test-node" key={test.id}>
            <span className="story-test-icon">
              <FlaskConical size={18} aria-hidden="true" />
            </span>
            <div>
              <strong>{test.title}</strong>
              <span>Needs a rerun after approval</span>
            </div>
            <span className="story-test-flag">Rerun</span>
          </div>
        ))}
      </div>
      <div className="story-visual-foot">
        <Check size={15} aria-hidden="true" />
        Review impact before you build
      </div>
    </div>
  )
}

export default function HomeStory() {
  const ref = useRef(null)
  const [active, setActive] = useState(0)
  const pinned = useMedia(
    '(width > 960px) and (min-height: 800px) and (prefers-reduced-motion: no-preference)',
  )

  useEffect(() => {
    const node = ref.current
    if (!node || !pinned) return undefined
    const update = () => {
      const rect = node.getBoundingClientRect()
      const travel = Math.max(1, rect.height - window.innerHeight)
      const progress = Math.min(1, Math.max(0, -rect.top / travel))
      setActive(Math.min(2, Math.round(progress * 2)))
    }
    const stop = () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
    const start = () => {
      update()
      window.addEventListener('scroll', update, { passive: true })
      window.addEventListener('resize', update)
    }
    if (!window.IntersectionObserver) {
      start()
      return stop
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) start()
      else stop()
    })
    observer.observe(node)
    return () => {
      observer.disconnect()
      stop()
    }
  }, [pinned])

  const jump = (index) => {
    if (!ref.current) return
    if (!pinned) {
      setActive(index)
      return
    }
    const rect = ref.current.getBoundingClientRect()
    const travel = Math.max(0, rect.height - window.innerHeight)
    window.scrollTo({
      top: window.scrollY + rect.top + (travel * index) / 2,
      behavior: 'smooth',
    })
  }

  return (
    <section
      className="home-story home-section"
      id="story"
      aria-labelledby="story-title"
      ref={ref}
      data-active={active}
    >
      <div className="home-story-sticky">
        <div className="home-story-copy">
          <div className="home-kicker">
            <span />
            The journey of a change
          </div>
          <AnimatedHeadline
            as="h2"
            id="story-title"
            text="From a changed sentence to the tests that prove it."
            className="home-section-title"
          />
          <p className="home-section-lede">
            Follow the shorter waitlist hold from the first edit to the tests that need to run
            again.
          </p>
          <ol className="story-steps">
            {stages.map((stage, index) => (
              <li key={stage.id} data-active={active === index}>
                <button type="button" onClick={() => jump(index)} aria-current={active === index}>
                  <span className="story-step-index">{stage.index}</span>
                  <span className="story-step-icon">
                    <stage.Icon size={17} aria-hidden="true" />
                  </span>
                  <span className="story-step-copy">
                    <span className="story-step-kicker">{stage.kicker}</span>
                    <strong>{stage.title}</strong>
                    <span className="story-step-detail">{stage.text}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
        <div className="home-story-visual">
          <div className="story-progress" aria-hidden="true">
            {stages.map((stage, index) => (
              <span key={stage.id} data-active={active >= index} />
            ))}
          </div>
          <div className="story-visual-enter" key={active}>
            <StoryVisual stage={active} />
          </div>
          <p className="story-visual-caption">
            Waitlist sample project · requirement {requirement.key}
          </p>
        </div>
      </div>
    </section>
  )
}
