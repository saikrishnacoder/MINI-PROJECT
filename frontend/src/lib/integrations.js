/**
 * Per-project links to GitHub and Jira, saved in this browser so the workspace can jump
 * from a requirement key to matching issues without storing access tokens client-side.
 */

const PREFIX = 'tenor.integrations.'

const emptySettings = () => ({ githubRepo: '', jiraSite: '', jiraProject: '' })

function storage() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/**
 * @param {string} projectId
 */
export function readIntegrations(projectId) {
  const store = storage()
  if (!store || !projectId) return emptySettings()
  try {
    const raw = store.getItem(`${PREFIX}${projectId}`)
    if (!raw) return emptySettings()
    const parsed = JSON.parse(raw)
    return {
      githubRepo: typeof parsed?.githubRepo === 'string' ? parsed.githubRepo : '',
      jiraSite: typeof parsed?.jiraSite === 'string' ? parsed.jiraSite : '',
      jiraProject: typeof parsed?.jiraProject === 'string' ? parsed.jiraProject : '',
    }
  } catch {
    return emptySettings()
  }
}

/**
 * @param {string} projectId
 * @param {{ githubRepo?: string, jiraSite?: string, jiraProject?: string }} settings
 */
export function saveIntegrations(projectId, settings) {
  const store = storage()
  if (!store || !projectId) return false
  const cleaned = {
    githubRepo: normalizeGitHubRepo(settings.githubRepo) ?? '',
    jiraSite: normalizeJiraSite(settings.jiraSite) ?? '',
    jiraProject: normalizeJiraProject(settings.jiraProject) ?? '',
  }
  try {
    if (!cleaned.githubRepo && !cleaned.jiraSite && !cleaned.jiraProject) {
      store.removeItem(`${PREFIX}${projectId}`)
    } else {
      store.setItem(`${PREFIX}${projectId}`, JSON.stringify(cleaned))
    }
    return true
  } catch {
    return false
  }
}

/**
 * Accept a repository URL or an "owner/repo" pair.
 *
 * @param {string} value
 * @returns {string|null}
 */
export function normalizeGitHubRepo(value) {
  const trimmed = String(value ?? '').trim()
  if (!trimmed) return null
  const fromUrl = trimmed.match(
    /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/i,
  )
  const pair = trimmed.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/)
  const match = fromUrl ?? pair
  if (!match) return null
  const [, owner, repo] = match
  if (!owner || !repo || owner.startsWith('.') || repo.startsWith('.')) return null
  return `${owner}/${repo}`
}

/**
 * @param {string} value
 * @returns {string|null} origin such as "https://your-team.atlassian.net"
 */
export function normalizeJiraSite(value) {
  const trimmed = String(value ?? '').trim()
  if (!trimmed) return null
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
    if (url.protocol !== 'https:') return null
    if (url.pathname && url.pathname !== '/') return null
    return url.origin
  } catch {
    return null
  }
}

/**
 * @param {string} value
 * @returns {string|null}
 */
export function normalizeJiraProject(value) {
  const trimmed = String(value ?? '')
    .trim()
    .toUpperCase()
  return /^[A-Z][A-Z0-9_]{1,9}$/.test(trimmed) ? trimmed : null
}

/**
 * Validate a settings draft before saving.
 *
 * @param {{ githubRepo?: string, jiraSite?: string, jiraProject?: string }} draft
 * @returns {{ ok: boolean, errors: Record<string, string>, settings: { githubRepo: string, jiraSite: string, jiraProject: string } }}
 */
export function validateIntegrations(draft = {}) {
  const errors = {}
  const githubRaw = String(draft.githubRepo ?? '').trim()
  const jiraSiteRaw = String(draft.jiraSite ?? '').trim()
  const jiraProjectRaw = String(draft.jiraProject ?? '').trim()

  const githubRepo = githubRaw ? normalizeGitHubRepo(githubRaw) : ''
  if (githubRaw && !githubRepo)
    errors.githubRepo = 'Use owner/repo or a https://github.com/owner/repo URL.'
  if (!githubRepo) errors.githubRepo = errors.githubRepo ?? ''

  const jiraSite = jiraSiteRaw ? normalizeJiraSite(jiraSiteRaw) : ''
  if (jiraSiteRaw && !jiraSite)
    errors.jiraSite = 'Use an https Jira site such as your-team.atlassian.net.'
  const jiraProject = jiraProjectRaw ? normalizeJiraProject(jiraProjectRaw) : ''
  if (jiraProjectRaw && !jiraProject) errors.jiraProject = 'Use a Jira project key such as TENOR.'
  if ((jiraSite && !jiraProject) || (!jiraSite && jiraProject)) {
    const message = 'Add both the Jira site and project key.'
    errors.jiraSite = message
    errors.jiraProject = message
  }

  return {
    ok: Object.values(errors).every((message) => !message),
    errors: Object.fromEntries(Object.entries(errors).filter(([, message]) => message)),
    settings: {
      githubRepo: githubRepo ?? '',
      jiraSite: jiraSite ?? '',
      jiraProject: jiraProject ?? '',
    },
  }
}

/**
 * Deep links for a requirement key. Only configured tools produce links.
 *
 * @param {{ githubRepo?: string, jiraSite?: string, jiraProject?: string }} settings
 * @param {string} key
 */
export function integrationLinks(settings = {}, key = '') {
  const links = []
  const githubRepo = normalizeGitHubRepo(settings.githubRepo)
  if (githubRepo) {
    const query = key ? encodeURIComponent(`"${key}"`) : ''
    links.push({
      id: 'github',
      label: 'GitHub issues',
      href: `https://github.com/${githubRepo}/issues${query ? `?q=${query}` : ''}`,
      detail: githubRepo,
    })
    links.push({
      id: 'github-new',
      label: 'New GitHub issue',
      href: `https://github.com/${githubRepo}/issues/new${key ? `?title=${encodeURIComponent(key)}` : ''}`,
      detail: 'Prefills the requirement key',
    })
  }
  const jiraSite = normalizeJiraSite(settings.jiraSite)
  const jiraProject = normalizeJiraProject(settings.jiraProject)
  if (jiraSite && jiraProject) {
    const jql = key
      ? `project = ${jiraProject} AND text ~ "${key.replaceAll('"', '')}" ORDER BY updated DESC`
      : `project = ${jiraProject} ORDER BY updated DESC`
    links.push({
      id: 'jira',
      label: 'Jira issues',
      href: `${jiraSite}/issues/?jql=${encodeURIComponent(jql)}`,
      detail: `${jiraProject} · ${new URL(jiraSite).host}`,
    })
  }
  return links
}
