import { Navigate, Route, Routes, useLocation } from 'react-router-dom'

import { getAccessToken } from '../api/client.js'
import { PROJECT_SECTIONS } from '../lib/projectSections.js'
import IntakePage from '../pages/IntakePage.jsx'
import LoginPage from '../pages/LoginPage.jsx'
import ProjectLayout from '../pages/ProjectLayout.jsx'
import ProjectSectionPage from '../pages/ProjectSectionPage.jsx'
import ProjectsPage from '../pages/ProjectsPage.jsx'
import RegisterPage from '../pages/RegisterPage.jsx'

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
        <Route index element={<Navigate to="overview" replace />} />
        {PROJECT_SECTIONS.map((section) => (
          <Route
            key={section.slug}
            path={section.slug}
            element={
              section.slug === 'intake' ? <IntakePage /> : <ProjectSectionPage section={section} />
            }
          />
        ))}
      </Route>
      <Route path="*" element={<Navigate to="/projects" replace />} />
    </Routes>
  )
}
