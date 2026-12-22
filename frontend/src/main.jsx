import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'

import App from './App.jsx'
import { watchSessionChanges } from './api/client.js'
import RouteError from './components/RouteError.jsx'
import BriefSession from './components/BriefSession.jsx'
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

if (root.hasAttribute('data-hydrate')) hydrateRoot(root, app)
else createRoot(root).render(app)
