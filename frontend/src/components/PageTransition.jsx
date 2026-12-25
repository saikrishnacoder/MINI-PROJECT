import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { projectRoutePattern } from '../lib/projectSections.js'

export default function PageTransition({ children }) {
  const location = useLocation()
  // Keep project navigation, the session guard and the project query mounted between sections.
  const transitionKey = projectRoutePattern.test(location.pathname)
    ? location.pathname.split('/').slice(0, 3).join('/')
    : location.pathname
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
