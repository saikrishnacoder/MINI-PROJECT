import { Link, useLocation } from 'react-router-dom'

import ErrorScreen from '../components/ErrorScreen.jsx'
import { projectStartPath } from '../lib/projectStart.js'

export default function NotFoundPage() {
  const { pathname } = useLocation()
  const workspace = pathname.startsWith('/projects/')
  return (
    <ErrorScreen
      heading="Page not found"
      title="Check the address"
      message={
        workspace
          ? 'This project link is incomplete or outdated. Open a project from your list.'
          : 'The page may have moved. Open Tenor or start a project.'
      }
    >
      <div className="form-actions">
        <Link to={workspace ? '/projects' : '/'} className="button button--primary">
          {workspace ? 'Back to projects' : 'Go home'}
        </Link>
        <Link to={projectStartPath} className="button">
          Start a project
        </Link>
      </div>
    </ErrorScreen>
  )
}
