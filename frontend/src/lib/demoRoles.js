import { Compass, FileSearch, GitBranch, Stamp } from 'lucide-react'

export const demoRoles = [
  {
    id: 'founder',
    title: 'Founder',
    Icon: Compass,
    heading: 'Project summary',
    description: 'See what’s being built and which decisions need your attention.',
    sections: [
      ['founder-scope', 'Scope'],
      ['founder-decision', 'Decision'],
      ['founder-change', 'Changes'],
    ],
  },
  {
    id: 'analyst',
    title: 'Requirements Analyst',
    Icon: FileSearch,
    heading: 'Requirements review',
    description: 'Find unclear wording, missing checks, and overlapping requirements.',
    sections: [
      ['analyst-filters', 'Filters'],
      ['analyst-requirements', 'Requirements'],
    ],
  },
  {
    id: 'developer',
    title: 'IT / Developer',
    Icon: GitBranch,
    heading: 'Engineering workspace',
    description: 'Trace a change to the components and tests you work on.',
    sections: [
      ['dev-impact', 'Impact'],
      ['dev-items', 'Work items'],
      ['dev-trace', 'Trace links'],
    ],
  },
  {
    id: 'approver',
    title: 'Client / Approver',
    Icon: Stamp,
    heading: 'Change approval',
    description: 'Compare the proposed change and give the team your decision.',
    sections: [
      ['client-comparison', 'Comparison'],
      ['client-decision', 'Decision'],
    ],
  },
]

export const demoViews = [
  ...demoRoles,
  {
    id: 'all',
    title: 'Full demo',
    heading: 'Try a change.',
    sections: [
      ['requirements', 'Requirements'],
      ['baseline', 'Baseline'],
      ['impact', 'Change impact'],
    ],
  },
]
