import PrivacyPage from '../pages/PrivacyPage.jsx'
import { lazy, Suspense, useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { getSessionNotice } from '../api/client.js'
import useProject from '../hooks/useProject.js'

import { sessionQuery, useSessionEmail } from '../hooks/useSession.js'
import useViewRole from '../hooks/useViewRole.js'
import { demoRoles, roleDemoPath } from '../lib/viewRoles.js'
import ErrorScreen from '../components/ErrorScreen.jsx'
import PageTransition from '../components/PageTransition.jsx'
import { clientApproval } from '../lib/nextAction.js'
import { PROJECT_SECTIONS, projectRoutePattern } from '../lib/projectSections.js'
import { homeRedirect, projectStartPath } from '../lib/projectStart.js'
import HomePage from '../pages/HomePage.jsx'
import DemoEntryPage from '../pages/DemoEntryPage.jsx'
import NotFoundPage from '../pages/NotFoundPage.jsx'

const LoginPage = lazy(() => import('../pages/LoginPage.jsx'))
const RegisterPage = lazy(() => import('../pages/RegisterPage.jsx'))
const ProductPage = lazy(() => import('../pages/ProductPage.jsx'))
const DemoProjectPage = lazy(() => import('../pages/DemoProjectPage.jsx'))
const AccountPage = lazy(() => import('../pages/AccountPage.jsx'))
const ArchitectureTracePage = lazy(() => import('../pages/ArchitectureTracePage.jsx'))
const ChangesPage = lazy(() => import('../pages/ChangesPage.jsx'))
const JoinProjectPage = lazy(() => import('../pages/JoinProjectPage.jsx'))
const ProjectTeamPage = lazy(() => import('../pages/ProjectTeamPage.jsx'))
const EstimatesPage = lazy(() => import('../pages/EstimatesPage.jsx'))
const FundingPage = lazy(() => import('../pages/FundingPage.jsx'))
const IdeaDetailPage = lazy(() => import('../pages/IdeaDetailPage.jsx'))
const IdeaLibraryPage = lazy(() => import('../pages/IdeaLibraryPage.jsx'))
const ProjectsPage = lazy(() => import('../pages/ProjectsPage.jsx'))
const ProjectIdeasPage = lazy(() => import('../pages/ProjectIdeasPage.jsx'))
const ProjectLayout = lazy(() => import('../pages/ProjectLayout.jsx'))
const ProjectStartPage = lazy(() => import('../pages/ProjectStartPage.jsx'))
const ProjectTrialPage = lazy(() => import('../pages/ProjectTrialPage.jsx'))
const SharedPrototypePage = lazy(() => import('../pages/SharedPrototypePage.jsx'))

const WORKSPACE_PAGES = {
  overview: lazy(() => import('../pages/ProjectOverviewPage.jsx')),
  ideas: ProjectIdeasPage,
  insights: lazy(() => import('../pages/ProjectInsightsPage.jsx')),
  intake: lazy(() => import('../pages/IntakePage.jsx')),
  team: ProjectTeamPage,
  requirements: lazy(() => import('../pages/RequirementsPage.jsx')),
  clarifications: lazy(() => import('../pages/ClarificationsPage.jsx')),
  audit: lazy(() => import('../pages/AuditPage.jsx')),
  baselines: lazy(() => import('../pages/BaselinesPage.jsx')),
  architecture: lazy(() => import('../pages/ArchitecturePage.jsx')),
  prototype: lazy(() => import('../pages/PrototypePage.jsx')),
  'work-plan': lazy(() => import('../pages/WorkPlanPage.jsx')),
  releases: lazy(() => import('../pages/ReleasesPage.jsx')),
  estimates: EstimatesPage,
  'trace-links': ArchitectureTracePage,
  tests: () => <ArchitectureTracePage showTests />,
  changes: ChangesPage,
  impact: () => <ChangesPage impact />,
  settings: lazy(() => import('../pages/ProjectSettingsPage.jsx')),
}

/**
 * Guards the signed-in screens.
 *
 * @param {object} props
 * @param {import('react').ReactElement} props.children
 * @returns {import('react').ReactElement}
 */
function RequireAuth({ children }) {
  const location = useLocation()
  const email = useSessionEmail()
  const client = useQueryClient()
  const authenticated = useRef(Boolean(email))
  const expired = authenticated.current && !email
  const session = useQuery({ ...sessionQuery, enabled: !email && !expired })
  useEffect(() => {
    if (email) authenticated.current = true
    if (expired) client.clear()
  }, [client, email, expired])
  if (expired) {
    const securityNotice = getSessionNotice()
    return (
      <Navigate
        to="/login"
        replace
        state={securityNotice ? { securityNotice } : { from: location }}
      />
    )
  }
  if (email) return children
  if (session.isPending) return <PendingPage session />
  if (session.error?.status === 401) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }
  if (session.isError) {
    return (
      <ErrorScreen
        heading="Workspace unavailable"
        title="Your session could not be checked"
        message={session.error.message}
        error
      >
        <button type="button" className="button" onClick={() => session.refetch()}>
          Try again
        </button>
      </ErrorScreen>
    )
  }
  // Only a verified identity can open a workspace, even if a previous query is cached.
  return <PendingPage session />
}

function PendingPage({ nested = false, session = false, label = 'Loading workspace…' }) {
  const message = <p role="status">{session ? 'Checking your session…' : label}</p>
  if (nested) return message
  return (
    <main className="page" id="main-content" tabIndex={-1}>
      {message}
    </main>
  )
}

function HomeEntry() {
  const { hash, search, state } = useLocation()
  const { role, selectedRole } = useViewRole()
  const pathname = homeRedirect({ hash, search, state })
  if (pathname) {
    return (
      <Navigate
        to={{ pathname, search, hash }}
        state={pathname === projectStartPath ? state : undefined}
        replace
      />
    )
  }
  if (role === null) return <PendingPage label="Loading your view…" />
  if (selectedRole) {
    return <Navigate to={{ pathname: roleDemoPath(selectedRole), search, hash }} replace />
  }
  return <DemoEntryPage />
}

function ProjectRedirect({ legacy = false }) {
  const { search, hash } = useLocation()
  const project = useProject()
  if (legacy) return <Navigate to={{ pathname: '../intake', search, hash }} replace />

  const approval = clientApproval(project)
  const section = approval?.section ?? (project.role === 'editor' ? 'requirements' : 'overview')
  const params = new URLSearchParams(search)
  if (approval?.changeId) params.set('change', approval.changeId)
  return (
    <Navigate
      to={{ pathname: `/projects/${project.id}/${section}`, search: params.toString(), hash }}
      replace
    />
  )
}

/**
 * All application routes.
 *
 * @returns {import('react').ReactElement}
 */
export default function AppRoutes() {
  const { pathname } = useLocation()
  // Reject unknown sections and malformed IDs before starting a session or project fetch.
  if (/^\/projects\/.+/i.test(pathname) && !projectRoutePattern.test(pathname)) {
    return <NotFoundPage />
  }
  return (
    <PageTransition>
      <Routes>
        <Route caseSensitive path="/" element={<HomeEntry />} />
        <Route caseSensitive path="/welcome" element={<HomePage />} />
        {['overview', ...demoRoles].map((id) => (
          <Route
            key={id}
            caseSensitive
            path={roleDemoPath(id)}
            element={
              <Suspense fallback={<PendingPage label="Loading the sample…" />}>
                <DemoProjectPage demoRole={id === 'overview' ? undefined : id} />
              </Suspense>
            }
          />
        ))}
        <Route
          caseSensitive
          path="/product"
          element={
            <Suspense fallback={<PendingPage label="Loading the sample…" />}>
              <ProductPage />
            </Suspense>
          }
        />
        <Route
          caseSensitive
          path="/ideas"
          element={
            <Suspense fallback={<PendingPage label="Loading ideas…" />}>
              <IdeaLibraryPage />
            </Suspense>
          }
        />
        <Route
          caseSensitive
          path="/ideas/:slug"
          element={
            <Suspense fallback={<PendingPage label="Loading idea…" />}>
              <IdeaDetailPage />
            </Suspense>
          }
        />
        <Route
          caseSensitive
          path="/funding"
          element={
            <Suspense fallback={<PendingPage label="Loading the funding guide…" />}>
              <FundingPage />
            </Suspense>
          }
        />
        <Route caseSensitive path="/privacy" element={<PrivacyPage />} />
        <Route
          caseSensitive
          path={projectStartPath}
          element={
            <Suspense fallback={<PendingPage label="Loading your brief…" />}>
              <ProjectStartPage />
            </Suspense>
          }
        />
        <Route
          caseSensitive
          path="/trial"
          element={
            <Suspense fallback={<PendingPage label="Loading your brief…" />}>
              <ProjectTrialPage />
            </Suspense>
          }
        />
        <Route
          caseSensitive
          path="/shared-prototype"
          element={
            <Suspense fallback={<PendingPage />}>
              <SharedPrototypePage />
            </Suspense>
          }
        />
        <Route
          caseSensitive
          path="/login"
          element={
            <Suspense fallback={<PendingPage />}>
              <LoginPage />
            </Suspense>
          }
        />
        <Route
          caseSensitive
          path="/register"
          element={
            <Suspense fallback={<PendingPage />}>
              <RegisterPage />
            </Suspense>
          }
        />
        <Route
          caseSensitive
          path="/join"
          element={
            <RequireAuth>
              <Suspense fallback={<PendingPage />}>
                <JoinProjectPage />
              </Suspense>
            </RequireAuth>
          }
        />
        <Route
          caseSensitive
          path="/projects"
          element={
            <RequireAuth>
              <Suspense fallback={<PendingPage />}>
                <ProjectsPage />
              </Suspense>
            </RequireAuth>
          }
        />
        <Route
          caseSensitive
          path="/account"
          element={
            <RequireAuth>
              <Suspense fallback={<PendingPage label="Loading account…" />}>
                <AccountPage />
              </Suspense>
            </RequireAuth>
          }
        />
        <Route
          caseSensitive
          path="/projects/:projectId"
          element={
            <RequireAuth>
              <Suspense fallback={<PendingPage />}>
                <ProjectLayout />
              </Suspense>
            </RequireAuth>
          }
        >
          <Route index element={<ProjectRedirect />} />
          <Route caseSensitive path="ai-suggestions" element={<ProjectRedirect legacy />} />
          {PROJECT_SECTIONS.map((section) => {
            const Page = WORKSPACE_PAGES[section.slug]
            return (
              <Route
                key={section.slug}
                path={section.slug}
                element={
                  <Suspense fallback={<PendingPage nested />}>
                    <Page />
                  </Suspense>
                }
              />
            )
          })}
        </Route>
        <Route caseSensitive path="*" element={<NotFoundPage />} />
      </Routes>
    </PageTransition>
  )
}
