import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import ArchitectureCanvas from './ArchitectureCanvas.jsx'

const model = {
  schema_version: 1,
  nodes: [
    {
      id: 'n1',
      name: 'Waitlist service',
      kind: 'service',
      requirement_version_ids: ['r1'],
      description: '',
      responsibility: '',
    },
    {
      id: 'n2',
      name: 'Booking portal',
      kind: 'ui',
      requirement_version_ids: ['r2'],
      description: '',
      responsibility: '',
    },
    {
      id: 'n3',
      name: 'Expiry job',
      kind: 'module',
      requirement_version_ids: ['r3'],
      description: '',
      responsibility: '',
    },
  ],
  connections: [
    { source_id: 'n1', target_id: 'n2', label: 'serves' },
    { source_id: 'n2', target_id: 'n3', label: 'triggers' },
  ],
  tests: [{ id: 't1', name: 'Waitlist expiry', requirement_version_ids: ['r2'] }],
}

describe('ArchitectureCanvas', () => {
  it('selects a component and previews its downstream components and planned tests', () => {
    const onSelect = vi.fn()
    render(
      <ArchitectureCanvas
        model={model}
        positions={{}}
        selected="n1"
        onSelect={onSelect}
        onMove={vi.fn()}
      />,
    )

    const impact = screen.getByLabelText('Impact preview')
    expect(within(impact).getByRole('status')).toHaveTextContent(
      '2 downstream components and 1 planned test',
    )
    expect(within(impact).getByText('Booking portal')).toBeInTheDocument()
    expect(within(impact).getByText('Expiry job')).toBeInTheDocument()
    expect(within(impact).getByText('Waitlist expiry')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Booking portal' }))
    expect(onSelect).toHaveBeenCalledWith('n2')
  })

  it('zooms, fits and drags a component to a new position', () => {
    const onMove = vi.fn()
    render(
      <ArchitectureCanvas
        model={model}
        positions={{}}
        selected="n1"
        onSelect={vi.fn()}
        onMove={onMove}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
    expect(screen.getByText('120%')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Fit canvas' }))
    expect(screen.getByText('100%')).toBeInTheDocument()

    const node = screen.getByRole('button', { name: 'Waitlist service' })
    const viewport = screen.getByRole('region', { name: 'Architecture canvas viewport' })
    const layer = viewport.querySelector('svg > g')
    const position = layer.getAttribute('transform')
    fireEvent.keyDown(viewport, { key: 'ArrowRight' })
    expect(layer).not.toHaveAttribute('transform', position)
    fireEvent.keyDown(node, { key: 'ArrowRight' })
    expect(onMove).toHaveBeenLastCalledWith(
      'n1',
      expect.objectContaining({ x: expect.any(Number) }),
    )
    fireEvent.pointerDown(node, { button: 0, pointerId: 1, clientX: 10, clientY: 10 })
    fireEvent.pointerMove(viewport, { pointerId: 1, clientX: 32, clientY: 10 })
    fireEvent.pointerUp(viewport)
    expect(onMove).toHaveBeenCalledWith(
      'n1',
      expect.objectContaining({ x: expect.any(Number), z: expect.any(Number) }),
    )
  })
})
