/**
 * Pointer parallax for the hero camera.
 *
 * The camera only ever drifts a small fraction of its distance toward the
 * pointer (2-3%), which reads as attention rather than a floating product shot.
 */

export const PARALLAX_STRENGTH = 0.025

/**
 * @param {{x?: number, y?: number} | null | undefined} pointer normalised -1..1, y down
 * @param {number} [strength] fraction of the camera distance, 0.02-0.03
 * @returns {{x: number, y: number}} offsets as a fraction of camera distance
 */
export function pointerParallax(pointer, strength = PARALLAX_STRENGTH) {
  const rawX = Number.isFinite(pointer?.x) ? pointer.x : 0
  const rawY = Number.isFinite(pointer?.y) ? pointer.y : 0
  const x = Math.min(1, Math.max(-1, rawX)) * strength
  const y = Math.min(1, Math.max(-1, rawY)) * strength

  return { x, y }
}
