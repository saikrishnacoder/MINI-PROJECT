import { describe, expect, it, beforeEach } from 'vitest'

import {
  buildAccountExport,
  fetchProjectSummaries,
  clearLocalPreferences,
  collectLocalPreferences,
} from './accountData.js'
import {
  ERROR_LOG_KEY,
  clearClientErrors,
  formatDiagnostics,
  getClientErrors,
  recordClientError,
  redactText,
} from './errorLog.js'

describe('account data export', () => {
  it('includes summaries beyond the twentieth page', async () => {
    const projects = await fetchProjectSummaries(async (url) => {
      const index = Number(new URL(url, 'https://example.org').searchParams.get('cursor'))
      return { items: [index], next_cursor: index === 20 ? null : String(index + 1) }
    })
    expect(projects).toEqual(Array.from({ length: 21 }, (_, i) => i))
  })

  it('fails closed on a repeated cursor or invalid page', async () => {
    await expect(
      fetchProjectSummaries(async () => ({ items: [], next_cursor: 'repeat' })),
    ).rejects.toThrow('all project summaries')
    await expect(fetchProjectSummaries(async () => ({}))).rejects.toThrow('Invalid project list')
  })

  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
  })

  it('collects only Tenor preferences and exports project data', () => {
    window.localStorage.setItem('tenor.theme', 'dark')
    window.localStorage.setItem('other-app', 'keep')
    window.sessionStorage.setItem('tenor.error-log.v1', '[]')
    const preferences = collectLocalPreferences()
    expect(preferences.local).toEqual({ 'tenor.theme': 'dark' })
    expect(preferences.session).toEqual({ 'tenor.error-log.v1': '[]' })

    const payload = buildAccountExport({
      email: 'ada@example.com',
      projects: [{ id: 'p1', title: 'Demo' }],
      exportedAt: new Date('2026-12-22T10:00:00Z'),
    })
    expect(payload.exportedAt).toBe('2026-12-22T10:00:00.000Z')
    expect(payload.account.email).toBe('ada@example.com')
    expect(payload.summary).toEqual({ projectCount: 1, localPreferenceCount: 2 })
  })

  it('clears only Tenor keys', () => {
    window.localStorage.setItem('tenor.theme', 'dark')
    window.localStorage.setItem('tenor.integrations.p1', '{}')
    window.localStorage.setItem('other-app', 'keep')
    window.sessionStorage.setItem('tenor.error-log.v1', '[]')
    const removed = clearLocalPreferences()
    expect(removed.sort()).toEqual(['tenor.error-log.v1', 'tenor.integrations.p1', 'tenor.theme'])
    expect(window.localStorage.getItem('other-app')).toBe('keep')
    expect(window.localStorage.getItem('tenor.theme')).toBeNull()
  })
})

describe('client error diagnostics', () => {
  beforeEach(() => {
    clearClientErrors()
  })

  it('redacts emails, query strings and token-shaped strings', () => {
    const text = redactText(
      'Failed for ada@example.com at https://app.example.com/projects/1?token=abc#secret with Bearer abc.def.ghi and eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.signature12345',
    )
    expect(text).not.toContain('ada@example.com')
    expect(text).not.toContain('token=abc')
    expect(text).not.toContain('#secret')
    expect(text).not.toContain('eyJhbGciOiJIUzI1NiJ9')
    expect(text).toContain('[email]')
    expect(text).toContain('https://app.example.com/projects/1')
    expect(text).toContain('Bearer [token]')
  })

  it('keeps a bounded session log and formats a support report', () => {
    for (let index = 0; index < 25; index += 1) {
      recordClientError({ message: `Boom ${index} for ada@example.com`, source: 'test' })
    }
    const errors = getClientErrors()
    expect(errors).toHaveLength(20)
    expect(errors[0].message).toBe('Boom 5 for [email]')
    expect(window.sessionStorage.getItem(ERROR_LOG_KEY)).toBeTruthy()
    const report = formatDiagnostics({ page: 'https://app.example.com/account?x=1' })
    expect(report).toContain('Tenor diagnostics report')
    expect(report).toContain('https://app.example.com/account')
    expect(report).not.toContain('?x=1')
    expect(report).not.toContain('ada@example.com')
    clearClientErrors()
    expect(getClientErrors()).toEqual([])
  })
})
