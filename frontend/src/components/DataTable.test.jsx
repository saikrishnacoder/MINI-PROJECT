import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import DataTable from './DataTable.jsx'

const columns = [
  { key: 'title', header: 'Project' },
  { key: 'budget', header: 'Budget limit', align: 'right' },
]

const rows = [
  { id: '1', title: 'Zeta migration', budget: '20.00' },
  { id: '2', title: 'Alpha portal', budget: '5.00' },
]

/**
 * @param {HTMLElement} table
 * @returns {string[]}
 */
function titleColumn(table) {
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent)
}

describe('DataTable', () => {
  it('sorts rows by a column heading, toggling direction on each click', async () => {
    const user = userEvent.setup()
    render(<DataTable columns={columns} rows={rows} />)

    const table = screen.getByRole('table')
    expect(titleColumn(table)).toEqual(['Zeta migration', 'Alpha portal'])

    const projectHeader = screen.getByRole('columnheader', { name: /Project/ })
    await user.click(within(projectHeader).getByRole('button'))

    expect(projectHeader).toHaveAttribute('aria-sort', 'ascending')
    expect(titleColumn(table)).toEqual(['Alpha portal', 'Zeta migration'])

    await user.click(within(projectHeader).getByRole('button'))

    expect(projectHeader).toHaveAttribute('aria-sort', 'descending')
    expect(titleColumn(table)).toEqual(['Zeta migration', 'Alpha portal'])
  })

  it('sorts numeric values as numbers rather than text', async () => {
    const user = userEvent.setup()
    render(<DataTable columns={columns} rows={rows} />)

    await user.click(screen.getByRole('button', { name: /Budget limit/ }))

    const table = screen.getByRole('table')
    expect(titleColumn(table)).toEqual(['Alpha portal', 'Zeta migration'])
  })

  it('shows the empty state text when there are no rows', () => {
    render(<DataTable columns={columns} rows={[]} emptyText="No projects yet." />)

    expect(screen.getByText('No projects yet.')).toBeInTheDocument()
  })
})
