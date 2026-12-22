import { describeNextStep } from './nextAction.js'

const CLOSED_REQUIREMENT_STATUSES = ['approved', 'rejected', 'superseded']

/**
 * Builds a short, ordered list of recommendations from project state and any cached data.
 *
 * @param {Record<string, any>} project
 * @param {{ requirements?: any[], clarifications?: any[] }} [data]
 */
export function buildRecommendations(project, data = {}) {
  if (!project) return []
  const { requirements, clarifications } = data
  const items = []
  const projectPath = (section) => `/projects/${project.id}/${section}`
  const hasWorkflow = (project.trial_design?.workflow?.length ?? 0) > 0
  const next = describeNextStep(project, hasWorkflow)

  items.push({
    id: 'next-action',
    title: next.action,
    detail: next.description,
    action: 'Continue',
    to: projectPath(next.section),
  })

  const openClarifications = Array.isArray(clarifications)
    ? clarifications.filter((item) => item.status === 'open')
    : []
  const blocking = openClarifications.filter((item) => item.blocking).length
  if (blocking > 0) {
    items.push({
      id: 'blocking-clarifications',
      title: `Answer ${blocking} blocking clarification${blocking === 1 ? '' : 's'}`,
      detail: 'Blocking questions hold up scope approval until someone answers them.',
      action: 'Open clarifications',
      to: projectPath('clarifications'),
    })
  } else if (openClarifications.length > 0) {
    items.push({
      id: 'open-clarifications',
      title: `Review ${openClarifications.length} open clarification${openClarifications.length === 1 ? '' : 's'}`,
      detail: 'None are blocking, but answers keep the scope precise before sealing.',
      action: 'Open clarifications',
      to: projectPath('clarifications'),
    })
  }

  if (Array.isArray(requirements) && requirements.length > 0) {
    const awaiting = requirements.filter(
      (item) => !CLOSED_REQUIREMENT_STATUSES.includes(item.current_status),
    )
    const missingCheck = requirements.filter(
      (item) =>
        !CLOSED_REQUIREMENT_STATUSES.includes(item.current_status) &&
        !item.current_version?.acceptance_criterion,
    )
    if (awaiting.length > 0) {
      items.push({
        id: 'requirements-awaiting',
        title: `Confirm ${awaiting.length} requirement${awaiting.length === 1 ? '' : 's'}`,
        detail: 'Requirements still in draft or review need a decision before they can be sealed.',
        action: 'Open requirements',
        to: projectPath('requirements'),
      })
    } else if (missingCheck.length > 0) {
      items.push({
        id: 'requirements-checks',
        title: `Add acceptance checks to ${missingCheck.length} requirement${missingCheck.length === 1 ? '' : 's'}`,
        detail: 'A concrete check lets your team verify the requirement later.',
        action: 'Open requirements',
        to: projectPath('requirements'),
      })
    }
  }

  if (!project.description?.trim() && !hasWorkflow) {
    items.push({
      id: 'brief',
      title: 'Add the project brief',
      detail: 'A short brief helps draft your first requirements in plain language.',
      action: 'Open intake',
      to: projectPath('intake'),
    })
  }

  if (!project.deadline) {
    items.push({
      id: 'deadline',
      title: 'Set a delivery deadline',
      detail: 'Deadline is not set yet; add one to focus estimates and release planning.',
      action: 'Open overview',
      to: projectPath('overview'),
    })
  }

  if (project.ai_enabled === false && project.role === 'owner') {
    items.push({
      id: 'ai-assistance',
      title: 'Turn on AI assistance',
      detail: 'Suggestions can speed up requirement drafting and audit checks.',
      action: 'Open settings',
      to: projectPath('settings'),
    })
  }

  return items.slice(0, 4)
}
