import { describeNextStep } from './nextAction.js'
import { PROJECT_SECTIONS } from './projectSections.js'

const CLOSED_REQUIREMENT_STATUSES = ['approved', 'rejected', 'superseded']

const sectionLabel = (slug) =>
  PROJECT_SECTIONS.find((section) => section.slug === slug)?.label ?? slug

const projectLink = (project, section) => `/projects/${project.id}/${section}`

function normalize(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function plural(count, singular, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`
}

function nextAnswer(project) {
  const hasWorkflow = (project.trial_design?.workflow?.length ?? 0) > 0
  const { action, description, section } = describeNextStep(project, hasWorkflow)
  return {
    text: `Your next action is “${action}”. ${description}`,
    sources: [
      { label: 'Overview', to: projectLink(project, 'overview') },
      { label: sectionLabel(section), to: projectLink(project, section) },
    ],
  }
}

function clarificationsAnswer(project, clarifications) {
  const link = { label: 'Clarifications', to: projectLink(project, 'clarifications') }
  if (clarifications.length === 0) {
    return {
      text: 'No clarifications have been recorded for this project yet.',
      sources: [link],
    }
  }
  const open = clarifications.filter((item) => item.status === 'open')
  if (open.length === 0) {
    return {
      text: `All ${plural(clarifications.length, 'clarification')} are closed. Nothing is waiting for an answer.`,
      sources: [link],
    }
  }
  const blocking = open.filter((item) => item.blocking)
  const heading =
    blocking.length > 0
      ? `${blocking.length} of ${plural(open.length, 'open clarification')} ${blocking.length === 1 ? 'is' : 'are'} blocking scope approval.`
      : `${plural(open.length, 'clarification')} ${open.length === 1 ? 'is' : 'are'} open, none blocking.`
  const lines = open
    .slice(0, 5)
    .map((item) => `• ${item.blocking ? 'Blocking: ' : ''}${item.question}`)
  const rest =
    open.length > 5 ? `\n…and ${plural(open.length - 5, 'more open clarification')}.` : ''
  return { text: `${heading}\n${lines.join('\n')}${rest}`, sources: [link] }
}

function testsAnswer(project, architecture) {
  const testsLink = { label: 'Tests', to: projectLink(project, 'tests') }
  const architectureLink = { label: 'Architecture', to: projectLink(project, 'architecture') }
  if (!architecture) {
    return {
      text: 'No sealed architecture revision is saved yet, so there are no planned tests to review. Save an architecture revision against a sealed baseline first.',
      sources: [architectureLink, testsLink],
    }
  }
  const tests = architecture.tests ?? []
  if (tests.length === 0) {
    return {
      text: 'The latest architecture revision has no planned tests yet.',
      sources: [testsLink],
    }
  }
  const lines = tests
    .slice(0, 6)
    .map(
      (test) =>
        `• ${test.name}${test.expected_result ? ` — expects: ${test.expected_result}` : ''}`,
    )
  const rest = tests.length > 6 ? `\n…and ${plural(tests.length - 6, 'more test')}.` : ''
  return {
    text: `The latest architecture revision plans ${plural(tests.length, 'test')}:\n${lines.join('\n')}${rest}`,
    sources: [testsLink, architectureLink],
  }
}

function architectureAnswer(project, architecture, question) {
  const link = { label: 'Architecture', to: projectLink(project, 'architecture') }
  if (!architecture) {
    return {
      text: 'No sealed architecture revision is saved yet, so there are no components or dependencies to inspect. Save an architecture revision to get started.',
      sources: [link],
    }
  }
  const nodes = architecture.nodes ?? []
  if (nodes.length === 0) {
    return { text: 'The latest architecture revision has no components yet.', sources: [link] }
  }
  const connections = architecture.connections ?? []
  const lowered = normalize(question)
  const matched = nodes.find((node) => lowered.includes(normalize(node.name)))
  if (matched) {
    const byId = new Map(nodes.map((node) => [node.id, node]))
    const describeConnection = (connection, otherId) => {
      const other = byId.get(otherId)?.name ?? 'Unknown component'
      return connection.label ? `${other} (${connection.label})` : other
    }
    const outgoing = connections
      .filter((connection) => connection.source_id === matched.id)
      .map((connection) => describeConnection(connection, connection.target_id))
    const incoming = connections
      .filter((connection) => connection.target_id === matched.id)
      .map((connection) => describeConnection(connection, connection.source_id))
    const requirementIds = new Set(matched.requirement_version_ids ?? [])
    const relatedTests = (architecture.tests ?? []).filter((test) =>
      (test.requirement_version_ids ?? []).some((id) => requirementIds.has(id)),
    )
    const kind = matched.kind.replace('_', ' ')
    const parts = [
      `${matched.name} is a ${kind} component.${matched.responsibility ? ` ${matched.responsibility}` : ''}`,
      outgoing.length ? `Depends on: ${outgoing.join(', ')}.` : 'It has no outgoing dependencies.',
      incoming.length ? `Used by: ${incoming.join(', ')}.` : 'Nothing links into it yet.',
      relatedTests.length
        ? `Planned tests: ${relatedTests.map((test) => test.name).join(', ')}.`
        : 'No planned tests are linked to its requirements.',
    ]
    return {
      text: parts.join(' '),
      sources: [link, { label: 'Tests', to: projectLink(project, 'tests') }],
    }
  }
  const kindCounts = new Map()
  for (const node of nodes) {
    const kind = node.kind.replace('_', ' ')
    kindCounts.set(kind, (kindCounts.get(kind) ?? 0) + 1)
  }
  const kinds = [...kindCounts.entries()].map(([kind, count]) => plural(count, kind)).join(', ')
  return {
    text: `The latest architecture revision has ${plural(nodes.length, 'component')} (${kinds}), ${plural(connections.length, 'connection')} and ${plural((architecture.tests ?? []).length, 'planned test')}. Mention a component name to see its dependencies and linked tests.`,
    sources: [link],
  }
}

function requirementsAnswer(project, requirements) {
  const link = { label: 'Requirements', to: projectLink(project, 'requirements') }
  if (requirements.length === 0) {
    return {
      text: 'No requirements are saved yet. Start with one requirement and a check your team can verify.',
      sources: [link],
    }
  }
  const byStatus = new Map()
  for (const requirement of requirements) {
    const status = requirement.current_status ?? 'unknown'
    byStatus.set(status, (byStatus.get(status) ?? 0) + 1)
  }
  const statusSummary = [...byStatus.entries()]
    .map(([status, count]) => `${count} ${status}`)
    .join(', ')
  const awaiting = requirements.filter(
    (requirement) => !CLOSED_REQUIREMENT_STATUSES.includes(requirement.current_status),
  )
  const lines = awaiting
    .slice(0, 5)
    .map(
      (requirement) =>
        `• ${requirement.key}: ${requirement.current_version?.text ?? 'No text recorded'}`,
    )
  const rest =
    awaiting.length > 5 ? `\n…and ${plural(awaiting.length - 5, 'more requirement')}.` : ''
  const awaitingText =
    awaiting.length > 0
      ? `\nStill open:\n${lines.join('\n')}${rest}`
      : '\nEvery requirement has been approved, rejected or superseded.'
  return {
    text: `${plural(requirements.length, 'requirement')} in scope (${statusSummary}).${awaitingText}`,
    sources: [link],
  }
}

function summaryAnswer(project, { requirements, clarifications, architecture }) {
  const hasWorkflow = (project.trial_design?.workflow?.length ?? 0) > 0
  const next = describeNextStep(project, hasWorkflow)
  const openClarifications = clarifications.filter((item) => item.status === 'open')
  const facts = []
  if (requirements.length > 0) facts.push(plural(requirements.length, 'requirement'))
  if (clarifications.length > 0) {
    facts.push(`${plural(openClarifications.length, 'open clarification')}`)
  }
  if (architecture) {
    facts.push(plural(architecture.nodes?.length ?? 0, 'component'))
    facts.push(plural(architecture.tests?.length ?? 0, 'planned test'))
  }
  const summary = facts.length > 0 ? `Saved so far: ${facts.join(', ')}. ` : ''
  return {
    text: `${summary}Your next action is “${next.action}”. ${next.description}`,
    sources: [
      { label: 'Overview', to: projectLink(project, 'overview') },
      { label: sectionLabel(next.section), to: projectLink(project, next.section) },
    ],
  }
}

export function suggestQuestions(project, data = {}) {
  const clarifications = Array.isArray(data.clarifications) ? data.clarifications : []
  const blocking = clarifications.filter((item) => item.status === 'open' && item.blocking).length
  const questions = ['What should I do next?']
  questions.push(
    blocking > 0 ? 'Which clarifications are blocking?' : 'Do any clarifications need answers?',
  )
  questions.push(
    data.architecture?.nodes?.length
      ? 'Summarize the architecture and planned tests'
      : 'Which requirements still need review?',
  )
  return questions
}

/**
 * Answers a question from saved project data only, returning the text and source links.
 *
 * @param {string} question
 * @param {{ project: Record<string, any>, requirements?: any[], clarifications?: any[], architecture?: any }} context
 */
export function answerQuestion(question, context) {
  const { project, requirements, clarifications, architecture } = context
  const reqs = Array.isArray(requirements) ? requirements : []
  const clar = Array.isArray(clarifications) ? clarifications : []
  const text = normalize(question)

  if (/\b(next|should i do|what now|first step|proceed|start)\b/.test(text)) {
    return nextAnswer(project)
  }
  if (/\b(clarif\w*|questions?|blocking|unanswered)\b/.test(text)) {
    return clarificationsAnswer(project, clar)
  }
  if (
    /\b(architecture|components?|depend\w*|impact|affected|downstream|upstream|links?)\b/.test(text)
  ) {
    return architectureAnswer(project, architecture, question)
  }
  if (/\b(tests?|testing|verify|verification|coverage)\b/.test(text)) {
    return testsAnswer(project, architecture)
  }
  if (/\b(requirements?|scope|status|review|pending|acceptance)\b/.test(text)) {
    return requirementsAnswer(project, reqs)
  }
  return summaryAnswer(project, { requirements: reqs, clarifications: clar, architecture })
}
