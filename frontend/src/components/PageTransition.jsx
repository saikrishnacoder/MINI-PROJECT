import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

export default function PageTransition({ children }) {
  const location = useLocation()
  const firstRender = useRef(true)

  useEffect(() => {
    firstRender.current = false
  }, [])

  return (
    <div
      key={location.pathname}
      className={`page-transition${firstRender.current ? '' : ' page-transition-enter'}`}
    >
      {children}
    </div>
  )
}
