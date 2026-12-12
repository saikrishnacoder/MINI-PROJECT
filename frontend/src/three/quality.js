/**
 * Quality tiers for the hero. The scene is authored for one look; the tier only
 * decides how much of that look the device can pay for.
 */

/**
 * @param {object} [input]
 * @param {number} [input.dpr] devicePixelRatio
 * @param {number} [input.width] viewport width in CSS px
 * @param {number} [input.hardwareConcurrency]
 * @param {number} [input.deviceMemory] GB, not available in every browser
 * @param {boolean} [input.webgl2]
 * @param {boolean} [input.coarsePointer]
 * @param {boolean} [input.reducedMotion]
 * @returns {{tier: 'high'|'medium'|'low', dprCap: number, transmissionScale: number, dof: boolean, shadows: boolean, antialias: boolean, reducedMotion: boolean}}
 */
export function detectQuality(input = {}) {
  const {
    dpr = 1,
    width = 1024,
    hardwareConcurrency = 4,
    deviceMemory = 4,
    webgl2 = true,
    coarsePointer = false,
    reducedMotion = false,
  } = input

  const constrained = webgl2 === false || hardwareConcurrency <= 2 || deviceMemory <= 2
  const handheld = coarsePointer || width <= 820

  if (constrained) {
    return {
      tier: 'low',
      dprCap: 1,
      transmissionScale: 0.35,
      dof: false,
      shadows: false,
      antialias: false,
      reducedMotion,
    }
  }

  if (handheld) {
    return {
      tier: 'medium',
      dprCap: Math.min(1.75, Math.max(1, dpr)),
      transmissionScale: 0.5,
      dof: true,
      shadows: false,
      antialias: true,
      reducedMotion,
    }
  }

  return {
    tier: 'high',
    dprCap: Math.min(2, Math.max(1, dpr)),
    transmissionScale: 1,
    dof: true,
    shadows: true,
    antialias: true,
    reducedMotion,
  }
}

/**
 * A tier can be lowered at runtime; never raised, so one slow first second does
 * not make the look flicker between settings.
 *
 * @param {'high'|'medium'|'low'} tier
 * @returns {{tier: 'high'|'medium'|'low', dprCap: number, transmissionScale: number, dof: boolean, shadows: boolean}}
 */
export function degradeTier(tier) {
  if (tier === 'high') {
    return { tier: 'medium', dprCap: 1.5, transmissionScale: 0.5, dof: true, shadows: false }
  }
  return { tier: 'low', dprCap: 1, transmissionScale: 0.35, dof: false, shadows: false }
}
