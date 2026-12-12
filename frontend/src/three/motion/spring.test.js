import { criticalDamping, DampedSpring } from './spring.js'

describe('DampedSpring', () => {
  it('settles on the target and stays there', () => {
    const spring = new DampedSpring({ stiffness: 160, damping: criticalDamping(160) })
    for (let i = 0; i < 240; i += 1) spring.step(1, 1 / 60)

    expect(spring.value).toBeCloseTo(1, 3)
    expect(Math.abs(spring.velocity)).toBeLessThan(0.01)
  })

  it('does not overshoot when critically damped', () => {
    const spring = new DampedSpring({ stiffness: 120, damping: criticalDamping(120) })
    let peak = 0
    for (let i = 0; i < 300; i += 1) {
      spring.step(1, 1 / 60)
      peak = Math.max(peak, spring.value)
    }

    expect(peak).toBeLessThan(1.005)
  })

  it('breathes instead of snapping: less than 90% of the way in one frame', () => {
    const spring = new DampedSpring({ stiffness: 90, damping: criticalDamping(90) })
    spring.step(1, 1 / 60)

    expect(spring.value).toBeGreaterThan(0)
    expect(spring.value).toBeLessThan(0.9)
  })

  it('stays finite across a stalled frame', () => {
    const spring = new DampedSpring({ stiffness: 200, damping: 8, velocity: 30 })
    spring.step(1, 4)
    spring.step(0, 4)

    expect(Number.isFinite(spring.value)).toBe(true)
    expect(Number.isFinite(spring.velocity)).toBe(true)
    expect(Math.abs(spring.value)).toBeLessThan(1e3)
  })

  it('ignores a zero or negative frame', () => {
    const spring = new DampedSpring({ value: 0.4 })
    expect(spring.step(1, 0)).toBeCloseTo(0.4, 6)
    expect(spring.step(1, -0.2)).toBeCloseTo(0.4, 6)
  })
})
