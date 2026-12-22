const tau = 2 * Math.PI

function hexTint(hex) {
  return [
    parseInt(hex.slice(1, 3), 16) / 255,
    parseInt(hex.slice(3, 5), 16) / 255,
    parseInt(hex.slice(5, 7), 16) / 255,
  ]
}

function edgePoint(edge, t, jitter) {
  const sx = edge.source.x
  const sy = edge.source.y
  const ex = edge.target.x
  const ey = edge.target.y
  const bend = Math.max(42, (ex - sx) * 0.46)
  const cx1 = sx + bend
  const cx2 = ex - bend
  const inv = 1 - t
  const a = inv * inv * inv
  const b = 3 * inv * inv * t
  const c = 3 * inv * t * t
  const d = t * t * t
  return {
    x: a * sx + b * cx1 + c * cx2 + d * ex + jitter.x,
    y: a * sy + b * sy + c * ey + d * ey + jitter.y,
    z: jitter.z,
  }
}

export function dependencyField(graph) {
  let seed = 1907
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const nodeParticles = 86
  const edgeParticles = 58
  const count = graph.nodes.length * nodeParticles + graph.edges.length * edgeParticles
  const position = new Float32Array(count * 3)
  const tint = new Float32Array(count * 3)
  const meta = new Float32Array(count * 3)
  let i = 0

  function push(point, color, group, glow, phase) {
    position[i] = point.x
    position[i + 1] = point.y
    position[i + 2] = point.z
    tint[i] = color[0]
    tint[i + 1] = color[1]
    tint[i + 2] = color[2]
    meta[i] = group
    meta[i + 1] = glow
    meta[i + 2] = phase
    i += 3
  }

  for (const node of graph.nodes) {
    const color = hexTint(node.color)
    for (let p = 0; p < nodeParticles; p++) {
      const shell = p < 30 ? 3.6 + random() * 5.2 : 11 + random() * 22
      const theta = random() * tau
      const phi = Math.acos(2 * random() - 1)
      push(
        {
          x: node.x + shell * Math.sin(phi) * Math.cos(theta),
          y: node.y + shell * Math.sin(phi) * Math.sin(theta),
          z: shell * Math.cos(phi),
        },
        color,
        node.group,
        p < 30 ? 2.5 : 0.8 + random() * 1.1,
        random(),
      )
    }
  }

  for (const edge of graph.edges) {
    const color = hexTint('#e0b65d')
    for (let p = 0; p < edgeParticles; p++) {
      const t = (p + random()) / edgeParticles
      const spread = 3.4 + 6 * Math.sin(Math.PI * t)
      const point = edgePoint(edge, t, {
        x: (random() - 0.5) * spread,
        y: (random() - 0.5) * spread,
        z: (random() - 0.5) * 28,
      })
      push(point, color, 3, 0.35 + random() * 0.55, t)
    }
  }

  return { position, tint, meta, count }
}
