/**
 * The project sections listed in the left navigation, in workflow order.
 *
 * @type {Array<{slug: string, label: string, title: string, description: string}>}
 */
export const PROJECT_SECTIONS = [
  {
    slug: 'overview',
    label: 'Overview',
    title: 'Overview',
    description: 'The project brief and the draft design saved from the trial.',
  },
  {
    slug: 'intake',
    label: 'Intake',
    title: 'Intake',
    description: 'Raw requirements captured before the AI audit and human review.',
  },
  {
    slug: 'team',
    label: 'Team',
    title: 'Project team',
    description: 'Invite teammates and choose their project roles.',
  },
  {
    slug: 'requirements',
    label: 'Requirements',
    title: 'Requirements',
    description: 'Versioned requirements with provenance and validation status.',
  },
  {
    slug: 'clarifications',
    label: 'Clarifications',
    title: 'Clarifications',
    description: 'Track open questions and record the answers that unblock scope.',
  },
  {
    slug: 'audit',
    label: 'Audit',
    title: 'Audit',
    description: 'Requirement quality findings and missing NFR recommendations.',
  },
  {
    slug: 'ideas',
    label: 'Project ideas',
    title: 'Project ideas',
    description: 'Generate follow-on ideas from the current requirements and clarifications.',
  },
  {
    slug: 'baselines',
    label: 'Baselines',
    title: 'Baselines',
    description: 'Approved, append-only snapshots of the requirements set.',
  },
  {
    slug: 'architecture',
    label: 'Architecture',
    title: 'Architecture',
    description: 'Components and the technical structure of the system.',
  },
  {
    slug: 'prototype',
    label: 'Prototype',
    title: 'Prototype',
    description: 'Editable screen flows linked to approved requirements.',
  },
  {
    slug: 'work-plan',
    label: 'Work plan',
    title: 'Work plan',
    description: 'Assign work and trace tasks to approved requirements and prototype screens.',
  },
  {
    slug: 'releases',
    label: 'Releases',
    title: 'Releases',
    description: 'Signed release records with frozen scope and verification evidence.',
  },
  {
    slug: 'trace-links',
    label: 'Trace links',
    title: 'Trace links',
    description: 'Links between requirements, components and tests.',
  },
  {
    slug: 'tests',
    label: 'Tests',
    title: 'Tests',
    description: 'Test cases traced back to the requirements they verify.',
  },
  {
    slug: 'changes',
    label: 'Change requests',
    title: 'Change requests',
    description: 'Requested changes to an approved baseline.',
  },
  {
    slug: 'impact',
    label: 'Impact analysis',
    title: 'Impact analysis',
    description: 'Requirements, components and estimates affected by a change.',
  },
  {
    slug: 'estimates',
    label: 'Estimates',
    title: 'Estimates',
    description: 'Effort, cost and schedule ranges for a sealed baseline.',
  },
  {
    slug: 'ai-suggestions',
    label: 'AI suggestions',
    title: 'AI suggestions',
    description: 'AI output awaiting a human decision. Nothing here is a source of truth.',
  },
  {
    slug: 'settings',
    label: 'Settings',
    title: 'Settings',
    description: 'Project details, members and AI assistance.',
  },
]
