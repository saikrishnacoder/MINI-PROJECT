import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

import { PROJECT_SECTIONS } from '../lib/projectSections.js'
import { trackEvent } from '../lib/analytics.js'

const publicPages = {
  '/ideas': {
    title: 'Startup ideas | Tenor',
    description:
      'Explore startup problems, basic workflows, and pilot plans you can turn into project briefs.',
  },
  '/': {
    title: 'Tenor | Requirements and change impact',
    description:
      'Start with a project brief, review and approve requirements, then trace changes through the design and tests.',
  },
  '/start': {
    title: 'Start a project | Tenor',
    description:
      'Write a project brief and carry it into requirements intake in your private Tenor workspace.',
  },
  '/product': {
    title: 'How Tenor works | Tenor',
    description:
      'Explore how Tenor connects approved requirements to architecture, tests, and changes.',
  },
}

const privateTitles = {
  '/login': 'Sign in',
  '/register': 'Create an account',
  '/trial': 'Review your brief',
  '/watch': 'Meridian 38',
}

export default function RouteMetadata() {
  const { pathname } = useLocation()
  const lastPath = useRef()

  useEffect(() => {
    const path = pathname.replace(/\/+$/, '') || '/'
    if (path !== lastPath.current) {
      if (path === '/') trackEvent('home_viewed')
      lastPath.current = path
    }
    const page = Object.hasOwn(publicPages, path) ? publicPages[path] : undefined
    const section = path.startsWith('/projects/')
      ? PROJECT_SECTIONS.find(({ slug }) => slug === path.split('/')[3])
      : undefined
    const title =
      page?.title ??
      `${section?.title ?? (path.startsWith('/projects') ? 'Projects' : (privateTitles[path] ?? 'Page not found'))} | Tenor`
    const description = page?.description ?? 'Tenor requirements and change-impact workspace.'
    document.title = title
    document.querySelector('meta[name="description"]')?.setAttribute('content', description)
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', title)
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', description)

    let robots = document.querySelector('meta[name="robots"]')
    if (!robots) {
      robots = document.createElement('meta')
      robots.name = 'robots'
      document.head.appendChild(robots)
    }
    robots.content = page ? 'index, follow' : 'noindex, follow'
  }, [pathname])

  return null
}
