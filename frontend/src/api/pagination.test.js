import { describe, expect, it } from 'vitest'
import { fetchAllPages } from './pagination.js'

describe('complete project and change lists', () => {
  it.each(['/projects/page', '/projects/p1/changes/page'])(
    'follows the API after cursor for %s',
    async (path) => {
      let index = 0
      const data = await fetchAllPages(path, async (url) => {
        expect(url).toBe(index === 0 ? path : `${path}?after=id-${index}`)
        index += 1
        return { items: [index], next_cursor: index === 21 ? null : `id-${index}` }
      })
      expect(data).toEqual(Array.from({ length: 21 }, (_, i) => i + 1))
    },
  )

  it('rejects a repeated cursor or incomplete page', async () => {
    await expect(
      fetchAllPages('/projects/page', async () => ({ items: [], next_cursor: 'repeat' })),
    ).rejects.toThrow('all records')
    await expect(fetchAllPages('/projects/page', async () => ({ items: [] }))).rejects.toThrow(
      'all records',
    )
    await expect(fetchAllPages('/projects/page', async () => ({}))).rejects.toThrow('Invalid list')
  })
})
