import { lazy, Suspense, useCallback, useRef, useState } from 'react'
import { Box, CloudUpload, Link2, Move, Plus, Scan, Trash2 } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

import { useUnsavedChanges } from '../hooks/useUnsavedChanges.js'
import { openMapSignIn, readPendingMap } from '../lib/accountMap.js'
import { boundMapPosition, defaultNodePosition } from '../lib/architecture.js'
import { loadGuestMap } from '../lib/guestMap.js'
import { trackEvent } from '../lib/analytics.js'
import { useAccountMap } from '../lib/useAccountMap.js'
import ArchitectureMapList from './ArchitectureMapList.jsx'
import { Button } from './ui/Button.jsx'

const ArchitectureScene = lazy(() => import('../three/ArchitectureScene.jsx'))

export default function HomepageMap({ onAccountStatus }) {
  const { search } = useLocation()
  const [pending] = useState(() => readPendingMap(search))
  const [draft, setMap] = useState(() => pending ?? loadGuestMap())
  const { model, positions, saved } = draft
  const [showScene, setShowScene] = useState(false)
  const [selectedId, setSelectedId] = useState(null)
  const [tool, setTool] = useState('move')
  const [source, setSource] = useState(null)
  const [cameraReset, setCameraReset] = useState(0)
  const [feedback, setFeedback] = useState('')
  const [invalidNameId, setInvalidNameId] = useState(null)
  const restore = useCallback((map) => {
    setMap(map)
    setSource(null)
  }, [])
  const account = useAccountMap({ draft, pending, restore, notify: setFeedback, onAccountStatus })
  useUnsavedChanges(account.signedIn && !saved && Boolean(pending || account.hasEdits))
  const nameInput = useRef(null)
  const componentPicker = useRef(null)
  const selected = model.nodes.find(({ id }) => id === selectedId) ?? model.nodes[0]
  const invalidName = invalidNameId === selected.id && !selected.name.trim()
  const selectedPosition =
    positions[selected.id] ?? defaultNodePosition(model.nodes.indexOf(selected), model.nodes.length)
  const names = new Map(model.nodes.map(({ id, name }) => [id, name]))
  const links = model.connections.filter(
    (edge) => edge.source_id === selected.id || edge.target_id === selected.id,
  )

  function setMode(mode) {
    setTool(mode)
    setSource(null)
    setFeedback('')
  }

  function connect(from, to) {
    setSource(null)
    if (from === to) return
    if (
      model.connections.some(({ source_id, target_id }) => source_id === from && target_id === to)
    ) {
      setFeedback('These components are already connected in this direction.')
      return
    }
    if (model.connections.length >= 200) {
      setFeedback('Remove a connection before adding another.')
      return
    }
    setSelectedId(from)
    account.markEdited()
    setMap((state) => ({
      ...state,
      saved: false,
      model: {
        ...state.model,
        connections: [
          ...state.model.connections,
          { source_id: from, target_id: to, label: 'Connects to' },
        ],
      },
    }))
    setFeedback(`Connected ${names.get(from)} to ${names.get(to)}.`)
  }

  function select(id) {
    setSelectedId(id)
    if (tool !== 'connect') return
    if (source) {
      connect(source, id)
    } else {
      setSource(id)
      setFeedback('')
    }
  }

  function move(id, point) {
    account.markEdited()
    setMap((state) => ({
      ...state,
      saved: false,
      positions: { ...state.positions, [id]: boundMapPosition(point) },
    }))
    setFeedback('')
  }

  function setName(name) {
    account.markEdited()
    setMap((state) => ({
      ...state,
      saved: false,
      model: {
        ...state.model,
        nodes: state.model.nodes.map((node) =>
          node.id === selected.id ? { ...node, name } : node,
        ),
      },
    }))
    setFeedback('')
  }

  function addComponent() {
    const id = crypto.randomUUID()
    const node = {
      id,
      name: `Component ${model.nodes.length + 1}`,
      kind: 'service',
      responsibility: 'Describe this component in the sample workspace.',
      requirement_version_ids: [...selected.requirement_version_ids],
    }
    const layout = Object.fromEntries(
      model.nodes.map((item, index) => [
        item.id,
        positions[item.id] ?? defaultNodePosition(index, model.nodes.length),
      ]),
    )
    const origin = layout[selected.id]
    const candidates = Array.from({ length: 100 }, (_, index) => defaultNodePosition(index, 100))
    const openPosition = candidates.find(({ x, z }) =>
      Object.values(layout).every((point) => Math.hypot(point.x - x, point.z - z) > 1.4),
    )
    const nextPosition = [origin.x + 2, origin.x - 2]
      .map((x) => boundMapPosition({ x, z: origin.z }))
      .find(({ x, z }) =>
        Object.values(layout).every((point) => Math.hypot(point.x - x, point.z - z) > 1.4),
      )
    setSelectedId(id)
    setMode('move')
    account.markEdited()
    setMap({
      model: { ...model, nodes: [...model.nodes, node] },
      positions: { ...layout, [id]: nextPosition ?? openPosition ?? origin },
      saved: false,
    })
    nameInput.current?.focus()
  }

  function removeComponent() {
    const nodes = model.nodes.filter(({ id }) => id !== selected.id)
    // Preserve each remaining component's original default position.
    const layout = Object.fromEntries(
      model.nodes.flatMap(({ id }, index) =>
        id === selected.id
          ? []
          : [[id, positions[id] ?? defaultNodePosition(index, model.nodes.length)]],
      ),
    )
    account.markEdited()
    setMap({
      model: {
        ...model,
        nodes,
        connections: model.connections.filter((edge) => !links.includes(edge)),
      },
      positions: layout,
      saved: false,
    })
    setSelectedId(nodes[0].id)
    setMode('move')
    componentPicker.current?.focus()
  }

  function validateNames() {
    const unnamed = model.nodes.find(({ name }) => !name.trim())
    if (!unnamed) return true
    setInvalidNameId(unnamed.id)
    setSelectedId(unnamed.id)
    requestAnimationFrame(() => nameInput.current?.focus({ focusVisible: true }))
    return false
  }

  function saveToAccount(replace = false) {
    if (validateNames()) void account.save(replace)
  }

  if (!account.signedIn) {
    return (
      <section
        className="homepage-map homepage-map-header"
        id="homepage-map"
        aria-labelledby="homepage-map-heading"
      >
        <div>
          <h2 id="homepage-map-heading" tabIndex={-1}>
            <Box size={17} aria-hidden="true" /> Your architecture map
          </h2>
          {account.loadFailed ? (
            <p role="alert">
              Could not load your saved map. <Button onClick={account.retry}>Retry map</Button>
            </p>
          ) : (
            <p className="homepage-map-description">
              Sign in to add components, connect them, and save your map to your account.
            </p>
          )}
        </div>
        <Button asChild size="small" variant="outline">
          <Link to={openMapSignIn}>Sign in to edit your map</Link>
        </Button>
      </section>
    )
  }

  return (
    <section
      id="homepage-map"
      className="homepage-map"
      aria-labelledby="homepage-map-heading"
      onKeyDown={(event) => {
        if (event.key === 'Escape') setMode('move')
      }}
    >
      <div className="homepage-map-header">
        <h2 id="homepage-map-heading" tabIndex={-1}>
          <Box size={17} aria-hidden="true" /> Architecture map
        </h2>
        <div className="homepage-map-actions">
          <Button onClick={() => saveToAccount()} size="small" disabled={account.busy}>
            <CloudUpload size={15} aria-hidden="true" />
            {account.busy ? 'Saving…' : 'Save to account'}
          </Button>
        </div>
      </div>
      {account.conflict && (
        <div
          className="homepage-map-connect-help"
          role="group"
          aria-label="Choose which map to keep"
        >
          <span>
            Your account has a different saved map. Opening it will replace the draft on screen.
          </span>
          <div className="homepage-map-actions">
            <Button
              variant="outline"
              size="small"
              disabled={account.busy || !account.conflict.map}
              onClick={account.openSaved}
            >
              Open saved map
            </Button>
            <Button size="small" disabled={account.busy} onClick={() => saveToAccount(true)}>
              Replace saved map
            </Button>
          </div>
        </div>
      )}
      <div className="homepage-map-tools" aria-label="Map tools">
        <Button
          variant="outline"
          size="small"
          aria-expanded={showScene}
          aria-controls="homepage-map-viewport"
          onClick={() => {
            if (!showScene) trackEvent('map_opened')
            setShowScene(!showScene)
          }}
        >
          <Box size={15} aria-hidden="true" /> {showScene ? 'Hide 3D map' : 'Open 3D map'}
        </Button>
        <Button
          variant="outline"
          size="small"
          aria-pressed={tool === 'move'}
          onClick={() => setMode('move')}
        >
          <Move size={15} aria-hidden="true" /> Move
        </Button>
        <Button
          variant="outline"
          size="small"
          aria-pressed={tool === 'connect'}
          disabled={model.nodes.length < 2}
          onClick={() => setMode('connect')}
        >
          <Link2 size={15} aria-hidden="true" /> Connect
        </Button>
        <Button
          variant="ghost"
          size="small"
          aria-label="Add component"
          disabled={model.nodes.length >= 100}
          onClick={addComponent}
        >
          <Plus size={16} aria-hidden="true" /> Component
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Fit map"
          title="Fit map"
          disabled={!showScene}
          onClick={() => setCameraReset((value) => value + 1)}
        >
          <Scan size={16} aria-hidden="true" />
        </Button>
      </div>
      <div id="homepage-map-viewport">
        {showScene ? (
          <Suspense
            fallback={
              <div className="homepage-map-preview" role="status">
                Loading the 3D map…
              </div>
            }
          >
            <ArchitectureScene
              model={model}
              selected={selected.id}
              onSelect={select}
              positions={positions}
              onMove={move}
              onConnect={tool === 'connect' ? connect : undefined}
              connectionSource={source}
              cameraReset={cameraReset}
              showLabels
            />
          </Suspense>
        ) : (
          <div className="homepage-map-preview" aria-hidden="true" />
        )}
      </div>
      <details className="homepage-map-list">
        <summary>List view of components and links</summary>
        <ArchitectureMapList model={model} />
      </details>
      <div className="homepage-map-inspector">
        <label>
          <span>Selected component</span>
          <select
            ref={componentPicker}
            value={selected.id}
            onChange={(event) => select(event.target.value)}
          >
            {model.nodes.map(({ id, name }) => (
              <option key={id} value={id}>
                {name || 'Untitled component'}
              </option>
            ))}
          </select>
        </label>
        <div className="homepage-map-field">
          <label htmlFor="homepage-map-component-name">Component name</label>
          <input
            id="homepage-map-component-name"
            ref={nameInput}
            value={selected.name}
            maxLength={160}
            aria-invalid={invalidName || undefined}
            aria-describedby={invalidName ? 'homepage-map-name-error' : undefined}
            onChange={(event) => setName(event.target.value)}
          />
          {invalidName && (
            <span id="homepage-map-name-error" className="homepage-map-field-error" role="alert">
              Enter a component name before saving.
            </span>
          )}
        </div>
        <Button
          variant="outline"
          size="icon"
          disabled={model.nodes.length <= 1}
          aria-label="Remove selected component"
          title="Remove selected component"
          onClick={removeComponent}
        >
          <Trash2 size={16} aria-hidden="true" />
        </Button>
      </div>
      <details className="homepage-map-position">
        <summary>Set component position</summary>
        <div className="homepage-map-inspector">
          {Object.entries({ x: 'Left / right', z: 'Front / back' }).map(([axis, label]) => (
            <label key={axis}>
              <span>{label}</span>
              <input
                key={`${selected.id}-${selectedPosition[axis]}`}
                type="number"
                step="any"
                defaultValue={selectedPosition[axis]}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur()
                }}
                onBlur={(event) => {
                  const value = event.target.valueAsNumber
                  if (Number.isFinite(value) && value !== selectedPosition[axis]) {
                    move(selected.id, { ...selectedPosition, [axis]: value })
                  }
                  event.target.value = selectedPosition[axis]
                }}
              />
            </label>
          ))}
        </div>
      </details>
      {tool === 'connect' && (
        <div className="homepage-map-connect-help">
          {source
            ? `From ${names.get(source)}. Select a destination on the map or in the component list.`
            : 'Drag from one component to another, or click the start and destination.'}
          {!source && (
            <Button
              variant="outline"
              size="small"
              onClick={() => {
                select(selected.id)
                componentPicker.current?.focus()
              }}
            >
              Start from selected
            </Button>
          )}
        </div>
      )}
      {links.length > 0 && (
        <ul className="homepage-map-links" aria-label="Selected component connections">
          {links.map((edge) => (
            <li key={JSON.stringify([edge.source_id, edge.target_id, edge.label])}>
              <span>
                {names.get(edge.source_id)} → {names.get(edge.target_id)}
              </span>
              <Button
                variant="ghost"
                size="small"
                aria-label={`Remove connection from ${names.get(edge.source_id)} to ${names.get(edge.target_id)}`}
                onClick={() => {
                  account.markEdited()
                  setMap((state) => ({
                    ...state,
                    saved: false,
                    model: {
                      ...state.model,
                      connections: state.model.connections.filter((item) => item !== edge),
                    },
                  }))
                  setFeedback('Connection removed.')
                  componentPicker.current?.focus()
                }}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="homepage-map-status">
        {feedback ||
          (saved
            ? account.version
              ? 'Saved to your account'
              : 'Saved in this browser'
            : 'Save your map to continue later.')}
      </p>
    </section>
  )
}
