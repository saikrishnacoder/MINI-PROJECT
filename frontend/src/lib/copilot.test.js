import { describe, expect, it } from 'vitest'

import { answerQuestion, suggestQuestions } from './copilot.js'
import { buildOnboarding } from './onboarding.js'
import { buildRecommendations } from './recommendations.js'

const project = {
  id: 'p1',
  title: 'Atlas migration',
  role: 'owner',
  description: 'Move billing to the new provider.',
  ai_enabled: true,
  deadline: '2026-06-30',
  trial_design: null,
  next_action: { kind: 'prepare_scope' },
}

const architecture = {
  nodes: [
    {
      id: 'n-gateway',
      name: 'Gateway',
      kind: 'service',
      responsibility: 'Routes billing traffic.',
      requirement_version_ids: ['v1'],
    },
    {
      id: 'n-db',
      name: 'Billing DB',
      kind: 'datastore',
      responsibility: '',
      requirement_version_ids: [],
    },
  ],
  connections: [{ source_id: 'n-gateway', target_id: 'n-db', label: 'queries' }],
  tests: [
    {
      id: 't1',
      name: 'Gateway routing test',
      expected_result: 'returns 200',
      requirement_version_ids: ['v1'],
    },
  ],
}

const requirements = [
  {
    id: 'r1',
    key: 'REQ-001',
    current_status: 'approved',
    current_version: { text: 'Users can pay by card', acceptance_criterion: 'Receipt shown' },
  },
  {
    id: 'r2',
    key: 'REQ-002',
    current_status: 'draft',
    current_version: { text: 'Refunds can be issued', acceptance_criterion: '' },
  },
]

const clarifications = [
  { id: 'c1', question: 'Which provider handles refunds?', status: 'open', blocking: true },
  { id: 'c2', question: 'What is the receipt format?', status: 'open', blocking: false },
  { id: 'c3', question: 'Old question', status: 'resolved', blocking: false },
]

describe('answerQuestion', () => {
  it('points to the role-aware next action with source links', () => {
    const answer = answerQuestion('What should I do next?', { project })
    expect(answer.text).toContain('Write your first requirement')
    expect(answer.sources).toEqual([
      { label: 'Overview', to: '/projects/p1/overview' },
      { label: 'Requirements', to: '/projects/p1/requirements' },
    ])
  })

  it('lists open clarifications and calls out blocking ones', () => {
    const answer = answerQuestion('Which clarifications are blocking?', {
      project,
      clarifications,
    })
    expect(answer.text).toContain('1 of 2 open clarifications is blocking scope approval.')
    expect(answer.text).toContain('Blocking: Which provider handles refunds?')
    expect(answer.text).not.toContain('Old question')
    expect(answer.sources[0].to).toBe('/projects/p1/clarifications')
  })

  it('explains a named component, its dependencies and linked tests', () => {
    const answer = answerQuestion('How does Gateway depend on other components?', {
      project,
      architecture,
    })
    expect(answer.text).toContain('Gateway is a service component.')
    expect(answer.text).toContain('Depends on: Billing DB (queries).')
    expect(answer.text).toContain('Planned tests: Gateway routing test.')
  })

  it('summarizes planned tests and open requirements', () => {
    const testsAnswer = answerQuestion('Which tests are planned?', { project, architecture })
    expect(testsAnswer.text).toContain('Gateway routing test — expects: returns 200')
    const requirementsAnswer = answerQuestion('Which requirements still need review?', {
      project,
      requirements,
    })
    expect(requirementsAnswer.text).toContain('2 requirements in scope (1 approved, 1 draft).')
    expect(requirementsAnswer.text).toContain('REQ-002: Refunds can be issued')
    expect(requirementsAnswer.text).not.toContain('REQ-001')
  })

  it('handles missing data and suggests context-aware questions', () => {
    const empty = answerQuestion('Summarize the architecture', { project, architecture: null })
    expect(empty.text).toContain('No sealed architecture revision is saved yet')
    expect(suggestQuestions(project, { clarifications, architecture: null })).toEqual([
      'What should I do next?',
      'Which clarifications are blocking?',
      'Which requirements still need review?',
    ])
  })
})

describe('buildOnboarding', () => {
  it('advances steps with the project stage', () => {
    expect(buildOnboarding(project).completed).toBe(1)
    const fresh = buildOnboarding({ ...project, description: '' })
    expect(fresh.completed).toBe(0)
    expect(fresh.total).toBe(4)
    const resolving = buildOnboarding({
      ...project,
      next_action: { kind: 'resolve_clarification' },
    })
    expect(resolving.steps.map((step) => step.done)).toEqual([true, true, false, false])
    const sealed = buildOnboarding({ ...project, next_action: { kind: 'seal_scope' } })
    expect(sealed.completed).toBe(3)
    const architected = buildOnboarding({
      ...project,
      next_action: { kind: 'review_architecture' },
    })
    expect(architected.completed).toBe(4)
  })
})

describe('buildRecommendations', () => {
  it('combines next action, cached project data and hygiene gaps', () => {
    const items = buildRecommendations(
      { ...project, deadline: null, next_action: { kind: 'review_requirements' } },
      { requirements, clarifications },
    )
    expect(items.map((item) => item.id)).toEqual([
      'next-action',
      'blocking-clarifications',
      'requirements-awaiting',
      'deadline',
    ])
    expect(items[0]).toMatchObject({
      title: 'Review requirements',
      to: '/projects/p1/requirements',
    })
    expect(items[1].to).toBe('/projects/p1/clarifications')
  })

  it('keeps only the next action when everything is in place', () => {
    const items = buildRecommendations(project, { requirements: [], clarifications: [] })
    expect(items).toHaveLength(1)
    expect(items[0].id).toBe('next-action')
  })
})
