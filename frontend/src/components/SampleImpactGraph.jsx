import { lazy, Suspense, useId, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import useSceneVisibility from '../hooks/useSceneVisibility.js'

const Scene = lazy(() =>
  import('../three/SampleImpactScene.jsx').catch(() => ({
    default: /** @type {typeof import('../three/SampleImpactScene.jsx').default} */ (() => null),
  })),
)
const columns = { requirement: 91, component: 310, test: 529 }

const mapBounds = { left: -26, width: 672, height: 270 }

function getMapPoints(workflow) {
  const points = new Map()
  for (const [kind, x] of Object.entries(columns)) {
    const group = workflow.nodes.filter((node) => node.kind === kind)
    group.forEach(({ id }, i) => points.set(id, { x, y: 130 + (i - (group.length - 1) / 2) * 81 }))
  }
  return points
}

function StaticMap({ workflow, impact, selected, points, stepDuration }) {
  return (
    <svg
      className="sample-static"
      viewBox={`${mapBounds.left} 0 ${mapBounds.width} ${mapBounds.height}`}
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
                  animationDelay: `${depth * stepDuration}ms`,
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
            style={{ '--trace-delay': `${(depth ?? 0) * stepDuration}ms` }}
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

function InteractiveMap({ mapProps, onSelect, version }) {
  const [zoom, setZoom] = useState(1)
  const helpId = useId()
  const { points, selected, workflow } = mapProps
  const canvasStyle = /** @type {import('react').CSSProperties} */ ({ '--sample-zoom': zoom })

  return (
    <div className="sample-map-2d">
      <div className="sample-map-controls">
        <div className="sample-map-zoom" role="group" aria-label="Map zoom">
          <button
            type="button"
            aria-label="Zoom out"
            aria-disabled={zoom === 1}
            onClick={() => setZoom((value) => Math.max(1, value - 0.25))}
          >
            <Minus size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            aria-disabled={zoom === 2}
            onClick={() => setZoom((value) => Math.min(2, value + 0.25))}
          >
            <Plus size={18} aria-hidden="true" />
          </button>
        </div>
        <output aria-label="Zoom level" className="visually-hidden">
          {Math.round(zoom * 100)}%
        </output>
        <p id={helpId}>Swipe or use the arrow keys to pan. Select a node to inspect it.</p>
      </div>
      <div
        className="sample-map-viewport"
        role="region"
        tabIndex={0}
        aria-label="Dependency map viewport"
        aria-describedby={helpId}
      >
        <div className="sample-map-canvas" style={canvasStyle}>
          <StaticMap key={version} {...mapProps} />
          {workflow.nodes.map(({ id, title }) => {
            const { x, y } = points.get(id)
            return (
              <button
                key={id}
                className="sample-map-node"
                type="button"
                aria-label={`Inspect ${title}`}
                aria-pressed={selected === id}
                style={{
                  left: `${((x - mapBounds.left) / mapBounds.width) * 100}%`,
                  top: `${(y / mapBounds.height) * 100}%`,
                }}
                onClick={() => onSelect(id)}
              />
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default function SampleImpactGraph({
  workflow,
  impact,
  selected,
  onSelect = undefined,
  playing = false,
  show3D,
  version,
  stepDuration = 480,
  className = 'sample-graph',
}) {
  const scene = useSceneVisibility(show3D)
  const mapProps = { workflow, impact, selected, points: getMapPoints(workflow), stepDuration }
  return (
    <div
      ref={scene.ref}
      className={className}
      aria-hidden={onSelect ? undefined : true}
      style={{ '--packet-duration': `${stepDuration}ms` }}
    >
      {onSelect ? (
        <InteractiveMap mapProps={mapProps} onSelect={onSelect} version={version} />
      ) : (
        <StaticMap key={version} {...mapProps} />
      )}
      {scene.load && (
        <Suspense fallback={null}>
          <Scene
            workflow={workflow}
            impact={impact}
            selected={selected}
            onSelect={onSelect}
            stepDuration={stepDuration}
            playing={playing}
          />
        </Suspense>
      )}
    </div>
  )
}
