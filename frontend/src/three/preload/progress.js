/**
 * Real load progress for the hero. Stages are completed by the scene builder as
 * each piece of work actually finishes, so the preloader percentage is a fact
 * rather than a timer.
 */

/**
 * @param {{id: string, weight: number}[]} stages
 */
export function createProgressTracker(stages) {
  const weights = new Map(stages.map((stage) => [stage.id, stage.weight]))
  const total = stages.reduce((sum, stage) => sum + stage.weight, 0)
  const done = new Set()
  const listeners = new Set()

  function notify() {
    for (const listener of listeners) listener(snapshot())
  }

  function ratio() {
    if (total <= 0) return 1
    let sum = 0
    for (const id of done) sum += weights.get(id) ?? 0
    return Math.min(1, sum / total)
  }

  function snapshot() {
    const value = ratio()
    return {
      ratio: value,
      percent: Math.round(value * 100),
      done: done.size === stages.length,
      completed: [...done],
    }
  }

  return {
    /**
     * @param {string} id
     */
    complete(id) {
      if (!weights.has(id) || done.has(id)) return
      done.add(id)
      notify()
    },
    /**
     * @param {() => void} listener
     * @returns {() => void} unsubscribe
     */
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    snapshot,
  }
}

export const HERO_STAGES = [
  { id: 'environment', weight: 2 },
  { id: 'geometry', weight: 3 },
  { id: 'materials', weight: 2 },
  { id: 'shaders', weight: 2 },
  { id: 'first-frame', weight: 1 },
]
