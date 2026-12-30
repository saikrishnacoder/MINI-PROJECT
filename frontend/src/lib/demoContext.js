const storageKey = 'tenor.demo-context.v1'
const statuses = new Set(['', 'Approved', 'Draft'])
const priorities = new Set(['', 'High', 'Medium'])
const findings = new Set(['', 'vague', 'criteria', 'duplicate'])
const decisions = new Set(['approved', 'returned'])

export function emptyDemoContext() {
  return {
    decision: null,
    shortened: false,
    comment: '',
    analyst: { status: '', priority: '', finding: '', query: '' },
    developer: { mine: false },
  }
}

function safeOption(value, options) {
  return typeof value === 'string' && options.has(value) ? value : ''
}

function safeText(value, limit) {
  return typeof value === 'string' ? value.slice(0, limit) : ''
}

export function readDemoContext() {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(storageKey) ?? 'null')
    if (!saved || typeof saved !== 'object') return emptyDemoContext()

    const decision = decisions.has(saved.decision?.status)
      ? {
          status: saved.decision.status,
          comment: safeText(saved.decision.comment, 5000),
        }
      : null

    return {
      decision,
      shortened: saved.shortened === true,
      comment: safeText(saved.comment, 5000),
      analyst: {
        status: safeOption(saved.analyst?.status, statuses),
        priority: safeOption(saved.analyst?.priority, priorities),
        finding: safeOption(saved.analyst?.finding, findings),
        query: safeText(saved.analyst?.query, 200),
      },
      developer: { mine: saved.developer?.mine === true },
    }
  } catch {
    return emptyDemoContext()
  }
}

export function saveDemoContext(context) {
  try {
    window.sessionStorage.setItem(storageKey, JSON.stringify(context))
  } catch {
    // The current session can still use this in-memory context.
  }
}
