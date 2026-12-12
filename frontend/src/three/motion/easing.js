/**
 * @param {number} value
 * @returns {number} value clamped to 0..1
 */
export function clamp01(value) {
  if (!Number.isFinite(value)) return 0
  return Math.min(1, Math.max(0, value))
}

/**
 * Ease-out-expo: the move starts at speed and spends most of its time arriving,
 * so the pull-back reads as weight settling rather than a linear dolly.
 *
 * @param {number} t 0..1
 * @returns {number} 0..1
 */
export function easeOutExpo(t) {
  const x = clamp01(t)
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)
}

/**
 * @param {number} t 0..1
 * @returns {number} 0..1
 */
export function smoothstep(t) {
  const x = clamp01(t)
  return x * x * (3 - 2 * x)
}

/**
 * @param {number} a
 * @param {number} b
 * @param {number} t
 * @returns {number}
 */
export function lerp(a, b, t) {
  return a + (b - a) * t
}

/**
 * @param {number[]} a
 * @param {number[]} b
 * @param {number} t
 * @returns {number[]}
 */
export function lerp3(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
}
