import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { QRCodeSVG } from 'qrcode.react'
import { History, KeyRound, ShieldCheck, Monitor } from 'lucide-react'
import { api, clearSession } from '../api/client.js'
import { setPendingMap } from '../lib/accountMap.js'
import { newPassword } from '../lib/authValidation.js'
import { FactorField, NewPasswordFields } from './AccountForms.jsx'
import PasswordInput from './PasswordInput.jsx'
import FormField from './FormField.jsx'
import ConfirmDialog from './ConfirmDialog.jsx'
import '../styles/account-security.css'

function CurrentPassword() {
  return (
    <FormField id="current-password" label="Current password">
      <PasswordInput name="password" autoComplete="current-password" required />
    </FormField>
  )
}

function AuthenticatorCode({ name }) {
  return (
    <FormField id="enrollment-code" label="Six-digit code">
      <input
        className="field-control"
        name={name}
        required
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
      />
    </FormField>
  )
}

function Enrollment({ setup }) {
  return (
    <>
      <p>
        Scan this QR code with your authenticator app, or enter the setup key manually. The setup
        expires in 10 minutes.
      </p>
      <QRCodeSVG value={setup.uri} size={192} marginSize={4} title="Authenticator setup QR code" />
      <code className="security-key">{setup.secret}</code>
      <AuthenticatorCode name="code" />
    </>
  )
}

function RecentActivity({ events }) {
  const [expanded, setExpanded] = useState(false)
  const visible = expanded ? events : events.slice(0, 3)
  return (
    <section className="stack security-activity" aria-labelledby="activity-title">
      <div className="security-row">
        <h3 id="activity-title">
          <History size={18} aria-hidden="true" />
          Recent security activity
        </h3>
        {events.length > 3 && (
          <button
            className="button"
            aria-expanded={expanded}
            aria-controls="activity-list"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Show fewer' : 'Show all ' + events.length}
          </button>
        )}
      </div>
      {events.length ? (
        <ol className="security-history" id="activity-list">
          {visible.map((event) => (
            <li key={event.id}>
              <div>
                <strong>{event.title}</strong>
                {event.used_recovery && <span className="recovery-used">Recovery code used</span>}
                <p className="note">{event.device}</p>
              </div>
              <time className="note" dateTime={event.created_at}>
                {new Date(event.created_at).toLocaleString(undefined, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </time>
            </li>
          ))}
        </ol>
      ) : (
        <p className="note">No security activity recorded yet.</p>
      )}
      <p className="note">
        Tenor keeps your last 20 account events. If you see something unfamiliar, change your
        password to sign out everywhere and review your two-step verification settings.
      </p>
    </section>
  )
}

export default function AccountSecurity({ email }) {
  const [panel, setPanel] = useState('')
  const [setup, setSetup] = useState(null)
  const [codes, setCodes] = useState([])
  const codesHeading = useRef(null)
  useEffect(() => {
    if (codes.length) codesHeading.current?.focus()
  }, [codes])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const security = useQuery({
    queryKey: ['account-security', email],
    queryFn: ({ signal }) => api.get('/auth/security', { signal }),
    staleTime: 0,
    refetchOnWindowFocus: true,
  })
  const info = security.data
  function selectPanel(next) {
    setSetup(null)
    setPanel(next)
    setError('')
    setNotice('')
  }
  function signedOut(securityNotice) {
    setPendingMap(null)
    clearSession(securityNotice)
  }
  async function run(action) {
    setError('')
    setNotice('')
    setBusy(true)
    try {
      await action()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  function submit(event) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const password = values.get('password')
    const mfa_code = values.get('factor')
    run(async () => {
      if (panel === 'password') {
        await api.post('/auth/password/change', {
          password,
          mfa_code,
          new_password: newPassword(values),
        })
        signedOut('Password changed. Sign in again on each device.')
        return
      }
      if (panel === 'history') {
        await api.post('/auth/activity/clear', { account_id: info.account_id, password, mfa_code })
        selectPanel('')
        setNotice('Previous security activity cleared. Your sessions are still active.')
      } else if (panel === 'renew') {
        const result = await api.post('/auth/mfa/recovery-codes', { password, mfa_code })
        selectPanel('')
        setCodes(result.recovery_codes)
      } else if (info.mfa_enabled) {
        await api.post('/auth/mfa/disable', { password, mfa_code })
        selectPanel('')
        setNotice('Two-step verification is off. Other sessions have been signed out.')
      } else if (!setup) {
        setSetup(await api.post('/auth/mfa/setup', { password }))
        return
      } else {
        const result = await api.post('/auth/mfa/enable', {
          setup: setup.setup,
          code: values.get('code'),
        })
        selectPanel('')
        setCodes(result.recovery_codes)
      }
      await security.refetch()
    })
  }
  const locked = busy || codes.length > 0
  const factorAction = info?.mfa_enabled ? 'Turn off two-step verification' : 'Set up authenticator'
  return (
    <section className="panel stack account-security" aria-labelledby="security-heading">
      <h2 id="security-heading">Account security</h2>
      {security.isPending && <p role="status">Checking sign-in settings…</p>}
      {security.isError && (
        <p role="alert">
          Could not load security settings.{' '}
          <button className="button" onClick={() => security.refetch()}>
            Try again
          </button>
        </p>
      )}
      {notice && (
        <p role="status" className="inline-message">
          {notice}
        </p>
      )}
      {error && panel !== 'history' && (
        <p role="alert" className="inline-message inline-message--error">
          {error}
        </p>
      )}
      {info && (
        <>
          <p className="note">
            {email} · {info.email_verified ? 'Email verified' : 'Email unverified'}
          </p>
          <div className="security-row">
            <div>
              <h3>
                <KeyRound size={18} aria-hidden="true" />
                Password
              </h3>
              <p className="note">Changing your password signs you out everywhere.</p>
            </div>
            <button
              className="button"
              disabled={locked}
              aria-expanded={panel === 'password'}
              onClick={() => selectPanel(panel === 'password' ? '' : 'password')}
            >
              Change password
            </button>
          </div>
          {panel === 'password' && (
            <form className="form" onSubmit={submit}>
              <CurrentPassword />
              <NewPasswordFields />
              {info.mfa_enabled && <FactorField />}
              <div className="form-actions">
                <button className="button button--primary" disabled={busy}>
                  Update password
                </button>
                <button
                  className="button"
                  type="button"
                  disabled={busy}
                  onClick={() => selectPanel('')}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
          <div className="security-row">
            <div>
              <h3>
                <ShieldCheck size={18} aria-hidden="true" />
                Two-step verification
              </h3>
              <p className="note">
                {info.mfa_enabled
                  ? 'On · ' + info.recovery_codes_left + ' recovery codes left'
                  : 'Off · Add an authenticator app to protect your account.'}
              </p>
            </div>
            <div className="form-actions">
              {info.mfa_enabled && (
                <button
                  className="button"
                  disabled={locked}
                  aria-expanded={panel === 'renew'}
                  onClick={() => selectPanel(panel === 'renew' ? '' : 'renew')}
                >
                  Replace recovery codes
                </button>
              )}
              <button
                className="button"
                disabled={locked}
                aria-expanded={panel === 'mfa'}
                onClick={() => selectPanel(panel === 'mfa' ? '' : 'mfa')}
              >
                {factorAction}
              </button>
            </div>
          </div>
          {panel === 'renew' && info.mfa_enabled && (
            <form className="form" onSubmit={submit} aria-label="Replace recovery codes">
              <p>
                Your old codes will stop working immediately. Tenor will sign out all other sessions
                and show eight new codes once. Two-step verification stays on.
              </p>
              <CurrentPassword />
              <AuthenticatorCode name="factor" />
              <p className="note">Use a fresh code from your authenticator app.</p>
              <div className="form-actions">
                <button className="button button--primary" disabled={busy}>
                  Generate new codes
                </button>
                <button
                  type="button"
                  className="button"
                  disabled={busy}
                  onClick={() => selectPanel('')}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
          {panel === 'mfa' && (
            <form className="form" key={setup ? 'confirm' : 'password'} onSubmit={submit}>
              <p className="note">Updating two-step verification signs out all other devices.</p>
              {setup ? <Enrollment setup={setup} /> : <CurrentPassword />}
              {info.mfa_enabled && <FactorField />}
              <div className="form-actions">
                <button className="button button--primary" disabled={busy}>
                  {info.mfa_enabled
                    ? 'Confirm turn off'
                    : setup
                      ? 'Verify and enable'
                      : 'Show setup key'}
                </button>
                <button
                  type="button"
                  className="button"
                  disabled={busy}
                  onClick={() => selectPanel('')}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
          {codes.length > 0 && (
            <div className="security-recovery stack">
              <h3 ref={codesHeading} tabIndex={-1}>
                Save your recovery codes
              </h3>
              <p>
                Two-step verification is on. Store these codes in a password manager now. Each works
                once. You cannot view them again after leaving this screen.
              </p>
              <ul>
                {codes.map((code) => (
                  <li key={code}>
                    <code>{code}</code>
                  </li>
                ))}
              </ul>
              <button className="button" onClick={() => setCodes([])}>
                I saved my codes
              </button>
            </div>
          )}
          <div className="security-row">
            <h3>
              <Monitor size={18} aria-hidden="true" />
              Active sessions
            </h3>
            <button className="button" disabled={locked} onClick={() => setConfirm(true)}>
              Sign out everywhere
            </button>
          </div>
          <ul className="security-sessions">
            {info.sessions.map((row) => (
              <li key={row.id}>
                <div>
                  <strong>{row.device}</strong>
                  {row.current && ' · This session'}
                  <p className="note">
                    Started {new Date(row.created_at).toLocaleString()} · Expires{' '}
                    {new Date(row.expires_at).toLocaleTimeString()}
                  </p>
                </div>
                {!row.current && (
                  <button
                    className="button"
                    disabled={locked}
                    aria-label={'Revoke ' + row.device + ' session'}
                    onClick={() =>
                      run(async () => {
                        await api.delete('/auth/sessions/' + row.id)
                        setNotice('Session revoked.')
                        await security.refetch()
                      })
                    }
                  >
                    Revoke
                  </button>
                )}
              </li>
            ))}
          </ul>
          <RecentActivity events={info.activity ?? []} />
          <div>
            <button
              className="button"
              aria-expanded={panel === 'history'}
              disabled={locked}
              onClick={() => selectPanel(panel === 'history' ? '' : 'history')}
            >
              Clear security history
            </button>
          </div>
          {panel === 'history' && (
            <form className="form" onSubmit={submit} aria-label="Clear security history">
              <p>
                This permanently removes previous events. Tenor records the clearance, keeps your
                sessions active and sends an alert the next time you sign in.
              </p>
              <CurrentPassword />
              {info.mfa_enabled && <FactorField />}
              {error && (
                <p role="alert" className="inline-message inline-message--error">
                  {error}
                </p>
              )}
              <div className="form-actions">
                <button className="button button--danger" disabled={busy}>
                  Clear previous events
                </button>
                <button
                  className="button"
                  type="button"
                  disabled={busy}
                  onClick={() => selectPanel('')}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
          <ConfirmDialog
            open={confirm}
            title="Sign out everywhere?"
            message="This ends all browser sessions and API tokens, including this session."
            confirmLabel="Sign out on all devices"
            confirmDisabled={busy}
            onCancel={() => setConfirm(false)}
            onConfirm={() => {
              setConfirm(false)
              run(async () => {
                await api.delete('/auth/sessions')
                signedOut('You signed out on all devices.')
              })
            }}
          />
        </>
      )}
    </section>
  )
}
