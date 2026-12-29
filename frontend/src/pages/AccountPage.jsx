import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Download, HardDrive } from 'lucide-react'

import { api, getSessionEmail, getSessionVersion } from '../api/client.js'
import AccountDeletion from '../components/AccountDeletion.jsx'
import AccountSecurity from '../components/AccountSecurity.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import AppHeader from '../components/AppHeader.jsx'
import PageHeader from '../components/PageHeader.jsx'
import {
  buildAccountExport,
  clearLocalPreferences,
  collectLocalPreferences,
} from '../lib/accountData.js'
import { setPendingMap } from '../lib/accountMap.js'
import { downloadTextFile } from '../lib/projectInsights.js'

function DataExport({ email }) {
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(null)
  useEffect(() => () => pending.current?.abort(), [])
  async function exportData() {
    const version = getSessionVersion()
    const controller = new AbortController()
    pending.current = controller
    setStatus('')
    setError('')
    setBusy(true)
    try {
      const payload = await buildAccountExport(email, api, controller.signal)
      if (controller.signal.aborted || getSessionVersion() !== version) return
      const ok = downloadTextFile(
        'tenor-account-data.json',
        JSON.stringify(payload, null, 2),
        'application/json',
      )
      if (!ok) throw new Error('Downloads are not available in this browser.')
      const { projectCount, contributionCount } = payload.summary
      setStatus(
        'Download started with ' +
          projectCount +
          ' project' +
          (projectCount === 1 ? '' : 's') +
          ' and ' +
          contributionCount +
          ' contribution' +
          (contributionCount === 1 ? '' : 's') +
          '.',
      )
    } catch (e) {
      if (!controller.signal.aborted) setError('No file was created. ' + e.message)
    } finally {
      pending.current = null
      setBusy(false)
    }
  }
  return (
    <section className="panel stack account-security" aria-labelledby="export-heading">
      <h2 id="export-heading">Download my data</h2>
      <p>
        Save a JSON copy of your profile, saved map, security activity, active devices, invitations,
        project details and your contributions to current projects.
      </p>
      <p className="note">
        Keep the file private. It may contain project text. Sign-in credentials, browser drafts and
        integration links are excluded.
      </p>
      <div>
        <button
          type="button"
          className="button button--primary"
          disabled={busy}
          onClick={exportData}
        >
          <Download size={17} aria-hidden="true" />
          {busy ? 'Preparing download…' : 'Download account data'}
        </button>
      </div>
      {status && <p role="status">{status}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}

function DeviceStorage() {
  const [status, setStatus] = useState('')
  const [confirm, setConfirm] = useState(false)
  const preferences = collectLocalPreferences()
  const count = Object.keys(preferences.local).length + Object.keys(preferences.session).length
  function clearData() {
    setConfirm(false)
    setPendingMap(null)
    try {
      clearLocalPreferences()
      setStatus('Tenor data cleared from this browser and tab. You are still signed in.')
    } catch {
      setStatus('Some data could not be removed. Check your browser’s site data settings.')
    }
  }
  return (
    <section className="panel stack account-security" aria-labelledby="local-heading">
      <h2 id="local-heading">Data stored on this device</h2>
      <p>
        This browser holds {count} saved Tenor {count === 1 ? 'item' : 'items'}. Clearing removes
        preferences, integration links and this tab’s drafts and diagnostics. Your account and
        projects stay unchanged.
      </p>
      <div>
        <button className="button" onClick={() => setConfirm(true)}>
          <HardDrive size={17} aria-hidden="true" /> Clear data on this device
        </button>
      </div>
      <ConfirmDialog
        open={confirm}
        title="Clear browser data?"
        message="This also removes unsaved drafts in this tab and preferences shared by other Tenor accounts in this browser. This cannot be undone."
        danger
        confirmLabel="Clear browser data"
        onCancel={() => setConfirm(false)}
        onConfirm={clearData}
      />
      {status && <p role="status">{status}</p>}
    </section>
  )
}

export default function AccountPage() {
  const email = getSessionEmail() ?? ''
  return (
    <div className="app-shell app-shell--plain">
      <div className="app-main">
        <AppHeader context="Account" />
        <main className="page" id="main-content" tabIndex={-1}>
          <div className="section-stack account-page">
            <PageHeader
              title="Account and privacy"
              description="Manage sign-in, download your data and control what Tenor keeps."
            />
            <nav className="account-jump-links" aria-label="Account settings">
              {[
                ['security-heading', 'Sign-in and security'],
                ['export-heading', 'Export account data'],
                ['local-heading', 'Browser data'],
                ['deletion-heading', 'Account deletion'],
              ].map(([id, label]) => (
                <a key={id} href={`#${id}`}>
                  {label}
                  <ChevronRight size={16} aria-hidden="true" />
                </a>
              ))}
            </nav>
            <AccountSecurity email={email} />
            <DataExport email={email} />
            <DeviceStorage />
            <AccountDeletion email={email} />
            <Link to="/privacy">How Tenor stores and retains your data</Link>
          </div>
        </main>
      </div>
    </div>
  )
}
