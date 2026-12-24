import { describe, expect, it } from 'vitest'

import {
  initialRequirementPayload,
  requirementTreeForDraft,
  validateRequirementTree,
} from './requirementTree.js'
import { startupIdeas } from './startupIdeas.js'

describe('requirement tree', () => {
  it('prefills editable leaves from an existing idea workflow and retains its branch', () => {
    const idea = startupIdeas.find(({ slug }) => slug === 'food-rescue')
    const groups = requirementTreeForDraft({ ideaSlug: idea.slug })

    expect(groups[0].requirements.map(({ text }) => text)).toEqual(idea.workflow)
    expect(initialRequirementPayload(groups).map(({ source, provenance }) => [source, provenance])).toEqual(
      idea.workflow.map(() => ['Manual requirement tree · Core workflow', 'human']),
    )
  })

  it('rejects empty groups and requirements before project creation', () => {
    expect(validateRequirementTree([])).toMatch(/Add a group/)
    expect(
      validateRequirementTree([
        {
          title: 'Core workflow',
          requirements: [{ text: '  ', acceptanceCriterion: '' }],
        },
      ]),
    ).toMatch(/Write requirement 1/)
  })
})
