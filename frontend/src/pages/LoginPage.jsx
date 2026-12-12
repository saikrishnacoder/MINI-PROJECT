import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { api, saveSession } from '../api/client.js'
import FormField from '../components/FormField.jsx'
import { TenorBrand } from '../components/TenorBrand.jsx'
import { mapAfterAuth, mapAuthQuery } from '../lib/accountMap.js'

/**
 * Email and password sign-in.
 *
 * @returns {import('react').ReactElement}
 */
export default function LoginPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const mapReturn = mapAfterAuth(location.search)
  const from = mapReturn ?? location.state?.from?.pathname ?? '/projects'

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
      const profile = await api.post('/auth/session', { email: email.trim(), password })
      queryClient.clear()
      saveSession(profile.email)
      navigate(from, { replace: true })
    } catch (error) {
      setFormError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-shell" id="main-content" tabIndex={-1}>
      <div className="auth-inner">
        <TenorBrand />
        <h1 className="auth-title">Sign in</h1>
        <p className="auth-subtitle">
          {mapReturn
            ? 'Access your architecture map on any device.'
            : 'Requirements governance for small software projects.'}
        </p>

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
          No account yet? <Link to={`/register${mapAuthQuery(location.search)}`}>Create one</Link>.
        </p>
        <p className="auth-switch">
          <Link to="/trial">Try the guest workspace</Link>
        </p>
      </div>
    </main>
  )
}
