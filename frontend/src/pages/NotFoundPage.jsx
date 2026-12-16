import { Link } from 'react-router-dom'

import ErrorScreen from '../components/ErrorScreen.jsx'
import { projectStartPath } from '../lib/projectStart.js'

export default function NotFoundPage() {
  return (
    <ErrorScreen
      heading="Page not found"
      title="Check the address"
      message="The page may have moved. Open Tenor or start a project."
    >
      <div className="form-actions">
        <Link to="/" className="button button--primary">
          Go home
        </Link>
        <Link to={projectStartPath} className="button">
          Start a project
        </Link>
      </div>
    </ErrorScreen>
  )
}
