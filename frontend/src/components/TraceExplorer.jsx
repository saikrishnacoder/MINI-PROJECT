import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { Box, RotateCcw } from 'lucide-react'
import { ToggleGroup } from 'radix-ui'
import { Link } from 'react-router-dom'

import { catalogueTrace, traceModes } from '../lib/traceModes.js'
import { Button } from './ui/Button.jsx'

const TraceScene = lazy(() => import('../three/TraceScene.jsx'))

export default function TraceExplorer({
  active,
  onSelect,
  labels = catalogueTrace,
  compact = false,
  editLink,
}) {
  const art = useRef(null)
  const [loadScene, setLoadScene] = useState(false)
  const [ready, setReady] = useState(false)
  const [reset, setReset] = useState(0)
  const reduceMotion = useReducedMotion()
  const mode = traceModes[active]

  useEffect(() => {
    if (!window.WebGL2RenderingContext || navigator.connection?.saveData) return
    if (!window.IntersectionObserver) {
      setLoadScene(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setLoadScene(true)
      observer.disconnect()
    })
    observer.observe(art.current)
    return () => observer.disconnect()
  }, [])

  return (
    <section
      className={compact ? 'trace-explorer trace-explorer--compact' : 'trace-explorer'}
      aria-label="Interactive trace model"
    >
      <div className="trace-chrome">
        <span>
          <Box size={16} aria-hidden="true" /> Trace model
        </span>
        <div className="trace-chrome-actions">
          {editLink && (
            <Button asChild variant="outline" size="small">
              <Link to={editLink}>Edit sample map</Link>
            </Button>
          )}
          {ready && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setReset((value) => value + 1)}
              aria-label="Reset 3D view"
              title="Reset 3D view"
            >
              <RotateCcw size={15} aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
      <div className="trace-art" ref={art} aria-hidden="true">
        <div className="trace-fallback" data-layer={active}>
          <i />
          <i />
          <i />
        </div>
        {loadScene && (
          <Suspense fallback={null}>
            <TraceScene active={active} onSelect={onSelect} onReady={setReady} reset={reset} />
          </Suspense>
        )}
      </div>
      <div className="trace-inspector">
        <m.div
          className="trace-selection"
          key={active}
          initial={reduceMotion ? false : { y: 5 }}
          animate={{ y: 0 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          style={{ '--layer-color': mode.color }}
        >
          <span>{mode.title}</span>
          <strong aria-live="polite">{labels[active]}</strong>
        </m.div>
        {ready && !compact && <p>Drag to rotate · Select a layer</p>}
      </div>
      <ToggleGroup.Root
        type="single"
        className="trace-controls"
        aria-label="Trace layers"
        value={String(active)}
        onValueChange={(value) => {
          if (value !== '') onSelect(Number(value))
        }}
      >
        {traceModes.map(({ title, caption, color }, index) => (
          <ToggleGroup.Item
            key={title}
            className="trace-control"
            value={String(index)}
            title={caption}
            style={{ '--layer-color': color }}
          >
            <i aria-hidden="true" />
            {title}
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
    </section>
  )
}
