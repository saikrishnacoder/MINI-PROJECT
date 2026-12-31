export const viewRoles = {
  overview: { name: 'Overview', description: 'See the full workflow.' },
  founder: {
    name: 'Founder',
    title: 'Founder',
    heading: 'Project summary',
    description: "I'm shaping the idea and need clarity on decisions.",
  },
  analyst: {
    name: 'Analyst',
    title: 'Requirements Analyst',
    heading: 'Requirements review',
    description: 'I need to refine requirements and spot ambiguity.',
  },
  developer: {
    name: 'Developer',
    title: 'IT / Developer',
    heading: 'Engineering workspace',
    description: 'I want to see what code and tests are affected.',
  },
  approver: {
    name: 'Approver',
    title: 'Client / Approver',
    heading: 'Change approval',
    description: 'I just need to review and sign off on changes.',
  },
}

export const demoRoles = Object.keys(viewRoles).filter((id) => id !== 'overview')

export function roleDemoPath(role) {
  return role === 'overview' ? '/demo' : `/demo/${role}`
}
