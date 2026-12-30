import { useId, useMemo, useRef, useState } from 'react'
import { Minus, Plus, RotateCcw } from 'lucide-react'

import { boundMapPosition, defaultNodePosition, NODE_KINDS } from '../lib/architecture.js'
import { Button } from './ui/Button.jsx'

const WIDTH = 800
const HEIGHT = 420
const WORLD_SCALE = 11
const NODE_WIDTH = 142
const NODE_HEIGHT = 48
const arrows = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

function toCanvas(point) {
  return { x: WIDTH / 2 + point.x * WORLD_SCALE, y: HEIGHT / 2 + point.z * WORLD_SCALE }
}

function descendantsOf(selectedId, connections) {
  const impacted = new Set()
  const queue = [selectedId]
  while (queue.length) {
    const current = queue.shift()
    for (const connection of connections) {
      if (connection.source_id === current && !impacted.has(connection.target_id)) {
        impacted.add(connection.target_id)
        queue.push(connection.target_id)
      }
    }
  }
  return impacted
}

export default function ArchitectureCanvas({
  model,
  positions,
  selected,
  onSelect,
  onMove,
  onReset,
}) {
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(null)
  const viewportRef = useRef(null)
  const helpId = useId()

  const connections = useMemo(() => model.connections ?? [], [model.connections])
  const tests = useMemo(() => model.tests ?? [], [model.tests])
  const nodes = useMemo(
    () =>
      model.nodes.map((item, index) => {
        const point = positions[item.id] ?? defaultNodePosition(index, model.nodes.length)
        return { ...item, point: toCanvas(point) }
      }),
    [model.nodes, positions],
  )
  const nodesById = useMemo(() => new Map(nodes.map((item) => [item.id, item])), [nodes])
  const selectedNode = nodesById.get(selected)
  const impacted = useMemo(() => descendantsOf(selected, connections), [selected, connections])
  const requirementIds = useMemo(() => {
    const ids = new Set()
    if (selectedNode) selectedNode.requirement_version_ids.forEach((id) => ids.add(id))
    for (const id of impacted) {
      const node = nodesById.get(id)
      node?.requirement_version_ids.forEach((value) => ids.add(value))
    }
    return ids
  }, [selectedNode, impacted, nodesById])
  const impactedTests = tests.filter((test) =>
    (test.requirement_version_ids ?? []).some((id) => requirementIds.has(id)),
  )

  function fit() {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }

  function moveNode(id, deltaX, deltaY) {
    if (!onMove) return
    const node = nodesById.get(id)
    if (!node) return
    const current =
      positions[id] ??
      defaultNodePosition(
        model.nodes.findIndex((item) => item.id === id),
        model.nodes.length,
      )
    onMove(
      id,
      boundMapPosition({
        x: current.x + deltaX / (WORLD_SCALE * zoom),
        z: current.z + deltaY / (WORLD_SCALE * zoom),
      }),
    )
  }

  function pointerScale() {
    const rect = viewportRef.current?.querySelector('svg')?.getBoundingClientRect()
    return rect && rect.width > 0 ? rect.width / WIDTH : 1
  }

  function panCanvas(event) {
    const direction = arrows[event.key]
    if (!direction || event.target !== event.currentTarget) return
    event.preventDefault()
    const [x, y] = direction
    setPan((value) => ({ x: value.x - x * 40, y: value.y - y * 40 }))
  }

  function revealFocusedNode(event) {
    if (!event.currentTarget.matches(':focus-visible')) return
    const canvas = viewportRef.current.querySelector('svg').getBoundingClientRect()
    const node = event.currentTarget.getBoundingClientRect()
    if (
      node.left >= canvas.left &&
      node.right <= canvas.right &&
      node.top >= canvas.top &&
      node.bottom <= canvas.bottom
    )
      return
    const scale = pointerScale()
    setPan((value) => ({
      x: value.x + (canvas.x + canvas.width / 2 - node.x - node.width / 2) / scale,
      y: value.y + (canvas.y + canvas.height / 2 - node.y - node.height / 2) / scale,
    }))
  }

  function onPointerDown(event, nodeId) {
    if (event.button !== 0 && event.pointerType === 'mouse') return
    event.stopPropagation()
    event.currentTarget.focus()
    onSelect?.(nodeId)
    if (onMove) {
      event.currentTarget.setPointerCapture?.(event.pointerId)
      setDragging({
        type: 'node',
        id: nodeId,
        startX: event.clientX,
        startY: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY,
      })
    }
  }

  function onBackgroundPointerDown(event) {
    if (event.button !== 0 && event.pointerType === 'mouse') return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    setDragging({
      type: 'pan',
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      originX: pan.x,
      originY: pan.y,
    })
  }

  function onPointerMove(event) {
    if (!dragging) return
    if (dragging.type === 'node') {
      const factor = pointerScale()
      moveNode(
        dragging.id,
        (event.clientX - dragging.lastX) / factor,
        (event.clientY - dragging.lastY) / factor,
      )
      setDragging({ ...dragging, lastX: event.clientX, lastY: event.clientY })
    } else {
      setPan({
        x: dragging.originX + (event.clientX - dragging.startX),
        y: dragging.originY + (event.clientY - dragging.startY),
      })
    }
  }

  function onPointerUp() {
    setDragging(null)
  }

  function clampZoom(next) {
    return Math.min(2.5, Math.max(0.6, Math.round(next * 100) / 100))
  }

  return (
    <div className="arch-canvas-shell">
      <div className="arch-canvas-toolbar">
        <h4>Interactive architecture canvas</h4>
        <div className="arch-canvas-actions">
          <Button
            variant="outline"
            size="small"
            aria-label="Zoom out"
            onClick={() => setZoom((value) => clampZoom(value - 0.2))}
          >
            <Minus size={15} aria-hidden="true" />
          </Button>
          <span className="arch-canvas-zoom" aria-live="polite">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            variant="outline"
            size="small"
            aria-label="Zoom in"
            onClick={() => setZoom((value) => clampZoom(value + 0.2))}
          >
            <Plus size={15} aria-hidden="true" />
          </Button>
          <Button variant="outline" size="small" aria-label="Fit canvas" onClick={fit}>
            <RotateCcw size={15} aria-hidden="true" /> Fit
          </Button>
          {onReset && (
            <Button
              variant="outline"
              size="small"
              aria-label="Reset canvas layout"
              onClick={onReset}
            >
              Reset layout
            </Button>
          )}
        </div>
      </div>
      <p id={helpId} className="note">
        Use the arrow keys to pan the canvas. Press Enter or Space to inspect a component.
        {onMove && ' Use the arrow keys on a component to move it.'}
      </p>
      <div
        role="region"
        aria-label="Architecture canvas viewport"
        aria-describedby={helpId}
        tabIndex={0}
        onKeyDown={panCanvas}
        className={`arch-canvas-viewport${dragging?.type === 'pan' ? ' is-panning' : ''}`}
        ref={viewportRef}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="group"
          aria-label="Architecture components"
          onPointerDown={onBackgroundPointerDown}
        >
          <g
            transform={`translate(${WIDTH / 2 + pan.x} ${HEIGHT / 2 + pan.y}) scale(${zoom}) translate(${-WIDTH / 2} ${-HEIGHT / 2})`}
          >
            {connections.map(({ source_id, target_id, label }, index) => {
              const source = nodesById.get(source_id)
              const target = nodesById.get(target_id)
              if (!source || !target) return null
              const isImpacted =
                impacted.has(target_id) && (source_id === selected || impacted.has(source_id))
              return (
                <line
                  key={`${source_id}-${target_id}-${index}`}
                  className={`arch-canvas-edge${isImpacted ? ' is-impacted' : ''}`}
                  x1={source.point.x}
                  y1={source.point.y}
                  x2={target.point.x}
                  y2={target.point.y}
                  data-label={label}
                />
              )
            })}
            {nodes.map((node) => {
              const isSelected = node.id === selected
              const isImpacted = impacted.has(node.id)
              return (
                <g
                  key={node.id}
                  className={`arch-canvas-node${isSelected ? ' is-selected' : ''}${isImpacted ? ' is-impacted' : ''}`}
                  transform={`translate(${node.point.x} ${node.point.y})`}
                  role="button"
                  tabIndex={0}
                  aria-label={node.name || 'Untitled component'}
                  aria-pressed={isSelected}
                  data-kind={node.kind}
                  onPointerDown={(event) => onPointerDown(event, node.id)}
                  onClick={() => onSelect?.(node.id)}
                  onFocus={revealFocusedNode}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      onSelect?.(node.id)
                    } else if (onMove && arrows[event.key]) {
                      event.preventDefault()
                      const [x, y] = arrows[event.key]
                      moveNode(node.id, x * WORLD_SCALE * zoom, y * WORLD_SCALE * zoom)
                    }
                  }}
                >
                  <rect
                    x={-NODE_WIDTH / 2}
                    y={-NODE_HEIGHT / 2}
                    width={NODE_WIDTH}
                    height={NODE_HEIGHT}
                    rx={10}
                  />
                  <text
                    className="arch-canvas-kind"
                    x={-NODE_WIDTH / 2 + 10}
                    y={-NODE_HEIGHT / 2 + 14}
                  >
                    {NODE_KINDS[node.kind] ?? node.kind}
                  </text>
                  <text x={-NODE_WIDTH / 2 + 10} y={7}>
                    {(node.name || 'Untitled component').slice(0, 20)}
                  </text>
                </g>
              )
            })}
          </g>
        </svg>
      </div>
      <div className="arch-impact-panel" aria-label="Impact preview">
        <h4>Impact preview</h4>
        <p className="note" role="status" aria-atomic="true">
          {selectedNode
            ? `${selectedNode.name} connects to ${impacted.size} downstream ${impacted.size === 1 ? 'component' : 'components'} and ${impactedTests.length} planned ${impactedTests.length === 1 ? 'test' : 'tests'}.`
            : 'Select a component to inspect its impact.'}
        </p>
        {selectedNode && (
          <>
            {impacted.size > 0 ? (
              <ul aria-label="Downstream components">
                {[...impacted].map((id) => (
                  <li key={id} className="is-impacted">
                    {nodesById.get(id)?.name}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="arch-impact-empty">No downstream components depend on it yet.</p>
            )}
            {impactedTests.length > 0 && (
              <ul aria-label="Impacted planned tests">
                {impactedTests.map((test) => (
                  <li key={test.id}>{test.name}</li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  )
}
