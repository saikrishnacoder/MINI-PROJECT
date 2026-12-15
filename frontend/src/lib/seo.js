export const publicPages = {
  '/': {
    image: '/tenor-map.png',
    title: 'Software Requirements & Change Impact | Tenor',
    description:
      'Turn a project brief into software requirements. Review scope, approve baselines, and trace changes to architecture and tests in Tenor.',
  },
  '/product': {
    image: '/tenor-map.png',
    title: 'Requirements Management and Traceability | Tenor',
    description:
      'See how Tenor connects requirements, acceptance criteria, architecture, and tests so teams can review the impact of proposed changes.',
  },
  '/demo': {
    image: '/tenor-map.png',
    title: 'Sample Project | Tenor',
    description:
      'Explore an example software project with approved requirements, a sealed baseline, and a change-impact report.',
  },
  '/ideas': {
    title: 'Startup Ideas with Workflows and Pilot Plans | Tenor',
    description:
      'Explore practical startup ideas with example workflows, public references, and pilot plans. Turn an idea into an editable project brief.',
  },
  '/privacy': {
    title: 'Privacy | Tenor',
    description:
      'How Tenor handles project briefs, Gemini design drafts, saved projects and deletion requests.',
  },
  '/start': {
    title: 'Start a Project | Tenor',
    description:
      'Write or choose a project brief and review a draft of your system, workflow, and success checks in Tenor.',
  },
}

export const privateTitles = {
  '/login': 'Sign in',
  '/register': 'Create an account',
  '/join': 'Project invitation',
  '/trial': 'Review your brief',
  '/shared-prototype': 'Shared prototype',
  '/watch': 'Meridian 38',
  '/projects': 'Projects',
}

export function siteOrigin(value) {
  if (!value) return ''
  const url = new URL(value)
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error('VITE_SITE_URL must be the public HTTPS origin, without a path.')
  }
  return url.origin
}

export function pageMetadata(path, origin, label) {
  const page = Object.hasOwn(publicPages, path) ? publicPages[path] : null
  const canonicalPath = page?.canonicalPath ?? path
  const canonical = page && origin ? new URL(canonicalPath, origin).href : ''
  const canonicalPage = page ? publicPages[canonicalPath] : null
  return {
    title: canonicalPage?.title ?? `${label ?? privateTitles[path] ?? 'Page not found'} | Tenor`,
    description: canonicalPage?.description ?? 'Tenor requirements and change-impact workspace.',
    canonical,
    image: origin && canonicalPage?.image ? new URL(canonicalPage.image, origin).href : '',
    robots: canonical ? 'index, follow' : 'noindex, follow',
  }
}
