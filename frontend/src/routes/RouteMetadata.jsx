import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

import { trackEvent } from '../lib/analytics.js'
import { PROJECT_SECTIONS } from '../lib/projectSections.js'
import { pageMetadata, siteOrigin } from '../lib/seo.js'

function setHead(selector, tag, identity, field, value) {
  const existing = document.head.querySelector(selector)
  if (!value) {
    existing?.remove()
    return
  }
  const element = existing ?? document.createElement(tag)
  for (const [key, setting] of Object.entries(identity)) element.setAttribute(key, setting)
  element.setAttribute(field, value)
  if (!existing) document.head.appendChild(element)
}

function setMeta(key, name, content) {
  setHead(`meta[${key}="${name}"]`, 'meta', { [key]: name }, 'content', content)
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
    const section = path.startsWith('/projects/')
      ? PROJECT_SECTIONS.find(({ slug }) => slug === path.split('/')[3])
      : undefined
    const label = section?.title ?? (path.startsWith('/projects/') ? 'Projects' : undefined)
    const origin = siteOrigin(import.meta.env.VITE_SITE_URL)
    const page = pageMetadata(path, origin, label)
    document.title = page.title
    setMeta('name', 'description', page.description)
    setMeta('name', 'robots', page.robots)
    setMeta('property', 'og:title', page.title)
    setMeta('property', 'og:description', page.description)
    setMeta('property', 'og:url', page.canonical)
    setHead('link[rel="canonical"]', 'link', { rel: 'canonical' }, 'href', page.canonical)
    if (path !== '/') document.head.querySelector('#tenor-site-data')?.remove()
  }, [pathname])

  return null
}
