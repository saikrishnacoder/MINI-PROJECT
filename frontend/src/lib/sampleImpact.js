// @ts-check

/** @typedef {import('./sampleWorkflows.js').SampleLink} SampleLink */
/** @typedef {import('./sampleWorkflows.js').SampleNode} SampleNode */

/**
 * @param {SampleNode[]} nodes
 * @param {SampleLink[]} links
 * @param {string} origin
 */
export function traceSampleImpact(nodes, links, origin) {
  const known = new Set(nodes.map(({ id }) => id))
  /** @type {Map<string, number>} */
  const depth = new Map()
  /** @type {Map<string, string[]>} */
  const outgoing = new Map()
  for (const { from, to } of links) {
    if (!known.has(from) || !known.has(to)) continue
    const targets = outgoing.get(from) ?? []
    targets.push(to)
    outgoing.set(from, targets)
  }

  const queue = known.has(origin) ? [origin] : []
  if (queue.length) depth.set(origin, 0)
  for (let index = 0; index < queue.length; index++) {
    const current = queue[index]
    for (const target of outgoing.get(current) ?? []) {
      if (depth.has(target)) continue
      depth.set(target, (depth.get(current) ?? 0) + 1)
      queue.push(target)
    }
  }

  const affected = nodes.filter(({ id }) => depth.has(id))
  return {
    depth,
    components: affected.filter(({ kind }) => kind === 'component').length,
    tests: affected.filter(({ kind }) => kind === 'test').length,
  }
}

/**
 * @param {Array<Pick<SampleNode, 'id' | 'title' | 'detail'>>} requirements
 */
export async function fingerprintRequirements(requirements) {
  const canonical = [...requirements]
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map(({ id, title, detail }) => [id, title, detail])
  const data = new TextEncoder().encode(JSON.stringify(canonical))
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, '0')).join('')
}
