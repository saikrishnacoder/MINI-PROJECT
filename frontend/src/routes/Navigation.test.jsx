import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

import App from '../App.jsx'
import { api, clearSession, saveSession } from '../api/client.js'

function Location() {
  const { pathname, search, hash } = useLocation()
  return (
    <output data-testid="route">
      {pathname}
      {search}
      {hash}
    </output>
  )
}

function visit(path) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App />
        <Location />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

afterEach(() => {
  clearSession()
  vi.restoreAllMocks()
})

it('offers project recovery without fetching unknown project paths', async () => {
  const get = vi.spyOn(api, 'get')
  visit('/projects/p1/typo')
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  expect(document.title).toBe('Page not found | Tenor')
  expect(screen.getByRole('link', { name: 'Back to projects' })).toHaveAttribute(
    'href',
    '/projects',
  )
  expect(get).not.toHaveBeenCalled()
})

it('preserves the target when moving from sign in to registration and back', async () => {
  vi.spyOn(api, 'get').mockRejectedValue({ status: 401 })
  const user = visit('/account')
  await user.click(await screen.findByRole('link', { name: 'Create one' }))
  await user.click(await screen.findByRole('link', { name: 'Sign in' }))
  expect(screen.getByTestId('route')).toHaveTextContent('/login')
  vi.spyOn(api, 'post').mockResolvedValue({ email: 'owner@example.com' })
  await user.type(screen.getByLabelText('Email'), 'owner@example.com')
  await user.type(screen.getByLabelText('Password', { exact: true }), 'example password')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  await waitFor(() => expect(screen.getByTestId('route')).toHaveTextContent('/account'))
})

function visitAsEditor(route) {
  saveSession('analyst@example.com')
  vi.spyOn(api, 'get').mockImplementation(async (path) => {
    if (path === '/projects/p1')
      return { id: 'p1', title: 'Coffee', role: 'editor', budget_limit: null }
    return []
  })
  visit(route)
}

it('preserves the query on old intake links and hides owner settings from editors', async () => {
  visitAsEditor('/projects/p1/ai-suggestions?setup=prototype')
  await waitFor(() =>
    expect(screen.getByTestId('route')).toHaveTextContent('/projects/p1/intake?setup=prototype'),
  )
  expect(screen.queryByRole('link', { name: 'Settings' })).toBeNull()
  expect(screen.getByRole('link', { name: 'Intake' })).toHaveAttribute('aria-current', 'page')
})

it('marks exactly one section current on bookmarks with a trailing slash', async () => {
  visitAsEditor('/projects/p1/intake/')
  const nav = await screen.findByRole('navigation', { name: 'Project sections' })
  const active = nav.querySelectorAll('[aria-current="page"]')
  expect(active).toHaveLength(1)
  expect(active[0]).toHaveTextContent('Intake')
})

it('focuses the heading of a linked section even when its content is lazy', async () => {
  const user = visit('/welcome')
  const nav = await screen.findByRole('navigation', { name: 'Primary' })
  await user.click(nav.querySelector('[href="/welcome#resources"]'))
  await waitFor(() => expect(document.getElementById('trust-title')).toHaveFocus())
})
