import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { api, saveSession } from '../api/client.js'
import { EmailVerification } from '../components/AccountForms.jsx'
import FormField from '../components/FormField.jsx'
import PasswordInput from '../components/PasswordInput.jsx'
import { TenorBrand } from '../components/TenorBrand.jsx'
import { emailError, passwordError } from '../lib/authValidation.js'
import useFieldErrors from '../hooks/useFieldErrors.js'
import { mapAfterAuth, mapAuthQuery } from '../lib/accountMap.js'
import { invitationAfterAuth, workspaceAfterAuth } from '../lib/invitation.js'
import { projectStartAuthQuery, projectStartPath, projectTrialPath } from '../lib/projectStart.js'

/**
 * Account registration followed by an automatic sign-in.
 *
 * @returns {import('react').ReactElement}
 */
export default function RegisterPage() {
  const navigate = useNavigate()
  const { search, state } = useLocation()
  const invitation = invitationAfterAuth(state)
  const workspace = workspaceAfterAuth(state)
  const projectStartQuery = projectStartAuthQuery(search)
  const queryClient = useQueryClient()
  const [values, setValues] = useState({
    full_name: '',
    email: '',
    password: '',
    confirm: '',
  })
  const { formRef, errors, setErrors } = useFieldErrors()
  const [formError, setFormError] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [registered, setRegistered] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const update = (field) => (event) => {
    setValues((current) => ({ ...current, [field]: event.target.value }))
  }

  async function signIn(email) {
    const profile = await api.post('/auth/session', { email, password: values.password })
    queryClient.clear()
    saveSession(profile.email)
    navigate(
      invitation ??
        mapAfterAuth(search) ??
        (projectStartQuery ? projectTrialPath : (workspace ?? '/ideas')),
      {
        replace: true,
      },
    )
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = /** @type {Record<string, string>} */ ({})
    const invalidEmail = emailError(values.email)
    const invalidPassword = passwordError(values.password, true)
    if (invalidEmail) nextErrors.email = invalidEmail
    if (invalidPassword) nextErrors.password = invalidPassword
    if (Array.from(values.full_name.trim()).length > 200)
      nextErrors.full_name = 'Use no more than 200 characters.'
    if (!values.confirm) nextErrors.confirm = 'Repeat the password.'
    else if (values.confirm !== values.password) nextErrors.confirm = 'Passwords do not match.'
    setErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    const email = values.email.trim()
    let created = false
    try {
      const account = await api.post(
        '/auth/register',
        {
          email,
          password: values.password,
          full_name: values.full_name.trim() || null,
        },
        { auth: false },
      )
      created = true
      if (account?.email_verified === false) {
        setVerifying(true)
        return
      }
      await signIn(email)
    } catch (error) {
      if (created) {
        setRegistered(true)
        setValues((v) => ({ ...v, password: '', confirm: '' }))
      }
      setFormError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-shell" id="main-content" tabIndex={-1}>
      <div className="auth-inner">
        <TenorBrand />
        <h1 className="auth-title">
          {verifying ? 'Verify your email' : registered ? 'Account created' : 'Create an account'}
        </h1>
        <p className="auth-subtitle">You become the owner of every project you create.</p>

        {verifying ? (
          <EmailVerification
            email={values.email.trim()}
            password={values.password}
            requested
            onCancel={() => {
              setVerifying(false)
              setRegistered(true)
              setValues((v) => ({ ...v, password: '', confirm: '' }))
            }}
            onVerified={async () => {
              try {
                await signIn(values.email.trim())
              } catch (error) {
                setFormError(error.message)
                setRegistered(true)
                setVerifying(false)
                setValues((v) => ({ ...v, password: '', confirm: '' }))
              }
            }}
          />
        ) : registered ? (
          <p className="inline-message" role="alert">
            Your account was created. {formError} Use Sign in below to continue.
          </p>
        ) : (
          <form ref={formRef} className="form" onSubmit={handleSubmit} noValidate>
            {formError ? (
              <p className="inline-message inline-message--error" role="alert">
                {formError}
              </p>
            ) : null}

            <FormField id="register-name" label="Full name" optional error={errors.full_name}>
              <input
                className="field-control"
                type="text"
                autoComplete="name"
                value={values.full_name}
                onChange={update('full_name')}
              />
            </FormField>

            <FormField id="register-email" label="Email" error={errors.email}>
              <input
                className="field-control"
                type="email"
                autoComplete="email"
                value={values.email}
                onChange={update('email')}
              />
            </FormField>

            <FormField
              id="register-password"
              label="Password"
              hint="At least 8 characters with at least 4 different characters; avoid excessive repetition."
              error={errors.password}
            >
              <PasswordInput
                autoComplete="new-password"
                value={values.password}
                onChange={update('password')}
              />
            </FormField>

            <FormField id="register-confirm" label="Confirm password" error={errors.confirm}>
              <PasswordInput
                toggleSubject="password confirmation"
                autoComplete="new-password"
                value={values.confirm}
                onChange={update('confirm')}
              />
            </FormField>

            <div className="form-actions">
              <button type="submit" className="button button--primary" disabled={submitting}>
                {submitting ? 'Creating account…' : 'Create account'}
              </button>
            </div>
          </form>
        )}

        <p className="auth-switch">
          Already registered?{' '}
          <Link
            to={`/login${projectStartQuery || mapAuthQuery(search)}`}
            state={invitation || workspace ? { from: invitation ?? workspace } : undefined}
          >
            Sign in
          </Link>
          .
        </p>
        <p className="auth-switch">
          <Link to={projectStartPath}>
            {projectStartQuery ? 'Back to your brief' : 'Start a project'}
          </Link>
        </p>
      </div>
    </main>
  )
}
