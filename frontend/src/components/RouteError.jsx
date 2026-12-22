import { useState } from 'react'

import ErrorScreen from './ErrorScreen.jsx'
import { downloadTextFile } from '../lib/projectInsights.js'
import { formatDiagnostics } from '../lib/errorLog.js'

export default function RouteError() {
  const [diagnosticsStatus, setDiagnosticsStatus] = useState('')
  return (
    <ErrorScreen
      heading="This view could not be loaded"
      title="Something interrupted this page"
      message="Reload to try again. Unsaved edits on this page may be lost."
      error
    >
      <div className="form-actions">
        <button
          type="button"
          className="button button--primary"
          onClick={() => window.location.reload()}
        >
          Reload page
        </button>
        <a className="button" href="/projects">
          My projects
        </a>
        <button
          type="button"
          className="button button--quiet"
          onClick={() => {
            const ok = downloadTextFile('tenor-diagnostics.txt', formatDiagnostics(), 'text/plain')
            setDiagnosticsStatus(
              ok
                ? 'Diagnostics downloaded. Emails, tokens and query strings are redacted.'
                : 'Diagnostics could not be downloaded in this browser.',
            )
          }}
        >
          Download diagnostics
        </button>
      </div>
      {diagnosticsStatus && <p role="status">{diagnosticsStatus}</p>}
    </ErrorScreen>
  )
}
