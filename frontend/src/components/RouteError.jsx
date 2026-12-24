import { useState } from 'react'
import { useLocation, useRouteError } from 'react-router-dom'

import ErrorScreen from './ErrorScreen.jsx'
import { downloadTextFile } from '../lib/projectInsights.js'
import { formatDiagnostics } from '../lib/errorLog.js'
import { sendErrorReport } from '../lib/errorReport.js'

export default function RouteError() {
  const { pathname } = useLocation()
  const error = useRouteError()
  const [sending, setSending] = useState(false)
  const [receipt, setReceipt] = useState('')
  const [failed, setFailed] = useState(false)
  async function send() {
    setSending(true)
    setFailed(false)
    try {
      setReceipt(await sendErrorReport(error, pathname))
    } catch {
      setFailed(true)
    } finally {
      setSending(false)
    }
  }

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
      <section aria-labelledby="report-title" className="page-report">
        <h3 id="report-title">Report this problem</h3>
        <p>
          Send Tenor the page category, error type and app version. Your project content, account
          details and downloaded diagnostics stay out of the report.
        </p>
        {receipt ? (
          <p role="status">
            Report received. Save your support ID <code>{receipt}</code>.
          </p>
        ) : (
          <button type="button" className="button" onClick={send} disabled={sending}>
            {sending ? 'Sending…' : failed ? 'Try sending again' : 'Send error report'}
          </button>
        )}
        {failed && (
          <p role="alert">
            We couldn’t confirm delivery. Try again or download diagnostics to keep a local copy.
          </p>
        )}
      </section>
    </ErrorScreen>
  )
}
