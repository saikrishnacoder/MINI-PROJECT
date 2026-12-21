export const originLabel = { rule: 'Rule', ai: 'AI' }
export const severityVariant = {
  low: 'draft',
  medium: 'suggested',
  high: 'suspect',
  critical: 'danger',
}

export function readable(value) {
  return value.replaceAll('_', ' ').replace(/^./, (initial) => initial.toUpperCase())
}
