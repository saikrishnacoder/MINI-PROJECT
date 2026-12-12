/**
 * Damped harmonic oscillator stepped with semi-implicit Euler.
 *
 * The hero uses this instead of a sine so every idle movement carries momentum:
 * it accelerates, overshoots at most by a hair when under-damped, and settles.
 */

const MAX_STEP = 1 / 240
const MAX_FRAME = 1 / 20

/**
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

export class DampedSpring {
  /**
   * @param {object} [options]
   * @param {number} [options.stiffness]
   * @param {number} [options.damping]
   * @param {number} [options.mass]
   * @param {number} [options.value]
   * @param {number} [options.velocity]
   */
  constructor({ stiffness = 140, damping = 19, mass = 1, value = 0, velocity = 0 } = {}) {
    this.stiffness = stiffness
    this.damping = damping
    this.mass = mass
    this.value = value
    this.velocity = velocity
  }

  /**
   * Advance the spring toward `target`. Large frames are split into fixed
   * substeps so a stalled tab cannot fling the watch across the screen.
   *
   * @param {number} target
   * @param {number} dt seconds
   * @returns {number} the new value
   */
  step(target, dt) {
    const frame = clamp(Number.isFinite(dt) ? dt : 0, 0, MAX_FRAME)
    if (frame === 0) return this.value

    const steps = Math.max(1, Math.ceil(frame / MAX_STEP))
    const h = frame / steps

    for (let i = 0; i < steps; i += 1) {
      const displacement = this.value - target
      const force = -this.stiffness * displacement - this.damping * this.velocity
      this.velocity += (force / this.mass) * h
      this.value += this.velocity * h
    }

    return this.value
  }

  /**
   * @param {number} value
   * @param {number} [velocity]
   */
  reset(value = 0, velocity = 0) {
    this.value = value
    this.velocity = velocity
  }
}

/**
 * Critical damping for the given spring, so callers can name their feel:
 * critically damped settles without overshoot, lower values breathe.
 *
 * @param {number} stiffness
 * @param {number} [mass]
 * @returns {number}
 */
export function criticalDamping(stiffness, mass = 1) {
  return 2 * Math.sqrt(stiffness * mass)
}
