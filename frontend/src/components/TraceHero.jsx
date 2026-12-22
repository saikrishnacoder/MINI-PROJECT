import { useEffect, useRef, useState } from 'react'
import { ArrowDown, Box, FileText, FlaskConical, Pause, Play } from 'lucide-react'
import { Link } from 'react-router-dom'
import { demoProject, demoProjectPath } from '../lib/demoProject.js'
import { useMedia } from '../lib/useMedia.js'
import useSceneVisibility from '../hooks/useSceneVisibility.js'

const { changedRequirement, components, tests } = demoProject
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
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const motion = useMedia('(prefers-reduced-motion: no-preference)')
  const { ref, load } = useSceneVisibility(motion && !failed)
  const settings = useRef({ selected: -1, changed, paused })
  settings.current = { selected: stops[hover ?? active]?.t ?? -1, changed, paused }
  const stage = useRef(null)
  const scene = useRef(null)
  useEffect(() => {
    scene.current?.manage()
  }, [paused])

  useEffect(() => {
    if (!load) {
      setReady(false)
      return
    }
    // A browser may expose WebGL2 while graphics acceleration is disabled.
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('webgl2', { alpha: false, powerPreference: 'low-power' })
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
  return (
    <div
      className="trace-art"
      ref={stage}
      data-live={load && ready}
      data-paused={paused}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setActive(null)
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setActive(null)
      }}
    >
      <img className="trace-poster" src="/trace-poster.webp" width="800" height="640" alt="" />
      <div className="trace-canvas" ref={ref} aria-hidden="true" />
      <svg className="trace-lines" viewBox="0 0 800 640" aria-hidden="true">
        {stops.map(({ line, x, y, label }, i) => (
          <g key={label} data-current={(hover ?? active) === i}>
            <polyline points={line} />
            <circle className="trace-halo" cx={x} cy={y} r="15" />
            <circle className="trace-pin" cx={x} cy={y} r="6" />
          </g>
        ))}
      </svg>
      {stops.map(({ label, Icon }, i) => (
        <div key={label} className="trace-stop" data-index={i}>
          <button
            type="button"
            aria-expanded={active === i}
            onClick={() => setActive(active === i ? null : i)}
            onPointerEnter={() => setHover(i)}
            onPointerLeave={() => setHover(null)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
          >
            <Icon size={15} aria-hidden="true" />
            {label}
          </button>
          {active === i && (
            <div className="trace-detail" role="status">
              {details[i]}
            </div>
          )}
        </div>
      ))}
      {load && ready && (
        <button
          className="trace-pause"
          type="button"
          aria-label={paused ? 'Play animation' : 'Pause animation'}
          onClick={() => setPaused(!paused)}
        >
          {paused ? (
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
    <section className="trace-hero" aria-labelledby="experience-title">
      <div className="trace-intro">
        <div className="trace-kicker">
          <span />
          Requirements traceability
        </div>
        <h1 id="experience-title">
          Know what <em>changes.</em>
        </h1>
        <p>
          See how a single requirement affects your components and tests before you approve a
          change.
        </p>
        <div className="trace-actions">
          <a href="#waitlist-preview" className="experience-action">
            Try a change <ArrowDown size={18} aria-hidden="true" />
          </a>
          <Link to={demoProjectPath} className="experience-action">
            <Play size={15} aria-hidden="true" fill="currentColor" />
            Explore demo
          </Link>
        </div>
      </div>
      <TraceArt changed={changed} />
    </section>
  )
}
