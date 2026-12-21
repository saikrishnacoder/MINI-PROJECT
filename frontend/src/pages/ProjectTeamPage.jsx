import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import useProject from '../hooks/useProject.js'

import { api } from '../api/client.js'
import FormField from '../components/FormField.jsx'
import PageHeader from '../components/PageHeader.jsx'

const roles = {
  owner: 'Founder',
  editor: 'Requirements analyst',
  developer: 'IT / Developer',
  approver: 'Client approver',
  viewer: 'Collaborator',
}

export default function ProjectTeamPage() {
  const project = useProject()
  const path = '/projects/' + project.id
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('editor')
  const team = useQuery({
    queryKey: ['project-team', project.id],
    queryFn: ({ signal }) => api.get(path + '/team', { signal }),
  })
  const invitation = useMutation({
    mutationFn: () => api.post(path + '/invitations', { email: email.trim(), role }),
  })
  const changeRole = useMutation({
    /** @param {{id: string, nextRole: string}} input */
    mutationFn: ({ id, nextRole }) => api.patch(`${path}/team/${id}`, { role: nextRole }),
    onSuccess: () => team.refetch(),
  })
  const link = invitation.data?.code ? window.location.origin + '/join#' + invitation.data.code : ''

  return (
    <div className="section-stack">
      <PageHeader
        title="Project team"
        description="Invite analysts, developers and client approvers."
      />
      <section className="panel stack" aria-labelledby="team-members">
        <h2 id="team-members">Members</h2>
        {team.isPending && <p role="status">Loading project members…</p>}
        {team.isError && <p role="alert">{team.error.message}</p>}
        <ul className="workspace-list">
          {team.data?.map((member) => (
            <li key={member.user_id}>
              {member.full_name || member.email} · {roles[member.role]}
              {project.role === 'owner' && member.role !== 'owner' && (
                <form
                  key={member.role}
                  className="form-actions"
                  onSubmit={(event) => {
                    event.preventDefault()
                    const nextRole = new FormData(event.currentTarget).get('role')
                    if (
                      typeof nextRole === 'string' &&
                      nextRole !== member.role &&
                      !changeRole.isPending
                    )
                      changeRole.mutate({ id: member.user_id, nextRole })
                  }}
                >
                  <FormField
                    id={`team-role-${member.user_id}`}
                    label={`Role for ${member.full_name || member.email}`}
                  >
                    <select className="field-control" name="role" defaultValue={member.role}>
                      {Object.entries(roles)
                        .filter(([key]) => key !== 'owner')
                        .map(([key, label]) => (
                          <option value={key} key={key}>
                            {label}
                          </option>
                        ))}
                    </select>
                  </FormField>
                  <button
                    className="button"
                    type="submit"
                    aria-label={`Save role for ${member.full_name || member.email}`}
                    aria-disabled={changeRole.isPending}
                  >
                    Save role
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
        {changeRole.isSuccess && <p role="status">Project role saved.</p>}
        {changeRole.isError && <p role="alert">{changeRole.error.message}</p>}
      </section>
      {project.role === 'owner' && (
        <form
          className="panel stack"
          onSubmit={(event) => {
            event.preventDefault()
            if (!invitation.isPending) invitation.mutate()
          }}
        >
          <h2>Invite a teammate</h2>
          <FormField
            id="invite-email"
            label="Teammate email"
            error={invitation.isError ? invitation.error.message : undefined}
          >
            <input
              type="email"
              className="field-control"
              required
              maxLength={320}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                invitation.reset()
              }}
            />
          </FormField>
          <FormField id="invite-role" label="Project role">
            <select
              className="field-control"
              value={role}
              onChange={(event) => {
                setRole(event.target.value)
                invitation.reset()
              }}
            >
              <option value="editor">{roles.editor}</option>
              <option value="developer">{roles.developer}</option>
              <option value="approver">{roles.approver}</option>
              <option value="viewer">{roles.viewer}</option>
            </select>
          </FormField>
          <div className="form-actions">
            <button
              className="button button--primary"
              type="submit"
              aria-disabled={invitation.isPending}
            >
              {invitation.isPending ? 'Creating invitation…' : 'Send invitation'}
            </button>
          </div>
          {invitation.isError && (
            <p className="visually-hidden" role="alert">
              {invitation.error.message}
            </p>
          )}
          {invitation.data?.email_sent && <p role="status">Invitation sent to {email}.</p>}
          {link && (
            <FormField
              id="invite-link"
              label="Invitation link"
              hint="Email delivery is unavailable. Share this seven-day link privately with your teammate."
            >
              <input className="field-control" value={link} readOnly />
            </FormField>
          )}
          {link && <p role="status">Invitation link is ready to share.</p>}
        </form>
      )}
    </div>
  )
}
