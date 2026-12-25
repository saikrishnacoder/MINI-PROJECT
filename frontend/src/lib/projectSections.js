/**
 * Project routes and their navigation groups, in workflow order.
 *
 * @type {Array<{slug: string, group: string, ownerOnly?: boolean, label: string, title: string, description: string}>}
 */
export const PROJECT_SECTIONS = [
  {
    slug: 'overview',
    group: 'Workspace',
    label: 'Overview',
    title: 'Overview',
    description: 'The project brief and the draft design saved from the trial.',
  },
  {
    slug: 'insights',
    group: 'Workspace',
    label: 'Insights',
    title: 'Insights',
    description: 'Project health, notifications, activity and shareable reports.',
  },
  {
    slug: 'team',
    group: 'Workspace',
    label: 'Team',
    title: 'Project team',
    description: 'Invite teammates and choose their project roles.',
  },
  {
    slug: 'intake',
    group: 'Requirements',
    label: 'Intake',
    title: 'Intake',
    description: 'Raw requirements captured before the AI audit and human review.',
  },
  {
    slug: 'requirements',
    group: 'Requirements',
    label: 'Requirements',
    title: 'Requirements',
    description: 'Versioned requirements with provenance and validation status.',
  },
  {
    slug: 'clarifications',
    group: 'Requirements',
    label: 'Clarifications',
    title: 'Clarifications',
    description: 'Track open questions and record the answers that unblock scope.',
  },
  {
    slug: 'audit',
    group: 'Requirements',
    label: 'Audit',
    title: 'Audit',
    description: 'Requirement quality findings and missing NFR recommendations.',
  },
  {
    slug: 'ideas',
    group: 'Requirements',
    label: 'Project ideas',
    title: 'Project ideas',
    description: 'Generate follow-on ideas from the current requirements and clarifications.',
  },
  {
    slug: 'baselines',
    group: 'Requirements',
    label: 'Baselines',
    title: 'Baselines',
    description: 'Approved, append-only snapshots of the requirements set.',
  },
  {
    slug: 'architecture',
    group: 'Delivery',
    label: 'Architecture',
    title: 'Architecture',
    description: 'Components and the technical structure of the system.',
  },
  {
    slug: 'prototype',
    group: 'Delivery',
    label: 'Prototype',
    title: 'Prototype',
    description: 'Editable screen flows linked to approved requirements.',
  },
  {
    slug: 'work-plan',
    group: 'Delivery',
    label: 'Work plan',
    title: 'Work plan',
    description: 'Assign work and trace tasks to approved requirements and prototype screens.',
  },
  {
    slug: 'trace-links',
    group: 'Delivery',
    label: 'Trace links',
    title: 'Trace links',
    description: 'Links between requirements, components and tests.',
  },
  {
    slug: 'tests',
    group: 'Delivery',
    label: 'Tests',
    title: 'Tests',
    description: 'Test cases traced back to the requirements they verify.',
  },
  {
    slug: 'releases',
    group: 'Delivery',
    label: 'Releases',
    title: 'Releases',
    description: 'Signed release records with frozen scope and verification evidence.',
  },
  {
    slug: 'changes',
    group: 'Changes',
    label: 'Change requests',
    title: 'Change requests',
    description: 'Requested changes to an approved baseline.',
  },
  {
    slug: 'impact',
    group: 'Changes',
    label: 'Impact analysis',
    title: 'Impact analysis',
    description: 'Requirements, components and estimates affected by a change.',
  },
  {
    slug: 'estimates',
    group: 'Changes',
    label: 'Estimates',
    title: 'Estimates',
    description: 'Effort, cost and schedule ranges for a sealed baseline.',
  },
  {
    slug: 'settings',
    group: 'Administration',
    ownerOnly: true,
    label: 'Settings',
    title: 'Settings',
    description: 'Manage AI assistance for this project.',
  },
]

export function visibleSections(role) {
  return PROJECT_SECTIONS.filter((section) => !section.ownerOnly || role === 'owner')
}

// The hosting rule is checked against this expression in the route contract tests.
const sectionNames = [...PROJECT_SECTIONS.map(({ slug }) => slug), 'ai-suggestions'].join('|')
export const projectRoutePattern = new RegExp(`^/projects/[A-Za-z0-9-]+(/(${sectionNames}))?/?$`)

export function projectSection(pathname) {
  if (!projectRoutePattern.test(pathname)) return undefined
  const slug = pathname.split('/')[3]
  return PROJECT_SECTIONS.find((section) => section.slug === slug)
}
