import * as THREE from 'three'

/**
 * Procedural equirectangular HDR studio, built as a float texture and prefiltered
 * by PMREM. No asset download, but the reflections are real HDR: a warm key
 * softbox, a cool fill panel and a tall rim strip, matching the three-point rig.
 */

const TAU = Math.PI * 2

export const LIGHT_RIG = {
  key: { azimuth: 0.62, elevation: 0.62, intensity: 3.4, color: 0xffdcae },
  fill: { azimuth: -1.35, elevation: 0.12, intensity: 0.7, color: 0xc3cfe6 },
  rim: { azimuth: Math.PI - 0.38, elevation: 0.7, intensity: 2.5, color: 0xfff1dd },
}

/**
 * @param {number} azimuth radians
 * @param {number} elevation radians
 * @returns {THREE.Vector3}
 */
export function directionFromAngles(azimuth, elevation) {
  return new THREE.Vector3(
    Math.cos(elevation) * Math.sin(azimuth),
    Math.sin(elevation),
    Math.cos(elevation) * Math.cos(azimuth),
  )
}

/**
 * @param {number} a
 * @returns {number} wrapped to -PI..PI
 */
function wrapAngle(a) {
  return a - TAU * Math.round(a / TAU)
}

/**
 * @param {number} distance
 * @param {number} falloff
 * @returns {number}
 */
function softbox(distance, falloff) {
  return Math.exp(-distance * distance * falloff)
}

/**
 * @returns {Float32Array} RGBA float radiance for a 256x128 equirect map
 */
function buildStudioRadiance(width = 256, height = 128) {
  const data = new Float32Array(width * height * 4)
  const key = LIGHT_RIG.key
  const fill = LIGHT_RIG.fill
  const rim = LIGHT_RIG.rim

  for (let y = 0; y < height; y += 1) {
    const elevation = Math.PI * (0.5 - (y + 0.5) / height)

    for (let x = 0; x < width; x += 1) {
      const azimuth = TAU * ((x + 0.5) / width) - Math.PI

      const dKey = Math.hypot(wrapAngle(azimuth - key.azimuth), (elevation - key.elevation) * 1.1)
      const dFill = Math.hypot(wrapAngle(azimuth - fill.azimuth) * 0.8, elevation - fill.elevation)
      const dRim = Math.hypot(
        wrapAngle(azimuth - rim.azimuth) * 0.28,
        (elevation - rim.elevation) * 3.4,
      )

      // Bench void: near black with a warm floor bounce and a cool ceiling haze.
      const floorBounce = Math.max(0, -Math.sin(elevation))
      let r = 0.006 + 0.05 * Math.pow(floorBounce, 3)
      let g = 0.005 + 0.03 * Math.pow(floorBounce, 3)
      let b = 0.005 + 0.012 * Math.pow(floorBounce, 3)

      const ceiling = Math.max(0, Math.sin(elevation))
      r += 0.01 * ceiling
      g += 0.012 * ceiling
      b += 0.018 * ceiling

      const keyBeam = softbox(dKey, 46) * 22 + softbox(dKey, 320) * 40
      r += keyBeam * 1.0
      g += keyBeam * 0.84
      b += keyBeam * 0.62

      const fillBeam = softbox(dFill, 5.5) * 1.6
      r += fillBeam * 0.62
      g += fillBeam * 0.75
      b += fillBeam * 1.0

      const rimBeam = softbox(dRim, 30) * 16
      r += rimBeam * 1.0
      g += rimBeam * 0.95
      b += rimBeam * 0.88

      const i = (y * width + x) * 4
      data[i] = r
      data[i + 1] = g
      data[i + 2] = b
      data[i + 3] = 1
    }
  }

  return data
}

/**
 * @param {THREE.WebGLRenderer} renderer
 * @param {THREE.Scene} scene
 * @returns {{environment: THREE.Texture, dispose: () => void}}
 */
export function createStudioEnvironment(renderer, scene) {
  const width = 256
  const height = 128
  const texture = new THREE.DataTexture(
    buildStudioRadiance(width, height),
    width,
    height,
    THREE.RGBAFormat,
    THREE.FloatType,
  )
  texture.mapping = THREE.EquirectangularReflectionMapping
  texture.colorSpace = THREE.LinearSRGBColorSpace
  texture.needsUpdate = true

  const pmrem = new THREE.PMREMGenerator(renderer)
  pmrem.compileEquirectangularShader()
  const environment = pmrem.fromEquirectangular(texture).texture

  texture.dispose()
  pmrem.dispose()

  scene.environment = environment
  scene.environmentIntensity = 1.15

  return {
    environment,
    dispose() {
      environment.dispose()
      scene.environment = null
    },
  }
}

/**
 * Three-point rig aligned with the HDR softboxes.
 *
 * @param {THREE.Scene} scene
 * @returns {{lights: THREE.Light[], dispose: () => void}}
 */
export function addStudioLights(scene) {
  const lights = []

  const key = new THREE.DirectionalLight(LIGHT_RIG.key.color, LIGHT_RIG.key.intensity)
  key.position
    .copy(directionFromAngles(LIGHT_RIG.key.azimuth, LIGHT_RIG.key.elevation))
    .multiplyScalar(6)

  const fill = new THREE.DirectionalLight(LIGHT_RIG.fill.color, LIGHT_RIG.fill.intensity)
  fill.position
    .copy(directionFromAngles(LIGHT_RIG.fill.azimuth, LIGHT_RIG.fill.elevation))
    .multiplyScalar(5)

  const rim = new THREE.DirectionalLight(LIGHT_RIG.rim.color, LIGHT_RIG.rim.intensity)
  rim.position
    .copy(directionFromAngles(LIGHT_RIG.rim.azimuth, LIGHT_RIG.rim.elevation))
    .multiplyScalar(5)

  for (const light of [key, fill, rim]) {
    light.target.position.set(0, 0, 0.1)
    scene.add(light)
    scene.add(light.target)
    lights.push(light)
  }

  return {
    lights,
    dispose() {
      for (const light of lights) {
        light.dispose?.()
        scene.remove(light)
        scene.remove(light.target)
      }
    },
  }
}
