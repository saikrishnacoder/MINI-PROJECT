import { startupIdeas } from './startupIdeas.js'

export const requirementTreeLimits = {
  groups: 8,
  requirements: 30,
  groupName: 120,
  text: 4000,
  acceptanceCriterion: 4000,
}

function createId() {
  return globalThis.crypto?.randomUUID?.() ?? `tree-${Math.random().toString(36).slice(2)}`
}

function newRequirement(text = '') {
  return {
    id: createId(),
    text,
    type: 'functional',
    acceptanceCriterion: '',
  }
}

const requirementTypes = ['functional', 'non_functional', 'constraint']

export function requirementTreeForDraft(draft) {
  if (Array.isArray(draft?.requirementTree)) {
    return draft.requirementTree.slice(0, requirementTreeLimits.groups).map((group) => ({
      id: typeof group?.id === 'string' ? group.id : createId(),
      title:
        typeof group?.title === 'string'
          ? group.title.slice(0, requirementTreeLimits.groupName)
          : '',
      requirements: Array.isArray(group?.requirements)
        ? group.requirements.slice(0, requirementTreeLimits.requirements).map((requirement) => ({
            ...newRequirement(),
            ...requirement,
            id: typeof requirement?.id === 'string' ? requirement.id : createId(),
            text:
              typeof requirement?.text === 'string'
                ? requirement.text.slice(0, requirementTreeLimits.text)
                : '',
            type: requirementTypes.includes(requirement?.type) ? requirement.type : 'functional',
            acceptanceCriterion:
              typeof requirement?.acceptanceCriterion === 'string'
                ? requirement.acceptanceCriterion.slice(
                    0,
                    requirementTreeLimits.acceptanceCriterion,
                  )
                : '',
          }))
        : [],
    }))
  }

  const idea = startupIdeas.find(({ slug }) => slug === draft?.ideaSlug)
  const workflow = Array.isArray(idea?.workflow) ? idea.workflow : []
  return [
    {
      id: createId(),
      title: 'Core workflow',
      requirements: (workflow.length > 0 ? workflow : ['']).map((text) => newRequirement(text)),
    },
  ]
}

export function validateRequirementTree(groups) {
  if (groups.length === 0)
    return 'Add a group and at least one requirement before creating the project.'
  if (groups.length > requirementTreeLimits.groups)
    return `Use no more than ${requirementTreeLimits.groups} groups.`

  const totalRequirements = groups.reduce((total, group) => total + group.requirements.length, 0)
  if (totalRequirements > requirementTreeLimits.requirements)
    return `Use no more than ${requirementTreeLimits.requirements} requirements.`

  for (const [groupIndex, group] of groups.entries()) {
    if (!group.title.trim()) return `Name group ${groupIndex + 1}, or remove it.`
    if (group.title.length > requirementTreeLimits.groupName)
      return `Keep group ${groupIndex + 1} under ${requirementTreeLimits.groupName} characters.`
    if (group.requirements.length === 0)
      return `Add a requirement to group ${groupIndex + 1}, or remove the empty group.`

    for (const [requirementIndex, requirement] of group.requirements.entries()) {
      if (!requirement.text.trim())
        return `Write requirement ${requirementIndex + 1} in group ${groupIndex + 1}, or remove it.`
      if (requirement.text.length > requirementTreeLimits.text)
        return `Keep each requirement under ${requirementTreeLimits.text} characters.`
      if (requirement.acceptanceCriterion.length > requirementTreeLimits.acceptanceCriterion)
        return `Keep each acceptance check under ${requirementTreeLimits.acceptanceCriterion} characters.`
    }
  }

  return ''
}

export function initialRequirementPayload(groups) {
  return groups.flatMap((group) =>
    group.requirements.map((requirement) => ({
      text: requirement.text.trim(),
      type: requirement.type,
      priority: 'medium',
      provenance: 'human',
      source: `Manual requirement tree · ${group.title.trim()}`.slice(0, 200),
      ...(requirement.acceptanceCriterion.trim()
        ? { acceptance_criterion: requirement.acceptanceCriterion.trim() }
        : {}),
    })),
  )
}
