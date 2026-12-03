import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { api, saveSession } from '../api/client.js'
import FormField from '../components/FormField.jsx'

/**
 * Email and password sign-in.
 *
 * @returns {import('react').ReactElement}
 */
export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const from = location.state?.from?.pathname ?? '/projects'

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = {}
    if (!email.trim()) nextErrors.email = 'Enter your email address.'
    if (!password) nextErrors.password = 'Enter your password.'
    setErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    try {
      const token = await api.post(
        '/auth/login',
        { email: email.trim(), password },
        { auth: false },
      )
      saveSession(token.access_token, email.trim())
      navigate(from, { replace: true })
    } catch (error) {
      setFormError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-inner">
        <Link to="/login" className="auth-brand">
          Tenor
        </Link>
        <h1 className="auth-title">Sign in</h1>
        <p className="auth-subtitle">Requirements governance for small software projects.</p>

        <form className="form" onSubmit={handleSubmit} noValidate>
          {formError ? (
            <p className="inline-message inline-message--error" role="alert">
              {formError}
            </p>
          ) : null}

          <FormField id="login-email" label="Email" error={errors.email}>
            <input
              className="field-control"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </FormField>

          <FormField id="login-password" label="Password" error={errors.password}>
            <input
              className="field-control"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </FormField>

          <div className="form-actions">
            <button type="submit" className="button button--primary" disabled={submitting}>
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </div>
        </form>

        <p className="auth-switch">
          No account yet? <Link to="/register">Create one</Link>.
        </p>
      </div>
    </div>
  )
}
