import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

import HomePage from './HomePage.jsx'

describe('HomePage', () => {
  it('shows the product and offers direct access to project setup', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('heading', { level: 1, name: /know what changes/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Write a brief' })).toHaveAttribute('href', '/start')
  })
})
