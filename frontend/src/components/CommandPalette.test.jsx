import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ThemeProvider } from '../lib/theme.jsx'
import CommandPalette from './CommandPalette.jsx'

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{location.pathname}</output>
}

function renderPalette(onOpenCopilot) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <MemoryRouter initialEntries={['/projects/p1/overview']}>
          <Routes>
            <Route
              path="/projects/:projectId/*"
              element={
                <>
                  <CommandPalette projectRole="owner" onOpenCopilot={onOpenCopilot} />
                  <LocationProbe />
                </>
              }
            />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  window.localStorage.clear()
  delete document.documentElement.dataset.theme
  delete document.documentElement.dataset.themePreference
  vi.unstubAllGlobals()
})

describe('CommandPalette', () => {
  it('opens with Ctrl+K, filters sections and navigates with Enter', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ items: [] }), { status: 200 })),
    )
    const user = userEvent.setup()
    renderPalette()

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(screen.getByRole('dialog', { name: 'Command palette' })).toBeInTheDocument()
    const input = screen.getByRole('combobox', { name: 'Search commands' })
    await user.type(input, 'clarifications')

    const option = await screen.findByRole('option', { name: /Go to Clarifications/ })
    expect(option).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(screen.getByTestId('location')).toHaveTextContent('/projects/p1/clarifications')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows an empty state for unmatched searches and runs theme actions', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ items: [] }), { status: 200 })),
    )
    const user = userEvent.setup()
    renderPalette()

    await user.click(screen.getByRole('button', { name: 'Open command palette' }))
    const input = screen.getByRole('combobox', { name: 'Search commands' })
    await user.type(input, 'no-such-command')

    expect(await screen.findByText(/No commands match/)).toBeInTheDocument()
    expect(screen.queryByRole('option')).not.toBeInTheDocument()

    await user.clear(input)
    await user.type(input, 'Use light theme')
    await user.click(await screen.findByRole('option', { name: /Use light theme/ }))

    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('runs the Copilot action and closes on Escape', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ items: [] }), { status: 200 })),
    )
    const user = userEvent.setup()
    const onOpenCopilot = vi.fn()
    renderPalette(onOpenCopilot)

    await user.click(screen.getByRole('button', { name: 'Open command palette' }))
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Open command palette' }))
    await user.click(screen.getByRole('option', { name: /Open Copilot/ }))
    expect(onOpenCopilot).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
