import { useEffect, useRef } from 'react'
import {
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  PointLight,
  QuadraticBezierCurve3,
  RingGeometry,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const outputs = [
  { x: -2.55, color: 0xffb35c },
  { x: 0, color: 0x6fb7ff },
  { x: 2.55, color: 0x6ee7b7 },
]
const duration = 2700
const easeOut = (value) => 1 - (1 - value) ** 3
const progress = (elapsed, start, length) => Math.max(0, Math.min(1, (elapsed - start) / length))

export default function BriefAssemblyScene({ status, replay }) {
  const host = useRef(null)
  const restart = useRef(null)
  const latestStatus = useRef(status)
  latestStatus.current = status

  useEffect(() => {
    const element = host.current
    let renderer
    try {
      renderer = new WebGLRenderer({ alpha: true, antialias: true })
    } catch {
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    element.append(renderer.domElement)

    const world = new Scene()
    const stage = new Group()
    world.add(stage)
    const camera = new OrthographicCamera(-4, 4, 2, -2, 0.1, 40)
    camera.position.set(2.3, 5.2, 8.6)
    camera.lookAt(0, 0.25, 0)
    const key = new PointLight(0xf5f5ff, 58)
    key.position.set(-3, 4, 4)
    const rim = new PointLight(0xc1e8f7, 39)
    rim.position.set(4, 2, -3)
    world.add(new AmbientLight(0xffffff, 1.55), key, rim)

    const slab = new RoundedBoxGeometry(1.6, 0.16, 1.03, 2, 0.09)
    const bar = new BoxGeometry(0.58, 0.024, 0.037)
    const ring = new RingGeometry(0.61, 0.645, 36)
    ring.rotateX(-Math.PI / 2)
    const bead = new SphereGeometry(0.075, 10, 6)
    const materials = []
    const depthMaterial = new MeshStandardMaterial({ color: 0x19333f, roughness: 0.46 })
    materials.push(depthMaterial)

    function tile(position, color) {
      const group = new Group()
      group.position.copy(position)
      const surface = new MeshStandardMaterial({
        color: 0x315263,
        emissive: color,
        emissiveIntensity: 0.12,
        roughness: 0.32,
      })
      const ink = new MeshBasicMaterial({ color })
      const pulseMaterial = new MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
      materials.push(surface, ink, pulseMaterial)
      const lower = new Mesh(slab, depthMaterial)
      lower.position.y = -0.16
      const upper = new Mesh(slab, surface)
      for (let row = 0; row < 3; row++) {
        const rule = new Mesh(bar, ink)
        rule.position.set(-0.1 + row * 0.035, 0.088, -0.23 + row * 0.2)
        rule.scale.x = row === 1 ? 0.55 : 1.05
        upper.add(rule)
      }
      const wave = new Mesh(ring, pulseMaterial)
      wave.position.y = 0.14
      group.add(lower, upper, wave)
      stage.add(group)
      return { group, upper, wave, surface, pulseMaterial, position }
    }

    const sourcePosition = new Vector3(0, 0.76, -1.34)
    const source = tile(sourcePosition, 0xd0edf4)
    const branches = outputs.map(({ x, color }, index) => {
      const position = new Vector3(x, 0, 0.98)
      const target = tile(position, color)
      const curve = new QuadraticBezierCurve3(
        sourcePosition.clone().add(new Vector3(0, 0.1, 0.42)),
        new Vector3(x * 0.65, 0.29, -0.18),
        position.clone().add(new Vector3(0, 0.12, -0.46)),
      )
      const line = new Line(
        new BufferGeometry().setFromPoints(curve.getPoints(28)),
        new LineBasicMaterial({ color, transparent: true, opacity: 0.35 }),
      )
      const packet = new Mesh(bead, new MeshBasicMaterial({ color }))
      materials.push(line.material, packet.material)
      stage.add(line, packet)
      return { target, curve, line, packet, start: 650 + index * 340 }
    })

    let frame = 0
    let elapsed = 0
    let lastTime = null
    let seen = true
    let lost = false
    let painted = false
    let dirty = true
    const pointer = { x: 0, y: 0 }
    const wake = () => {
      if (!frame && seen && !lost && !document.hidden) frame = requestAnimationFrame(draw)
    }

    function pose(tilePart, entrance, hit) {
      const rise = easeOut(entrance)
      tilePart.group.position.y = tilePart.position.y + 0.61 * (1 - rise) + 0.17 * hit
      tilePart.group.scale.setScalar(0.35 + 0.65 * rise)
      tilePart.group.rotation.z = (1 - rise) * 0.32
      tilePart.upper.position.y = 0.07 + hit * 0.2
      tilePart.surface.emissiveIntensity = 0.12 + hit * 0.78
    }

    function draw(now) {
      frame = 0
      if (lost || !seen || document.hidden) return
      elapsed = Math.min(duration, elapsed + (lastTime === null ? 0 : Math.min(40, now - lastTime)))
      lastTime = now
      const rich =
        latestStatus.current === 'ready' ||
        latestStatus.current === 'drafting' ||
        latestStatus.current === 'complete'
      const tiltX = pointer.y * 0.12
      const tiltY = pointer.x * 0.2
      const easing = Math.abs(stage.rotation.x - tiltX) + Math.abs(stage.rotation.y - tiltY) > 0.002
      stage.rotation.x += (tiltX - stage.rotation.x) * 0.12
      stage.rotation.y += (tiltY - stage.rotation.y) * 0.12
      pose(
        source,
        progress(elapsed, 0, 500),
        (rich ? 0.84 : 0.3) * Math.sin(Math.PI * progress(elapsed, 250, 850)),
      )
      for (const [index, { target, curve, line, packet, start }] of branches.entries()) {
        const travel = progress(elapsed, start, 530)
        const hit = progress(elapsed, start + 510, 660)
        const pulse = Math.sin(Math.PI * hit) * (rich ? 1 : 0.55)
        pose(target, progress(elapsed, 190 + index * 115, 480), pulse)
        target.wave.scale.setScalar(0.68 + hit * 1.3)
        target.pulseMaterial.opacity = pulse * (1 - hit)
        line.material.opacity = 0.25 + 0.58 * pulse + (rich ? 0.17 : 0)
        packet.visible = travel > 0 && travel < 1
        if (packet.visible) curve.getPoint(travel, packet.position)
      }
      if (!painted || dirty || easing || elapsed < duration) {
        renderer.render(world, camera)
        dirty = false
        painted = true
        element.dataset.ready = ''
      }
      if (easing || elapsed < duration) wake()
      else lastTime = null
    }

    const resize = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = element
      if (!width || !height) return
      const halfWidth = Math.max(4.05, (width / height) * 1.62)
      camera.left = -halfWidth
      camera.right = halfWidth
      camera.top = (halfWidth * height) / width
      camera.bottom = -camera.top
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
      dirty = true
      wake()
    })
    const intersection = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting
      lastTime = null
      wake()
    })
    function tilt(event) {
      const bounds = element.getBoundingClientRect()
      pointer.x = (2 * (event.clientX - bounds.left)) / bounds.width - 1
      pointer.y = (2 * (event.clientY - bounds.top)) / bounds.height - 1
      wake()
    }
    function resetTilt() {
      pointer.x = 0
      pointer.y = 0
      wake()
    }
    function onVisibility() {
      lastTime = null
      wake()
    }
    function onLoss() {
      lost = true
      delete element.dataset.ready
    }
    restart.current = () => {
      elapsed = 0
      lastTime = null
      wake()
    }
    resize.observe(element)
    intersection.observe(element)
    element.addEventListener('pointermove', tilt)
    element.addEventListener('pointerleave', resetTilt)
    renderer.domElement.addEventListener('webglcontextlost', onLoss)
    document.addEventListener('visibilitychange', onVisibility)
    wake()

    return () => {
      restart.current = null
      cancelAnimationFrame(frame)
      resize.disconnect()
      intersection.disconnect()
      element.removeEventListener('pointermove', tilt)
      element.removeEventListener('pointerleave', resetTilt)
      renderer.domElement.removeEventListener('webglcontextlost', onLoss)
      document.removeEventListener('visibilitychange', onVisibility)
      for (const { line } of branches) line.geometry.dispose()
      for (const geometry of [slab, bar, ring, bead]) geometry.dispose()
      for (const material of materials) material.dispose()
      renderer.dispose()
      renderer.domElement.remove()
      delete element.dataset.ready
    }
  }, [])

  useEffect(() => {
    restart.current?.()
  }, [status, replay])

  return <div className="brief-assembly" ref={host} aria-hidden="true" />
}
