import { describe, expect, it, beforeEach } from 'vitest'

import {
  buildAccountExport,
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
  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
  })

  it('keeps browser data out of account exports and collects every server page', async () => {
    window.localStorage.setItem('tenor.theme', 'dark')
    window.localStorage.setItem('other-app', 'keep')
    window.sessionStorage.setItem('tenor.error-log.v1', '[]')
    const preferences = collectLocalPreferences()
    expect(preferences.local).toEqual({ 'tenor.theme': 'dark' })
    expect(preferences.session).toEqual({ 'tenor.error-log.v1': '[]' })

    window.localStorage.setItem('tenor.integrations.p1', 'private token')
    const email = 'ada@example.com'
    const api = {
      get: async () => ({ id: 'a', email }),
      post: async (path, { account_id, after }) => {
        expect(path).toBe('/auth/account/export/records')
        expect(account_id).toBe('a')
        return after === 'cursor'
          ? { records: [{ kind: 'requirement', text: 'Book a seat' }], next_cursor: null }
          : { records: [{ kind: 'project', title: 'Demo' }], next_cursor: 'cursor' }
      },
    }
    const payload = await buildAccountExport(email, api)
    expect(payload.account.email).toBe(email)
    expect(payload.projects).toEqual([{ title: 'Demo' }])
    expect(payload.contributions).toEqual([{ kind: 'requirement', text: 'Book a seat' }])
    expect(payload.summary).toEqual({ projectCount: 1, contributionCount: 1 })
    expect(JSON.stringify(payload)).not.toMatch(/private token|error-log|tenor.theme/)
  })

  it('rejects an account switch, incomplete page and repeated cursor', async () => {
    const email = 'ada@example.com'
    const api = {
      get: async () => ({ id: 'a', email }),
      post: async () => ({ records: [], next_cursor: 'repeat' }),
    }
    await expect(buildAccountExport('other@example.com', api)).rejects.toThrow(/account changed/)
    await expect(buildAccountExport(email, api)).rejects.toThrow(/page repeated/)
    await expect(
      buildAccountExport(email, {
        ...api,
        post: async () => {
          throw new Error('Offline')
        },
      }),
    ).rejects.toThrow(/Offline/)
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
