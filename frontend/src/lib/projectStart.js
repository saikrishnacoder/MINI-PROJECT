const draftKey = 'tenor.project-start.v1'
const returnQuery = '?returnTo=project-start'
let currentDraft

export const projectStartPath = '/start'
export const projectTrialPath = '/trial'
export const sampleProjectSlug = 'appointment-waitlist'
export const sampleProjectPath = `${projectTrialPath}?sample=${sampleProjectSlug}`
export const projectStartSignIn = `/login${returnQuery}`
export const projectBriefLimit = 20000

export const trialFields = [
  {
    key: 'users',
    label: 'Who will use it?',
    heading: 'Users',
    hint: 'Name the people who will use the first version.',
  },
  {
    key: 'task',
    label: 'What should they be able to do?',
    heading: 'First task',
    hint: 'Describe one action the first version should support.',
  },
  {
    key: 'outcome',
    label: 'How will you know it works?',
    heading: 'Success check',
    hint: 'Describe something you could observe or test.',
  },
]

export function reviewedBrief(draft) {
  const notes = trialFields.flatMap(({ key, heading }) => {
    const value = draft.trial?.[key]?.trim()
    return value ? [`${heading}\n${value}`] : []
  })
  return [draft.brief.trim(), ...notes].join('\n\n')
}

// These legacy entry links bypass the prerendered homepage.
export function homeRedirect({ hash, search, state }) {
  const params = new URLSearchParams(search)
  if (hash === '#homepage-map' || params.get('map') === 'save') return '/product'
  if (params.has('idea') || state?.idea) return projectStartPath
  if (
    [
      '#walkthrough',
      '#story',
      '#use-cases',
      '#resources',
      '#compare',
      '#faq',
      '#waitlist-preview',
      '#hold-time',
    ].includes(hash)
  )
    return '/welcome'
  return null
}

export function projectStartAuthQuery(search) {
  return new URLSearchParams(search).get('returnTo') === 'project-start' ? returnQuery : ''
}

export function readProjectDraft() {
  if (currentDraft !== undefined) return currentDraft
  try {
    const draft = JSON.parse(window.sessionStorage.getItem(draftKey))
    if (typeof draft?.title === 'string' && typeof draft?.brief === 'string') return draft
  } catch {
    // A draft can still travel through sign-in in the current page session.
  }
  return null
}

export function saveProjectDraft(draft) {
  currentDraft = draft
  try {
    if (draft) window.sessionStorage.setItem(draftKey, JSON.stringify(draft))
    else window.sessionStorage.removeItem(draftKey)
  } catch {
    // Keep the in-memory draft available if the browser blocks storage.
  }
}
