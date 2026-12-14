export default function CursorPagination({ label, page, nextCursor, busy, onPrevious, onNext }) {
  if (page === 1 && !nextCursor && !busy) return null
  return (
    <nav className="form-actions" aria-label={label}>
      <button
        type="button"
        className="button"
        aria-disabled={busy || page === 1}
        onClick={() => {
          if (!busy && page > 1) onPrevious()
        }}
      >
        Previous
      </button>
      <span aria-live="polite">{busy ? 'Loading page…' : `Page ${page}`}</span>
      <button
        type="button"
        className="button"
        aria-disabled={busy || !nextCursor}
        onClick={() => {
          if (!busy && nextCursor) onNext(nextCursor)
        }}
      >
        Next
      </button>
    </nav>
  )
}
