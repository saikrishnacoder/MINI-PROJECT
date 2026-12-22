import { lazy, Suspense, useId, useState } from 'react'
import { Box, Move, Pencil, RotateCcw } from 'lucide-react'

import {
  boundMapPosition,
  defaultNodePosition,
  NODE_KINDS,
  readMapPositions,
} from '../lib/architecture.js'
import { guestLayoutKey, loadGuestMap, saveGuestPositions } from '../lib/guestMap.js'
import ArchitectureCanvas from './ArchitectureCanvas.jsx'
import FormField from './FormField.jsx'
import { Button } from './ui/Button.jsx'

const ArchitectureScene = lazy(() => import('../three/ArchitectureScene.jsx'))

export default function ArchitectureMap({
  model,
  layoutKey,
  defaultOpen = false,
  interactive = false,
  selectedId = undefined,
  onSelect = undefined,
  onEdit = undefined,
}) {
  const [open, setOpen] = useState(defaultOpen)
  const [localSelection, setLocalSelection] = useState(model.nodes[0]?.id)
  const [positions, setPositions] = useState(() =>
    layoutKey === guestLayoutKey ? loadGuestMap().positions : readMapPositions(layoutKey),
  )
  const [layoutWarning, setLayoutWarning] = useState(false)
  const [cameraReset, setCameraReset] = useState(0)
  const instance = useId()
  const requested = onSelect ? selectedId : localSelection
  const selected = model.nodes.some(({ id }) => id === requested) ? requested : model.nodes[0]?.id
  const select = onSelect ?? setLocalSelection
  const node = model.nodes.find(({ id }) => id === selected)
  const position =
    positions[selected] ??
    defaultNodePosition(
      model.nodes.findIndex(({ id }) => id === selected),
      model.nodes.length,
    )
  const nodesById = new Map(model.nodes.map((item) => [item.id, item.name]))
  const links = model.connections.filter(
    ({ source_id, target_id }) => source_id === selected || target_id === selected,
  )
  function savePositions(next) {
    setPositions(next)
    try {
      if (layoutKey === guestLayoutKey) saveGuestPositions(next)
      else window.localStorage.setItem(layoutKey, JSON.stringify(next))
      setLayoutWarning(false)
    } catch {
      setLayoutWarning(true)
    }
  }

  if (!node) return null

  function move(id, point) {
    savePositions({ ...positions, [id]: boundMapPosition(point) })
  }

  return (
    <section className="panel stack" aria-label="Architecture map">
      <div className="architecture-map-heading">
        <h3 className="panel-title">Architecture map</h3>
        <Button
          variant="outline"
          size="small"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={`${instance}-map`}
        >
          <Box size={17} aria-hidden="true" />
          {open ? 'Hide 3D map' : 'Open 3D map'}
        </Button>
        {onEdit && (
          <Button variant="outline" size="small" onClick={() => onEdit(selected)}>
            <Pencil size={17} aria-hidden="true" /> Edit map
          </Button>
        )}
      </div>
      <ArchitectureCanvas
        model={model}
        positions={positions}
        selected={selected}
        onSelect={select}
        onMove={move}
        onReset={() => savePositions({})}
      />
      {open && (
        <div className="architecture-map" id={`${instance}-map`}>
          <Suspense
            fallback={
              <p className="architecture-map-fallback" role="status">
                Loading the 3D map…
              </p>
            }
          >
            <ArchitectureScene
              model={model}
              selected={selected}
              onSelect={select}
              positions={positions}
              onMove={interactive ? move : undefined}
              cameraReset={cameraReset}
            />
          </Suspense>
          <div className="architecture-map-detail">
            <label htmlFor={`${instance}-component`}>Inspect component</label>
            <select
              id={`${instance}-component`}
              className="field-control"
              value={selected}
              onChange={(event) => select(event.target.value)}
            >
              {model.nodes.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name || 'Untitled component'}
                </option>
              ))}
            </select>
            <p>
              <strong>{NODE_KINDS[node.kind]}</strong> · {node.responsibility}
            </p>
            {links.length > 0 ? (
              <ul aria-label="Component connections">
                {links.map(({ source_id, target_id, label }) => (
                  <li key={JSON.stringify([source_id, target_id, label])}>
                    {nodesById.get(source_id)} → {nodesById.get(target_id)} · {label}
                  </li>
                ))}
              </ul>
            ) : (
              <p>No connections for this component.</p>
            )}
            <div className="form-actions map-actions">
              <Button
                variant="outline"
                size="small"
                onClick={() => setCameraReset((value) => value + 1)}
              >
                <RotateCcw size={15} aria-hidden="true" /> Fit map
              </Button>
              {interactive && (
                <Button variant="outline" size="small" onClick={() => savePositions({})}>
                  <Move size={15} aria-hidden="true" /> Reset layout
                </Button>
              )}
            </div>
            {interactive && (
              <fieldset className="map-coordinates">
                <legend>Component position</legend>
                <p className="note">
                  Drag a component or set its coordinates. Layout is saved in this browser.
                </p>
                <div className="form-grid">
                  {Object.entries({ x: 'Left / right', z: 'Front / back' }).map(([axis, label]) => (
                    <FormField key={axis} id={`${instance}-${axis}`} label={label}>
                      <input
                        className="field-control"
                        key={`${selected}-${position[axis]}`}
                        type="number"
                        step="any"
                        defaultValue={position[axis]}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault()
                            event.currentTarget.blur()
                          }
                        }}
                        onBlur={(event) => {
                          if (Number.isFinite(event.target.valueAsNumber))
                            move(selected, { ...position, [axis]: event.target.valueAsNumber })
                          event.target.value = position[axis]
                        }}
                      />
                    </FormField>
                  ))}
                </div>
                {layoutWarning && (
                  <p role="status">Layout changes are available until you leave this page.</p>
                )}
              </fieldset>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
