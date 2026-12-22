import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

import { trackEvent } from '../lib/analytics.js'
import { PROJECT_SECTIONS } from '../lib/projectSections.js'
import { pageMetadata, siteOrigin, socialMetadata, structuredData } from '../lib/seo.js'

// Detach the previous entry's listener before a shorter destination clamps scrollY.
const useScrollEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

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
  const { pathname, hash, key } = useLocation()
  const navigation = useNavigationType()
  const positions = useRef(new Map())

  useEffect(() => {
    const previous = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    return () => {
      window.history.scrollRestoration = previous
    }
  }, [])

  useScrollEffect(() => {
    const saved = positions.current
    const remember = () => {
      saved.set(key, window.scrollY)
      if (saved.size > 100) saved.delete(saved.keys().next().value)
    }
    window.addEventListener('scroll', remember, { passive: true })
    return () => window.removeEventListener('scroll', remember)
  }, [key])
  const lastPath = useRef('')
  const focusPath = useRef(pathname)

  useScrollEffect(() => {
    const returningHome = pathname === '/' && !hash && navigation !== 'POP'
    if (pathname === focusPath.current && !returningHome) return
    focusPath.current = pathname
    if (hash) return

    const top = navigation === 'POP' ? (positions.current.get(key) ?? 0) : 0
    const observer = new MutationObserver(focusDestination)
    function focusDestination() {
      const main = document.getElementById('main-content')
      if (!main?.querySelector('h1')) return
      observer.disconnect()
      if (window.scrollY !== top) window.scrollTo({ top, behavior: 'instant' })
      if (!main.contains(document.activeElement)) main.focus({ preventScroll: true })
    }
    const frame = requestAnimationFrame(() => {
      observer.observe(document.getElementById('root') ?? document.body, {
        childList: true,
        subtree: true,
      })
      focusDestination()
    })
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [pathname, hash, navigation, key])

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
