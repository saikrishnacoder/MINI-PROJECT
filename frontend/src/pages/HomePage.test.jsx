import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'

import HomePage from './HomePage.jsx'

describe('HomePage', () => {
  it('renders the static map preview and keeps the sample, trace, and brief accessible', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('heading', { level: 1, name: /know what changes/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Try a sample project' })).toHaveAttribute(
      'href',
      '/demo',
    )
    expect(screen.getByRole('link', { name: 'Write a brief' })).toHaveAttribute('href', '/start')
    expect(screen.queryByLabelText('Project brief')).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: /booking portal connects/i })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Offer store' }))
    expect(screen.getByRole('button', { name: 'Offer store' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    const listView = screen.getByRole('button', { name: 'List view' })
    listView.focus()
    await user.keyboard('{Enter}')
    expect(listView).toHaveFocus()
    expect(listView).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('list', { name: 'Components' })).toHaveTextContent('Waitlist service')
    expect(screen.getByRole('list', { name: 'Links' })).toHaveTextContent(
      /Booking portal.*to.*Waitlist service/,
    )
    expect(screen.queryByRole('img', { name: /booking portal connects/i })).not.toBeInTheDocument()
    await user.keyboard(' ')
    expect(screen.getByRole('img', { name: /booking portal connects/i })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Pause demo' }))
    expect(screen.getByRole('figure', { name: 'Change impact' })).toHaveAttribute(
      'data-paused',
      'true',
    )
    await user.click(screen.getByRole('button', { name: 'Resume demo' }))
    expect(screen.getByRole('figure', { name: 'Change impact' })).toHaveAttribute(
      'data-paused',
      'false',
    )
  })
})
