import { useState } from 'react'
import { api } from '../api/client.js'
import { emailError, newPassword } from '../lib/authValidation.js'
import FormField from './FormField.jsx'
import PasswordInput from './PasswordInput.jsx'

export function FactorField({ id = 'factor-code' } = {}) {
  return (
    <FormField
      id={id}
      label="Authenticator or recovery code"
      hint="Use a fresh six-digit code from your app or a single-use recovery code."
    >
      <input
        className="field-control"
        name="factor"
        autoComplete="one-time-code"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={64}
        required
      />
    </FormField>
  )
}

export function NewPasswordFields() {
  return (
    <>
      <FormField
        id="new-password"
        label="New password"
        hint="At least 8 characters with at least 4 different characters; avoid excessive repetition."
      >
        <PasswordInput
          name="newPassword"
          autoComplete="new-password"
          toggleSubject="new password"
          required
        />
      </FormField>
      <FormField id="new-confirm" label="Confirm new password">
        <PasswordInput
          name="confirmation"
          autoComplete="new-password"
          toggleSubject="confirmation"
          required
        />
      </FormField>
    </>
  )
}

function MailCode({ label, numeric = false }) {
  return (
    <FormField
      id="mail-code"
      label={label}
      hint={
        numeric
          ? 'Enter the 6-digit code from the email. It expires in 15 minutes.'
          : 'Copy the 20-character code from the email. It expires in 15 minutes.'
      }
    >
      <input
        className="field-control"
        name="code"
        autoComplete="one-time-code"
        inputMode={numeric ? 'numeric' : undefined}
        autoCapitalize="none"
        spellCheck={false}
        maxLength={numeric ? 6 : 20}
        pattern={numeric ? '[0-9]{6}' : undefined}
        required
      />
    </FormField>
  )
}

export function EmailVerification({ email, password, requested, onVerified, onCancel }) {
  const [sent, setSent] = useState(requested)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  async function send() {
    setBusy(true)
    setError('')
    try {
      await api.post('/auth/verification/request', { email }, { auth: false })
      setSent(true)
      setNotice('Check your inbox. Allow a minute before requesting another code.')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  async function verify(event) {
    event.preventDefault()
    const code = new FormData(event.currentTarget).get('code')
    setBusy(true)
    setError('')
    try {
      await api.post('/auth/verify-email', { email, password, code }, { auth: false })
      await onVerified()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="form" onSubmit={verify}>
      <p className="note">
        Confirm you own <strong>{email}</strong> before you sign in.
      </p>
      {error && (
        <p role="alert" className="inline-message inline-message--error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="note">
          {notice}
        </p>
      )}
      {sent && <MailCode label="Verification code" numeric />}
      <div className="form-actions">
        {sent && (
          <button className="button button--primary" type="submit" disabled={busy}>
            Verify and sign in
          </button>
        )}
        <button
          type="button"
          className={sent ? 'button' : 'button button--primary'}
          disabled={busy}
          onClick={send}
        >
          {sent ? 'Resend code' : 'Send verification code'}
        </button>
        <button className="button button--quiet" type="button" disabled={busy} onClick={onCancel}>
          Go back
        </button>
      </div>
    </form>
  )
}

export function PasswordRecovery({ initialEmail, onBack, onDone }) {
  const [email, setEmail] = useState(initialEmail)
  const [sent, setSent] = useState(false)
  const [mfa, setMfa] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const address = email.trim()
    const invalid = emailError(address)
    if (invalid) {
      setError(invalid)
      return
    }
    setBusy(true)
    setError('')
    try {
      if (!sent) {
        await api.post('/auth/password/request', { email: address }, { auth: false })
        setSent(true)
        return
      }
      await api.post(
        '/auth/password/reset',
        {
          email: address,
          code: data.get('code'),
          new_password: newPassword(data),
          mfa_code: data.get('factor'),
        },
        { auth: false },
      )
      onDone(address)
    } catch (e) {
      if (e.payload?.detail?.code === 'mfa_required') setMfa(true)
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="form" onSubmit={submit}>
      <p className="note" role="status">
        {sent
          ? 'If an account exists, its reset code is on the way. Resetting signs you out on every device.'
          : 'Enter your account email to request a password reset code.'}
      </p>
      {error && (
        <p role="alert" className="inline-message inline-message--error">
          {error}
        </p>
      )}
      <FormField id="recovery-email" label="Email">
        <input
          type="email"
          readOnly={sent}
          autoComplete="email"
          className="field-control"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </FormField>
      {sent && (
        <>
          <MailCode label="Reset code" />
          <NewPasswordFields />
          {mfa && <FactorField />}
        </>
      )}
      <div className="form-actions">
        <button type="submit" disabled={busy} className="button button--primary">
          {busy ? 'Please wait…' : sent ? 'Reset password' : 'Send reset code'}
        </button>
        {sent && (
          <button
            type="button"
            disabled={busy}
            className="button"
            onClick={() => {
              setSent(false)
              setMfa(false)
              setError('')
            }}
          >
            Request another code
          </button>
        )}
        <button type="button" disabled={busy} className="button button--quiet" onClick={onBack}>
          Back to sign in
        </button>
      </div>
    </form>
  )
}
