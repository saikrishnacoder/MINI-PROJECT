import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'

import { getAccessToken } from '../api/client.js'
import { PROJECT_SECTIONS } from '../lib/projectSections.js'
import ArchitecturePage from '../pages/ArchitecturePage.jsx'
import ArchitectureTracePage from '../pages/ArchitectureTracePage.jsx'
import BaselinesPage from '../pages/BaselinesPage.jsx'
import ChangesPage from '../pages/ChangesPage.jsx'
import IntakePage from '../pages/IntakePage.jsx'
import LoginPage from '../pages/LoginPage.jsx'
import ProjectLayout from '../pages/ProjectLayout.jsx'
import ProjectSectionPage from '../pages/ProjectSectionPage.jsx'
import ProjectsPage from '../pages/ProjectsPage.jsx'
import RegisterPage from '../pages/RegisterPage.jsx'
import RequirementsPage from '../pages/RequirementsPage.jsx'

const WORKSPACE_PAGES = {
  intake: IntakePage,
  requirements: RequirementsPage,
  baselines: BaselinesPage,
  architecture: ArchitecturePage,
  'trace-links': ArchitectureTracePage,
  tests: () => <ArchitectureTracePage showTests />,
  changes: ChangesPage,
  impact: () => <ChangesPage impact />,
}

// The hero carries three.js; it only downloads when someone visits /watch.
const WatchPage = lazy(() => import('../pages/WatchPage.jsx'))

/**
 * Guards the signed-in screens.
 *
 * @param {object} props
 * @param {import('react').ReactElement} props.children
 * @returns {import('react').ReactElement}
 */
function RequireAuth({ children }) {
  const location = useLocation()
  if (!getAccessToken()) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }
  return children
}

/**
 * All application routes.
 *
 * @returns {import('react').ReactElement}
 */
export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/projects" replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route
        path="/projects"
        element={
          <RequireAuth>
            <ProjectsPage />
          </RequireAuth>
        }
      />
      <Route
        path="/projects/:projectId"
        element={
          <RequireAuth>
            <ProjectLayout />
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="intake" replace />} />
        {PROJECT_SECTIONS.map((section) => {
          const Page = WORKSPACE_PAGES[section.slug]
          return (
            <Route
              key={section.slug}
              path={section.slug}
              element={Page ? <Page /> : <ProjectSectionPage section={section} />}
            />
          )
        })}
      </Route>
      <Route
        path="/watch"
        element={
          <Suspense fallback={null}>
            <WatchPage />
          </Suspense>
        }
      />
      <Route path="*" element={<Navigate to="/projects" replace />} />
    </Routes>
  )
}
