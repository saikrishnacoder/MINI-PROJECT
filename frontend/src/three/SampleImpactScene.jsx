import { useEffect, useRef, useState } from 'react'
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  EdgesGeometry,
  Line,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Raycaster,
  Scene,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

const colors = { requirement: 0xffb35c, component: 0x6fb7ff, test: 0x6ee7b7 }
const columns = { requirement: -5.1, component: 0, test: 5.1 }
const interval = 480

// Shade the faces without adding white light to the semantic node colors.
function shadeGeometry(geometry) {
  const normals = geometry.getAttribute('normal')
  const shades = new Float32Array(normals.count * 3)
  const lightDirection = new Vector3(-0.4, 0.7, 0.6).normalize()
  const normal = new Vector3()
  for (let index = 0; index < normals.count; index++) {
    normal.fromBufferAttribute(normals, index)
    const shade = 0.74 + 0.26 * Math.max(0, normal.dot(lightDirection))
    shades.fill(shade, index * 3, index * 3 + 3)
  }
  geometry.setAttribute('color', new BufferAttribute(shades, 3))
  return geometry
}

export default function SampleImpactScene({
  workflow,
  impact,
  selected,
  onSelect,
  playing,
  light,
}) {
  const host = useRef(null)
  const markers = useRef(new Map())
  const latest = useRef({ impact, selected, onSelect, playing, light })
  latest.current = { impact, selected, onSelect, playing, light }
  const [ready, setReady] = useState(false)
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    const element = host.current
    let renderer
    try {
      renderer = new WebGLRenderer({ alpha: true, antialias: true })
    } catch {
      setUnavailable(true)
      return
    }
    const canvas = renderer.domElement
    canvas.setAttribute('aria-label', 'Interactive 3D map. Use list view for keyboard controls.')
    element.prepend(canvas)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    const scene = new Scene()
    const camera = new PerspectiveCamera(39, 1, 0.1, 100)
    camera.position.set(2.4, 1.5, 18.5)
    const controls = new OrbitControls(camera, canvas)
    controls.enablePan = false
    controls.enableZoom = false
    controls.minPolarAngle = Math.PI / 2 - 0.48
    controls.maxPolarAngle = Math.PI / 2 + 0.48
    controls.autoRotateSpeed = 0.28
    controls.update()

    const starPoints = Array.from(
      { length: 95 },
      (_, index) =>
        new Vector3(Math.sin(index * 76.5) * 12, Math.cos(index * 52.7) * 7, -3 - (index % 5)),
    )
    const stars = new Points(
      new BufferGeometry().setFromPoints(starPoints),
      new PointsMaterial({
        color: 0x87a6b3,
        size: 0.035,
        opacity: 0.45,
        transparent: true,
      }),
    )
    scene.add(stars)

    const geometries = {
      requirement: shadeGeometry(new BoxGeometry(0.8, 0.62, 0.54)),
      component: shadeGeometry(new SphereGeometry(0.44, 24, 16)),
      test: shadeGeometry(new OctahedronGeometry(0.5)),
    }
    const outlineGeometry = new EdgesGeometry(geometries.requirement)
    const outlineMaterial = new LineBasicMaterial({
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      toneMapped: false,
    })
    const meshes = new Map()
    const outlines = new Map()
    for (const [kind, x] of Object.entries(columns)) {
      const group = workflow.nodes.filter((node) => node.kind === kind)
      group.forEach(({ id }, index) => {
        const mesh = new Mesh(
          geometries[kind],
          new MeshBasicMaterial({
            color: colors[kind],
            transparent: true,
            toneMapped: false,
            vertexColors: true,
          }),
        )
        mesh.position.set(x, ((group.length - 1) / 2 - index) * 1.43, index % 2 ? 0.75 : -0.38)
        mesh.userData.id = id
        mesh.userData.kind = kind
        if (kind === 'requirement') {
          const outline = new LineSegments(outlineGeometry, outlineMaterial)
          outline.renderOrder = 1
          mesh.add(outline)
          outlines.set(id, outline)
        }
        meshes.set(id, mesh)
        scene.add(mesh)
      })
    }

    const packetGeometry = new SphereGeometry(0.095, 10, 6)
    const edges = workflow.links.map(({ from, to }) => {
      const a = meshes.get(from).position
      const b = meshes.get(to).position
      const line = new Line(
        new BufferGeometry().setFromPoints([a, b]),
        new LineBasicMaterial({
          transparent: true,
          toneMapped: false,
        }),
      )
      const packet = new Mesh(packetGeometry, new MeshBasicMaterial({ toneMapped: false }))
      scene.add(line, packet)
      return { from, to, a, b, line, packet }
    })

    const ray = new Raycaster()
    const point = new Vector2()
    const projected = new Vector3()
    const idleWire = new Color()
    const activeWire = new Color()
    const requirementColor = new Color()
    let pointerStart
    let pointerOver = false
    let lastInput = performance.now()
    const pointerEnter = () => {
      pointerOver = true
    }
    const pointerLeave = () => {
      pointerOver = false
      lastInput = performance.now()
    }
    const pointerDown = (event) => {
      if (!event.isPrimary || event.button !== 0) return
      lastInput = performance.now()
      pointerStart = [event.clientX, event.clientY]
    }
    const pointerUp = (event) => {
      const start = pointerStart
      pointerStart = undefined
      if (
        !start ||
        !event.isPrimary ||
        Math.hypot(start[0] - event.clientX, start[1] - event.clientY) > 6
      )
        return
      const bounds = canvas.getBoundingClientRect()
      point.set(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        1 - ((event.clientY - bounds.top) / bounds.height) * 2,
      )
      ray.setFromCamera(point, camera)
      const hit = ray.intersectObjects([...meshes.values()], false)[0]
      if (hit) latest.current.onSelect(hit.object.userData.id)
    }
    const pointerCancel = () => {
      pointerStart = undefined
    }
    canvas.addEventListener('pointerdown', pointerDown)
    canvas.addEventListener('pointerenter', pointerEnter)
    canvas.addEventListener('pointerleave', pointerLeave)
    canvas.addEventListener('pointerup', pointerUp)
    canvas.addEventListener('pointercancel', pointerCancel)

    const resize = new ResizeObserver(() => {
      if (!element.clientWidth || !element.clientHeight) return
      camera.aspect = element.clientWidth / element.clientHeight
      camera.zoom = Math.min(2.72, camera.aspect / 0.95)
      camera.updateProjectionMatrix()
      const labelOffset = Math.max(10, element.clientHeight * camera.zoom * 0.034)
      element.style.setProperty('--label-offset', `${labelOffset}px`)
      renderer.setSize(element.clientWidth, element.clientHeight)
    })
    resize.observe(element)

    let frame = 0
    let previousFrame = 0
    let entrance = 0
    let traceStart = 0
    let previousImpact
    let previousTheme
    let inView = true
    let lost = false
    const request = () => {
      if (!lost && !frame && inView && !document.hidden) frame = requestAnimationFrame(render)
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      request()
    })
    observer.observe(element)
    const onLoss = () => {
      lost = true
      setUnavailable(true)
    }
    canvas.addEventListener('webglcontextlost', onLoss)
    document.addEventListener('visibilitychange', request)

    function render(now) {
      frame = 0
      if (lost || document.hidden || !inView) return
      if (!element.clientWidth || !element.clientHeight) {
        request()
        return
      }
      if (!entrance) {
        entrance = now
        setReady(true)
      }
      const { impact: current, selected: origin, playing: idle, light: day } = latest.current
      if (previousImpact !== current) {
        previousImpact = current
        traceStart = now
      }
      const elapsed = now - traceStart
      controls.autoRotate = idle && !pointerOver && !pointerStart && now - lastInput > 4000
      controls.update(Math.min(0.05, (now - previousFrame) / 1000))
      previousFrame = now
      if (day !== previousTheme) {
        previousTheme = day
        const palette = getComputedStyle(element)
        for (const mesh of meshes.values()) {
          const kind = mesh.userData.kind
          const color = palette.getPropertyValue(`--${kind}`).trim() || colors[kind]
          mesh.material.color.set(color)
        }
        requirementColor.set(palette.getPropertyValue('--requirement').trim() || colors.requirement)
        outlineMaterial.color.set(
          palette.getPropertyValue('--experience-inactive-requirement').trim() || 0xadc4cb,
        )
        idleWire.set(palette.getPropertyValue('--experience-edge').trim() || 0xc3d3d9)
        activeWire.set(palette.getPropertyValue('--experience-link').trim() || 0xd0edf4)
        for (const { packet } of edges) {
          packet.material.color.copy(activeWire)
        }
      }
      let order = 0
      for (const [id, mesh] of meshes) {
        const depth = current.depth.get(id)
        const active = depth !== undefined && elapsed >= depth * interval
        const enter = Math.max(0.05, Math.min(1, (now - entrance - order++ * 62) / 360))
        mesh.scale.setScalar((1 - (1 - enter) ** 3) * (id === origin ? 1.22 : 1))
        mesh.material.opacity = active ? 1 : 0.25
        const outline = outlines.get(id)
        if (outline) {
          outline.visible = !active
          mesh.material.color.copy(active ? requirementColor : outlineMaterial.color)
        }
        const marker = markers.current.get(id)
        if (marker) {
          projected.copy(mesh.position).project(camera)
          marker.style.setProperty('--label-x', `${(projected.x + 1) * 50}%`)
          marker.style.top = `${(1 - projected.y) * 50}%`
          marker.dataset.active = String(active)
          marker.hidden = Math.abs(projected.x) > 0.97 || Math.abs(projected.y) > 0.92
        }
      }
      for (const edge of edges) {
        const from = current.depth.get(edge.from)
        const to = current.depth.get(edge.to)
        const forward = from !== undefined && to !== undefined && from < to
        const phase = forward ? (elapsed - from * interval) / interval : -1
        edge.line.material.color.copy(phase >= 0 ? activeWire : idleWire)
        edge.line.material.opacity = phase >= 0 ? 0.98 : 0.18
        edge.packet.visible = phase >= 0 && phase < 1
        if (edge.packet.visible) edge.packet.position.lerpVectors(edge.a, edge.b, phase)
      }
      renderer.render(scene, camera)
      request()
    }

    request()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      resize.disconnect()
      controls.dispose()
      document.removeEventListener('visibilitychange', request)
      canvas.removeEventListener('webglcontextlost', onLoss)
      canvas.removeEventListener('pointerdown', pointerDown)
      canvas.removeEventListener('pointerenter', pointerEnter)
      canvas.removeEventListener('pointerleave', pointerLeave)
      canvas.removeEventListener('pointerup', pointerUp)
      canvas.removeEventListener('pointercancel', pointerCancel)
      for (const geometry of Object.values(geometries)) geometry.dispose()
      outlineGeometry.dispose()
      outlineMaterial.dispose()
      packetGeometry.dispose()
      stars.geometry.dispose()
      stars.material.dispose()
      for (const mesh of meshes.values()) mesh.material.dispose()
      for (const { line, packet } of edges) {
        line.geometry.dispose()
        line.material.dispose()
        packet.material.dispose()
      }
      renderer.dispose()
      canvas.remove()
    }
  }, [workflow])

  return (
    <div
      className="sample-scene"
      ref={host}
      data-ready={ready && !unavailable ? '' : undefined}
      hidden={unavailable}
    >
      {workflow.nodes.map(({ id, title, kind }) => (
        <span
          key={id}
          aria-hidden="true"
          className="sample-scene-label"
          data-kind={kind}
          ref={(element) => {
            if (element) markers.current.set(id, element)
            else markers.current.delete(id)
          }}
        >
          {title}
        </span>
      ))}
    </div>
  )
}
