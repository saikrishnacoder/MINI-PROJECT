import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

import { PROJECT_SECTIONS } from '../lib/projectSections.js'
import { trackEvent } from '../lib/analytics.js'

const publicPages = {
  '/': {
    title: 'Tenor | Requirements and change impact',
    description:
      'Define software requirements, find gaps before approval, and trace change impact. Try Tenor’s sample workspace without an account.',
  },
  '/trial': {
    title: 'Guest workspace | Tenor',
    description:
      'Edit sample requirements, run wording checks, and see which components and tests a change affects in Tenor’s guest workspace.',
  },
}

const privateTitles = {
  '/login': 'Sign in',
  '/register': 'Create an account',
  '/watch': 'Meridian 38',
}

export default function RouteMetadata() {
  const { pathname } = useLocation()
  const lastPath = useRef()

  useEffect(() => {
    const path = pathname.replace(/\/+$/, '') || '/'
    if (path !== lastPath.current) {
      if (path === '/') trackEvent('home_viewed')
      if (path === '/trial') trackEvent('trial_viewed')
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
