export const dependencyKinds = [
  { id: 'requirement', label: 'Requirement', group: 0, color: '#ffb347' },
  { id: 'component', label: 'Component', group: 1, color: '#ffd58a' },
  { id: 'test', label: 'Test', group: 2, color: '#cfe2ff' },
]

const columnX = { requirement: -280, component: -20, test: 235 }
const rowY = { requirement: [108, 22, -76], component: [108, 22, -76], test: [22, -76] }
const shortLabels = {
  hold: 'Hold · 30→15 min',
  join: 'Join waitlist',
  offer: 'Offer a slot',
  portal: 'Booking portal',
  waitlist: 'Waitlist service',
  store: 'Offer store',
  expiry: 'Expiry test',
  single: 'Single confirm',
}

function screenPoint({ x, y }) {
  return { x: x + 400, y: 320 - y }
}

export function buildDependencyGraph(workflow) {
  const seen = {}
  const nodes = workflow.nodes.map((node) => {
    const index = seen[node.kind] ?? 0
    seen[node.kind] = index + 1
    const kind = dependencyKinds.find((item) => item.id === node.kind)
    const point = { x: columnX[node.kind], y: rowY[node.kind][index] }
    const screen = screenPoint(point)
    return {
      ...node,
      ...point,
      group: kind.group,
      color: kind.color,
      shortLabel: shortLabels[node.id] ?? node.title,
      left: `${(screen.x / 800) * 100}%`,
      top: `${(screen.y / 640) * 100}%`,
    }
  })
  const byId = Object.fromEntries(nodes.map((node) => [node.id, node]))
  const edges = workflow.links.flatMap(({ from, to }) => {
    const source = byId[from]
    const target = byId[to]
    if (!source || !target) return []
    const start = screenPoint(source)
    const end = screenPoint(target)
    const bend = Math.max(42, (end.x - start.x) * 0.46)
    return [
      {
        id: `${from}-${to}`,
        from,
        to,
        source,
        target,
        d: `M ${start.x} ${start.y} C ${start.x + bend} ${start.y}, ${end.x - bend} ${end.y}, ${end.x} ${end.y}`,
      },
    ]
  })
  return { nodes, edges }
}
