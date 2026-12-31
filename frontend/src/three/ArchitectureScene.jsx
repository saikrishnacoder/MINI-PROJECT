import { orbitWithKeys } from './orbitKeyboard.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AmbientLight,
  Box3,
  BufferGeometry,
  DirectionalLight,
  GridHelper,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { boundMapPosition, defaultNodePosition } from '../lib/architecture.js'

const colors = {
  actor: 0xe0b65d,
  ui: 0xfafafa,
  service: 0xd6d6d6,
  module: 0xb9b9b9,
  datastore: 0x969696,
  external_system: 0xf3ce80,
}

export default function ArchitectureScene({
  model,
  selected,
  onSelect,
  positions,
  onMove,
  onConnect = undefined,
  connectionSource = undefined,
  cameraReset,
  showLabels = false,
}) {
  const hostRef = useRef(null)
  const updateRef = useRef(null)
  const linksRef = useRef(null)
  const resetRef = useRef(null)
  const clearWireRef = useRef(null)
  const markers = useRef(new Map())
  const callbacks = useRef({ onSelect, onMove, onConnect, connectionSource })
  callbacks.current = { onSelect, onMove, onConnect, connectionSource }
  const [unavailable, setUnavailable] = useState(false)

  // Text edits update the overlay without destroying the renderer or camera.
  const nodeKey = JSON.stringify(model.nodes.map(({ id, kind }) => [id, kind]))
  const edgeKey = JSON.stringify(
    model.connections.map(({ source_id, target_id }) => [source_id, target_id]),
  )
  const nodes = useMemo(() => JSON.parse(nodeKey), [nodeKey])
  const connections = useMemo(() => JSON.parse(edgeKey), [edgeKey])

  useEffect(() => {
    if (!window.WebGL2RenderingContext || navigator.connection?.saveData) {
      setUnavailable(true)
      return
    }
    const host = hostRef.current
    let renderer
    try {
      renderer = new WebGLRenderer({ alpha: true, antialias: true })
    } catch {
      setUnavailable(true)
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    const canvas = renderer.domElement
    canvas.setAttribute('aria-hidden', 'true')
    host.appendChild(canvas)

    const scene = new Scene()
    const camera = new PerspectiveCamera(43, 1, 0.1, 200)
    const columns = Math.ceil(Math.sqrt(nodes.length))
    const side = Math.max(5, columns * 2)
    camera.position.set(side * 0.7, side * 1.05, side * 1.1)
    const controls = new OrbitControls(camera, canvas)
    controls.maxDistance = 130
    controls.minDistance = 3
    controls.maxPolarAngle = Math.PI / 2 - 0.06
    controls.enablePan = false
    controls.enableZoom = false
    controls.update()
    const key = new DirectionalLight(0xffffff, 2.5)
    key.position.set(4, 8, 3)
    const grid = new GridHelper(side + 3, Math.ceil(side + 3), 0x606060, 0x292929)
    scene.add(key, new AmbientLight(0xf5f5f5, 1.2), grid)

    const geometry = new RoundedBoxGeometry(1.04, 0.44, 0.85, 2, 0.08)
    const meshes = new Map(
      nodes.map(([id, kind], index) => {
        const color = colors[kind] ?? colors.module
        const mesh = new Mesh(
          geometry,
          new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.06 }),
        )
        const { x, z } = defaultNodePosition(index, nodes.length)
        mesh.position.set(x, 0.28 + (index % 3) * 0.23, z)
        mesh.userData.componentId = id
        scene.add(mesh)
        return [id, mesh]
      }),
    )
    let edges = []
    function clearEdges() {
      for (const { edge } of edges) {
        scene.remove(edge)
        edge.geometry.dispose()
        edge.material.dispose()
      }
      edges = []
    }
    linksRef.current = (links) => {
      clearEdges()
      edges = links.flatMap(([source_id, target_id]) => {
        const source = meshes.get(source_id)
        const target = meshes.get(target_id)
        if (!source || !target) return []
        const geometry = new BufferGeometry().setFromPoints(
          Array.from({ length: 4 }, () => new Vector3()),
        )
        const edge = new Line(geometry, new LineBasicMaterial({ color: 0x777777 }))
        scene.add(edge)
        edge.frustumCulled = false
        return [{ source_id, target_id, edge, source, target }]
      })
    }

    const wire = new Line(
      new BufferGeometry().setFromPoints([new Vector3(), new Vector3()]),
      new LineBasicMaterial({ color: 0xe0b65d }),
    )
    wire.visible = false
    wire.frustumCulled = false
    scene.add(wire)
    const labelPoint = new Vector3()
    let frame
    let stopped = false
    function render() {
      if (stopped || frame !== undefined) return
      frame = requestAnimationFrame(() => {
        frame = undefined
        renderer.render(scene, camera)
        host.dataset.rendered = ''
        for (const [id, marker] of markers.current) {
          const mesh = meshes.get(id)
          if (!mesh) continue
          labelPoint.copy(mesh.position)
          labelPoint.y -= 0.08
          labelPoint.project(camera)
          marker.hidden =
            Math.abs(labelPoint.x) > 0.94 || Math.abs(labelPoint.y) > 0.94 || labelPoint.z > 1
          marker.style.left = `${(labelPoint.x + 1) * 50}%`
          marker.style.top = `${(1 - labelPoint.y) * 50}%`
        }
      })
    }
    function resize() {
      if (!host.clientWidth || !host.clientHeight) return
      camera.aspect = host.clientWidth / host.clientHeight
      camera.updateProjectionMatrix()
      renderer.setSize(host.clientWidth, host.clientHeight)
      render()
    }
    function updateEdges() {
      for (const { edge, source, target } of edges) {
        const a = source.position
        const b = target.position
        const top = Math.max(a.y, b.y) + 0.64
        const points = edge.geometry.attributes.position
        points.setXYZ(0, a.x, a.y, a.z)
        points.setXYZ(1, a.x, top, a.z)
        points.setXYZ(2, b.x, top, b.z)
        points.setXYZ(3, b.x, b.y, b.z)
        points.needsUpdate = true
      }
    }

    updateRef.current = (id, layout) => {
      for (const [index, [key, mesh]] of [...meshes.entries()].entries()) {
        const { x, z } = layout[key] ?? defaultNodePosition(index, nodes.length)
        mesh.position.x = x
        mesh.position.z = z
        mesh.material.emissiveIntensity = key === id ? 0.32 : 0.025
        mesh.scale.setScalar(key === id ? 1.14 : 1)
      }
      for (const { source_id, target_id, edge } of edges) {
        edge.material.color.set(source_id === id || target_id === id ? 0xe0b65d : 0x777777)
      }
      updateEdges()
      render()
    }
    resetRef.current = () => {
      const bounds = new Box3().setFromPoints([...meshes.values()].map(({ position }) => position))
      const center = bounds.getCenter(new Vector3())
      const size = bounds.getSize(new Vector3())
      const span = Math.max(5, size.x + 2.8, size.z + 2.8)
      const distance = span * Math.max(1.5, 1.2 / camera.aspect)
      controls.target.copy(center)
      camera.position
        .copy(center)
        .add(new Vector3(0.62, 0.78, 1).normalize().multiplyScalar(distance))
      controls.update()
      render()
    }

    let start
    let drag
    let wireDrag
    const pointer = new Vector2()
    const raycaster = new Raycaster()
    const plane = new Plane(new Vector3(0, 1, 0))
    const pointed = new Vector3()
    function setPointer(event) {
      const rect = canvas.getBoundingClientRect()
      pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      )
      raycaster.setFromCamera(pointer, camera)
    }
    function pick(event) {
      setPointer(event)
      scene.updateMatrixWorld(true)
      return raycaster.intersectObjects([...meshes.values()], false)[0]?.object
    }
    const hideWire = () => {
      wire.visible = false
      render()
    }
    clearWireRef.current = hideWire
    function previewWire(event, sourceMesh) {
      const target = pick(event)
      plane.constant = -sourceMesh.position.y
      const end =
        target && target !== sourceMesh
          ? target.position
          : raycaster.ray.intersectPlane(plane, pointed)
      if (!end) return
      const line = wire.geometry.attributes.position
      const a = sourceMesh.position
      line.setXYZ(0, a.x, a.y + 0.33, a.z)
      line.setXYZ(1, end.x, end.y + 0.33, end.z)
      line.needsUpdate = true
      wire.visible = true
      render()
    }
    const begin = (event) => {
      if (!event.isPrimary || event.button !== 0) return
      start = [event.clientX, event.clientY]
      if (!callbacks.current.onMove && !callbacks.current.onConnect) return
      const mesh = pick(event)
      if (!mesh) return
      if (callbacks.current.onConnect) {
        wireDrag = { mesh, pointerId: event.pointerId }
        controls.enabled = false
        canvas.setPointerCapture(event.pointerId)
        return
      }
      plane.constant = -mesh.position.y
      if (!raycaster.ray.intersectPlane(plane, pointed)) return
      drag = {
        mesh,
        pointerId: event.pointerId,
        original: mesh.position.clone(),
        offset: mesh.position.clone().sub(pointed),
        moved: false,
      }
      controls.enabled = false
      canvas.setPointerCapture(event.pointerId)
      callbacks.current.onSelect(mesh.userData.componentId)
    }
    const move = (event) => {
      if (callbacks.current.onConnect) {
        const source = wireDrag?.mesh ?? meshes.get(callbacks.current.connectionSource)
        if (source) previewWire(event, source)
        return
      }
      if (event.pointerId !== drag?.pointerId) return
      if (!drag.moved && Math.hypot(event.clientX - start[0], event.clientY - start[1]) < 5) return
      setPointer(event)
      if (!raycaster.ray.intersectPlane(plane, pointed)) return
      const { x, z } = boundMapPosition(pointed.add(drag.offset))
      drag.moved = true
      drag.mesh.position.x = x
      drag.mesh.position.z = z
      updateEdges()
      render()
    }
    function endDrag(event, save) {
      if (event.pointerId !== drag?.pointerId) return false
      const { mesh, original, moved } = drag
      drag = undefined
      controls.enabled = true
      if (save && moved) {
        callbacks.current.onMove?.(mesh.userData.componentId, mesh.position)
      } else if (moved) {
        mesh.position.copy(original)
        updateEdges()
        render()
      }
      return true
    }
    const finish = (event) => {
      if (!event.isPrimary) return
      if (wireDrag?.pointerId === event.pointerId) {
        const from = wireDrag.mesh.userData.componentId
        const to = pick(event)?.userData.componentId
        wireDrag = undefined
        start = undefined
        controls.enabled = true
        hideWire()
        if (to === from) callbacks.current.onSelect(from)
        else if (to) callbacks.current.onConnect?.(from, to)
        return
      }
      const wasDrag = endDrag(event, true)
      const origin = start
      start = undefined
      if (
        wasDrag ||
        !origin ||
        Math.hypot(event.clientX - origin[0], event.clientY - origin[1]) > 6
      )
        return
      const hit = pick(event)
      if (hit) callbacks.current.onSelect(hit.userData.componentId)
    }
    const cancel = (event) => {
      endDrag(event, false)
      if (wireDrag?.pointerId === event.pointerId) {
        wireDrag = undefined
        controls.enabled = true
        hideWire()
      }
      start = undefined
    }
    const leave = () => {
      if (!wireDrag) hideWire()
    }
    const fallback = () => {
      stopped = true
      setUnavailable(true)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    function keyboardOrbit(event) {
      orbitWithKeys(event, controls, resetRef.current)
    }
    host.addEventListener('keydown', keyboardOrbit)
    controls.addEventListener('change', render)
    canvas.addEventListener('pointerdown', begin, true)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', finish)
    canvas.addEventListener('pointercancel', cancel)
    canvas.addEventListener('pointerleave', leave)
    canvas.addEventListener('lostpointercapture', cancel)
    canvas.addEventListener('webglcontextlost', fallback)
    resize()

    return () => {
      updateRef.current = null
      linksRef.current = null
      resetRef.current = null
      clearWireRef.current = null
      host.removeEventListener('keydown', keyboardOrbit)
      controls.dispose()
      observer.disconnect()
      if (frame !== undefined) cancelAnimationFrame(frame)
      delete host.dataset.rendered
      grid.geometry.dispose()
      grid.material.dispose()
      geometry.dispose()
      wire.geometry.dispose()
      wire.material.dispose()
      for (const mesh of meshes.values()) mesh.material.dispose()
      clearEdges()
      renderer.dispose()
      canvas.remove()
    }
  }, [nodes])

  useEffect(() => {
    linksRef.current?.(connections)
  }, [nodes, connections])
  useEffect(() => {
    updateRef.current?.(selected, positions)
  }, [nodes, connections, selected, positions])
  useEffect(() => {
    resetRef.current?.()
  }, [cameraReset, nodes])
  useEffect(() => {
    if (!onConnect || !connectionSource) clearWireRef.current?.()
  }, [onConnect, connectionSource])

  return (
    <div className="architecture-map-visual" data-connect={onConnect ? '' : undefined}>
      <div
        ref={hostRef}
        className="architecture-map-canvas"
        hidden={unavailable}
        role="group"
        aria-label="3D architecture map. Use arrow keys to rotate, or Home to fit the map."
        tabIndex={0}
      >
        {showLabels &&
          model.nodes.map(({ id, name }) => (
            <span
              aria-hidden="true"
              className="architecture-marker"
              data-selected={id === selected ? '' : undefined}
              key={id}
              ref={(marker) => {
                if (marker) markers.current.set(id, marker)
                else markers.current.delete(id)
              }}
            >
              {name || 'Untitled component'}
            </span>
          ))}
      </div>
      <p className="architecture-map-fallback">
        {unavailable
          ? '3D is unavailable. Use the map controls below.'
          : onConnect
            ? 'Connect mode · Drag between components'
            : onMove
              ? 'Drag a component to move it. Drag the background to rotate.'
              : 'Drag to rotate · Select a component'}
      </p>
    </div>
  )
}
