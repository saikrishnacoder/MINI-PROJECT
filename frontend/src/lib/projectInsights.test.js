import { describe, expect, it } from 'vitest'

import {
  buildActivityFeed,
  buildHealth,
  buildNotifications,
  buildProjectReport,
  formatDateTime,
  relativeTime,
  reportFilename,
  reportToCsv,
  reportToHtml,
} from './projectInsights.js'

const requirements = [
  {
    id: 'r1',
    key: 'REQ-1',
    current_status: 'approved',
    current_version: {
      id: 'v1',
      version_number: 2,
      text: 'Shoppers can search by SKU',
      type: 'functional',
      priority: 'high',
      acceptance_criterion: 'A matching SKU appears first',
      created_at: '2026-12-20T10:00:00Z',
    },
  },
  {
    id: 'r2',
    key: 'REQ-2',
    current_status: 'in_review',
    current_version: {
      id: 'v2',
      version_number: 1,
      text: 'Orders <script>alert(1)</script> export, "quoted"',
      created_at: '2026-12-21T09:00:00Z',
    },
  },
]

const clarifications = [
  {
    id: 'c1',
    status: 'open',
    blocking: true,
    question: 'Which warehouse is primary?',
    created_at: '2026-12-21T08:00:00Z',
  },
  {
    id: 'c2',
    status: 'resolved',
    blocking: false,
    question: 'Tax rounding?',
    answer: 'Half up',
    created_at: '2026-12-19T08:00:00Z',
    resolved_at: '2026-12-20T12:00:00Z',
  },
]

const baselines = [
  {
    id: 'b1',
    version: 1,
    created_at: '2026-12-20T11:00:00Z',
    hash: 'abc',
    manifest: { requirements: [{ key: 'REQ-1' }] },
  },
]

const tasks = [
  { id: 't1', title: 'Build search', status: 'approved' },
  { id: 't2', title: 'Export orders', status: 'submitted' },
]

const workPlan = {
  selected: { id: 'p1', tasks },
  release_readiness: { plan_id: 'p1', blockers: [{ message: 'Task t2 is not approved' }] },
}

const releases = []
const changes = {
  items: [
    {
      id: 'ch1',
      number: 4,
      status: 'analyzed',
      description: 'Add gift cards',
      created_at: '2026-12-21T13:00:00Z',
      revision: 1,
    },
  ],
}

const audit = {
  quality: { requirement_count: 2, score: 62, breakdown: [] },
  recommendations: [{ id: 'n1' }],
}

describe('buildHealth', () => {
  it('combines scope, quality, baseline, delivery and clarification signals', () => {
    const health = buildHealth({
      requirements,
      clarifications,
      audit,
      baselines,
      workPlan,
      releases,
      changes,
    })
    const factor = Object.fromEntries(health.factors.map((item) => [item.id, item]))
    expect(health.factors).toHaveLength(6)
    expect(factor.scope.value).toBe('1 of 2')
    expect(factor.clarifications.tone).toBe('risk')
    expect(factor.quality.value).toBe('62/100')
    expect(factor.baseline.value).toBe('B1')
    expect(factor.delivery.value).toBe('1 of 2')
    expect(health.counts.blockingClarifications).toBe(1)
    expect(health.counts.openChanges).toBe(1)
    expect(health.score).toBeGreaterThan(0)
    expect(health.score).toBeLessThan(100)
    expect(health.band).toBe('at-risk')
  })

  it('handles an empty project', () => {
    const health = buildHealth({})
    expect(health.score).toBe(0)
    expect(health.factors.every((item) => item.value)).toBe(true)
    expect(health.factors.find((item) => item.id === 'scope').tone).toBe('risk')
  })

  it('reaches a healthy band when every signal is complete', () => {
    const health = buildHealth({
      requirements: [requirements[0]],
      clarifications: [],
      audit: { quality: { requirement_count: 1, score: 100, breakdown: [] }, recommendations: [] },
      baselines,
      workPlan: {
        selected: { id: 'p1', tasks: [{ id: 't1', title: 'Build', status: 'approved' }] },
        release_readiness: { plan_id: 'p1', blockers: [] },
      },
      releases: [{ id: 'rel1', number: 1, plan_id: 'p1', created_at: '2026-12-21T00:00:00Z' }],
      changes: { items: [] },
    })
    expect(health.score).toBe(100)
    expect(health.band).toBe('healthy')
  })
})

describe('buildNotifications', () => {
  it('orders high severity alerts first and links to the workflow step', () => {
    const notifications = buildNotifications({
      project: { status: 'active' },
      requirements,
      clarifications,
      audit,
      workPlan,
      releases,
      changes,
    })
    expect(notifications[0].severity).toBe('high')
    const ids = notifications.map((item) => item.id)
    expect(ids).toContain('clarifications-blocking')
    expect(ids).toContain('release-blockers')
    expect(ids).toContain('tasks-review')
    expect(ids).toContain('requirements-review')
    expect(ids).toContain('changes-decision')
    const decisions = notifications.find((item) => item.id === 'changes-decision')
    expect(decisions.to).toBe('../impact?change=ch1')
    expect(notifications.find((item) => item.id === 'release-blockers').detail).toBe(
      'Task t2 is not approved',
    )
  })

  it('announces a ready release when no blockers remain and no release exists', () => {
    const notifications = buildNotifications({
      project: { status: 'active' },
      requirements: [requirements[0]],
      clarifications: [],
      audit: { quality: { score: 90 }, recommendations: [] },
      workPlan: {
        selected: { id: 'p2', tasks: [{ id: 't1', title: 'Build', status: 'approved' }] },
        release_readiness: { plan_id: 'p2', blockers: [] },
      },
      releases: [],
      changes: { items: [] },
    })
    expect(notifications.map((item) => item.id)).toContain('release-ready')
  })
})

describe('buildActivityFeed', () => {
  it('sorts events newest first across record types', () => {
    const feed = buildActivityFeed({
      requirements,
      clarifications,
      changes,
      baselines,
      releases: [
        {
          id: 'rel1',
          number: 1,
          plan_id: 'p1',
          created_at: '2026-12-21T14:00:00Z',
          approver: { full_name: 'Ada Lovelace' },
        },
      ],
    })
    expect(feed[0].kind).toBe('release')
    expect(feed[0].detail).toBe('Approved by Ada Lovelace')
    expect(feed.some((event) => event.title === 'Question resolved')).toBe(true)
    expect(feed.filter((event) => event.kind === 'requirement')).toHaveLength(2)
    for (let index = 1; index < feed.length; index += 1) {
      expect(Date.parse(feed[index - 1].timestamp)).toBeGreaterThanOrEqual(
        Date.parse(feed[index].timestamp),
      )
    }
  })
})

describe('report exports', () => {
  const project = { id: 'p1', title: 'Gift Shop Modernisation', status: 'active' }
  const data = { requirements, clarifications, audit, baselines, workPlan, releases, changes }
  const report = buildProjectReport(project, data, {
    generatedAt: new Date('2026-12-22T10:00:00Z'),
  })

  it('builds sections from records without inventing rows', () => {
    expect(report.title).toBe('Gift Shop Modernisation')
    expect(report.sections.find((section) => section.title === 'Requirements').rows).toHaveLength(2)
    expect(report.sections.find((section) => section.title === 'Releases').rows).toHaveLength(0)
    expect(report.health.factors).toHaveLength(6)
  })

  it('escapes CSV values and starts with a UTF-8 BOM', () => {
    const csv = reportToCsv(report)
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('"Orders <script>alert(1)</script> export, ""quoted"""')
    const totalLines = csv.split('\r\n')
    expect(totalLines[0]).toBe('\uFEFFProject,Gift Shop Modernisation')
  })

  it('exports formula-like labels as text without changing numeric scores', () => {
    const csv = reportToCsv({
      ...report,
      title: '  + after-hours support',
      sections: [{ title: 'Notes', columns: ['Label'], rows: [['- delayed, review'], ['@ desk']] }],
    })
    expect(csv).toContain("Project,'  + after-hours support")
    expect(csv).toContain(`"'- delayed, review"`)
    expect(csv).toContain("'@ desk")
    expect(csv).toContain(`Health score,${report.health.score}\r\n`)
  })

  it('escapes HTML and produces a printable standalone document', () => {
    const html = reportToHtml(report)
    expect(html).toContain('<!doctype html>')
    expect(html).not.toContain('<script>alert(1)</script>')
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(html).toContain('@media print')
    expect(html).toContain('Health')
    expect(html).toContain('No records')
  })

  it('builds a safe filename and readable timestamps', () => {
    expect(reportFilename({ title: 'Gift Shop / Modernisation!' }, 'csv')).toBe(
      'tenor-gift-shop-modernisation-report.csv',
    )
    expect(formatDateTime('2026-12-22T10:00:00Z')).toContain('Dec')
    expect(relativeTime('2026-12-22T09:40:00Z', Date.parse('2026-12-22T10:00:00Z'))).toBe('20m ago')
  })
})
