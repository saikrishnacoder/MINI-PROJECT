/**
 * Fetch a complete collection for an export or report, rejecting truncated results.
 * @template T
 * @param {string} endpoint
 * @param {(url: string) => Promise<{items: T[], next_cursor: string|null}>} get
 * @returns {Promise<T[]>}
 */
export async function fetchAllPages(endpoint, get) {
  const items = []
  const seen = new Set()
  let path = endpoint
  while (true) {
    const page = await get(path)
    if (!Array.isArray(page?.items)) throw new Error('Invalid list response.')
    items.push(...page.items)
    const cursor = page.next_cursor
    if (cursor === null) return items
    if (!cursor || typeof cursor !== 'string' || seen.has(cursor)) {
      throw new Error('Could not retrieve all records.')
    }
    seen.add(cursor)
    path = `${endpoint}?after=${encodeURIComponent(cursor)}`
  }
}
