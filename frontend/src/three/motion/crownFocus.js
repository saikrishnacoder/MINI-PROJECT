/**
 * Crown response: how close the pointer is to the crown decides a small focus
 * pull and a capped crown rotation. Pure maths so the feel can be unit tested
 * without a WebGL context.
 */

import { clamp01, smoothstep } from './easing.js'

export const CROWN = {
  /** NDC radius around the projected crown that counts as "near". */
  radius: 0.16,
  /** Degrees the crown turns at full proximity. */
  maxRotationDeg: 2,
  /** Share of the rack focus applied at full proximity. */
  maxFocusShift: 0.42,
  /** Idle rack-focus share kept while not hovering, so focus never snaps. */
  idleFocus: 0.08,
}

/**
 * @param {number} distance pointer distance to the projected crown, in NDC units
 * @param {object} [options]
 * @param {number} [options.radius]
 * @param {number} [options.maxRotationDeg]
 * @param {number} [options.maxFocusShift]
 * @param {number} [options.idleFocus]
 * @returns {{proximity: number, rotationRad: number, focus: number}}
 */
export function crownResponse(distance, options = {}) {
  const {
    radius = CROWN.radius,
    maxRotationDeg = CROWN.maxRotationDeg,
    maxFocusShift = CROWN.maxFocusShift,
    idleFocus = CROWN.idleFocus,
  } = options

  const safeDistance = Number.isFinite(distance) ? Math.max(0, distance) : radius
  const proximity = smoothstep(clamp01(1 - safeDistance / radius))
  const rotationRad = (maxRotationDeg * Math.PI * proximity) / 180
  const focus = idleFocus + (maxFocusShift - idleFocus) * proximity
  const clampedFocus = Math.min(maxFocusShift, Math.max(0, focus))

  return { proximity, rotationRad, focus: clampedFocus }
}
