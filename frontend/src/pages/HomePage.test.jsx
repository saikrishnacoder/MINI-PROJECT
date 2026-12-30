import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'

import HomePage from './HomePage.jsx'

describe('HomePage', () => {
  it('compares both sides of the expiry cutoff and resets checks when the rule changes', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )
    const slider = screen.getByRole('slider', { name: 'Time since the offer' })
    expect(slider).toHaveAttribute('aria-valuetext', expect.stringContaining('14:59'))
    fireEvent.change(slider, { target: { value: '900' } })
    expect(slider).toHaveAttribute('aria-valuetext', expect.stringContaining('15:00'))
    expect(screen.getByText(/proposed rule releases the slot/)).toBeVisible()
    await user.click(screen.getByRole('button', { name: /14:59/ }))
    expect(screen.getByText(/Both rules still hold/)).toBeVisible()
    const check = () =>
      within(screen.getByRole('group', { name: 'Affected tests' })).getByRole('button', {
        name: 'Release expired offer',
      })
    await user.click(check())
    expect(check()).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Proposed' }))
    expect(check()).toHaveAttribute('aria-pressed', 'false')
  })

  it('previews and restores the waitlist hold with the traced components and tests', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    const preview = within(screen.getByRole('region', { name: 'Change the waitlist hold' }))
    const map = within(screen.getByRole('region', { name: 'Sample architecture map' }))
    const approved = preview.getByRole('radio', { name: '30 minutes Approved' })
    const proposed = preview.getByRole('radio', { name: '15 minutes Proposed' })
    expect(approved).toBeChecked()
    expect(map.getByText('Choose 15 minutes to see the impact.')).toBeVisible()
    expect(map.queryByText('0 components, 0 tests')).not.toBeInTheDocument()
    expect(preview.getByText(/customers have 30 minutes/i)).toBeVisible()

    await user.click(proposed)
    expect(proposed).toBeChecked()
    expect(map.getByText('3 components, 2 tests')).toBeVisible()
    expect(preview.getByText(/customers have 15 minutes/i)).toBeVisible()
    expect(preview.getByText('Booking portal · Waitlist service · Offer store')).toBeVisible()
    expect(preview.getByText('Release expired offer · Confirm only once')).toBeVisible()
    expect(preview.getByRole('status')).toHaveTextContent('Review 3 components and rerun 2 tests.')
    expect(
      preview.getByRole('link', { name: 'Review and approve the sample change' }),
    ).toHaveAttribute('href', '/demo?hold=15')

    await user.click(approved)
    expect(preview.getByText(/customers have 30 minutes/i)).toBeVisible()
    expect(map.getByText('Choose 15 minutes to see the impact.')).toBeVisible()
    expect(preview.getByRole('status')).toHaveTextContent('Choose 15 minutes')
  })

  it('opens a sample without a brief and supports keyboard workflow and component selection', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { level: 1, name: 'Know what changes.' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Try a change' })).toHaveAttribute(
      'href',
      '#waitlist-preview',
    )
    expect(screen.queryByLabelText('Project brief')).not.toBeInTheDocument()

    screen.getByRole('tab', { name: 'Waitlist' }).focus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('tab', { name: 'Service requests' })).toHaveFocus()
    expect(screen.getByRole('tab', { name: 'Service requests' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(
      screen.getByRole('heading', { level: 4, name: 'Neighborhood service requests' }),
    ).toBeVisible()
    expect(
      screen.getByRole('img', { name: /neighborhood service requests impact map/i }),
    ).toBeVisible()

    screen.getByRole('button', { name: 'List view' }).focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('list', { name: 'Directed links' })).toHaveTextContent(
      /Request intake.*leads to.*Crew queue/,
    )
    const nodes = within(screen.getByRole('list', { name: 'Components and tests' }))
    await user.click(nodes.getByRole('button', { name: /Status page/ }))
    expect(screen.getByText('1 component, 1 test')).toBeVisible()
  })
})

it('reveals the real trace with the keyboard and keeps it in sync without WebGL', async () => {
  const user = userEvent.setup()
  render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  )
  const hero = within(screen.getByRole('region', { name: 'Know what changes.' }))
  const requirement = hero.getByRole('button', { name: 'Requirement' })
  act(() => requirement.focus())
  await user.keyboard('{Enter}')
  expect(requirement).toHaveAttribute('aria-expanded', 'true')
  expect(hero.getByRole('status')).toHaveTextContent(/customers have 30 minutes/i)
  await user.keyboard('{Escape}')
  expect(requirement).toHaveAttribute('aria-expanded', 'false')
  expect(requirement).toHaveFocus()
  await user.click(screen.getByRole('radio', { name: '15 minutes Proposed' }))
  await user.click(requirement)
  expect(hero.getByRole('status')).toHaveTextContent(/customers have 15 minutes/i)
  await user.click(hero.getByRole('button', { name: 'Components' }))
  expect(hero.getByRole('status')).toHaveTextContent(
    'Booking portal · Waitlist service · Offer store',
  )
  await user.click(hero.getByRole('button', { name: 'Tests' }))
  expect(hero.getByRole('status')).toHaveTextContent('Release expired offer · Confirm only once')
  expect(hero.queryByRole('button', { name: 'Pause animation' })).toBeNull()
  expect(hero.getByRole('link', { name: 'Try the live demo' })).toHaveAttribute('href', '/demo')
})
