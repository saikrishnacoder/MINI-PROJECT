/**
 * Team directory helpers and stakeholder update drafts for sharing project status.
 */

const ROLE_LABELS = {
  owner: 'Founder',
  editor: 'Requirements analyst',
  developer: 'IT / Developer',
  approver: 'Client approver',
  viewer: 'Collaborator',
}

/**
 * @param {string} role
 */
export function roleLabel(role) {
  return ROLE_LABELS[role] ?? role ?? 'Member'
}

/**
 * Normalize team records and mark which member is the signed-in account.
 *
 * @param {any[]} team
 * @param {{ currentEmail?: string | null }} [options]
 */
export function teamMembers(team, { currentEmail } = {}) {
  const viewer = String(currentEmail ?? '')
    .trim()
    .toLowerCase()
  return (Array.isArray(team) ? team : [])
    .filter((member) => String(member?.email ?? '').trim() !== '')
    .map((member) => {
      const email = String(member.email).trim()
      return {
        id: member.user_id ?? email,
        email,
        name: member.full_name || email,
        role: member.role ?? 'viewer',
        roleLabel: roleLabel(member.role),
        isCurrentUser: viewer !== '' && email.toLowerCase() === viewer,
      }
    })
}

/**
 * Default notification recipients: every teammate except the signed-in account.
 *
 * @param {ReturnType<typeof teamMembers>} members
 */
export function defaultRecipients(members) {
  return members.filter((member) => !member.isCurrentUser).map((member) => member.email)
}

/**
 * @param {{ project?: any, health?: any, notifications?: any[], senderEmail?: string, generatedAt?: Date, projectUrl?: string }} input
 */
export function buildStakeholderUpdate({
  project,
  health,
  notifications = [],
  senderEmail = '',
  generatedAt = new Date(),
  projectUrl = '',
} = {}) {
  const title = project?.title || 'Untitled project'
  const score = health?.score ?? 0
  const label = health?.label ?? 'Status'
  const subject = `[Tenor] ${title}: ${label} (${score}/100)`
  const date = generatedAt instanceof Date ? generatedAt : new Date(generatedAt)
  const dateText = Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)

  const lines = [
    'Hi team,',
    '',
    `Here is the current status of "${title}"${dateText ? ` (${dateText})` : ''}.`,
    '',
    `Health: ${score}/100 — ${label}. ${health?.summary ?? ''}`.trim(),
    '',
  ]

  if (notifications.length) {
    lines.push('Needs attention:')
    for (const item of notifications.slice(0, 8)) {
      const detail = item.detail ? `: ${item.detail}` : ''
      lines.push(`- [${String(item.severity ?? 'info').toUpperCase()}] ${item.title}${detail}`)
    }
    lines.push('')
  } else {
    lines.push('No items need attention right now.', '')
  }

  if (projectUrl) lines.push(`Open the project: ${projectUrl}`, '')
  lines.push('Thanks,', senderEmail || 'Tenor')
  return { subject, body: lines.join('\n') }
}

/**
 * @param {{ to?: string[], subject?: string, body?: string }} input
 */
export function buildMailtoUrl({ to = [], subject = '', body = '' } = {}) {
  const recipients = to
    .map((value) => String(value).trim())
    .filter(Boolean)
    .join(',')
  return `mailto:${recipients}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

/**
 * Plain-text version of the update for pasting into chat or another tool.
 */
export function updateToText(update, recipients = []) {
  return [`To: ${recipients.join(', ')}`, `Subject: ${update.subject}`, '', update.body].join('\n')
}
