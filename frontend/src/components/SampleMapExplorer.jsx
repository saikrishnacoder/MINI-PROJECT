import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  Box,
  FlaskConical,
  List,
  LockKeyhole,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react'

import { fingerprintRequirements, traceSampleImpact } from '../lib/sampleImpact.js'
import { defaultWorkflowIndex, sampleWorkflows, waitlistRehearsal } from '../lib/sampleWorkflows.js'

const Scene = lazy(() =>
  import('../three/SampleImpactScene.jsx').catch(() => ({ default: () => null })),
)
const kindLabels = { requirement: 'Requirement', component: 'Component', test: 'Test' }
const column = { requirement: 91, component: 310, test: 529 }
const motionDelay = 480

function useMedia(query) {
  const [matches, setMatches] = useState(false)
  useEffect(() => {
    const media = window.matchMedia?.(query)
    if (!media) return
    const update = () => setMatches(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [query])
  return matches
}

function StaticMap({ workflow, impact, selected, onSelect }) {
  const points = new Map()
  for (const [kind, x] of Object.entries(column)) {
    const group = workflow.nodes.filter((node) => node.kind === kind)
    group.forEach(({ id }, i) => points.set(id, { x, y: 130 + (i - (group.length - 1) / 2) * 81 }))
  }
  return (
    <svg
      className="sample-static"
      viewBox="-26 0 672 270"
      aria-label={`${workflow.title} impact map`}
      role="img"
    >
      {workflow.links.map(({ from, to }) => {
        const a = points.get(from)
        const b = points.get(to)
        const depth = impact.depth.get(from)
        const forward = depth !== undefined && depth < impact.depth.get(to)
        const path = `M${a.x},${a.y} C${a.x + 54},${a.y} ${b.x - 54},${b.y} ${b.x},${b.y}`
        return (
          <g key={`${from}:${to}`} data-active={forward}>
            <path className="sample-static-edge" d={path} />
            {forward && (
              <circle
                className="sample-static-packet"
                r="4"
                style={{
                  offsetPath: `path('${path}')`,
                  animationDelay: `${depth * motionDelay}ms`,
                }}
              />
            )}
          </g>
        )
      })}
      {workflow.nodes.map(({ id, kind, title }) => {
        const { x, y } = points.get(id)
        const depth = impact.depth.get(id)
        return (
          <g
            key={id}
            className="sample-static-node"
            data-kind={kind}
            data-active={depth !== undefined}
            data-selected={id === selected}
            transform={`translate(${x} ${y})`}
            style={{ '--trace-delay': `${(depth ?? 0) * motionDelay}ms` }}
            onClick={() => onSelect(id)}
          >
            {kind === 'requirement' ? (
              <rect x="-14" y="-12" width="28" height="24" rx="3" />
            ) : kind === 'component' ? (
              <circle r="14" />
            ) : (
              <path d="M0 -16 14 0 0 16 -14 0Z" />
            )}
            <text textAnchor="middle" y="34">
              {title}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function TopologyList({ workflow, impact, selected, onSelect }) {
  const names = new Map(workflow.nodes.map(({ id, title }) => [id, title]))
  return (
    <div className="sample-topology">
      <div>
        <h3>Components and tests</h3>
        <ul aria-label="Components and tests">
          {workflow.nodes
            .filter(({ kind }) => kind !== 'requirement')
            .map(({ id, kind, title }) => (
              <li key={id}>
                <button
                  type="button"
                  data-kind={kind}
                  aria-pressed={selected === id}
                  onClick={() => onSelect(id)}
                >
                  <span className="sample-node-dot" aria-hidden="true" />
                  {title}
                  <small>{impact.depth.has(id) ? 'In trace' : kindLabels[kind]}</small>
                </button>
              </li>
            ))}
        </ul>
      </div>
      <div>
        <h3>Directed links</h3>
        <ul aria-label="Directed links">
          {workflow.links.map(({ from, to }) => (
            <li key={`${from}:${to}`}>
              {names.get(from)} <ArrowRight size={14} aria-hidden="true" />
              <span className="visually-hidden"> leads to </span>
              {names.get(to)}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function useSampleBaseline(workflow, proposed) {
  const key = `tenor.sample-baseline.v1.${workflow.slug}`
  const [baseline, setBaseline] = useState('')
  const [difference, setDifference] = useState(null)
  const [notice, setNotice] = useState('')
  const [sealing, setSealing] = useState(false)
  const approved = useMemo(
    () => workflow.nodes.filter(({ kind }) => kind === 'requirement'),
    [workflow],
  )

  useEffect(() => {
    try {
      const saved = localStorage.getItem(key)
      if (saved && /^[0-9a-f]{64}$/.test(saved)) setBaseline(saved)
    } catch {
      // A baseline can still be held in memory.
    }
  }, [key])

  useEffect(() => {
    if (!baseline) return
    let active = true
    const current = approved.map((item) =>
      item.id === proposed ? { ...item, detail: item.proposed ?? item.detail } : item,
    )
    fingerprintRequirements(current)
      .then((hash) => {
        if (active) setDifference(hash !== baseline)
      })
      .catch(() => {
        if (active) setDifference(null)
      })
    return () => {
      active = false
    }
  }, [approved, baseline, proposed])

  async function seal() {
    setSealing(true)
    try {
      const hash = await fingerprintRequirements(approved)
      setBaseline(hash)
      try {
        localStorage.setItem(key, hash)
        setNotice('Sample baseline sealed in this browser.')
      } catch {
        setNotice('Sample baseline sealed for this visit.')
      }
    } catch {
      setNotice('Could not seal the sample baseline. Try again.')
    } finally {
      setSealing(false)
    }
  }

  return { baseline, difference, notice, sealing, seal }
}

function WorkflowPanel({ workflow, light, playing, setPlaying, panelId, tabId, rehearse }) {
  const [trace, setTrace] = useState({ id: workflow.nodes[0].id, version: 0, automatic: false })
  const [proposed, setProposed] = useState(null)
  const [reviewTest, setReviewTest] = useState(null)
  const [list, setList] = useState(false)
  const [optIn, setOptIn] = useState(false)
  const [afterPaint, setAfterPaint] = useState(false)
  const [mobileSheet, setMobileSheet] = useState(true)
  const root = useRef(null)
  const reviewHeading = useRef(null)
  const revealReview = useRef(false)
  const lastInteraction = useRef(0)
  const reduceMotion = useMedia('(prefers-reduced-motion: reduce)')
  const desktop = useMedia('(min-width: 900px) and (pointer: fine)')
  const motionAllowed = useMedia('(prefers-reduced-motion: no-preference)')
  const allow3D = afterPaint && motionAllowed && !reduceMotion
  const use3D = !list && allow3D && (desktop || optIn)
  const selected = workflow.nodes.find(({ id }) => id === trace.id) ?? workflow.nodes[0]
  const impact = useMemo(
    () => traceSampleImpact(workflow.nodes, workflow.links, trace.id),
    [workflow, trace],
  )
  const baseline = useSampleBaseline(workflow, proposed)
  const hold = waitlistRehearsal.requirementId
  const shortened = rehearse && proposed === hold
  const affectedTests =
    shortened && trace.id === hold
      ? workflow.nodes.filter(({ id, kind }) => kind === 'test' && impact.depth.has(id))
      : []
  const reviewing = affectedTests.find(({ id }) => id === reviewTest)
  const review = reviewing && waitlistRehearsal.tests[reviewing.id]
  const reviewPanelId = `${panelId}-test-review`

  useEffect(() => {
    if (!reviewing || !revealReview.current) return
    revealReview.current = false
    reviewHeading.current?.focus({ preventScroll: true })
    reviewHeading.current?.scrollIntoView?.({ block: 'nearest' })
  }, [reviewing])

  useEffect(() => {
    let second
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() =>
        setAfterPaint(
          Boolean(
            window.WebGL2RenderingContext &&
            window.ResizeObserver &&
            window.IntersectionObserver &&
            !navigator.connection?.saveData,
          ),
        ),
      )
    })
    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [])

  useEffect(() => {
    if (!use3D || !playing || rehearse) return
    const interval = window.setInterval(() => {
      if (
        document.hidden ||
        Date.now() - lastInteraction.current < 12000 ||
        root.current?.contains(document.activeElement)
      )
        return
      const bounds = root.current?.getBoundingClientRect()
      if (!bounds || bounds.bottom < 0 || bounds.top > window.innerHeight) return
      const requirements = workflow.nodes.filter(({ kind }) => kind === 'requirement')
      setTrace((previous) => {
        const index = requirements.findIndex(({ id }) => id === previous.id)
        return {
          id: requirements[(index + 1) % requirements.length].id,
          version: previous.version + 1,
          automatic: true,
        }
      })
    }, 6500)
    return () => window.clearInterval(interval)
  }, [playing, rehearse, use3D, workflow])

  function interact() {
    lastInteraction.current = Date.now()
  }

  function select(id) {
    interact()
    if (affectedTests.some((test) => test.id === id)) {
      setReviewTest((previous) => (previous === id ? null : id))
      setMobileSheet(true)
      return
    }
    setReviewTest(null)
    setTrace((previous) => ({ id, version: previous.version + 1, automatic: false }))
  }

  function changeHold(nextShortened) {
    setProposed(nextShortened ? hold : null)
    select(hold)
  }

  function selectFromMap(id) {
    revealReview.current = reviewTest !== id && affectedTests.some((test) => test.id === id)
    select(id)
  }

  return (
    <div
      className="sample-workflow-panel"
      id={panelId}
      role="tabpanel"
      aria-labelledby={tabId}
      ref={root}
      onPointerDown={interact}
      onKeyDown={interact}
    >
      <div className="sample-visual">
        {rehearse && (
          <fieldset className="sample-rehearsal">
            <legend>Rehearse a hold change</legend>
            <div className="sample-hold-options">
              {[waitlistRehearsal.approvedMinutes, waitlistRehearsal.proposedMinutes].map(
                (minutes) => {
                  const isProposed = minutes === waitlistRehearsal.proposedMinutes
                  return (
                    <label key={minutes}>
                      <input
                        type="radio"
                        name={`${panelId}-hold`}
                        value={minutes}
                        checked={shortened === isProposed}
                        onChange={() => changeHold(isProposed)}
                      />
                      <strong>{minutes} minutes</strong>
                      <span>{isProposed ? 'Proposed' : 'Approved'}</span>
                    </label>
                  )
                },
              )}
            </div>
            {shortened && (
              <button className="sample-replay" type="button" onClick={() => select(hold)}>
                <RotateCcw size={15} aria-hidden="true" /> Replay ripple
              </button>
            )}
          </fieldset>
        )}
        <div className="sample-visual-toolbar">
          <button type="button" aria-pressed={list} onClick={() => setList(!list)}>
            <List size={16} aria-hidden="true" /> List view
          </button>
          {allow3D && !desktop && !list && (
            <button type="button" aria-pressed={optIn} onClick={() => setOptIn(!optIn)}>
              <Box size={16} aria-hidden="true" /> 3D view
            </button>
          )}
          {use3D && !rehearse && (
            <button type="button" onClick={() => setPlaying(!playing)}>
              {playing ? (
                <Pause size={16} aria-hidden="true" />
              ) : (
                <Play size={16} aria-hidden="true" />
              )}
              {playing ? 'Pause autoplay' : 'Resume autoplay'}
            </button>
          )}
          <ul className="sample-legend" aria-label="Map legend" role="list">
            {Object.entries(kindLabels).map(([kind, label]) => (
              <li key={kind} data-kind={kind}>
                <span className="sample-node-dot" aria-hidden="true" />
                {label}
              </li>
            ))}
          </ul>
        </div>
        {list ? (
          <TopologyList
            workflow={workflow}
            selected={reviewTest ?? trace.id}
            impact={impact}
            onSelect={selectFromMap}
          />
        ) : (
          <div className="sample-graph">
            <StaticMap
              key={trace.version}
              workflow={workflow}
              selected={reviewTest ?? trace.id}
              impact={impact}
              onSelect={selectFromMap}
            />
            {use3D && (
              <Suspense fallback={null}>
                <Scene
                  workflow={workflow}
                  impact={impact}
                  selected={reviewTest ?? trace.id}
                  onSelect={selectFromMap}
                  playing={playing && !rehearse}
                  light={light}
                />
              </Suspense>
            )}
          </div>
        )}
      </div>
      <section className="sample-side" aria-label="Explore impact">
        <button
          className="sample-sheet-toggle"
          type="button"
          aria-expanded={mobileSheet}
          aria-controls={`${panelId}-details`}
          onClick={() => setMobileSheet(!mobileSheet)}
        >
          Impact details <span aria-hidden="true">{mobileSheet ? '−' : '+'}</span>
        </button>
        <div className="sample-side-content" id={`${panelId}-details`} data-expanded={mobileSheet}>
          <h2>{workflow.title}</h2>
          <ul className="sample-requirements" aria-label="Approved requirements">
            {workflow.nodes
              .filter(({ kind }) => kind === 'requirement')
              .map(({ id, title }) => (
                <li key={id}>
                  <button type="button" aria-pressed={trace.id === id} onClick={() => select(id)}>
                    <span className="sample-node-dot" data-kind="requirement" aria-hidden="true" />
                    {title}
                  </button>
                </li>
              ))}
          </ul>
          <div
            className="sample-result"
            aria-live={trace.automatic ? 'off' : 'polite'}
            aria-atomic="true"
          >
            <p>
              <strong>
                {impact.components} {impact.components === 1 ? 'component' : 'components'},{' '}
                {impact.tests} {impact.tests === 1 ? 'test' : 'tests'}
              </strong>
            </p>
            <p>Trace from {selected.title}.</p>
            <p>{proposed === selected.id ? selected.proposed : selected.detail}</p>
            {baseline.baseline && baseline.difference !== null && (
              <p className="sample-difference" data-changed={baseline.difference}>
                {baseline.difference
                  ? 'Differs from the sealed baseline.'
                  : 'Matches the sealed baseline.'}
              </p>
            )}
          </div>
          {affectedTests.length > 0 && (
            <div className="sample-test-reviews">
              <h3>Tests to review</h3>
              <div className="sample-test-actions">
                {affectedTests.map(({ id, title }) => (
                  <button
                    key={id}
                    type="button"
                    aria-expanded={reviewTest === id}
                    aria-controls={reviewPanelId}
                    onClick={() => select(id)}
                  >
                    <FlaskConical size={15} aria-hidden="true" />
                    {title}
                  </button>
                ))}
              </div>
              <div className="sample-test-detail" id={reviewPanelId} aria-live="polite">
                {reviewing && review && (
                  <>
                    <h4 ref={reviewHeading} tabIndex={-1}>
                      {reviewing.title}
                    </h4>
                    <p>{review.reason}</p>
                    <dl>
                      {review.checks.map(({ when, expected }) => (
                        <div key={when}>
                          <dt>{when}</dt>
                          <dd>{expected}</dd>
                        </div>
                      ))}
                    </dl>
                  </>
                )}
              </div>
            </div>
          )}
          {selected.proposed && (!rehearse || selected.id !== hold) && (
            <button
              className="sample-proposal"
              type="button"
              aria-pressed={proposed === selected.id}
              onClick={() => {
                setProposed(proposed === selected.id ? null : selected.id)
                select(selected.id)
              }}
            >
              {proposed === selected.id ? 'Restore approved wording' : 'Preview a wording change'}
            </button>
          )}
          <div className="sample-baseline">
            <button type="button" onClick={baseline.seal} disabled={baseline.sealing}>
              <LockKeyhole size={15} aria-hidden="true" />{' '}
              {baseline.sealing ? 'Sealing…' : 'Seal baseline'}
            </button>
            {baseline.baseline && (
              <span>
                Fingerprint <code>{baseline.baseline.slice(0, 10)}</code>
              </span>
            )}
          </div>
          <p className="sample-seal-note" role="status">
            {baseline.notice ||
              (baseline.baseline
                ? 'Approved requirements are sealed.'
                : 'Record the approved requirements for comparison.')}
          </p>
        </div>
      </section>
    </div>
  )
}

export default function SampleMapExplorer({ light, rehearsal = false }) {
  const [index, setIndex] = useState(defaultWorkflowIndex)
  const [playing, setPlaying] = useState(true)
  const id = useId()
  const tabs = useRef([])
  const count = sampleWorkflows.length
  const workflow = sampleWorkflows[index]

  function navigateTabs(event, position) {
    let next
    if (event.key === 'ArrowRight') next = (position + 1) % count
    else if (event.key === 'ArrowLeft') next = (position + count - 1) % count
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = count - 1
    else return
    event.preventDefault()
    setIndex(next)
    tabs.current[next]?.focus()
  }

  return (
    <section className="sample-explorer" aria-label="Sample architecture map">
      <div className="sample-tabs" role="tablist" aria-label="Sample workflows">
        {sampleWorkflows.map(({ slug, tab }, position) => (
          <button
            key={slug}
            id={`${id}-${slug}`}
            type="button"
            role="tab"
            aria-selected={index === position}
            tabIndex={index === position ? 0 : -1}
            aria-controls={`${id}-panel`}
            ref={(button) => {
              tabs.current[position] = button
            }}
            onClick={() => setIndex(position)}
            onKeyDown={(event) => navigateTabs(event, position)}
          >
            {tab}
          </button>
        ))}
      </div>
      <WorkflowPanel
        key={workflow.slug}
        workflow={workflow}
        light={light}
        playing={playing}
        setPlaying={setPlaying}
        panelId={`${id}-panel`}
        tabId={`${id}-${workflow.slug}`}
        rehearse={rehearsal && workflow.slug === waitlistRehearsal.workflowSlug}
      />
    </section>
  )
}
