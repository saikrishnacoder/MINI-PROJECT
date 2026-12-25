import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const useScrollEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

function focusElement(element) {
  if (!element.hasAttribute('tabindex') && element.tabIndex < 0) {
    element.setAttribute('tabindex', '-1')
  }
  element.focus({ preventScroll: true })
}

/** Restore history entries after lazy pages mount, without moving focus on filter edits. */
export default function useRouteFocus() {
  const { pathname, hash, search, key } = useLocation()
  const navigation = useNavigationType()
  const positions = useRef(new Map())
  const previous = useRef({ pathname, hash: '', search })

  useEffect(() => {
    const original = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    return () => {
      window.history.scrollRestoration = original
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

  useScrollEffect(() => {
    const last = previous.current
    previous.current = { pathname, hash, search }
    // Invitation and prototype fragments contain credentials, never DOM targets.
    const anchor =
      !/^\/(join|shared-prototype)\/?$/.test(pathname) && /^#[A-Za-z][\w-]*$/.test(hash)
        ? hash.slice(1)
        : ''
    const samePage = last.pathname === pathname
    if (samePage && !anchor && !last.hash && (pathname !== '/' || navigation === 'POP')) return
    if (samePage && last.hash === hash && last.search !== search) return

    const top = navigation === 'POP' ? (positions.current.get(key) ?? 0) : 0
    const root = document.getElementById('root') ?? document.body
    const observer = new MutationObserver(tryFocus)
    let frame = 0
    let focused = false
    function stop() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.clearTimeout(timer)
      for (const event of ['pointerdown', 'keydown', 'wheel', 'touchstart'])
        window.removeEventListener(event, stop, true)
    }
    function tryFocus() {
      const main = document.getElementById('main-content')
      const heading = main?.querySelector('h1')
      if (!heading) return
      if (anchor) {
        const target = document.getElementById(anchor)
        if (!target) return
        const details = target.closest('details')
        if (details) details.open = true
        const label = document.getElementById(target.getAttribute('aria-labelledby') || '')
        focusElement(label ?? target)
        target.scrollIntoView?.({ block: 'start', behavior: 'instant' })
        stop()
        return
      }
      if (!focused) {
        // Respect an editor that intentionally placed its own cursor.
        if (!main.contains(document.activeElement) || main === document.activeElement)
          focusElement(heading)
        focused = true
      }
      if (window.scrollY !== top) window.scrollTo({ top, behavior: 'instant' })
      if (top === 0 || window.scrollY >= top - 1) stop()
    }
    // Give nested lazy sections and saved records time to arrive. Never steal focus
    // back if the visitor has already started using the destination.
    const timer = window.setTimeout(stop, 10000)
    for (const event of ['pointerdown', 'keydown', 'wheel', 'touchstart'])
      window.addEventListener(event, stop, true)
    frame = requestAnimationFrame(() => {
      observer.observe(root, { childList: true, subtree: true })
      tryFocus()
    })
    return stop
  }, [pathname, hash, search, key, navigation])
}
