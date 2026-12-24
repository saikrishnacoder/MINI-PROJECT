import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import useProject from '../hooks/useProject.js'

import { api } from '../api/client.js'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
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
  return <Team key={project.id + project.role} project={project} />
}

/** @typedef {{email: string, userId: string} | {email: string, created_at: string}} Revocation */

/** @param {{project: ApiModels['ProjectDetail']}} props */
function Team({ project }) {
  const queryClient = useQueryClient()
  const owner = project.role === 'owner'
  const [target, setTarget] = useState(/** @type {Revocation | null} */ (null))
  const path = '/projects/' + project.id
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('editor')
  const team = useQuery({
    queryKey: ['project-team', project.id],
    queryFn: ({ signal }) => api.get(path + '/team', { signal }),
  })
  const pending = useQuery({
    queryKey: ['project-invitations', project.id],
    queryFn: ({ signal }) => api.get(path + '/invitations', { signal }),
    enabled: owner,
    gcTime: 0,
  })
  const refreshTeam = () =>
    Promise.all([
      team.refetch(),
      pending.refetch(),
      queryClient.invalidateQueries({ queryKey: ['work-plan', project.id] }),
    ])
  const invitation = useMutation({
    gcTime: 0,
    onSuccess: () => pending.refetch(),
    mutationFn: () => api.post(path + '/invitations', { email: email.trim(), role }),
  })
  const changeRole = useMutation({
    /** @param {{id: string, nextRole: string}} input */
    mutationFn: ({ id, nextRole }) => api.patch(`${path}/team/${id}`, { role: nextRole }),
    onSuccess: refreshTeam,
  })
  const revoke = useMutation({
    /** @param {Revocation} item */
    mutationFn: (item) =>
      'userId' in item
        ? api.delete(path + '/team/' + item.userId)
        : api.post(path + '/invitations/cancel', item),
    onSettled: () => {
      invitation.reset()
      changeRole.reset()
      return refreshTeam()
    },
  })
  const busy = changeRole.isPending || invitation.isPending || revoke.isPending
  const removingMember = target && 'userId' in target
  const link = invitation.data?.code ? window.location.origin + '/join#' + invitation.data.code : ''

  return (
    <div className="section-stack team-page">
      <PageHeader
        title="Project team"
        description={
          owner
            ? 'Manage project roles, invitations and access.'
            : 'See who has access to this project.'
        }
      />
      <section className="panel stack" aria-labelledby="team-members">
        <h2 id="team-members">Members</h2>
        {team.isPending && <p role="status">Loading project members…</p>}
        {team.isError && <p role="alert">{team.error.message}</p>}
        <ul className="team-list">
          {team.data?.map((member) => (
            <li key={member.user_id}>
              <div className="team-person">
                <strong>{member.full_name || member.email}</strong>
                {member.full_name && <span>{member.email}</span>}
                <span>{roles[member.role]}</span>
              </div>
              {owner && member.role !== 'owner' && (
                <form
                  key={member.role}
                  className="form-actions"
                  onSubmit={(event) => {
                    event.preventDefault()
                    const nextRole = new FormData(event.currentTarget).get('role')
                    if (typeof nextRole === 'string' && nextRole !== member.role && !busy) {
                      revoke.reset()
                      changeRole.mutate({ id: member.user_id, nextRole })
                    }
                  }}
                >
                  <select
                    className="field-control"
                    aria-label={`Role for ${member.email}`}
                    name="role"
                    defaultValue={member.role}
                    disabled={busy}
                  >
                    {Object.entries(roles)
                      .filter(([key]) => key !== 'owner')
                      .map(([key, label]) => (
                        <option value={key} key={key}>
                          {label}
                        </option>
                      ))}
                  </select>
                  <button
                    className="button"
                    type="submit"
                    aria-label={`Save role for ${member.email}`}
                    disabled={busy}
                  >
                    Save role
                  </button>
                  <button
                    type="button"
                    className="button button--danger"
                    disabled={busy}
                    aria-label={`Remove access for ${member.email}`}
                    onClick={() => setTarget({ email: member.email, userId: member.user_id })}
                  >
                    Remove access
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
        {changeRole.isSuccess && <p role="status">Project role saved.</p>}
        {changeRole.isError && <p role="alert">{changeRole.error.message}</p>}
      </section>
      {owner && (
        <>
          <section className="panel stack" aria-labelledby="pending-invitations">
            <h2 id="pending-invitations">Pending invitations</h2>
            {pending.isPending && <p role="status">Loading invitations…</p>}
            {pending.isError && <p role="alert">{pending.error.message}</p>}
            {pending.isSuccess && pending.data.length === 0 && <p>No pending invitations.</p>}
            {pending.data?.length > 0 && (
              <ul className="team-list">
                {pending.data.map(({ email, role, created_at, expires_at }) => (
                  <li key={email + created_at}>
                    <div className="team-person">
                      <strong>{email}</strong>
                      <span>
                        {roles[role]} · Expires{' '}
                        <time dateTime={expires_at}>
                          {new Date(expires_at).toLocaleDateString(undefined, {
                            month: 'short',
                            year: 'numeric',
                            day: 'numeric',
                          })}
                        </time>
                      </span>
                    </div>
                    <button
                      type="button"
                      className="button"
                      disabled={busy}
                      aria-label={`Cancel invitation for ${email}`}
                      onClick={() => setTarget({ email, created_at })}
                    >
                      Cancel invitation
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {revoke.isSuccess && (
            <p role="status">
              {'userId' in revoke.variables ? 'Project access removed.' : 'Invitation cancelled.'}
            </p>
          )}
          {revoke.isError && <p role="alert">{revoke.error.message}</p>}
          <ConfirmDialog
            open={Boolean(target)}
            title={removingMember ? 'Remove project access?' : 'Cancel invitation?'}
            message={
              removingMember
                ? `${target.email} will lose access to this project. Open tasks will be unassigned. Submitted work and reviews will stay. Revoke shared prototype links separately.`
                : `The link sent to ${target?.email} will stop working. You can invite them again later.`
            }
            danger
            confirmLabel={removingMember ? 'Remove access' : 'Cancel invitation'}
            cancelLabel={removingMember ? 'Keep access' : 'Keep invitation'}
            confirmDisabled={busy}
            onCancel={() => setTarget(null)}
            onConfirm={() => {
              if (!busy && target) {
                revoke.mutate(target)
                setTarget(null)
              }
            }}
          />
          <form
            className="panel stack"
            onSubmit={(event) => {
              event.preventDefault()
              if (!busy) {
                revoke.reset()
                invitation.mutate()
              }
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
                disabled={busy}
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
                disabled={busy}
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
              <button className="button button--primary" type="submit" disabled={busy}>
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
        </>
      )}
    </div>
  )
}
