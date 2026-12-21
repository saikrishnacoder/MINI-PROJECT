import { lazy, Suspense } from 'react'
import useSceneVisibility from '../hooks/useSceneVisibility.js'

const Scene = lazy(() =>
  import('../three/SampleImpactScene.jsx').catch(() => ({
    default: /** @type {typeof import('../three/SampleImpactScene.jsx').default} */ (() => null),
  })),
)
const columns = { requirement: 91, component: 310, test: 529 }

function StaticMap({ workflow, impact, selected, onSelect, stepDuration }) {
  const points = new Map()
  for (const [kind, x] of Object.entries(columns)) {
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
            onClick={onSelect ? () => onSelect(id) : undefined}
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
  const sceneProps = { workflow, impact, selected, onSelect, stepDuration }
  return (
    <div
      ref={scene.ref}
      className={className}
      aria-hidden={onSelect ? undefined : true}
      style={{ '--packet-duration': `${stepDuration}ms` }}
    >
      <StaticMap key={version} {...sceneProps} />
      {scene.load && (
        <Suspense fallback={null}>
          <Scene {...sceneProps} playing={playing} />
        </Suspense>
      )}
    </div>
  )
}
