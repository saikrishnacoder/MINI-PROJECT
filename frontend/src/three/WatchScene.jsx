import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js'
import { createChoreography } from './camera/choreography.js'
import { CROWN, crownResponse } from './motion/crownFocus.js'
import { DampedSpring, criticalDamping } from './motion/spring.js'
import { pointerParallax } from './motion/pointerParallax.js'
import { addStudioLights, createStudioEnvironment } from './scene/environment.js'
import { buildWatch } from './scene/watchModel.js'

/**
 * The macro opening: hold on the gold meridian, then pull back to the whole
 * case. Both poses are 3/4 views so the flanks and the crown catch the rim.
 */
const MACRO_POSE = {
  position: [0.06, 0.68, 0.46],
  target: [0, 0.62, 0.13],
}

const FULL_POSE = {
  position: [1.05, 0.62, 5.2],
  target: [0, 0.02, 0.05],
}

const WORLD_UP = new THREE.Vector3(0, 1, 0)

/**
 * Builds the scene, camera, materials and motion rig, and hands back a
 * controller the stage drives per frame.
 *
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer
 * @param {ReturnType<typeof import('./quality.js').detectQuality>} options.quality
 * @param {(stage: string) => void} [options.onProgress]
 * @returns {object} controller
 */
function createController({ renderer, quality, onProgress }) {
  const mark = (stage) => onProgress?.(stage)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 80)
  camera.position.fromArray(MACRO_POSE.position)

  const environment = createStudioEnvironment(renderer, scene)
  mark('environment')

  const rig = addStudioLights(scene)

  const watch = buildWatch(renderer)
  scene.add(watch.group)
  mark('geometry')
  mark('materials')

  const diamonds = []
  const goldMaterials = watch.goldMaterials
  for (const material of goldMaterials) diamonds.push(material.uniforms.uTime)

  const samplePose = createChoreography({ from: MACRO_POSE, to: FULL_POSE })

  // Springs: one per axis so the float lags, leads and settles instead of
  // tracing a sine.
  const breathe = new DampedSpring({ stiffness: 46, damping: 13 })
  const parallaxX = new DampedSpring({ stiffness: 60, damping: criticalDamping(60) * 0.72 })
  const parallaxY = new DampedSpring({ stiffness: 60, damping: criticalDamping(60) * 0.72 })
  const crownTurn = new DampedSpring({ stiffness: 90, damping: criticalDamping(90) })
  const focusSpring = new DampedSpring({ stiffness: 34, damping: 16 })

  const pointer = { x: 0, y: 0 }
  const cameraTarget = new THREE.Vector3()
  const baseTarget = new THREE.Vector3()
  const basePosition = new THREE.Vector3()
  const framing = new THREE.Vector3()
  const crownWorld = new THREE.Vector3()
  const crownNdc = new THREE.Vector3()
  const forward = new THREE.Vector3()
  const right = new THREE.Vector3()
  const up = new THREE.Vector3()

  let composer = null
  let bokehPass = null
  let size = { width: 1, height: 1 }
  let crownProximity = 0
  let offsetX = 0
  let offsetY = 0
  let breatheValue = 0

  function buildComposer() {
    if (composer) return
    composer = new EffectComposer(renderer)
    composer.addPass(new RenderPass(scene, camera))
    bokehPass = new BokehPass(scene, camera, {
      focus: 1,
      aperture: 0.001,
      maxblur: 0.008,
    })
    bokehPass.enabled = true
    composer.addPass(bokehPass)
    composer.setPixelRatio(renderer.getPixelRatio())
    composer.setSize(size.width, size.height)
  }

  function destroyComposer() {
    composer?.dispose()
    composer = null
    bokehPass = null
  }

  if (quality.dof) buildComposer()

  function resize(width, height) {
    size = { width: Math.max(1, width), height: Math.max(1, height) }
    camera.aspect = size.width / size.height
    camera.fov = camera.aspect < 0.95 ? 40 : 28
    camera.updateProjectionMatrix()
    if (composer) {
      composer.setPixelRatio(renderer.getPixelRatio())
      composer.setSize(size.width, size.height)
    }
    if (bokehPass) bokehPass.uniforms.aspect.value = camera.aspect
  }

  /**
   * @param {{x: number, y: number}} next normalised -1..1, y up
   */
  function setPointer(next) {
    pointer.x = Number.isFinite(next?.x) ? THREE.MathUtils.clamp(next.x, -1, 1) : 0
    pointer.y = Number.isFinite(next?.y) ? THREE.MathUtils.clamp(next.y, -1, 1) : 0
  }

  /**
   * @param {number} dt seconds
   * @param {number} elapsed seconds since the first frame
   */
  function tick(dt, elapsed) {
    const pose = quality.reducedMotion
      ? { position: FULL_POSE.position, target: FULL_POSE.target }
      : samplePose(elapsed)

    // Composition: on a phone the case is framed high and a little wider so the
    // copy below it has room; on desktop it sits in the right two thirds.
    const portrait = camera.aspect < 0.95
    const distanceScale = portrait ? 1.3 : 1
    framing.set(portrait ? 0 : -0.72, portrait ? -0.82 : 0.04, 0)

    baseTarget.fromArray(pose.target)
    basePosition.fromArray(pose.position)
    cameraTarget.copy(baseTarget).add(framing)
    camera.position
      .copy(baseTarget)
      .add(basePosition.sub(baseTarget).multiplyScalar(distanceScale))
      .add(framing)

    forward.subVectors(cameraTarget, camera.position).normalize()
    right.crossVectors(forward, WORLD_UP).normalize()
    up.crossVectors(right, forward).normalize()

    let breatheValueLocal = 0
    if (!quality.reducedMotion) {
      const distance = camera.position.distanceTo(cameraTarget)
      const breatheTarget =
        Math.sin(elapsed * 0.61) * 0.006 + Math.sin(elapsed * 0.23 + 1.3) * 0.004
      breatheValue = breathe.step(breatheTarget, dt)
      breatheValueLocal = breatheValue
      const parallax = pointerParallax(pointer)
      offsetX = parallaxX.step(parallax.x * distance, dt)
      offsetY = parallaxY.step(parallax.y * distance, dt)

      camera.position.addScaledVector(right, offsetX)
      camera.position.addScaledVector(up, offsetY + breatheValueLocal * distance * 0.5)
      watch.group.rotation.z = breatheValue * 0.012
    } else {
      breatheValue = 0
      offsetX = 0
      offsetY = 0
    }

    camera.lookAt(cameraTarget)

    // Crown proximity in screen space, so the hotspot stays round at any aspect.
    watch.crownAnchor.getWorldPosition(crownWorld)
    crownNdc.copy(crownWorld).project(camera)
    const radius = CROWN.radius * (size.width <= 820 ? 1.7 : 1)
    const distanceToCrown = Math.hypot(
      (crownNdc.x - pointer.x) * camera.aspect,
      crownNdc.y - pointer.y,
    )
    const response = crownResponse(distanceToCrown, { radius })
    crownProximity = response.proximity

    const turnTarget = quality.reducedMotion ? 0 : response.rotationRad
    watch.crownRoll.rotation.y = crownTurn.step(turnTarget, dt)

    if (bokehPass) {
      const dialDistance = camera.position.distanceTo(cameraTarget)
      const crownDistance = camera.position.distanceTo(crownWorld)
      const desired = dialDistance + (crownDistance - dialDistance) * response.focus
      const focused = focusSpring.step(desired, dt)
      bokehPass.uniforms.focus.value = focused
      bokehPass.uniforms.aperture.value = 0.0009 + response.focus * 0.0009
    }

    for (const uniforms of diamonds) uniforms.value = elapsed

    if (composer && bokehPass) composer.render(dt)
    else renderer.render(scene, camera)
  }

  function render() {
    if (composer && bokehPass) composer.render(0)
    else renderer.render(scene, camera)
  }

  function applyQuality(next) {
    if (next.dof && !composer) buildComposer()
    if (!next.dof && composer) destroyComposer()
  }

  function dispose() {
    destroyComposer()
    watch.dispose()
    rig.dispose()
    environment.dispose()
  }

  return {
    scene,
    camera,
    tick,
    render,
    resize,
    setPointer,
    applyQuality,
    dispose,
    get crownProximity() {
      return crownProximity
    },
    get offset() {
      return { x: offsetX, y: offsetY, breathe: breatheValue }
    },
  }
}

/**
 * Renders nothing. Builds the three.js world into the stage's renderer and
 * reports the controller upward; the stage owns the canvas and the frame loop.
 *
 * @param {{renderer: THREE.WebGLRenderer | null, quality: object, onProgress?: (stage: string) => void, onReady?: (controller: object) => void}} props
 * @returns {null}
 */
export default function WatchScene({ renderer, quality, onProgress, onReady }) {
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady
  const onProgressRef = useRef(onProgress)
  onProgressRef.current = onProgress
  const qualityRef = useRef(quality)
  qualityRef.current = quality

  useEffect(() => {
    if (!renderer) return undefined

    const report = (stage) => onProgressRef.current?.(stage)
    const controller = createController({
      renderer,
      quality: qualityRef.current,
      onProgress: report,
    })
    const width = renderer.domElement.clientWidth || renderer.domElement.width
    const height = renderer.domElement.clientHeight || renderer.domElement.height
    controller.resize(width, height)
    renderer.compile(controller.scene, controller.camera)
    report('shaders')
    onReadyRef.current?.(controller)

    return () => controller.dispose()
  }, [renderer])

  return null
}
