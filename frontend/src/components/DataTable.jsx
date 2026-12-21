import { useId, useMemo, useState } from 'react'

/**
 * Sort a value for table ordering: numbers numerically, everything else as
 * text, with missing values always last.
 *
 * @param {unknown} value
 * @returns {number|string|null}
 */
function sortableValue(value) {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'number') return value
  if (typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value.trim())) {
    return Number(value)
  }
  return String(value).toLowerCase()
}

/**
 * Dense data table with click-to-sort headers and an empty state.
 *
 * @param {object} props
 * @param {Array<{key: string, header: string, sortable?: boolean, className?: string, sortValue?: (row: object) => unknown, align?: 'left'|'right'|'center', render?: (row: object) => import('react').ReactNode}>} props.columns
 * @param {Array<object>} props.rows
 * @param {string} [props.rowKey]
 * @param {string} [props.emptyText]
 * @param {string} [props.caption]
 * @returns {import('react').ReactElement}
 */
export default function DataTable({
  columns,
  rows,
  rowKey = 'id',
  emptyText = 'No records yet.',
  caption,
}) {
  const [sort, setSort] = useState(null)
  const instructionsId = useId()
  const sortable = columns.some((column) => column.sortable !== false)

  const sortedRows = useMemo(() => {
    if (!sort) return rows
    const column = columns.find((candidate) => candidate.key === sort.key)
    if (!column) return rows

    const valueOf = (row) =>
      sortableValue(column.sortValue ? column.sortValue(row) : row[column.key])

    return [...rows].sort((left, right) => {
      const a = valueOf(left)
      const b = valueOf(right)
      if (a === null && b === null) return 0
      if (a === null) return 1
      if (b === null) return -1
      const result =
        typeof a === 'number' && typeof b === 'number'
          ? a - b
          : String(a).localeCompare(String(b), undefined, { sensitivity: 'base' })
      return sort.direction === 'asc' ? result : -result
    })
  }, [columns, rows, sort])

  const toggleSort = (column) => {
    if (column.sortable === false) return
    setSort((current) => {
      if (!current || current.key !== column.key) return { key: column.key, direction: 'asc' }
      return {
        key: column.key,
        direction: current.direction === 'asc' ? 'desc' : 'asc',
      }
    })
  }

  const ariaSortFor = (column) => {
    if (!sort || sort.key !== column.key) return undefined
    return sort.direction === 'asc' ? 'ascending' : 'descending'
  }

  if (sortedRows.length === 0) {
    return (
      <div className="table-wrap">
        <p className="empty-cell">{emptyText}</p>
      </div>
    )
  }

  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label={caption ?? 'Data table'}>
      {sortable && (
        <p id={instructionsId} className="visually-hidden">
          Use the column heading buttons to sort the rows on this page.
        </p>
      )}
      <table className="data-table" aria-describedby={sortable ? instructionsId : undefined}>
        <caption className="visually-hidden">{caption ?? 'Data table'}</caption>
        <thead>
          <tr>
            {columns.map((column) => {
              const sortable = column.sortable !== false
              return (
                <th
                  key={column.key}
                  scope="col"
                  className={column.align === 'right' ? 'num' : undefined}
                  aria-sort={ariaSortFor(column)}
                >
                  {sortable ? (
                    <button
                      type="button"
                      className="sort-button"
                      onClick={() => toggleSort(column)}
                      title={`Sort by ${column.header}`}
                    >
                      {column.header}
                      {sort?.key === column.key ? (
                        <span className="sort-indicator" aria-hidden="true">
                          {sort.direction === 'asc' ? '▲' : '▼'}
                        </span>
                      ) : null}
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {sortedRows.map((row) => (
            <tr key={row[rowKey]}>
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={
                    [column.align === 'right' ? 'num' : '', column.className ?? '']
                      .filter(Boolean)
                      .join(' ') || undefined
                  }
                >
                  {column.render ? column.render(row) : row[column.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
