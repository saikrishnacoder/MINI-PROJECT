const STAGE_ORDER = [
  'prepare_scope',
  'review_requirements',
  'resolve_clarification',
  'review_audit',
  'seal_scope',
  'review_architecture',
  'draft_change',
  'analyze_change',
  'review_change',
  'share_change',
]

const STEPS = [
  {
    id: 'brief',
    label: 'Describe the project brief',
    detail: 'Capture the problem and the users it serves so requirements start grounded.',
    section: 'intake',
    action: 'Open intake',
    isDone: (project, stage) =>
      Boolean(project.description?.trim()) ||
      (project.trial_design?.workflow?.length ?? 0) > 0 ||
      stage >= 1,
  },
  {
    id: 'requirements',
    label: 'Write and review requirements',
    detail: 'Give each requirement a verifiable acceptance criterion and confirm the scope.',
    section: 'requirements',
    action: 'Open requirements',
    isDone: (project, stage) => stage >= 2,
  },
  {
    id: 'clarifications',
    label: 'Resolve open clarifications',
    detail: 'Answer blocking questions so the first scope can be sealed.',
    section: 'clarifications',
    action: 'Open clarifications',
    isDone: (project, stage) => stage >= 3,
  },
  {
    id: 'baseline',
    label: 'Seal the first baseline',
    detail: 'Approve the exact requirements that future changes will be checked against.',
    section: 'baselines',
    action: 'Open baselines',
    isDone: (project, stage) => stage >= 5,
  },
]

/**
 * @param {Record<string, any>} project
 */
export function stageIndex(project) {
  const index = STAGE_ORDER.indexOf(project?.next_action?.kind)
  return index === -1 ? 0 : index
}

/**
 * @param {Record<string, any>} project
 */
export function buildOnboarding(project) {
  const stage = stageIndex(project)
  const steps = STEPS.map(({ isDone, ...step }) => ({ ...step, done: isDone(project, stage) }))
  const completed = steps.filter((step) => step.done).length
  return { steps, completed, total: steps.length }
}
