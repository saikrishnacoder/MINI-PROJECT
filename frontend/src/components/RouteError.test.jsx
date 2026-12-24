import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import RouteError from './RouteError.jsx'

function showFailure() {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        loader() {
          throw new Error('Failed to fetch dynamically imported module for private-text')
        },
        element: <div />,
        errorElement: <RouteError />,
      },
    ],
    { initialEntries: ['/projects/private-text?invite=private-code#draft'] },
  )
  render(<RouterProvider router={router} />)
  return userEvent.setup()
}

afterEach(() => {
  document.querySelector('meta[name="tenor-release"]')?.remove()
  vi.unstubAllGlobals()
})

it('sends only safe categories on request and displays the server receipt once', async () => {
  const tag = document.createElement('meta')
  tag.name = 'tenor-release'
  tag.content = 'a'.repeat(40)
  document.head.append(tag)
  const send = vi
    .fn()
    .mockResolvedValue(Response.json({ support_id: '1a2b3c4d5e6f' }, { status: 202 }))
  vi.stubGlobal('fetch', send)
  const user = showFailure()
  const button = await screen.findByRole('button', { name: 'Send error report' })
  expect(send).not.toHaveBeenCalled()
  await user.click(button)
  expect(await screen.findByText('1a2b3c4d5e6f')).toBeVisible()
  expect(button).not.toBeInTheDocument()
  expect(send).toHaveBeenCalledTimes(1)
  const [url, options] = send.mock.calls[0]
  expect(url).toBe('/api/v1/error-reports')
  expect(options).toMatchObject({
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    method: 'POST',
  })
  expect(JSON.parse(options.body)).toEqual({
    area: 'projects',
    category: 'asset',
    release: tag.content,
  })
})

it('offers local diagnostics and retry when a receipt is missing or delivery fails', async () => {
  const send = vi
    .fn()
    .mockRejectedValueOnce(new Error('private reason'))
    .mockResolvedValueOnce(Response.json({ support_id: 'untrusted' }, { status: 202 }))
    .mockResolvedValueOnce(Response.json({ support_id: '123456789abc' }, { status: 202 }))
  vi.stubGlobal('fetch', send)
  const user = showFailure()
  await user.click(await screen.findByText('Send error report'))
  expect(await screen.findByText(/couldn’t confirm/)).toBeVisible()
  expect(screen.getByText('Download diagnostics')).toBeEnabled()
  await user.click(screen.getByText('Try sending again'))
  expect(screen.queryByText(/untrusted|private/)).not.toBeInTheDocument()
  await user.click(screen.getByText('Try sending again'))
  expect(await screen.findByText('123456789abc')).toBeVisible()
})
