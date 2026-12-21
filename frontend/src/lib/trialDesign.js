const actionKinds = [
  {
    kind: 'approval',
    verbs: /\b(approv\w*|reject\w*|review\w*|moderat\w*)\b/i,
    component: 'Review queue',
    record: 'Review decision',
    suggested_action: 'Review an item and record a decision',
    rule: 'Record who reviewed the item and the decision they made.',
  },
  {
    kind: 'booking',
    verbs: /\b(book\w*|reserv\w*|schedul\w*)\b/i,
    component: 'Availability and scheduling',
    record: 'Reservation',
    suggested_action: 'Choose a slot and confirm a reservation',
    rule: 'Recheck availability before confirming a slot.',
  },
  {
    kind: 'payment',
    verbs: /\b(pay\w*|charg\w*|refund\w*)\b/i,
    component: 'Payment status',
    record: 'Payment reference',
    suggested_action: 'Record the outcome of a payment',
    rule: 'Record the provider result and link it to the request before updating its status.',
  },
  {
    kind: 'lookup',
    verbs: /\b(search\w*|find\w*|track\w*|browse\w*|view\w*)\b/i,
    component: 'Search and status lookup',
    record: 'Search or status result',
    suggested_action: 'Look up a record and see its status',
    rule: 'Return matching records the current user has access to.',
  },
  {
    kind: 'notification',
    verbs: /\b(notif\w*|remind\w*|email\w*|receiv\w*)\b/i,
    component: 'Notifications',
    record: 'Delivery status',
    suggested_action: 'Check the outcome of a notification',
    rule: 'Record whether delivery succeeds and let an operator review failed attempts.',
  },
  {
    kind: 'request',
    verbs: /\b(submit\w*|report\w*|post\w*|upload\w*|apply|request\w*)\b/i,
    component: 'Request intake',
    record: 'Submitted request',
    suggested_action: 'Enter the details and submit a request',
    rule: 'Validate required details and return a reference after saving the request.',
  },
]

const general = {
  kind: 'task',
  component: 'Workflow state',
  record: 'Task record',
  rule: 'Define what the user enters, what the system saves, and what counts as completion.',
}

const requirement =
  /^(?:only\s+)?(.{1,90}?)\s+(?:must|shall|should|can|will|needs? to|wants? to|is able to|are able to)\s+(.+)$/i
const imperative =
  /^(?:let|allow|enable)\s+(.{1,90}?)\s+(?:to\s+)?((?:book|reserve|submit|approve|reject|review|report|track|search|browse|pay|receive|manage|find|create|upload)\b.+)$/i
const directAction =
  /^(.{1,90}?)\s+((?:book|reserve|submit|approve|reject|review|report|track|search|browse|pay|receive|manage|find|create|upload)s?\b.+)$/i
const describedGoal = /^(?:i|we)\s+(?:want|need)\s+(.{1,90}?)\s+to\s+(.+)$/i

function compact(value, maximum = 400) {
  const clean = value.replace(/\s+/g, ' ').trim()
  return clean.length > maximum ? `${clean.slice(0, maximum - 1).trimEnd()}…` : clean
}

function extractSteps(brief) {
  const candidates = []
  for (const item of brief.split(
    /\n+|(?<=[.!?;])\s+|\s*→\s*|,?\s+and\s+(?=[\w -]{1,70}\s+(?:can|must|should|shall|needs? to)\s+)/iu,
  )) {
    const source = compact(item.replace(/^\s*(?:[-*•]|\d+[.)])\s+/u, ''))
    const statement = source.replace(/^(?:i|we)\b.{0,120}\b(?:where|so that)\s+/iu, '')
    const match =
      statement.match(describedGoal) ??
      statement.match(requirement) ??
      statement.match(imperative) ??
      statement.match(directAction)
    if (match && !/^(?:i|we|it|the app|the system|the product)$/i.test(match[1])) {
      candidates.push({ actor: match[1], action: match[2], source })
    }
  }
  return candidates
}

function chooseKind(action) {
  // Pick the first action in the statement when it names more than one capability.
  let chosen = general
  let earliest = Infinity
  for (const entry of actionKinds) {
    const match = action.match(entry.verbs)
    if (match && match.index < earliest) {
      chosen = entry
      earliest = match.index
    }
  }
  return chosen
}

export function designTrial({ title, brief, trial = undefined }) {
  /** @type {Array<{actor: string, action: string, source: string, category?: ReturnType<typeof chooseKind>}>} */
  const candidates = extractSteps(brief)
  const users = compact(trial?.users ?? '', 180)
  const firstTask = compact(trial?.task ?? '')
  if (firstTask) {
    candidates.unshift({
      actor: users || candidates[0]?.actor || 'Project user',
      action: firstTask,
      source: firstTask,
    })
  }
  if (candidates.length === 0) {
    const source = compact(`${title}. ${brief}`)
    const suggested = chooseKind(source)
    if (suggested.suggested_action) {
      candidates.push({
        actor: users || 'Project user',
        action: suggested.suggested_action,
        source,
        category: suggested,
      })
    }
  }

  const seen = new Set()
  const workflow = []
  for (const { actor, action, source, category } of candidates) {
    const clearAction = action
      .replace(/^be able to\s+/iu, '')
      .replace(/[.!?;]+$/u, '')
      .trim()
    const signature = `${actor}\n${clearAction}`.toLowerCase()
    if (!clearAction || seen.has(signature)) continue
    seen.add(signature)
    const { kind, component, record, rule } = category ?? chooseKind(clearAction)
    workflow.push({
      actor: compact(actor, 180),
      action: clearAction,
      source,
      kind,
      component,
      record,
      rule,
    })
    if (workflow.length === 6) break
  }

  return {
    version: 1,
    goal: compact(firstTask || workflow[0]?.source || brief),
    users: [...new Set([users, ...workflow.map(({ actor }) => actor)].filter(Boolean))],
    success_check: compact(trial?.outcome ?? '') || null,
    workflow,
  }
}
