import * as THREE from 'three'

/**
 * Canvas-drawn maps. Everything the hero shows is generated here, so there is
 * no image download to stall the first frame and no flat grey material.
 */

/**
 * @param {number} size
 * @param {CanvasRenderingContext2D} ctx
 * @returns {number} deterministic pseudo-random 0..1
 */
function seeded(index) {
  const x = Math.sin(index * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

/**
 * Sunray-brushed dial: radial gradient with fine polished streaks and a printed
 * minute track, so the dial reads as machined under the crystal.
 *
 * @param {THREE.WebGLRenderer} [renderer]
 * @returns {THREE.CanvasTexture}
 */
export function createSunrayDialTexture(renderer) {
  const size = 1024
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const centre = size / 2

  const gradient = ctx.createRadialGradient(
    centre,
    centre * 0.92,
    size * 0.04,
    centre,
    centre,
    centre,
  )
  gradient.addColorStop(0, '#3d5f8f')
  gradient.addColorStop(0.55, '#22375a')
  gradient.addColorStop(1, '#0a1220')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)

  ctx.save()
  ctx.translate(centre, centre)
  ctx.globalCompositeOperation = 'screen'

  // 1,080 brushed rays, each a hairline of varying warmth.
  for (let i = 0; i < 1080; i += 1) {
    const angle = (i / 1080) * Math.PI * 2 + seeded(i) * 0.004
    const spread = seeded(i + 7) * 0.9 + 0.1
    const alpha = 0.012 + seeded(i + 17) * 0.035
    ctx.strokeStyle = `rgba(${170 + Math.round(spread * 40)}, ${196 + Math.round(spread * 30)}, 232, ${alpha})`
    ctx.lineWidth = 0.8 + seeded(i + 29) * 1.2
    ctx.beginPath()
    ctx.moveTo(Math.cos(angle) * size * 0.055, Math.sin(angle) * size * 0.055)
    ctx.lineTo(Math.cos(angle) * centre * 0.98, Math.sin(angle) * centre * 0.98)
    ctx.stroke()
  }
  ctx.restore()

  // Printed minute track: 60 ticks, every fifth one stronger.
  ctx.save()
  ctx.translate(centre, centre)
  for (let i = 0; i < 60; i += 1) {
    const angle = (i / 60) * Math.PI * 2
    const long = i % 5 === 0
    const inner = centre * (long ? 0.89 : 0.925)
    const outer = centre * 0.955
    ctx.strokeStyle = long ? 'rgba(226, 214, 190, 0.62)' : 'rgba(226, 214, 190, 0.32)'
    ctx.lineWidth = long ? 5 : 2.5
    ctx.beginPath()
    ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner)
    ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer)
    ctx.stroke()
  }
  ctx.restore()

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = renderer?.capabilities?.getMaxAnisotropy?.() ?? 4
  return texture
}

/**
 * Bench backdrop: warm pool of light falling off into black.
 *
 * @param {THREE.WebGLRenderer} [renderer]
 * @returns {THREE.CanvasTexture}
 */
export function createBackdropTexture(renderer) {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const centre = size / 2

  const gradient = ctx.createRadialGradient(
    centre,
    centre * 0.86,
    size * 0.02,
    centre,
    centre,
    centre,
  )
  gradient.addColorStop(0, '#2b2118')
  gradient.addColorStop(0.16, '#171310')
  gradient.addColorStop(0.42, '#090808')
  gradient.addColorStop(1, '#040404')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = renderer?.capabilities?.getMaxAnisotropy?.() ?? 4
  return texture
}

/**
 * Alpha-only contact shadow so the case sits on the bench instead of floating.
 *
 * @returns {THREE.CanvasTexture}
 */
export function createContactShadowTexture() {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const centre = size / 2

  const gradient = ctx.createRadialGradient(centre, centre, size * 0.04, centre, centre, centre)
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0.95)')
  gradient.addColorStop(0.55, 'rgba(0, 0, 0, 0.5)')
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}
