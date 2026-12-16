import { domAnimation, LazyMotion } from 'motion/react'

import UnsavedChanges from './components/UnsavedChanges.jsx'
import AppRoutes from './routes/AppRoutes.jsx'
import RouteMetadata from './routes/RouteMetadata.jsx'

/**
 * Application shell. Layout chrome lives here; pages live under routes.
 *
 * @returns {import('react').ReactElement}
 */
export default function App() {
  return (
    <LazyMotion features={domAnimation} strict>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          const content = document.getElementById('main-content')
          if (!content) return
          event.preventDefault()
          content.focus()
        }}
      >
        Skip to content
      </a>
      <RouteMetadata />
      <UnsavedChanges>
        <AppRoutes />
      </UnsavedChanges>
    </LazyMotion>
  )
}
