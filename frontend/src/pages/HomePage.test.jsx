import { render, screen } from '@testing-library/react'

import HomePage from './HomePage.jsx'

describe('HomePage', () => {
  it('shows the app title', () => {
    render(<HomePage />)

    expect(screen.getByRole('heading', { level: 1, name: 'Tenor' })).toBeInTheDocument()
  })

  it('states that the workspace is empty', () => {
    render(<HomePage />)

    expect(screen.getByText(/workspace is empty/i)).toBeInTheDocument()
  })
})
