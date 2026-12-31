import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'

import App from './App.jsx'
import { watchSessionChanges } from './api/client.js'
import RouteError from './components/RouteError.jsx'
import BriefSession from './components/BriefSession.jsx'
import { homeRedirect } from './lib/projectStart.js'
import { queryClient } from './lib/queryClient.js'
import { installErrorTracking } from './lib/errorLog.js'
import '@fontsource-variable/manrope/wght.css'
import '@fontsource-variable/space-grotesk/wght.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/layout.css'
import './styles/tables.css'
import './styles/forms.css'
import './styles/ui.css'
import './styles/workspace.css'
import './styles/detail-surfaces.css'
import './styles/view-role-switcher.css'

watchSessionChanges(() => queryClient.clear())
installErrorTracking()

const root = document.getElementById('root')
const router = createBrowserRouter([
  {
    path: '*',
    errorElement: <RouteError />,
    element: (
      <>
        <BriefSession />
        <App />
      </>
    ),
  },
])
const app = (
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>
)

const entry = router.state.location
const redirecting = entry.pathname === '/' && homeRedirect(entry)
if (root.hasAttribute('data-hydrate') && !redirecting) hydrateRoot(root, app)
else createRoot(root).render(app)
