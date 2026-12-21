import { transferableAbortController } from 'node:util'
import { useState } from 'react'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Link, RouterProvider } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

import { useUnsavedChanges } from '../hooks/useUnsavedChanges.js'
import UnsavedChanges from './UnsavedChanges.jsx'

afterEach(() => vi.unstubAllGlobals())

function Editor() {
  const [value, setValue] = useState('')
  useUnsavedChanges(Boolean(value))
  return (
    <>
      <input aria-label="Draft" value={value} onChange={(event) => setValue(event.target.value)} />
      <Link to="/done">Done</Link>
    </>
  )
}

it('warns before unloading or navigating away from an edited form', async () => {
  // React Router's Node Request requires a native AbortSignal in jsdom.
  vi.stubGlobal('AbortController', function AbortController() {
    return transferableAbortController()
  })
  const user = userEvent.setup()
  const router = createMemoryRouter(
    [
      {
        path: '/edit',
        element: (
          <UnsavedChanges>
            <Editor />
          </UnsavedChanges>
        ),
      },
      { path: '/done', element: <h1>Done</h1> },
    ],
    { initialEntries: ['/edit'] },
  )
  render(<RouterProvider router={router} />)
  const unload = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
  expect(unload()).toBe(true)
  await user.type(screen.getByRole('textbox', { name: 'Draft' }), 'Unsaved work')
  expect(unload()).toBe(false)
  await user.click(screen.getByRole('link', { name: 'Done' }))
  expect(screen.getByRole('dialog', { name: 'Leave with unsaved changes?' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Keep editing' }))
  expect(screen.getByRole('textbox', { name: 'Draft' })).toHaveValue('Unsaved work')
  await user.click(screen.getByRole('link', { name: 'Done' }))
  await user.click(screen.getByRole('button', { name: 'Leave page' }))
  expect(await screen.findByRole('heading', { name: 'Done' })).toBeVisible()
  expect(unload()).toBe(true)
})

it.each(['requirements?requirement_id=', 'changes?change=', 'changes?issue='])(
  'protects unsaved work on Back through %s',
  async (path) => {
    vi.stubGlobal('AbortController', function AbortController() {
      return transferableAbortController()
    })
    const user = userEvent.setup()
    const route = '/projects/project/' + path
    const router = createMemoryRouter(
      [
        {
          path: '*',
          element: (
            <UnsavedChanges>
              <Editor />
            </UnsavedChanges>
          ),
        },
      ],
      { initialEntries: [route + 'first', route + 'second'] },
    )
    render(<RouterProvider router={router} />)
    await user.type(screen.getByRole('textbox'), 'Unsaved')
    await act(async () => {
      await router.navigate(-1)
    })
    await user.click(screen.getByRole('button', { name: 'Keep editing' }))
    expect(router.state.location.search).toContain('second')
    expect(screen.getByRole('textbox')).toHaveValue('Unsaved')
    await act(async () => {
      await router.navigate(-1)
    })
    await user.click(screen.getByRole('button', { name: 'Discard and switch' }))
    expect(router.state.location.search).toContain('first')
  },
)
