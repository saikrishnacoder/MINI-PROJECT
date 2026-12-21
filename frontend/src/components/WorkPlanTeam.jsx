import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { api } from '../api/client.js'
import FormField from './FormField.jsx'
import { memberName } from '../lib/workPlanLabels.js'

export function Team({ members, canAdd, path, onAdded }) {
  const [email, setEmail] = useState('')
  const add = useMutation({
    mutationFn: () => api.post(`${path}/members`, { email: email.trim() }),
    onSuccess: (member) => {
      onAdded(member)
      setEmail('')
    },
  })
  return (
    <details className="panel">
      <summary>Project team ({members.length})</summary>
      <div className="stack">
        <ul className="workspace-list">
          {members.map((member) => (
            <li key={member.user_id}>
              {memberName(member)} · {member.role}
            </li>
          ))}
        </ul>
        {canAdd && (
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault()
              if (!add.isPending && email.trim()) add.mutate()
            }}
          >
            <FormField
              id="work-plan-team-email"
              label="Teammate’s Tenor email"
              hint="Adds an existing Tenor account with read access and permission to update their own task status."
            >
              <input
                className="field-control"
                type="email"
                maxLength={320}
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </FormField>
            <div className="form-actions">
              <button type="submit" className="button" disabled={!email.trim() || add.isPending}>
                {add.isPending ? 'Adding…' : 'Add teammate'}
              </button>
            </div>
            {add.isSuccess && <p role="status">{memberName(add.data)} is on the project team.</p>}
            {add.isError && (
              <p role="alert" className="field-error">
                {add.error.message}
              </p>
            )}
          </form>
        )}
      </div>
    </details>
  )
}
