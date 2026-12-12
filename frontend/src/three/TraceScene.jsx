import { useEffect, useRef } from 'react'
import { animate } from 'animejs'
import {
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  DirectionalLight,
  EdgesGeometry,
  Group,
  Line,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

import { traceModes } from '../lib/traceModes.js'

function line(points, color, opacity = 1) {
  return new Line(
    new BufferGeometry().setFromPoints(points.map(([x, y, z]) => new Vector3(x, y, z))),
    new LineBasicMaterial({ color, transparent: opacity < 1, opacity }),
  )
}

function box(parent, size, position, color, options = {}) {
  const geometry = options.rounded
    ? new RoundedBoxGeometry(...size, 3, 0.075)
    : new BoxGeometry(...size)
  const material = new MeshStandardMaterial({
    color,
    roughness: 0.55,
    metalness: 0.16,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.intensity ?? 0,
  })
  const mesh = new Mesh(geometry, material)
  mesh.position.set(...position)
  if (options.edge) {
    mesh.add(
      new LineSegments(new EdgesGeometry(geometry), new LineBasicMaterial({ color: options.edge })),
    )
  }
  parent.add(mesh)
  return mesh
}

function circuitBoard(model, index) {
  const layer = new Group()
  const { color } = traceModes[index]
  const base = [1.08 - 1.08 * index, 1.35 - 1.4 * index, -0.78 + 0.78 * index]
  layer.position.set(...base)
  model.add(layer)

  const surface = box(layer, [4.55, 0.21, 2.85], [0, 0, 0], 0x1b302a, {
    rounded: true,
    emissive: color,
    intensity: 0.09,
  })
  box(layer, [4.2, 0.08, 2.57], [0, -0.16, 0], 0x14251f, { edge: 0x35594b })
  layer.add(
    line(
      [
        [-2.11, 0.12, 1.26],
        [2.11, 0.12, 1.26],
        [2.11, 0.12, -1.26],
        [-2.11, 0.12, -1.26],
        [-2.11, 0.12, 1.26],
      ],
      color,
      0.7,
    ),
  )

  const core = box(layer, [1.3, 0.28, 1.04], [0.19, 0.26, -0.05], color, {
    rounded: true,
    emissive: color,
    intensity: 0.12,
  })
  box(layer, [0.96, 0.034, 0.72], [0.19, 0.42, -0.05], 0x20342b, { edge: color })
  for (const offset of [-0.21, 0, 0.21]) {
    box(layer, [0.071, 0.03, 0.3], [0.19 + offset, 0.45, -0.05], color)
  }

  for (let pin = 0; pin < 5; pin += 1) {
    const z = (pin - 2) * 0.19
    const step = pin % 2 ? 0.08 : 0.23
    layer.add(
      line(
        [
          [-1.91, 0.13, z - step],
          [-1.27, 0.13, z - step],
          [-0.94, 0.13, z],
          [-0.48, 0.13, z],
        ],
        color,
        0.58,
      ),
    )
    layer.add(
      line(
        [
          [0.86, 0.13, z],
          [1.2, 0.13, z],
          [1.51, 0.13, z + step],
          [1.94, 0.13, z + step],
        ],
        color,
        0.58,
      ),
    )
    box(layer, [0.14, 0.044, 0.065], [-1.9, 0.14, z - step], color)
    box(layer, [0.14, 0.044, 0.065], [1.94, 0.14, z + step], color)
  }

  for (const x of [-1.79, 1.77]) {
    box(layer, [0.44, 0.11, 0.25], [x, 0.16, -0.88], 0x263b33, { edge: 0x496455 })
    box(layer, [0.3, 0.1, 0.2], [x, 0.16, 0.88], 0x779988)
  }
  for (let tick = 0; tick <= index; tick += 1) {
    box(layer, [0.12, 0.027, 0.14], [-2.0 + tick * 0.21, 0.12, 1.07], color)
  }
  return { layer, surface, core, base }
}

export default function TraceScene({ active, onSelect, onReady, reset }) {
  const hostRef = useRef(null)
  const actions = useRef(null)
  const callbacks = useRef({ onSelect, onReady })
  callbacks.current = { onSelect, onReady }

  useEffect(() => {
    const host = hostRef.current
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
    if (!context) return

    let renderer
    try {
      renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
    } catch {
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65))
    host.appendChild(canvas)

    const scene = new Scene()
    const model = new Group()
    const camera = new OrthographicCamera(-4.85, 4.85, 4, -4, 0.1, 70)
    camera.position.set(7.4, 5.5, 10.3)
    camera.lookAt(0, -0.1, 0)
    const key = new DirectionalLight(0xebffe5, 2.7)
    key.position.set(-3, 8, 6)
    const rim = new DirectionalLight(0x73ffd1, 1.35)
    rim.position.set(6, 2, -7)
    scene.add(model, key, rim, new AmbientLight(0xc4e3d7, 1.05))

    const boards = traceModes.map((_, index) => circuitBoard(model, index))
    const links = boards.slice(1).map((_, index) => {
      const connector = line(
        Array.from({ length: 5 }, () => [0, 0, 0]),
        traceModes[index].color,
        0.62,
      )
      model.add(connector)
      return connector
    })

    let selection = 0
    const selectionMotion = { highlight: 1 }
    let tween
    let drag
    let stopped = false
    let frame
    const raycaster = new Raycaster()
    const pointer = new Vector2()

    function render() {
      if (stopped || frame !== undefined) return
      frame = requestAnimationFrame(() => {
        frame = undefined
        for (let index = 0; index < links.length; index += 1) {
          const upper = boards[index].layer.position
          const lower = boards[index + 1].layer.position
          const gap = (lower.y + upper.y) / 2
          const vertices = links[index].geometry.attributes.position
          vertices.setXYZ(0, upper.x + 1.88, upper.y - 0.13, upper.z + 0.83)
          vertices.setXYZ(1, upper.x + 1.88, gap, upper.z + 0.83)
          vertices.setXYZ(2, lower.x + 1.88, gap, upper.z + 0.83)
          vertices.setXYZ(3, lower.x + 1.88, gap, lower.z + 0.83)
          vertices.setXYZ(4, lower.x + 1.88, lower.y + 0.13, lower.z + 0.83)
          vertices.needsUpdate = true
          links[index].frustumCulled = false
        }
        renderer.render(scene, camera)
      })
    }

    function paintSelection() {
      for (const [index, board] of boards.entries()) {
        const emphasis = index === selection ? selectionMotion.highlight : 0
        board.layer.position.x = board.base[0] + emphasis * 0.44
        board.layer.position.y = board.base[1] + emphasis * 0.12
        board.surface.material.emissiveIntensity = 0.07 + emphasis * 0.17
        board.core.material.emissiveIntensity = 0.025 + emphasis * 0.17
      }
      render()
    }

    function selectLayer(index) {
      tween?.cancel()
      selection = index
      selectionMotion.highlight = reduced.matches ? 1 : 0
      paintSelection()
      if (!reduced.matches) {
        tween = animate(selectionMotion, {
          highlight: 1,
          duration: 430,
          ease: 'outQuart',
          onUpdate: paintSelection,
        })
      }
    }

    function resize() {
      const width = host.clientWidth
      const height = host.clientHeight
      if (!width || !height) return
      const half = Math.max(4.45, (3.05 * width) / height)
      camera.left = -half
      camera.right = half
      camera.top = (half * height) / width
      camera.bottom = -camera.top
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
      render()
    }

    function start(event) {
      if (!event.isPrimary || event.button !== 0) return
      drag = {
        x: event.clientX,
        y: event.clientY,
        baseX: model.rotation.x,
        baseY: model.rotation.y,
      }
      canvas.setPointerCapture(event.pointerId)
    }

    function move(event) {
      if (!drag || !event.isPrimary) return
      const dx = event.clientX - drag.x
      const dy = event.clientY - drag.y
      if (Math.hypot(dx, dy) < 7 && !drag.moved) return
      drag.moved = true
      model.rotation.y = Math.max(-0.85, Math.min(0.85, drag.baseY + dx * 0.009))
      model.rotation.x = Math.max(-0.32, Math.min(0.32, drag.baseX + dy * 0.006))
      render()
    }

    function finish(event) {
      if (!drag || !event.isPrimary) return
      const shouldSelect = !drag.moved
      drag = undefined
      if (!shouldSelect) return
      const rect = canvas.getBoundingClientRect()
      pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      )
      model.updateMatrixWorld(true)
      raycaster.setFromCamera(pointer, camera)
      const hit = raycaster.intersectObjects(
        boards.map(({ surface }) => surface),
        false,
      )[0]
      if (hit) callbacks.current.onSelect(boards.findIndex(({ surface }) => surface === hit.object))
    }

    const cancel = () => {
      drag = undefined
    }
    const resetView = () => {
      model.rotation.set(0, 0, 0)
      render()
    }
    const fallback = () => {
      stopped = true
      tween?.cancel()
      host.hidden = true
      callbacks.current.onReady(false)
    }
    const syncMotion = () => {
      tween?.cancel()
      selectionMotion.highlight = 1
      paintSelection()
    }
    actions.current = { selectLayer, resetView }
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    canvas.addEventListener('pointerdown', start)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', finish)
    canvas.addEventListener('pointercancel', cancel)
    canvas.addEventListener('lostpointercapture', cancel)
    canvas.addEventListener('webglcontextlost', fallback)
    reduced.addEventListener('change', syncMotion)
    resize()
    callbacks.current.onReady(true)

    return () => {
      tween?.cancel()
      if (frame !== undefined) cancelAnimationFrame(frame)
      actions.current = null
      observer.disconnect()
      reduced.removeEventListener('change', syncMotion)
      scene.traverse((object) => {
        object.geometry?.dispose()
        object.material?.dispose()
      })
      renderer.dispose()
      canvas.remove()
    }
  }, [])

  useEffect(() => {
    actions.current?.selectLayer(active)
  }, [active])
  useEffect(() => {
    actions.current?.resetView()
  }, [reset])

  return <div className="trace-canvas" ref={hostRef} />
}
