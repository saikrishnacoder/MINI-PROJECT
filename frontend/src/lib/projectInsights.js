/**
 * Derived views over a project's saved records: health, notifications, activity and reports.
 * Every value comes from records the API already owns; nothing here invents project state.
 */

const REQUIREMENT_OPEN = ['draft', 'in_review']
const CHANGE_OPEN = ['draft', 'analyzed']
const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 }
const HEALTH_BANDS = [
  { min: 85, band: 'healthy', label: 'Healthy' },
  { min: 60, band: 'watch', label: 'Needs attention' },
  { min: 0, band: 'at-risk', label: 'At risk' },
]

const asArray = (value) => (Array.isArray(value) ? value : [])

function timeValue(iso) {
  const parsed = Date.parse(iso ?? '')
  return Number.isFinite(parsed) ? parsed : 0
}

function latestOf(records, compare) {
  return asArray(records).reduce((best, item) => {
    if (!best) return item
    return compare(item, best) > 0 ? item : best
  }, null)
}

function ratio(part, whole) {
  return whole > 0 ? part / whole : 0
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

/**
 * @param {object} input
 * @param {any[]} [input.requirements]
 * @param {any[]} [input.clarifications]
 * @param {any} [input.audit]
 * @param {any[]} [input.baselines]
 * @param {any} [input.workPlan]
 * @param {any[]} [input.releases]
 * @param {{ items?: any[] }} [input.changes]
 * @param {any} [input.project]
 */
export function buildHealth({
  requirements,
  clarifications,
  audit,
  baselines,
  workPlan,
  releases,
  changes,
} = {}) {
  const requirementList = asArray(requirements)
  const clarificationList = asArray(clarifications)
  const baselineList = asArray(baselines)
  const releaseList = asArray(releases)
  const changeList = asArray(changes?.items)
  const tasks = asArray(workPlan?.selected?.tasks)
  const readiness = workPlan?.release_readiness

  const approved = requirementList.filter(
    ({ current_status }) => current_status === 'approved',
  ).length
  const openRequirements = requirementList.filter(({ current_status }) =>
    REQUIREMENT_OPEN.includes(current_status),
  ).length
  const openClarifications = clarificationList.filter(({ status }) => status === 'open')
  const blockingClarifications = openClarifications.filter(({ blocking }) => blocking).length
  const qualityScore = typeof audit?.quality?.score === 'number' ? audit.quality.score : null
  const nfrRecommendations = asArray(audit?.recommendations).length
  const latestBaseline = latestOf(baselineList, (a, b) => (a.version ?? 0) - (b.version ?? 0))
  const approvedTasks = tasks.filter(({ status }) => status === 'approved').length
  const submittedTasks = tasks.filter(({ status }) => status === 'submitted').length
  const blockers = asArray(readiness?.blockers)
  const openChanges = changeList.filter(({ status }) => CHANGE_OPEN.includes(status)).length
  const latestRelease = latestOf(releaseList, (a, b) => (a.number ?? 0) - (b.number ?? 0))

  const factors = [
    {
      id: 'scope',
      label: 'Scope approved',
      value: requirementList.length ? `${approved} of ${requirementList.length}` : 'None yet',
      detail: requirementList.length
        ? openRequirements
          ? `${openRequirements} still need a decision.`
          : 'Every requirement has a decision.'
        : 'Draft or import requirements to start.',
      tone:
        requirementList.length && approved === requirementList.length
          ? 'ok'
          : requirementList.length
            ? 'warn'
            : 'risk',
      to: '../requirements',
      share: ratio(approved, requirementList.length),
    },
    {
      id: 'clarifications',
      label: 'Blocking questions',
      value: blockingClarifications ? String(blockingClarifications) : 'None',
      detail: blockingClarifications
        ? 'Answers are needed before scope can be sealed.'
        : openClarifications.length
          ? `${openClarifications.length} non-blocking question${openClarifications.length === 1 ? '' : 's'} open.`
          : 'No open clarification questions.',
      tone: blockingClarifications
        ? 'risk'
        : !requirementList.length
          ? 'warn'
          : openClarifications.length
            ? 'warn'
            : 'ok',
      to: '../clarifications',
      share: !requirementList.length
        ? 0
        : blockingClarifications
          ? clamp(1 - blockingClarifications * 0.25, 0, 1)
          : 1,
    },
    {
      id: 'quality',
      label: 'Requirement quality',
      value: qualityScore === null ? 'Not scored' : `${qualityScore}/100`,
      detail:
        qualityScore === null
          ? 'Run the requirement audit to see a score.'
          : nfrRecommendations
            ? `${nfrRecommendations} non-functional recommendation${nfrRecommendations === 1 ? '' : 's'} to review.`
            : 'Audit findings are up to date.',
      tone:
        qualityScore === null
          ? 'warn'
          : qualityScore >= 85
            ? 'ok'
            : qualityScore >= 65
              ? 'warn'
              : 'risk',
      to: '../audit',
      share: qualityScore === null ? 0 : qualityScore / 100,
    },
    {
      id: 'baseline',
      label: 'Sealed baseline',
      value: latestBaseline ? `B${latestBaseline.version}` : 'Not sealed',
      detail: latestBaseline
        ? `${asArray(latestBaseline.manifest?.requirements).length} requirements recorded at seal time.`
        : 'Seal an approved baseline before building.',
      tone: latestBaseline ? 'ok' : 'risk',
      to: '../baselines',
      share: latestBaseline ? 1 : 0,
    },
    {
      id: 'delivery',
      label: 'Delivery progress',
      value: tasks.length ? `${approvedTasks} of ${tasks.length}` : 'No plan',
      detail: !tasks.length
        ? 'Generate a work plan from the sealed baseline.'
        : blockers.length
          ? `${blockers.length} release blocker${blockers.length === 1 ? '' : 's'} remain.`
          : submittedTasks
            ? `${submittedTasks} task${submittedTasks === 1 ? '' : 's'} await review.`
            : 'Tasks are approved.',
      tone: !tasks.length
        ? 'warn'
        : blockers.length
          ? 'risk'
          : approvedTasks === tasks.length
            ? 'ok'
            : 'warn',
      to: '../work-plan',
      share: ratio(approvedTasks, tasks.length),
    },
    {
      id: 'release',
      label: 'Release',
      value: latestRelease ? `R${latestRelease.number}` : 'Not released',
      detail: latestRelease
        ? `Signed ${formatDate(latestRelease.created_at)}.`
        : 'No release has been signed off yet.',
      tone: latestRelease ? 'ok' : 'warn',
      to: '../releases',
      share: latestRelease ? 1 : 0,
    },
  ]

  const weights = {
    scope: 25,
    clarifications: 15,
    quality: 15,
    baseline: 15,
    delivery: 20,
    release: 10,
  }
  const score = Math.round(
    factors.reduce((total, factor) => total + factor.share * (weights[factor.id] ?? 0), 0),
  )
  const { band, label } = HEALTH_BANDS.find((entry) => score >= entry.min)
  const summary =
    band === 'healthy'
      ? 'Scope, quality and delivery signals are in good shape.'
      : band === 'watch'
        ? 'A few checks need attention before the next milestone.'
        : 'Blockers are holding up a confident release.'

  return {
    score,
    band,
    label,
    summary,
    factors: factors.map(({ id, label, value, detail, tone, to }) => ({
      id,
      label,
      value,
      detail,
      tone,
      to,
    })),
    counts: {
      requirements: requirementList.length,
      approved,
      openRequirements,
      blockingClarifications,
      openClarifications: openClarifications.length,
      qualityScore,
      nfrRecommendations,
      baselines: baselineList.length,
      tasks: tasks.length,
      approvedTasks,
      submittedTasks,
      blockers: blockers.length,
      releases: releaseList.length,
      openChanges,
      openBlockers: blockers,
    },
  }
}

/**
 * Alerts derived from the project's current records, most urgent first.
 *
 * @param {Parameters<typeof buildHealth>[0]} data
 */
export function buildNotifications({
  project,
  requirements,
  clarifications,
  audit,
  workPlan,
  releases,
  changes,
} = {}) {
  const requirementList = asArray(requirements)
  const clarificationList = asArray(clarifications)
  const changeList = asArray(changes?.items)
  const tasks = asArray(workPlan?.selected?.tasks)
  const readiness = workPlan?.release_readiness
  const blockers = asArray(readiness?.blockers)
  const notifications = []

  const blocking = clarificationList.filter(
    ({ status, blocking: isBlocking }) => status === 'open' && isBlocking,
  )
  if (blocking.length) {
    notifications.push({
      id: 'clarifications-blocking',
      severity: 'high',
      title: `${blocking.length} blocking clarification${blocking.length === 1 ? '' : 's'} need answers`,
      detail: blocking[0].question,
      to: '../clarifications',
      action: 'Answer questions',
    })
  }

  const qualityScore = typeof audit?.quality?.score === 'number' ? audit.quality.score : null
  if (qualityScore !== null && qualityScore < 70) {
    notifications.push({
      id: 'quality-low',
      severity: 'high',
      title: `Requirement quality score is ${qualityScore}/100`,
      detail: 'Review the audit findings before sealing a baseline.',
      to: '../audit',
      action: 'Open audit',
    })
  }
  if (asArray(audit?.recommendations).length) {
    notifications.push({
      id: 'nfr-recommendations',
      severity: 'medium',
      title: `${audit.recommendations.length} non-functional requirement recommendation${
        audit.recommendations.length === 1 ? '' : 's'
      }`,
      detail: 'Decide which recommendations to add to the scope.',
      to: '../audit',
      action: 'Review recommendations',
    })
  }

  if (blockers.length) {
    notifications.push({
      id: 'release-blockers',
      severity: 'high',
      title: `${blockers.length} release blocker${blockers.length === 1 ? '' : 's'} remain`,
      detail: blockers[0]?.message,
      to: '../work-plan',
      action: 'Open work plan',
    })
  }

  const submittedTasks = tasks.filter(({ status }) => status === 'submitted')
  if (submittedTasks.length) {
    notifications.push({
      id: 'tasks-review',
      severity: 'medium',
      title: `${submittedTasks.length} task${submittedTasks.length === 1 ? '' : 's'} await review`,
      detail: submittedTasks[0].title,
      to: '../work-plan',
      action: 'Review tasks',
    })
  }

  const pendingRequirements = requirementList.filter(({ current_status }) =>
    REQUIREMENT_OPEN.includes(current_status),
  )
  if (pendingRequirements.length) {
    notifications.push({
      id: 'requirements-review',
      severity: 'medium',
      title: `${pendingRequirements.length} requirement${pendingRequirements.length === 1 ? '' : 's'} need a decision`,
      detail: pendingRequirements[0].current_version?.text,
      to: '../requirements',
      action: 'Open requirements',
    })
  }

  const analyzedChanges = changeList.filter(({ status }) => status === 'analyzed')
  if (analyzedChanges.length) {
    notifications.push({
      id: 'changes-decision',
      severity: 'medium',
      title: `${analyzedChanges.length} analyzed change${analyzedChanges.length === 1 ? '' : 's'} ready for decision`,
      detail: `CR-${analyzedChanges[0].number}: ${analyzedChanges[0].description}`,
      to: `../impact?change=${analyzedChanges[0].id}`,
      action: 'Review change',
    })
  }

  const planId = readiness?.plan_id
  const releaseForPlan = asArray(releases).some(({ plan_id }) => plan_id && plan_id === planId)
  if (planId && !blockers.length && !releaseForPlan) {
    notifications.push({
      id: 'release-ready',
      severity: 'low',
      title: 'Release is ready for sign-off',
      detail: 'All tasks are approved and no blockers remain on the latest plan.',
      to: '../releases',
      action: 'Sign off release',
    })
  }

  if (project?.status === 'draft' && !requirementList.length) {
    notifications.push({
      id: 'start-requirements',
      severity: 'low',
      title: 'Turn the brief into requirements',
      detail: 'Import the draft design or write the first requirement.',
      to: '../requirements',
      action: 'Get started',
    })
  }

  return notifications.sort(
    (a, b) =>
      (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9) ||
      a.id.localeCompare(b.id),
  )
}

/**
 * Timeline of saved project events, newest first.
 *
 * @param {object} data
 * @returns {Array<{ id: string, kind: string, title: string, detail: string, timestamp: string, to: string }>}
 */
export function buildActivityFeed({
  requirements,
  clarifications,
  changes,
  baselines,
  releases,
} = {}) {
  const events = []

  for (const requirement of asArray(requirements)) {
    const version = requirement.current_version
    if (!version?.created_at) continue
    events.push({
      id: `requirement-${requirement.id}-v${version.version_number}`,
      kind: 'requirement',
      title: `${requirement.key} · ${String(requirement.current_status ?? 'updated').replaceAll('_', ' ')}`,
      detail: version.text ?? '',
      timestamp: version.created_at,
      to: '../requirements',
    })
  }

  for (const clarification of asArray(clarifications)) {
    if (clarification.created_at) {
      events.push({
        id: `clarification-open-${clarification.id}`,
        kind: 'clarification',
        title: clarification.blocking ? 'Blocking question raised' : 'Question raised',
        detail: clarification.question ?? '',
        timestamp: clarification.created_at,
        to: '../clarifications',
      })
    }
    if (clarification.resolved_at) {
      events.push({
        id: `clarification-resolved-${clarification.id}`,
        kind: 'clarification',
        title: `Question ${clarification.status ?? 'resolved'}`,
        detail: clarification.answer ?? clarification.question ?? '',
        timestamp: clarification.resolved_at,
        to: '../clarifications',
      })
    }
  }

  for (const change of asArray(changes?.items)) {
    if (!change.created_at) continue
    events.push({
      id: `change-${change.id}-r${change.revision ?? 1}`,
      kind: 'change',
      title: `Change CR-${change.number} · ${change.status}`,
      detail: change.description ?? '',
      timestamp: change.created_at,
      to: `../impact?change=${change.id}`,
    })
  }

  for (const baseline of asArray(baselines)) {
    if (!baseline.created_at) continue
    events.push({
      id: `baseline-${baseline.id}`,
      kind: 'baseline',
      title: `Baseline B${baseline.version} sealed`,
      detail: `${asArray(baseline.manifest?.requirements).length} requirements captured in the baseline`,
      timestamp: baseline.created_at,
      to: '../baselines',
    })
  }

  for (const release of asArray(releases)) {
    if (!release.created_at) continue
    const approver = release.approver?.full_name || release.approver?.email || 'an approver'
    events.push({
      id: `release-${release.id}`,
      kind: 'release',
      title: `Release R${release.number} signed off`,
      detail: `Approved by ${approver}`,
      timestamp: release.created_at,
      to: '../releases',
    })
  }

  return events.sort((a, b) => timeValue(b.timestamp) - timeValue(a.timestamp))
}

/**
 * @param {Date|number|string} value
 */
export function formatDate(value) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return 'Unknown date'
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }).format(date)
}

/**
 * @param {Date|number|string} value
 */
export function formatDateTime(value) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return 'Unknown date'
  return new Intl.DateTimeFormat('en', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(date)
}

/**
 * @param {string} iso
 * @param {number} [now]
 */
export function relativeTime(iso, now = Date.now()) {
  const then = timeValue(iso)
  if (!then) return 'Unknown time'
  const seconds = Math.max(0, Math.round((now - then) / 1000))
  if (seconds < 60) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days}d ago`
  return formatDate(iso)
}

/**
 * A portable report built from current records. Rows are plain strings for CSV and HTML output.
 *
 * @param {object} project
 * @param {Parameters<typeof buildHealth>[0]} data
 * @param {{ generatedAt?: Date }} [options]
 */
export function buildProjectReport(project = {}, data = {}, { generatedAt = new Date() } = {}) {
  const health = buildHealth(data)
  const requirements = asArray(data.requirements)
  const clarifications = asArray(data.clarifications)
  const baselines = asArray(data.baselines)
  const releases = asArray(data.releases)
  const changes = asArray(data.changes?.items)
  const tasks = asArray(data.workPlan?.selected?.tasks)

  const sections = [
    {
      title: 'Requirements',
      columns: ['Key', 'Status', 'Priority', 'Requirement', 'Acceptance criterion'],
      rows: requirements.map((item) => [
        item.key,
        item.current_status,
        item.priority ?? item.current_version?.type ?? '',
        item.current_version?.text ?? '',
        item.current_version?.acceptance_criterion ?? '',
      ]),
    },
    {
      title: 'Clarifications',
      columns: ['Status', 'Blocking', 'Question', 'Answer'],
      rows: clarifications.map((item) => [
        item.status,
        item.blocking ? 'Yes' : 'No',
        item.question ?? '',
        item.answer ?? '',
      ]),
    },
    {
      title: 'Baselines',
      columns: ['Version', 'Requirements', 'Sealed at', 'Hash'],
      rows: baselines.map((item) => [
        `B${item.version}`,
        String(asArray(item.manifest?.requirements).length),
        formatDateTime(item.created_at),
        item.hash ?? '',
      ]),
    },
    {
      title: 'Work plan',
      columns: ['Task', 'Status', 'Assignee'],
      rows: tasks.map((item) => [item.title ?? '', item.status ?? '', item.assignee_id ?? '']),
    },
    {
      title: 'Releases',
      columns: ['Release', 'Signed at', 'Approver', 'Plan'],
      rows: releases.map((item) => [
        `R${item.number}`,
        formatDateTime(item.created_at),
        item.approver?.full_name || item.approver?.email || '',
        item.plan_id ?? '',
      ]),
    },
    {
      title: 'Changes',
      columns: ['Change', 'Status', 'Description', 'Created'],
      rows: changes.map((item) => [
        `CR-${item.number}`,
        item.status ?? '',
        item.description ?? '',
        formatDateTime(item.created_at),
      ]),
    },
  ]

  return {
    title: project?.title || 'Untitled project',
    generatedAt: generatedAt instanceof Date ? generatedAt : new Date(generatedAt),
    project: {
      id: project?.id ?? '',
      status: project?.status ?? '',
      workflowStage: project?.workflow_stage ?? '',
      deadline: project?.deadline ?? '',
    },
    health: {
      score: health.score,
      label: health.label,
      summary: health.summary,
      factors: health.factors,
    },
    sections,
  }
}

function csvCell(value) {
  let text = value === null || value === undefined ? '' : String(value)
  // Keep user-supplied labels as text when a spreadsheet opens the CSV.
  if (typeof value === 'string' && /^(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/u.test(text)) {
    text = "'" + text
  }
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/**
 * @param {ReturnType<typeof buildProjectReport>} report
 */
export function reportToCsv(report) {
  const lines = []
  lines.push([csvCell('Project'), csvCell(report.title)].join(','))
  lines.push([csvCell('Generated'), csvCell(report.generatedAt.toISOString())].join(','))
  lines.push([csvCell('Health score'), csvCell(report.health.score)].join(','))
  lines.push([csvCell('Health summary'), csvCell(report.health.summary)].join(','))
  lines.push('')
  for (const section of report.sections) {
    lines.push(csvCell(section.title))
    lines.push(section.columns.map(csvCell).join(','))
    if (!section.rows.length) lines.push(csvCell('No records'))
    for (const row of section.rows) lines.push(row.map(csvCell).join(','))
    lines.push('')
  }
  return `\uFEFF${lines.join('\r\n')}`
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

/**
 * A print-ready HTML report: open in a browser and print or save as PDF.
 *
 * @param {ReturnType<typeof buildProjectReport>} report
 */
export function reportToHtml(report) {
  const factorRows = report.health.factors
    .map(
      (factor) =>
        `<tr><th scope="row">${escapeHtml(factor.label)}</th><td>${escapeHtml(factor.value)}</td><td>${escapeHtml(factor.detail)}</td></tr>`,
    )
    .join('\n')
  const sections = report.sections
    .map((section) => {
      const head = section.columns
        .map((column) => `<th scope="col">${escapeHtml(column)}</th>`)
        .join('')
      const body = section.rows.length
        ? section.rows
            .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
            .join('\n')
        : `<tr><td colspan="${section.columns.length}">No records</td></tr>`
      return `<section>
<h2>${escapeHtml(section.title)}</h2>
<table>
<thead><tr>${head}</tr></thead>
<tbody>
${body}
</tbody>
</table>
</section>`
    })
    .join('\n')

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(report.title)} · Tenor report</title>
<style>
body { margin: 2rem auto; max-width: 960px; padding: 0 1.25rem; color: #141414; font: 14px/1.5 ui-sans-serif, system-ui, sans-serif; }
h1 { margin-bottom: 0.25rem; font-size: 1.75rem; }
h2 { margin-top: 2rem; padding-bottom: 0.35rem; border-bottom: 2px solid #141414; font-size: 1.1rem; }
p.meta { color: #555; }
p.summary { padding: 0.75rem 1rem; border: 1px solid #c9c2b2; border-radius: 6px; background: #f7f3ea; }
table { width: 100%; border-collapse: collapse; margin-top: 0.75rem; }
th, td { padding: 0.45rem 0.5rem; border: 1px solid #cfc8b8; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
thead th { background: #f0eadc; }
@media print { body { margin: 0; max-width: none; } h2 { break-after: avoid; } tr { break-inside: avoid; } }
</style>
</head>
<body>
<h1>${escapeHtml(report.title)}</h1>
<p class="meta">Tenor project report · generated ${escapeHtml(formatDateTime(report.generatedAt))}${report.project.status ? ` · status ${escapeHtml(report.project.status)}` : ''}</p>
<p class="summary"><strong>Health ${escapeHtml(report.health.score)}/100 · ${escapeHtml(report.health.label)}.</strong> ${escapeHtml(report.health.summary)}</p>
<table>
<thead><tr><th scope="col">Signal</th><th scope="col">Value</th><th scope="col">Detail</th></tr></thead>
<tbody>
${factorRows}
</tbody>
</table>
${sections}
</body>
</html>`
}

export function reportFilename(project, extension) {
  const slug =
    String(project?.title ?? 'project')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'project'
  return `tenor-${slug}-report.${extension}`
}

/**
 * Trigger a browser download for generated text. Returns false outside a browser.
 *
 * @param {string} filename
 * @param {string} content
 * @param {string} mime
 */
export function downloadTextFile(filename, content, mime) {
  if (typeof document === 'undefined' || typeof URL?.createObjectURL !== 'function') return false
  const blob = new Blob([content], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
  return true
}
