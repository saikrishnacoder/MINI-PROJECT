/**
 * Opening camera choreography: hold in macro on the gold meridian, then pull
 * back over 2.5 s with ease-out-expo to the full case.
 */

import { clamp01, easeOutExpo, lerp3 } from '../motion/easing.js'

export const INTRO = {
  /** Seconds the shot holds in macro before the pull-back starts. */
  hold: 0.55,
  /** Seconds the pull-back itself takes. */
  duration: 2.5,
}

/**
 * @typedef {{position: number[], target: number[]}} Pose
 */

/**
 * @param {object} options
 * @param {Pose} options.from macro pose
 * @param {Pose} options.to full-case pose
 * @param {number} [options.hold]
 * @param {number} [options.duration]
 * @returns {(elapsed: number) => {position: number[], target: number[], progress: number, settled: boolean}}
 */
export function createChoreography({ from, to, hold = INTRO.hold, duration = INTRO.duration }) {
  return function sample(elapsed) {
    const raw = (Math.max(0, elapsed) - hold) / duration
    const progress = clamp01(raw)
    const eased = easeOutExpo(progress)

    return {
      position: lerp3(from.position, to.position, eased),
      target: lerp3(from.target, to.target, eased),
      progress,
      settled: progress >= 1,
    }
  }
}

/**
 * Distance between two poses, used to sanity-check that the move is a pull-back.
 *
 * @param {Pose} a
 * @param {Pose} b
 * @returns {number}
 */
export function poseDistance(a, b) {
  return Math.hypot(
    a.position[0] - b.position[0],
    a.position[1] - b.position[1],
    a.position[2] - b.position[2],
  )
}
