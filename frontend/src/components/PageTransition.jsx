import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { projectRoutePattern } from '../lib/projectSections.js'

export default function PageTransition({ children }) {
  const location = useLocation()
  // Keep project state between sections and the in-memory sample between demo roles.
  const transitionKey = projectRoutePattern.test(location.pathname)
    ? location.pathname.split('/').slice(0, 3).join('/')
    : location.pathname.replace(/^\/demo\/[^/]*\/?$/, '/demo')
  const firstRender = useRef(true)

  useEffect(() => {
    firstRender.current = false
  }, [])

  return (
    <div
      key={transitionKey}
      className={`page-transition${firstRender.current ? '' : ' page-transition-enter'}`}
    >
      {children}
    </div>
  )
}
