import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'

import HomePage from './HomePage.jsx'

describe('HomePage', () => {
  it('previews and restores the waitlist hold with the traced components and tests', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    const preview = within(screen.getByRole('region', { name: 'Change the waitlist hold' }))
    const approved = preview.getByRole('radio', { name: '30 minutes Approved' })
    const proposed = preview.getByRole('radio', { name: '15 minutes Proposed' })
    expect(approved).toBeChecked()
    expect(preview.getByText(/customers have 30 minutes/i)).toBeVisible()

    await user.click(proposed)
    expect(proposed).toBeChecked()
    expect(preview.getByText(/customers have 15 minutes/i)).toBeVisible()
    expect(preview.getByText('Booking portal · Waitlist service · Offer store')).toBeVisible()
    expect(preview.getByText('Release expired offer · Confirm only once')).toBeVisible()
    expect(preview.getByRole('status')).toHaveTextContent('Review 3 components and rerun 2 tests.')
    expect(
      preview.getByRole('link', { name: 'Review and approve the sample change' }),
    ).toHaveAttribute('href', '/demo?hold=15')

    await user.click(approved)
    expect(preview.getByText(/customers have 30 minutes/i)).toBeVisible()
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
    expect(screen.getByRole('heading', { name: 'Neighborhood service requests' })).toBeVisible()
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
