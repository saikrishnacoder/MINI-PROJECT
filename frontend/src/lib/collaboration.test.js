import { describe, expect, it } from 'vitest'

import {
  buildMailtoUrl,
  buildStakeholderUpdate,
  defaultRecipients,
  roleLabel,
  teamMembers,
  updateToText,
} from './collaboration.js'

const team = [
  { user_id: 'u1', email: 'ada@example.com', full_name: 'Ada Lovelace', role: 'owner' },
  { user_id: 'u2', email: 'grace@example.com', full_name: '', role: 'approver' },
  { user_id: 'u3', email: '  ', full_name: 'No Email', role: 'viewer' },
]

describe('team helpers', () => {
  it('normalizes members, marks the current account and excludes blank emails', () => {
    const members = teamMembers(team, { currentEmail: 'ADA@example.com' })
    expect(members).toHaveLength(2)
    expect(members[0]).toMatchObject({
      name: 'Ada Lovelace',
      roleLabel: 'Founder',
      isCurrentUser: true,
    })
    expect(members[1]).toMatchObject({
      name: 'grace@example.com',
      roleLabel: 'Client approver',
      isCurrentUser: false,
    })
    expect(defaultRecipients(members)).toEqual(['grace@example.com'])
    expect(roleLabel('developer')).toBe('IT / Developer')
    expect(roleLabel('custom')).toBe('custom')
  })
})

describe('stakeholder updates', () => {
  const project = { id: 'p1', title: 'Gift Shop' }
  const health = { score: 62, label: 'Needs attention', summary: 'A few checks need attention.' }
  const notifications = [
    {
      severity: 'high',
      title: '1 blocking clarification needs answers',
      detail: 'Which warehouse?',
    },
    { severity: 'medium', title: '2 requirements need a decision', detail: '' },
  ]

  it('summarizes health and alerts into a subject and body', () => {
    const update = buildStakeholderUpdate({
      project,
      health,
      notifications,
      senderEmail: 'ada@example.com',
      generatedAt: new Date('2026-12-22T10:00:00Z'),
      projectUrl: 'https://app.example.com/projects/p1/insights',
    })
    expect(update.subject).toBe('[Tenor] Gift Shop: Needs attention (62/100)')
    expect(update.body).toContain('2026-12-22')
    expect(update.body).toContain('Health: 62/100 — Needs attention.')
    expect(update.body).toContain(
      '- [HIGH] 1 blocking clarification needs answers: Which warehouse?',
    )
    expect(update.body).toContain('- [MEDIUM] 2 requirements need a decision')
    expect(update.body).toContain('Open the project: https://app.example.com/projects/p1/insights')
    expect(update.body).toContain('Thanks,\nada@example.com')
  })

  it('says when nothing needs attention', () => {
    const update = buildStakeholderUpdate({ project, health, notifications: [] })
    expect(update.body).toContain('No items need attention right now.')
    expect(update.body).toContain('Thanks,\nTenor')
  })

  it('builds an encoded mailto URL and plain text block', () => {
    const update = buildStakeholderUpdate({ project, health, notifications })
    const url = buildMailtoUrl({
      to: ['grace@example.com', 'ada@example.com'],
      subject: update.subject,
      body: update.body,
    })
    expect(url.startsWith('mailto:grace@example.com,ada@example.com?subject=')).toBe(true)
    expect(decodeURIComponent(url.split('body=')[1])).toBe(update.body)
    const text = updateToText(update, ['grace@example.com'])
    expect(text).toContain('To: grace@example.com')
    expect(text).toContain(`Subject: ${update.subject}`)
  })
})
