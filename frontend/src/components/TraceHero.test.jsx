import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'

import TraceHero from './TraceHero.jsx'

function renderHero({ desktop = false, cores = 8, saveData = false } = {}) {
  vi.stubGlobal('matchMedia', (query) => ({
    matches: query.includes('no-preference') || (desktop && query.includes('pointer: fine')),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  vi.stubGlobal('ResizeObserver', class {})
  vi.stubGlobal('WebGL2RenderingContext', class {})
  vi.spyOn(navigator, 'hardwareConcurrency', 'get').mockReturnValue(cores)
  vi.stubGlobal('requestIdleCallback', vi.fn().mockReturnValue(1))
  vi.stubGlobal('cancelIdleCallback', vi.fn())
  if (saveData)
    Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData } })
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  render(
    <MemoryRouter>
      <TraceHero changed={false} />
    </MemoryRouter>,
  )
  return getContext
}

afterEach(() => {
  delete navigator.connection
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it.each([
  { desktop: false, cores: 8 },
  { desktop: true, cores: 4 },
])('defers WebGL until Play on constrained screens or devices %o', async (device) => {
  const user = userEvent.setup()
  const getContext = renderHero(device)
  const play = screen.getByRole('button', { name: 'Play animation' })
  await user.click(screen.getByRole('button', { name: 'Activate live network' }))
  expect(window.requestIdleCallback).not.toHaveBeenCalled()
  expect(getContext).not.toHaveBeenCalled()
  await user.click(play)
  expect(getContext).toHaveBeenCalledWith(
    'webgl2',
    expect.objectContaining({ powerPreference: 'low-power' }),
  )
  // Even when the GPU is unavailable, the interactive fallback still works.
  await user.click(screen.getByRole('button', { name: 'Reset to sculpture' }))
  expect(screen.getByRole('button', { name: 'Activate live network' })).toBeInTheDocument()
})

it('only starts desktop animation on idle', () => {
  const getContext = renderHero({ desktop: true })
  expect(getContext).not.toHaveBeenCalled()
  act(() => window.requestIdleCallback.mock.calls[0][0]())
  expect(getContext).toHaveBeenCalledOnce()
})

it('keeps the static preview in data saver mode', () => {
  const getContext = renderHero({ desktop: true, saveData: true })
  expect(screen.queryByRole('button', { name: 'Play animation' })).toBeNull()
  expect(window.requestIdleCallback).not.toHaveBeenCalled()
  expect(getContext).not.toHaveBeenCalled()
})
