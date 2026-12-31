import { normalizeMapPositions, readMapPositions } from './architecture.js'
import { sampleRequirements } from './sampleRequirements.js'

const mapKey = 'tenor.trial.architecture.v1'
export const guestLayoutKey = 'tenor.trial.architecture.layout.v1'

export function loadGuestMap() {
  const positions = readMapPositions(guestLayoutKey)
  try {
    const saved = JSON.parse(window.localStorage.getItem(mapKey))
    if (
      Array.isArray(saved?.nodes) &&
      saved.nodes.length &&
      Array.isArray(saved.connections) &&
      Array.isArray(saved.tests)
    ) {
      const { layout, ...model } = saved
      return { model, positions: layout ? normalizeMapPositions(layout) : positions, saved: true }
    }
  } catch {
    // Keep the sample available when browser storage is restricted.
  }
  return {
    model: {
      schema_version: 1,
      nodes: sampleRequirements.map(({ id, component, title }) => ({
        id,
        name: component,
        kind: 'service',
        responsibility: title,
        requirement_version_ids: [id],
      })),
      connections: [
        { source_id: 'REQ-002', target_id: 'REQ-003', label: 'Schedule pickup reminder' },
      ],
      tests: [],
    },
    positions,
    saved: false,
  }
}

export function saveGuestMap(model, positions = loadGuestMap().positions) {
  // A single write keeps a homepage save's topology and layout together.
  window.localStorage.setItem(mapKey, JSON.stringify({ ...model, layout: positions }))
}

export function saveGuestPositions(positions) {
  saveGuestMap(loadGuestMap().model, positions)
}
