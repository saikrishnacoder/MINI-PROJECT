import { useEffect, useRef, useState } from 'react'
import { api, clearSession } from '../api/client.js'
import { setPendingMap } from '../lib/accountMap.js'
import { FactorField } from './AccountForms.jsx'
import FormField from './FormField.jsx'
import PasswordInput from './PasswordInput.jsx'

function ProjectHandoff({ owned }) {
  const solo = owned.filter((project) => !project.teammates.length)
  const shared = owned.filter((project) => project.teammates.length)
  return (
    <>
      {solo.length > 0 && (
        <div className="stack">
          <h3>Solo projects to archive</h3>
          <p>
            These projects stay on the server. Nobody will have access through Tenor. Invitations
            and guest preview links will stop working.
          </p>
          <ul>
            {solo.map((project) => (
              <li key={project.id}>{project.title}</li>
            ))}
          </ul>
        </div>
      )}
      {shared.length > 0 && (
        <div className="stack">
          <h3>Transfer shared projects</h3>
          <p>
            Choose a verified teammate to take full control of each project, including invitations,
            roles and settings.
          </p>
          {shared.map((project) => (
            <FormField
              key={project.id}
              id={'owner-' + project.id}
              label={'New owner for ' + project.title}
              hint={
                project.teammates.some((member) => member.verified)
                  ? undefined
                  : 'A teammate must verify their email before you can transfer this project.'
              }
            >
              <select className="field-control" name={project.id} required defaultValue="">
                <option value="">Select a teammate</option>
                {project.teammates.map((member) => (
                  <option key={member.id} value={member.id} disabled={!member.verified}>
                    {member.email}
                    {member.verified ? '' : ' (unverified)'}
                  </option>
                ))}
              </select>
            </FormField>
          ))}
        </div>
      )}
    </>
  )
}

export default function AccountDeletion({ email }) {
  const [review, setReview] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const heading = useRef(null)
  const open = useRef(null)
  useEffect(() => {
    if (review) heading.current?.focus()
  }, [review])

  async function preview() {
    setBusy(true)
    setError('')
    try {
      const data = await api.get('/auth/account/deletion-review')
      if (data.email !== email) throw new Error('Your account changed. Reload this page.')
      setReview(data)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  async function remove(event) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const successors = Object.fromEntries(
      review.owned.map((project) => [project.id, values.get(project.id)]),
    )
    setBusy(true)
    setError('')
    try {
      await api.post('/auth/account/delete', {
        account_id: review.account_id,
        successors,
        password: values.get('password'),
        mfa_code: values.get('factor'),
        confirmation: values.get('confirmation'),
      })
      setPendingMap(null)
      clearSession('Account deleted. All sessions have ended.')
    } catch (e) {
      if (e.status === 409) setReview(null)
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="panel stack account-security" aria-labelledby="deletion-heading">
      <h2 id="deletion-heading">Delete account</h2>
      <p className="note">
        Permanently remove your profile, saved map, security activity and sign-in access on every
        device. Download your data first.
      </p>
      <div>
        <button
          className="button button--danger"
          type="button"
          ref={open}
          disabled={busy}
          aria-expanded={!!review}
          onClick={() => {
            if (review) {
              setReview(null)
              setError('')
            } else preview()
          }}
        >
          {review ? 'Close review' : busy ? 'Checking projects…' : 'Review account deletion'}
        </button>
      </div>
      {review && (
        <form
          className="form account-deletion"
          aria-label="Confirm account deletion"
          onSubmit={remove}
        >
          <h3 ref={heading} tabIndex={-1}>
            Deleting {email}
          </h3>
          <p>
            This cannot be undone. Project records, including text you wrote, remain under a
            disabled account ID. Browser drafts and downloaded files stay on your device.
          </p>
          {review.joined_count > 0 && (
            <p>
              You will leave {review.joined_count} project{review.joined_count === 1 ? '' : 's'}{' '}
              owned by others.
            </p>
          )}
          <ProjectHandoff owned={review.owned} />
          <FormField id="delete-password" label="Current password">
            <PasswordInput name="password" autoComplete="current-password" required />
          </FormField>
          {review.mfa_enabled && <FactorField id="delete-factor" />}
          <FormField id="delete-confirmation" label="Type DELETE to confirm">
            <input
              className="field-control"
              name="confirmation"
              autoComplete="off"
              required
              pattern="DELETE"
              spellCheck={false}
            />
          </FormField>
          <div className="form-actions">
            <button className="button button--danger" disabled={busy}>
              {busy ? 'Deleting…' : 'Permanently delete account'}
            </button>
            <button
              className="button"
              type="button"
              disabled={busy}
              onClick={() => {
                setReview(null)
                setError('')
                open.current?.focus()
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="inline-message inline-message--error">
          {error}
        </p>
      )}
    </section>
  )
}
