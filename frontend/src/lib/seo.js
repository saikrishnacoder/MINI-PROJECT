import { demoRoles, roleDemoPath, viewRoles } from './viewRoles.js'

const mapImage = {
  path: '/tenor-map.png',
  type: 'image/png',
  width: 1200,
  height: 630,
  alt: 'Tenor map connecting a gold requirement square, a white component circle, and a white test diamond on black.',
}

export const publicPages = {
  '/': {
    image: mapImage,
    title: 'Software Requirements & Change Impact | Tenor',
    description:
      'Choose your role to explore a sample software project, review requirements, trace changes, or make an approval decision.',
  },
  '/welcome': {
    image: mapImage,
    title: 'Product Overview | Tenor',
    description:
      'Turn a project brief into software requirements. Review scope, approve baselines, and trace changes to architecture and tests in Tenor.',
  },
  '/product': {
    image: mapImage,
    title: 'Requirements Management and Traceability | Tenor',
    description:
      'Tour Tenor’s requirements, approved baselines, and change reviews. See which components and tests a proposed change affects before your team approves it.',
  },
  '/demo': {
    image: mapImage,
    title: 'Interactive Change Impact Demo | Tenor',
    description:
      'Shorten a sample waitlist hold from 30 to 15 minutes, check the expiry rule, review affected components and tests, and approve a sample baseline.',
  },
  ...Object.fromEntries(
    demoRoles.map((role) => [
      roleDemoPath(role),
      {
        title: `${viewRoles[role].heading} Demo | Tenor`,
        description: `Explore the waitlist project as ${viewRoles[role].title}. ${viewRoles[role].description}`,
      },
    ]),
  ),
  '/ideas': {
    title: 'Startup Ideas with Workflows and Pilot Plans | Tenor',
    description:
      'Explore practical startup ideas with example workflows and pilot plans. Turn an idea into an editable project brief.',
  },
  '/funding': {
    title: 'Startup Funding in India: Grants, Loans & Pilots | Tenor',
    description:
      'Filter Indian startup grants, loans, equity, and cloud credits by sector. Compare funding limits and eligibility, then open official application links.',
  },
  '/privacy': {
    title: 'Privacy | Tenor',
    description:
      'How Tenor handles project briefs, Gemini design drafts, saved projects and deletion requests.',
  },
  '/start': {
    title: 'Turn a Project Brief Into Requirements | Tenor',
    description:
      'Turn a project brief into software requirements. Draft a workflow and success checks with Tenor, or write the requirements yourself.',
  },
}

export const privateTitles = {
  '/login': 'Sign in',
  '/register': 'Create an account',
  '/join': 'Project invitation',
  '/trial': 'Review your brief',
  '/shared-prototype': 'Shared prototype',
  '/projects': 'Projects',
  '/account': 'Account and privacy',
}

const sharedLinks = new Set(['/join', '/shared-prototype'])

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

export function pageMetadata(path, origin, label, ideaPage = null) {
  const page = ideaPage ?? (Object.hasOwn(publicPages, path) ? publicPages[path] : null)
  const canonicalPath = page?.canonicalPath ?? path
  const canonical = page && origin ? new URL(canonicalPath, origin).href : ''
  const canonicalPage = page?.canonicalPath ? publicPages[canonicalPath] : page
  return {
    title: canonicalPage?.title ?? `${label ?? privateTitles[path] ?? 'Page not found'} | Tenor`,
    description: canonicalPage?.description ?? 'Tenor requirements and change-impact workspace.',
    canonical,
    image:
      canonical && canonicalPage.image
        ? { ...canonicalPage.image, url: new URL(canonicalPage.image.path, origin).href }
        : null,
    robots: canonical
      ? 'index, follow'
      : sharedLinks.has(path)
        ? 'noindex, nofollow'
        : 'noindex, follow',
  }
}

export function structuredData(path, { canonical, title, description, image }) {
  if (!canonical) return null
  const home = new URL('/', canonical).href
  if (path === '/') {
    return { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Tenor', url: home }
  }
  if (path === '/product') {
    return {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Tenor',
      url: canonical,
      description,
      image: image?.url,
      applicationCategory: 'DeveloperApplication',
    }
  }
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    url: canonical,
    name: title,
    description,
    isPartOf: { '@type': 'WebSite', name: 'Tenor', url: home },
  }
}

export function socialMetadata({ title, description, canonical, image }) {
  return [
    ['property', 'og:title', canonical ? title : ''],
    ['property', 'og:description', canonical ? description : ''],
    ['property', 'og:url', canonical],
    ['property', 'og:image', image?.url],
    ['property', 'og:image:type', image?.type],
    ['property', 'og:image:width', image && String(image.width)],
    ['property', 'og:image:height', image && String(image.height)],
    ['property', 'og:image:alt', image?.alt],
    ['name', 'twitter:card', canonical ? (image ? 'summary_large_image' : 'summary') : ''],
    ['name', 'twitter:title', canonical ? title : ''],
    ['name', 'twitter:description', canonical ? description : ''],
    ['name', 'twitter:image', image?.url],
    ['name', 'twitter:image:alt', image?.alt],
  ]
}
