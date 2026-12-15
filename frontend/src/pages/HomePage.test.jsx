import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'

import HomePage from './HomePage.jsx'

describe('HomePage', () => {
  it('opens a sample without a brief and supports keyboard workflow and component selection', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { level: 1, name: 'Know what changes.' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Try a sample project' })).toHaveAttribute(
      'href',
      '/demo',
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
