// Use the same seed and camera framing for the still and the WebGL scene.
const tau = 2 * Math.PI
const angle = -0.32
const cos = Math.cos(angle)
const sin = Math.sin(angle)

function path(t) {
  const x = Math.sin(t) + 2 * Math.sin(2 * t)
  const y = 2 * Math.cos(2 * t) - Math.cos(t) - 0.36
  return [(x * cos - y * sin) * 97, (y * cos + x * sin) * 89, -90 * Math.sin(3 * t)]
}

export function traceField(compact = false) {
  let seed = 731
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  // Sample the whole path at each quality level, including its outer dust.
  const strands = compact ? 36 : 72
  const steps = compact ? 416 : 624
  // Slightly wider points keep the ribbon legible at lower sampling densities.
  const pointScale = compact ? 1.75 : 1.2
  const position = new Float32Array(strands * steps * 3)
  const style = new Float32Array(position.length)
  const orbit = new Float32Array(position.length)
  const sample = Array.from({ length: steps }, (_, index) => {
    const t = (index / steps) * tau
    const [x, y, z] = path(t)
    const [dx, dy] = path(t + 0.0001)
    const a = Math.atan2(dy - y, dx - x)
    return { t, x, y, z, nx: Math.sin(a), ny: -Math.cos(a) }
  })
  let i = 0
  for (let s = 0; s < strands; s++) {
    const u = s / strands
    const dust = u >= 0.8
    const phase = u * tau
    const weight = 0.25 + random() ** 3 * 1.1
    for (const { t, x, y, z, nx, ny } of sample) {
      const twist = phase + 2 * t + 0.55 * Math.sin(3 * t)
      const width = 53 + 15 * Math.sin(3 * t + 0.6)
      const scatter = dust ? 3 + random() ** 3 * 95 : 0.9 + random() ** 4 * 3.4
      const depth = z + width * Math.sin(twist)
      const offset = width * Math.cos(twist) * (0.83 + 0.19 * Math.cos(3 * phase + 2 * t))
      position[i] = x + nx * offset + (random() - 0.5) * scatter * 2
      position[i + 1] = y + ny * offset + (random() - 0.5) * scatter * 2
      position[i + 2] = depth
      // Strand direction and phase let the vertex shader twist the ribbon in place.
      orbit[i] = nx
      orbit[i + 1] = ny
      orbit[i + 2] = twist
      style[i] = t
      style[i + 1] =
        (dust ? random() ** 3 * 1.4 : weight) * (0.3 + 0.7 * random()) * (0.65 + depth * 0.0035)
      style[i + 2] = pointScale * (dust ? 0.85 + random() ** 4 * 1.9 : 1.15 + random() * 0.7)
      i += 3
    }
  }
  return { position, style, orbit }
}
