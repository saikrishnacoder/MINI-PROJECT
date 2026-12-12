export const NODE_KINDS = {
  actor: 'Actor',
  ui: 'User interface',
  service: 'Service',
  module: 'Module',
  datastore: 'Datastore',
  external_system: 'External system',
}

const MAP_BOUND = 28

export function defaultNodePosition(index, count) {
  const columns = Math.max(1, Math.ceil(Math.sqrt(count)))
  const rows = Math.ceil(count / columns)
  return {
    x: ((index % columns) - (columns - 1) / 2) * 2.15,
    z: (Math.floor(index / columns) - (rows - 1) / 2) * 2.15,
  }
}

export function boundMapPosition({ x, z }) {
  const bound = (value) => Math.round(Math.min(MAP_BOUND, Math.max(-MAP_BOUND, value)) * 100) / 100
  return { x: bound(x), z: bound(z) }
}

export function normalizeMapPositions(positions) {
  return Object.fromEntries(
    Object.entries(positions ?? {})
      .filter(([, value]) => Number.isFinite(value?.x) && Number.isFinite(value?.z))
      .map(([id, value]) => [id, boundMapPosition(value)]),
  )
}

export function readMapPositions(key) {
  try {
    return normalizeMapPositions(JSON.parse(window.localStorage.getItem(key)))
  } catch {
    return {}
  }
}
