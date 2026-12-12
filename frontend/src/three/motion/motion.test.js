import { clamp01, easeOutExpo } from './easing.js'
import { pointerParallax } from './pointerParallax.js'
import { crownResponse } from './crownFocus.js'

describe('easing', () => {
  it('pins both ends of ease-out-expo', () => {
    expect(easeOutExpo(0)).toBe(0)
    expect(easeOutExpo(1)).toBe(1)
    expect(easeOutExpo(-1)).toBe(0)
    expect(easeOutExpo(2)).toBe(1)
  })

  it('is front-loaded: most of the distance is covered early', () => {
    expect(easeOutExpo(0.5)).toBeGreaterThan(0.95)
    expect(easeOutExpo(0.25)).toBeGreaterThan(0.7)
    expect(easeOutExpo(0.25)).toBeLessThan(easeOutExpo(0.5))
  })

  it('clamps out-of-range input', () => {
    expect(clamp01(Number.NaN)).toBe(0)
    expect(clamp01(0.3)).toBe(0.3)
  })
})

describe('pointerParallax', () => {
  it('is still at the centre', () => {
    expect(pointerParallax({ x: 0, y: 0 })).toEqual({ x: 0, y: 0 })
    expect(pointerParallax(null)).toEqual({ x: 0, y: 0 })
  })

  it('moves the camera 2-3% of its distance at the edge of the viewport', () => {
    const edge = pointerParallax({ x: 1, y: -1 })

    expect(edge.x).toBeGreaterThanOrEqual(0.02)
    expect(edge.x).toBeLessThanOrEqual(0.03)
    expect(edge.y).toBeCloseTo(-edge.x, 10)
  })

  it('clamps pointer values measured outside the canvas', () => {
    const overshoot = pointerParallax({ x: 8, y: -8 })

    expect(overshoot.x).toBeLessThanOrEqual(0.03)
    expect(overshoot.y).toBeGreaterThanOrEqual(-0.03)
  })
})

describe('crownResponse', () => {
  it('is idle when the pointer is away from the crown', () => {
    const far = crownResponse(1.4)

    expect(far.proximity).toBe(0)
    expect(far.rotationRad).toBe(0)
    expect(far.focus).toBeGreaterThan(0)
    expect(far.focus).toBeLessThan(0.1)
  })

  it('racks focus and turns the crown at most two degrees', () => {
    const onCrown = crownResponse(0)

    expect(onCrown.proximity).toBe(1)
    expect((onCrown.rotationRad * 180) / Math.PI).toBeCloseTo(2, 6)
    expect(onCrown.focus).toBeCloseTo(0.42, 6)
  })

  it('increases monotonically as the pointer approaches', () => {
    const samples = [0.15, 0.12, 0.08, 0.04, 0].map((d) => crownResponse(d))

    for (let i = 1; i < samples.length; i += 1) {
      expect(samples[i].proximity).toBeGreaterThan(samples[i - 1].proximity)
      expect(samples[i].rotationRad).toBeLessThanOrEqual((2 * Math.PI) / 180 + Number.EPSILON)
    }
  })

  it('treats a missing distance as out of range', () => {
    expect(crownResponse(Number.NaN).proximity).toBe(0)
    expect(crownResponse(-5).proximity).toBe(1)
  })
})
