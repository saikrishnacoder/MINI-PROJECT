import { useEffect, useState } from 'react'
import { Box, List } from 'lucide-react'

import { demoProject } from '../lib/demoProject.js'
import ArchitectureMapList from './ArchitectureMapList.jsx'

const desktopMotion =
  '(min-width: 900px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)'
const waitlist = demoProject.change.component.title
const components = [
  { id: 'portal', name: 'Booking portal', kind: 'ui', x: 142, y: 177, color: '#cafa87' },
  { id: 'waitlist', name: waitlist, kind: 'service', x: 320, y: 242, color: '#63dac2' },
  { id: 'offers', name: 'Offer store', kind: 'datastore', x: 498, y: 177, color: '#8dcbe8' },
]
const model = {
  nodes: components,
  connections: [
    { source_id: 'portal', target_id: 'waitlist' },
    { source_id: 'waitlist', target_id: 'offers' },
  ],
}
const positions = {
  portal: { x: -2.5, z: 0 },
  waitlist: { x: 0, z: 1.15 },
  offers: { x: 2.5, z: 0 },
}

function MapPreview({ selected }) {
  return (
    <svg className="landing-map-preview" viewBox="0 0 640 400" aria-hidden="true">
      <path d="M30 200 320 52 610 200 320 348Z" fill="#152e25" stroke="#426a58" />
      <path
        d="M88 170 378 318 M146 141 436 289 M204 111 494 259 M262 82 552 230 M88 230 378 82 M146 259 436 111 M204 289 494 141 M262 318 552 170"
        fill="none"
        stroke="#315245"
      />
      <path
        d="M142 177 142 134 320 199 320 242 M320 199 498 134 498 177"
        fill="none"
        stroke="#90c4ad"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {components.map(({ id, name, x, y, color }) => (
        <g
          key={id}
          transform={`translate(${x} ${y})`}
          className="landing-map-block"
          data-selected={selected === id ? '' : undefined}
          style={{ '--map-node-color': color }}
        >
          <path className="landing-map-block-outline" d="M-72 2 0-34 72 2 0 38Z" />
          <path d="M-62 0 0 31 62 0V19L0 50-62 19Z" fill="#193b30" stroke={color} />
          <path d="M0 31V50" stroke={color} />
          <path d="M-62 0 0-31 62 0 0 31Z" fill="#254a3c" stroke={color} />
          <path d="M-25 0 0-12 25 0 0 12Z" fill={color} />
          <text x="0" y="78" textAnchor="middle">
            {name}
          </text>
        </g>
      ))}
    </svg>
  )
}

export default function LandingArchitectureMap() {
  const [Scene, setScene] = useState(null)
  const [enabled, setEnabled] = useState(false)
  const [selected, setSelected] = useState('waitlist')
  const [listView, setListView] = useState(false)

  useEffect(() => {
    if (listView) return
    const media = window.matchMedia?.(desktopMotion)
    if (!media) return
    let cancelled = false

    function update() {
      const shouldRender =
        media.matches &&
        window.WebGL2RenderingContext &&
        window.ResizeObserver &&
        !navigator.connection?.saveData
      setEnabled(Boolean(shouldRender))
      if (shouldRender) {
        import('../three/ArchitectureScene.jsx')
          .then(({ default: ArchitectureScene }) => {
            if (!cancelled) setScene(() => ArchitectureScene)
          })
          .catch(() => {
            // The SVG remains visible if the 3D bundle cannot be loaded.
          })
      }
    }

    update()
    media.addEventListener('change', update)
    return () => {
      cancelled = true
      media.removeEventListener('change', update)
    }
  }, [listView])

  return (
    <figure className="landing-map" aria-labelledby="landing-map-title">
      <header className="landing-map-header">
        <h2 id="landing-map-title">
          <Box size={18} aria-hidden="true" /> Waitlist architecture map
        </h2>
        <div className="landing-map-actions">
          <span className="landing-map-orbit">Drag to rotate</span>
          <button
            className="landing-map-toggle"
            type="button"
            aria-pressed={listView}
            aria-controls="landing-map-content"
            onClick={() => setListView((open) => !open)}
          >
            <List size={16} aria-hidden="true" /> List view
          </button>
        </div>
      </header>
      <div id="landing-map-content">
        {listView ? (
          <ArchitectureMapList model={model} />
        ) : (
          <>
            <div
              className="landing-map-stage"
              role="img"
              aria-label={`The booking portal connects to the ${waitlist.toLowerCase()}, which connects to the offer store.`}
            >
              <MapPreview selected={selected} />
              {enabled && Scene && (
                <Scene
                  model={model}
                  positions={positions}
                  selected={selected}
                  onSelect={setSelected}
                  showLabels
                />
              )}
            </div>
            <div className="landing-map-components" role="group" aria-label="Highlight a component">
              {components.map(({ id, name, color }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={selected === id}
                  onClick={() => setSelected(id)}
                  style={{ '--map-node-color': color }}
                >
                  {name}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </figure>
  )
}
