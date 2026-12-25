import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

import { trackEvent } from '../lib/analytics.js'
import useRouteFocus from '../hooks/useRouteFocus.js'
import { projectSection, projectRoutePattern } from '../lib/projectSections.js'
import { pageMetadata, siteOrigin, socialMetadata, structuredData } from '../lib/seo.js'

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

function setStructuredData(data) {
  const existing = document.head.querySelector('#tenor-site-data')
  if (!data) {
    existing?.remove()
    return
  }
  const script = existing ?? document.createElement('script')
  script.id = 'tenor-site-data'
  script.setAttribute('type', 'application/ld+json')
  script.textContent = JSON.stringify(data)
  if (!existing) document.head.appendChild(script)
}

export default function RouteMetadata() {
  const { pathname } = useLocation()
  useRouteFocus()
  const lastPath = useRef('')
  useEffect(() => {
    const path = pathname.replace(/\/+$/, '') || '/'
    if (path !== lastPath.current) {
      if (path === '/') trackEvent('home_viewed')
      lastPath.current = path
    }
    const label =
      projectSection(path)?.title ?? (projectRoutePattern.test(path) ? 'Projects' : undefined)
    const origin = siteOrigin(import.meta.env.VITE_SITE_URL)
    let active = true

    function updateMetadata(idea) {
      if (!active) return
      const page = pageMetadata(path, origin, label, idea)
      document.title = page.title
      setMeta('name', 'description', page.description)
      setMeta('name', 'robots', page.robots)
      for (const [key, name, content] of socialMetadata(page)) {
        setMeta(key, name, content)
      }
      setHead('link[rel="canonical"]', 'link', { rel: 'canonical' }, 'href', page.canonical)
      setStructuredData(structuredData(path, page))
    }

    if (path.startsWith('/ideas/')) {
      import('../lib/ideaPageMetadata.js').then(
        ({ ideaPageMetadata }) => updateMetadata(ideaPageMetadata[path]),
        () => updateMetadata(),
      )
      return () => {
        active = false
      }
    }
    updateMetadata()
  }, [pathname])

  return null
}
