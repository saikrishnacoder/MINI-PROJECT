import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowRight,
  Box,
  FileText,
  FlaskConical,
  Pause,
  Play,
  RotateCcw,
  Waypoints,
} from 'lucide-react'
import { demoProject, demoProjectPath } from '../lib/demoProject.js'
import { buildDependencyGraph } from '../lib/dependencyGraph.js'
import { projectStartPath } from '../lib/projectStart.js'
import { useMedia } from '../lib/useMedia.js'
import useSceneVisibility from '../hooks/useSceneVisibility.js'
import AnimatedHeadline from './AnimatedHeadline.jsx'
import MagneticLink from './MagneticLink.jsx'
import { Link } from 'react-router-dom'

const { changedRequirement, components, tests } = demoProject
const graph = buildDependencyGraph(demoProject.workflow)

const stops = [
  {
    label: 'Requirement',
    Icon: FileText,
    t: 5.88,
    line: '230,245 160,140 112,140',
    x: 230,
    y: 245,
  },
  { label: 'Components', Icon: Box, t: 3.54, line: '557,194 620,128 697,128', x: 557, y: 194 },
  { label: 'Tests', Icon: FlaskConical, t: 1.17, line: '553,555 630,563 695,563', x: 553, y: 555 },
]

function TraceArt({ changed }) {
  const [active, setActive] = useState(null)
  const [hover, setHover] = useState(null)
  const [paused, setPaused] = useState(false)
  const [live, setLive] = useState(false)
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const motion = useMedia('(prefers-reduced-motion: no-preference)')
  const desktop = useMedia('(min-width: 961px) and (hover: hover) and (pointer: fine)')
  const { ref, load: eligible } = useSceneVisibility(motion && !failed)
  const [requested, setRequested] = useState(false)
  const load = eligible && requested

  // The poster and SVG work without a GL context. Leave touch and lower-core
  // devices in that mode until the visitor explicitly requests animation.
  useEffect(() => {
    if (!eligible || requested || !desktop || navigator.hardwareConcurrency <= 4) return
    let cancelIdle
    const start = () => setRequested(true)
    const schedule = () => {
      if (window.requestIdleCallback) {
        const idle = window.requestIdleCallback(start, { timeout: 2000 })
        cancelIdle = () => window.cancelIdleCallback(idle)
      } else {
        const timer = window.setTimeout(start, 250)
        cancelIdle = () => window.clearTimeout(timer)
      }
    }
    if (document.readyState === 'complete') schedule()
    else window.addEventListener('load', schedule, { once: true })
    return () => {
      window.removeEventListener('load', schedule)
      cancelIdle?.()
    }
  }, [eligible, desktop, requested])
  const focus = hover ?? active
  const settings = useRef({ selected: -1, changed, paused, live, focus, graph })
  settings.current = {
    selected: stops[focus]?.t ?? -1,
    changed,
    paused,
    live,
    focus: focus ?? -1,
    graph,
  }
  const stage = useRef(null)
  const scene = useRef(null)

  useEffect(() => {
    scene.current?.manage()
  }, [paused, live, focus, changed])

  useEffect(() => {
    if (!load) {
      setReady(false)
      return
    }
    // A browser may expose WebGL2 while graphics acceleration is disabled.
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('webgl2', {
      alpha: false,
      powerPreference: 'low-power',
      failIfMajorPerformanceCaveat: true,
    })
    if (!context) {
      setFailed(true)
      return
    }
    let cancelled = false
    const unavailable = () => {
      if (!cancelled) setFailed(true)
    }
    import('../three/traceScene.js')
      .then(({ mountTrace }) => {
        if (cancelled) return
        scene.current = mountTrace(ref.current, context, settings, unavailable)
        setReady(true)
      })
      .catch(unavailable)
    return () => {
      cancelled = true
      scene.current?.dispose()
      scene.current = null
      context.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [ref, load])

  useEffect(() => {
    if (active === null) return
    const close = (event) => {
      if (!stage.current?.contains(event.target)) setActive(null)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [active])

  const details = [
    changed ? changedRequirement.proposed : changedRequirement.detail,
    components.map((item) => item.title).join(' · '),
    tests.map((item) => item.title).join(' · '),
  ]

  const labels = useMemo(
    () =>
      graph.nodes.map((node) => ({
        ...node,
        shortLabel: node.id === 'hold' ? `Hold · ${changed ? '15' : '30'} min` : node.shortLabel,
      })),
    [changed],
  )

  return (
    <div
      className="trace-art"
      ref={stage}
      data-ready={load && ready}
      data-network={live}
      data-paused={paused}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setActive(null)
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setActive(null)
      }}
    >
      <img className="trace-poster" src="/trace-poster.webp" width="800" height="640" alt="" />
      <div className="trace-canvas" ref={ref} aria-hidden="true" />

      <svg className="trace-lines" viewBox="0 0 800 640" aria-hidden="true">
        {stops.map(({ line, x, y, label }, index) => (
          <g key={label} data-current={focus === index}>
            <polyline points={line} />
            <circle className="trace-halo" cx={x} cy={y} r="15" />
            <circle className="trace-pin" cx={x} cy={y} r="6" />
          </g>
        ))}
      </svg>

      <svg className="trace-graph" viewBox="0 0 800 640" aria-hidden="true">
        {graph.edges.map((edge) => {
          const highlighted =
            focus === null || edge.source.group === focus || edge.target.group === focus
          return (
            <path key={edge.id} d={edge.d} data-current={focus === null ? 'all' : highlighted} />
          )
        })}
        {graph.nodes.map((node) => (
          <g key={node.id} data-current={focus === null || node.group === focus}>
            <circle className="trace-graph-halo" cx={node.x + 400} cy={320 - node.y} r="16" />
            <circle className="trace-graph-node" cx={node.x + 400} cy={320 - node.y} r="5.5" />
          </g>
        ))}
      </svg>

      <div className="trace-graph-labels" aria-hidden="true">
        {labels.map((node) => (
          <span
            key={node.id}
            className="trace-graph-label"
            data-kind={node.kind}
            data-current={focus === null || node.group === focus}
            style={{ left: node.left, top: node.top }}
          >
            {node.shortLabel}
          </span>
        ))}
      </div>

      <div className="trace-live-badge" aria-hidden="true">
        <span />
        {live ? 'Live dependency network' : 'Particle sculpture'}
      </div>

      {stops.map(({ label, Icon }, index) => (
        <div key={label} className="trace-stop" data-index={index}>
          <button
            type="button"
            aria-expanded={active === index}
            onClick={() => setActive(active === index ? null : index)}
            onPointerEnter={() => setHover(index)}
            onPointerLeave={() => setHover(null)}
            onFocus={() => setHover(index)}
            onBlur={() => setHover(null)}
          >
            <Icon size={15} aria-hidden="true" />
            {label}
          </button>
          {active === index && (
            <div className="trace-detail" role="status">
              {details[index]}
            </div>
          )}
        </div>
      ))}

      <button
        className="trace-network-toggle"
        type="button"
        aria-pressed={live}
        onClick={() => {
          setActive(null)
          setLive((value) => !value)
        }}
      >
        <span className="trace-network-action">
          {live ? (
            <RotateCcw size={15} aria-hidden="true" />
          ) : (
            <Waypoints size={15} aria-hidden="true" />
          )}
          {live ? 'Reset to sculpture' : 'Activate live network'}
        </span>
      </button>

      {eligible && (
        <button
          className="trace-pause"
          type="button"
          aria-label={
            load && !ready
              ? 'Loading animation'
              : !ready || paused
                ? 'Play animation'
                : 'Pause animation'
          }
          aria-busy={load && !ready}
          onClick={() => {
            if (!requested) setRequested(true)
            else if (ready) setPaused((value) => !value)
          }}
        >
          {!ready || paused ? (
            <Play size={14} fill="currentColor" />
          ) : (
            <Pause size={14} fill="currentColor" />
          )}
        </button>
      )}
    </div>
  )
}

export default function TraceHero({ changed }) {
  return (
    <section className="trace-hero home-hero" aria-labelledby="experience-title">
      <div className="trace-intro">
        <div className="trace-kicker hero-enter hero-enter-1">
          <span />
          Requirements traceability
        </div>
        <AnimatedHeadline
          as="h1"
          id="experience-title"
          text="Know what changes."
          className="trace-title"
        />
        <p className="trace-title-tail hero-enter hero-enter-2">Before you build.</p>
        <p className="trace-lede hero-enter hero-enter-3">
          Follow one requirement through every component and test it touches. Click the sculpture to
          turn a waiting change into a live dependency network.
        </p>
        <div className="trace-actions hero-enter hero-enter-4">
          <MagneticLink to={projectStartPath} className="experience-action trace-action-primary">
            Start Free <ArrowRight size={18} aria-hidden="true" />
          </MagneticLink>
          <a href="#waitlist-preview" className="experience-action trace-action-secondary">
            Try a change <ArrowDown size={17} aria-hidden="true" />
          </a>
          <Link to={demoProjectPath} className="experience-action trace-action-secondary">
            <Play size={14} aria-hidden="true" fill="currentColor" />
            Explore demo
          </Link>
        </div>
        <p className="trace-footnote hero-enter hero-enter-5">
          No setup. Explore the waitlist sample project first, then make it yours.
        </p>
      </div>
      <TraceArt changed={changed} />
    </section>
  )
}
