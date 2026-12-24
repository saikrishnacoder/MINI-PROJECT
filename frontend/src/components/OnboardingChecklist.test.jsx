import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import OnboardingChecklist from './OnboardingChecklist.jsx'
import RecommendationsPanel from './RecommendationsPanel.jsx'
import { trackEvent } from '../lib/analytics.js'

vi.mock('../lib/analytics.js', () => ({ trackEvent: vi.fn() }))

const project = {
  id: 'p1',
  title: 'Atlas migration',
  role: 'owner',
  description: '',
  deadline: null,
  ai_enabled: true,
  trial_design: null,
  next_action: { kind: 'prepare_scope' },
}

beforeEach(() => {
  window.localStorage.clear()
  vi.clearAllMocks()
})

describe('OnboardingChecklist', () => {
  it('shows progress, links the next incomplete step and persists dismissal', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <OnboardingChecklist project={project} />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Getting started' })).toBeInTheDocument()
    expect(screen.getByText('0 of 4 complete')).toBeInTheDocument()
    const progress = screen.getByRole('progressbar', { name: 'Getting started progress' })
    expect(progress).toHaveAttribute('value', '0')
    expect(progress).toHaveAttribute('max', '4')
    expect(screen.getByRole('link', { name: 'Open intake' })).toHaveAttribute(
      'href',
      '/projects/p1/intake',
    )
    expect(trackEvent).toHaveBeenCalledWith('onboarding_checklist_viewed')

    await user.click(screen.getByRole('button', { name: 'Hide checklist' }))
    expect(screen.queryByRole('heading', { name: 'Getting started' })).not.toBeInTheDocument()
    expect(window.localStorage.getItem('tenor.onboarding.dismissed.p1')).toBe('1')
    expect(trackEvent).toHaveBeenCalledWith('onboarding_checklist_dismissed')
  })

  it('walks through the onboarding steps and records anonymous milestones', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <OnboardingChecklist project={project} />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'Take the quick tour' }))
    const tour = screen.getByRole('group', { name: 'Guided project walkthrough' })
    expect(within(tour).getByText('Step 1 of 4')).toBeInTheDocument()
    expect(within(tour).getByRole('button', { name: 'Previous' })).toBeDisabled()
    expect(trackEvent).toHaveBeenCalledWith('onboarding_tour_started')

    await user.click(within(tour).getByRole('button', { name: 'Next' }))
    expect(within(tour).getByText('Step 2 of 4')).toBeInTheDocument()
    expect(
      within(tour).getByRole('heading', { name: 'Write and review requirements' }),
    ).toBeInTheDocument()
    expect(within(tour).getByRole('link', { name: 'Open requirements' })).toHaveAttribute(
      'href',
      '/projects/p1/requirements',
    )

    await user.click(within(tour).getByRole('button', { name: 'Previous' }))
    await user.click(within(tour).getByRole('link', { name: 'Open intake' }))
    expect(trackEvent).toHaveBeenCalledWith('onboarding_step_opened')

    await user.click(within(tour).getByRole('button', { name: 'Next' }))
    await user.click(within(tour).getByRole('button', { name: 'Next' }))
    await user.click(within(tour).getByRole('button', { name: 'Next' }))
    await user.click(within(tour).getByRole('button', { name: 'Finish tour' }))
    expect(
      screen.queryByRole('group', { name: 'Guided project walkthrough' }),
    ).not.toBeInTheDocument()
    expect(trackEvent).toHaveBeenCalledWith('onboarding_tour_completed')
  })

  it('hides itself when every step is complete', () => {
    render(
      <MemoryRouter>
        <OnboardingChecklist
          project={{
            ...project,
            description: 'Brief',
            next_action: { kind: 'review_architecture' },
          }}
        />
      </MemoryRouter>,
    )
    expect(screen.queryByRole('heading', { name: 'Getting started' })).not.toBeInTheDocument()
  })
})

describe('RecommendationsPanel', () => {
  it('combines the next action with cached clarifications and gaps', () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(
      ['clarifications', 'p1', null],
      [{ id: 'c1', question: 'Which provider?', status: 'open', blocking: true }],
    )
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <RecommendationsPanel
            project={{ ...project, next_action: { kind: 'review_requirements' } }}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(screen.getByRole('heading', { name: 'Recommendations' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Review requirements' })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Answer 1 blocking clarification' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Set a delivery deadline' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Open clarifications/ })).toHaveAttribute(
      'href',
      '/projects/p1/clarifications',
    )
  })
})
