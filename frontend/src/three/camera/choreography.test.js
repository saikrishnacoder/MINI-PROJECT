import { createChoreography, INTRO } from './choreography.js'

const MACRO = { position: [0, 0.86, 0.55], target: [0, 0.8, 0.18] }
const FULL = { position: [0.55, 0.5, 4], target: [0, 0, 0.05] }

describe('camera choreography', () => {
  const sample = createChoreography({ from: MACRO, to: FULL })

  it('starts exactly on the macro meridian pose and holds it', () => {
    expect(sample(0).position).toEqual(MACRO.position)
    expect(sample(INTRO.hold - 0.01).position[2]).toBeCloseTo(MACRO.position[2], 6)
  })

  it('completes the pull-back 2.5 s after the hold', () => {
    const end = sample(INTRO.hold + INTRO.duration)

    expect(end.position[2]).toBeCloseTo(FULL.position[2], 6)
    expect(end.target[0]).toBeCloseTo(FULL.target[0], 6)
    expect(end.settled).toBe(true)
    expect(end.progress).toBe(1)
  })

  it('is still travelling just before the end, so it cannot look like a jump cut', () => {
    const almost = sample(INTRO.hold + INTRO.duration - 0.05)

    expect(almost.progress).toBeLessThan(1)
    expect(almost.progress).toBeGreaterThan(0.97)
  })

  it('pulls back monotonically with a front-loaded curve', () => {
    const distances = []
    for (let t = 0; t <= 3.2; t += 0.1) distances.push(Math.abs(sample(t).position[2]))

    for (let i = 1; i < distances.length; i += 1) {
      expect(distances[i]).toBeGreaterThanOrEqual(distances[i - 1] - 1e-9)
    }

    const halfway = sample(INTRO.hold + INTRO.duration / 2)
    const ninetyPercent = MACRO.position[2] + (FULL.position[2] - MACRO.position[2]) * 0.9

    expect(halfway.progress).toBeCloseTo(0.5, 6)
    expect(halfway.position[2]).toBeGreaterThan(ninetyPercent)
  })

  it('measures the shot as a real dolly, not a nudge', () => {
    const start = sample(0).position
    const end = sample(INTRO.hold + INTRO.duration).position
    expect(Math.hypot(...end.map((coordinate, axis) => coordinate - start[axis]))).toBeGreaterThan(
      3,
    )
  })
})
