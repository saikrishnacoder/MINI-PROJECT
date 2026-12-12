import { createProgressTracker, HERO_STAGES } from './progress.js'
import { degradeTier, detectQuality } from '../quality.js'

describe('progress tracker', () => {
  it('starts at zero and only reaches 100 when every stage has finished', () => {
    const tracker = createProgressTracker(HERO_STAGES)

    expect(tracker.snapshot().percent).toBe(0)

    for (const stage of HERO_STAGES.slice(0, -1)) tracker.complete(stage.id)

    expect(tracker.snapshot().percent).toBeGreaterThan(80)
    expect(tracker.snapshot().percent).toBeLessThan(100)
    expect(tracker.snapshot().done).toBe(false)

    tracker.complete('first-frame')

    expect(tracker.snapshot().percent).toBe(100)
    expect(tracker.snapshot().done).toBe(true)
  })

  it('never moves backwards or past 100', () => {
    const tracker = createProgressTracker(HERO_STAGES)
    const seen = [tracker.snapshot().percent]

    for (const stage of HERO_STAGES) {
      tracker.complete(stage.id)
      seen.push(tracker.snapshot().percent)
      tracker.complete(stage.id)
      seen.push(tracker.snapshot().percent)
    }

    for (let i = 1; i < seen.length; i += 1) {
      expect(seen[i]).toBeGreaterThanOrEqual(seen[i - 1])
      expect(seen[i]).toBeLessThanOrEqual(100)
    }
  })

  it('ignores unknown stages and notifies subscribers once per completion', () => {
    const tracker = createProgressTracker(HERO_STAGES)
    const listener = vi.fn()
    const unsubscribe = tracker.subscribe(listener)

    tracker.complete('not-a-stage')
    tracker.complete('geometry')
    tracker.complete('geometry')
    unsubscribe()

    expect(listener).toHaveBeenCalledTimes(1)
    expect(tracker.snapshot().completed).toEqual(['geometry'])
  })
})

describe('quality tiers', () => {
  it('caps a desktop device pixel ratio at 2', () => {
    const q = detectQuality({ dpr: 3, width: 1440, hardwareConcurrency: 8, deviceMemory: 8 })

    expect(q.tier).toBe('high')
    expect(q.dprCap).toBe(2)
    expect(q.transmissionScale).toBe(1)
  })

  it('trades fidelity for frame rate on a phone', () => {
    const q = detectQuality({ dpr: 3, width: 390, coarsePointer: true })

    expect(q.tier).toBe('medium')
    expect(q.dprCap).toBeLessThanOrEqual(1.75)
    expect(q.transmissionScale).toBeLessThan(1)
  })

  it('drops post-processing and shadows on a constrained device', () => {
    const q = detectQuality({ hardwareConcurrency: 2, deviceMemory: 2 })

    expect(q.tier).toBe('low')
    expect(q.dof).toBe(false)
    expect(q.shadows).toBe(false)
    expect(q.antialias).toBe(false)
  })

  it('degrades one way only', () => {
    expect(degradeTier('high').tier).toBe('medium')
    expect(degradeTier('medium').tier).toBe('low')
    expect(degradeTier('low').tier).toBe('low')
  })
})
