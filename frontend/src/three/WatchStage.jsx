import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { createProgressTracker, HERO_STAGES } from './preload/progress.js'
import { degradeTier, detectQuality } from './quality.js'
import WatchPreloader from './WatchPreloader.jsx'
import WatchScene from './WatchScene.jsx'

/**
 * @returns {boolean}
 */
function hasWebgl2() {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2'))
  } catch {
    return false
  }
}

/**
 * Owns the canvas, the renderer and the frame loop. The scene is built by
 * WatchScene, which reports back a controller; nothing paints until the first
 * fully rendered frame is on screen.
 *
 * @returns {import('react').ReactElement}
 */
export default function WatchStage() {
  const hostRef = useRef(null)
  const tracker = useMemo(() => createProgressTracker(HERO_STAGES), [])
  const qualityRef = useRef(null)
  const controllerRef = useRef(null)

  const [percent, setPercent] = useState(0)
  const [renderer, setRenderer] = useState(null)
  const [controller, setController] = useState(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => tracker.subscribe((snapshot) => setPercent(snapshot.percent)), [tracker])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined

    let gl
    try {
      const quality = detectQuality({
        dpr: window.devicePixelRatio || 1,
        width: host.clientWidth || window.innerWidth,
        hardwareConcurrency: navigator.hardwareConcurrency,
        deviceMemory: navigator.deviceMemory,
        webgl2: hasWebgl2(),
        coarsePointer: window.matchMedia('(pointer: coarse)').matches,
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      })
      qualityRef.current = quality

      gl = new THREE.WebGLRenderer({
        antialias: quality.antialias,
        alpha: true,
        powerPreference: 'high-performance',
        stencil: false,
      })
      gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.dprCap))
      gl.setSize(host.clientWidth || 1, host.clientHeight || 1, false)
      gl.setClearAlpha(0)
      gl.outputColorSpace = THREE.SRGBColorSpace
      gl.toneMapping = THREE.ACESFilmicToneMapping
      gl.toneMappingExposure = 1.22
      gl.transmissionResolutionScale = quality.transmissionScale
      gl.shadowMap.enabled = quality.shadows
      gl.shadowMap.type = THREE.PCFShadowMap

      gl.domElement.className = 'watch-stage__canvas'
      gl.domElement.setAttribute('aria-hidden', 'true')
      host.prepend(gl.domElement)
      setRenderer(gl)
      controllerRef.current = null
    } catch {
      setFailed(true)
      return undefined
    }

    return () => {
      gl.dispose()
      gl.forceContextLoss?.()
      gl.domElement.remove()
    }
  }, [])

  // Frame loop. Starts only once the scene controller exists, and paints one
  // complete frame before the stage is revealed.
  useEffect(() => {
    if (!renderer || !controller) return undefined

    const quality = qualityRef.current ?? { reducedMotion: false }
    let raf = 0
    let startTime = 0
    let last = 0
    let disposed = false
    const frameTimes = []

    function resize() {
      const host = hostRef.current
      if (!host) return
      const width = Math.max(1, host.clientWidth)
      const height = Math.max(1, host.clientHeight)
      renderer.setSize(width, height, false)
      controller.resize(width, height)
    }

    function maybeDegrade(dt) {
      frameTimes.push(dt)
      if (frameTimes.length < 90) return

      const sorted = [...frameTimes].sort((a, b) => a - b)
      const median = sorted[Math.floor(sorted.length / 2)]
      frameTimes.length = 0

      const tier = qualityRef.current
      if (median < 1 / 24 || !tier || tier.tier === 'low') return
      if (performance.now() - startTime < 3600) return

      const next = degradeTier(tier.tier)
      qualityRef.current = { ...tier, ...next }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, next.dprCap))
      renderer.transmissionResolutionScale = next.transmissionScale
      resize()
      controller.applyQuality(next)
    }

    function loop(now) {
      if (disposed) return
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      controller.tick(dt, (now - startTime) / 1000)
      maybeDegrade(dt)
      raf = requestAnimationFrame(loop)
    }

    function onVisibility() {
      if (document.hidden) {
        cancelAnimationFrame(raf)
        return
      }
      last = performance.now()
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(loop)
    }

    resize()
    controller.tick(0, 0)
    controller.render()

    // One frame later the first image is actually presented, so the canvas can
    // fade in without a flash of untextured geometry.
    raf = requestAnimationFrame(() => {
      if (disposed) return
      tracker.complete('first-frame')
      setReady(true)

      if (quality.reducedMotion) {
        controller.render()
        return
      }

      startTime = performance.now()
      last = startTime
      raf = requestAnimationFrame(loop)
    })

    const observer = new ResizeObserver(() => {
      resize()
      if (quality.reducedMotion) controller.render()
    })
    if (hostRef.current) observer.observe(hostRef.current)

    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      observer.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [renderer, controller, tracker])

  // Cursor parallax and the crown hotspot listen on the window so they keep
  // working over the headline that overlaps the canvas.
  useEffect(() => {
    if (!controller) return undefined

    function onPointerMove(event) {
      if (event.pointerType && event.pointerType !== 'mouse') return
      const host = hostRef.current
      if (!host) return
      const rect = host.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return

      controller.setPointer({
        x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
        y: -(((event.clientY - rect.top) / rect.height) * 2 - 1),
      })
    }

    function onPointerLeave() {
      controller.setPointer({ x: 0, y: 0 })
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerleave', onPointerLeave, { passive: true })
    window.addEventListener('blur', onPointerLeave)

    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
      window.removeEventListener('blur', onPointerLeave)
    }
  }, [controller])

  return (
    <div className="watch-stage" data-ready={ready} data-failed={failed} ref={hostRef}>
      {failed ? (
        <div className="watch-stage__fallback" role="img" aria-label="Meridian 38 dial">
          <svg viewBox="0 0 200 200" aria-hidden="true">
            <circle cx="100" cy="100" r="88" />
            <circle cx="100" cy="100" r="72" />
            <line x1="100" y1="100" x2="100" y2="24" className="fallback-meridian" />
            <line x1="100" y1="100" x2="48" y2="100" className="fallback-hand" />
            <line x1="100" y1="100" x2="100" y2="44" className="fallback-hand" />
            <circle cx="100" cy="100" r="4" className="fallback-hub" />
          </svg>
          <p>This device cannot render the 3D study.</p>
        </div>
      ) : null}

      <WatchPreloader percent={percent} done={ready || failed} failed={failed} />

      {renderer && !failed ? (
        <WatchScene
          renderer={renderer}
          quality={qualityRef.current}
          onProgress={(stage) => tracker.complete(stage)}
          onReady={(next) => {
            controllerRef.current = next
            setController(next)
          }}
        />
      ) : null}
    </div>
  )
}
