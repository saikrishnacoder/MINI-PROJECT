import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '../api/client.js'
import ConfirmDialog from './ConfirmDialog.jsx'
import FormField from './FormField.jsx'

export default function PrototypeSharePanel({ path, revision, hasUnsavedEdits, onConflict }) {
  const client = useQueryClient()
  const key = ['prototype-share', path]
  const [confirm, setConfirm] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const share = useQuery({ queryKey: key, queryFn: ({ signal }) => api.get(path, { signal }) })
  const create = useMutation({
    mutationFn: () => api.post(path, { prototype_revision: revision }),
    onSuccess: (result) => client.setQueryData(key, result),
    onError: (error) => {
      if (error.status === 409) {
        void share.refetch()
        onConflict()
      }
    },
  })
  const revoke = useMutation({
    mutationFn: (id) => api.delete(`${path}/${id}`),
    onSuccess: async () => {
      setConfirm(false)
      setCopyStatus('')
      await client.invalidateQueries({ queryKey: key })
    },
  })
  const active = share.data
  const url = active ? new URL(`/shared-prototype#${active.id}`, window.location.origin).href : ''

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopyStatus('Link copied.')
    } catch {
      setCopyStatus('Select the link above and copy it.')
    }
  }

  return (
    <section className="panel stack" aria-labelledby="prototype-share-heading">
      <h2 id="prototype-share-heading">Share prototype</h2>
      <p>
        Anyone with the link can try the saved screens and leave feedback. The link expires after
        seven days and stays on the revision you share.
      </p>
      {share.isPending && <p role="status">Checking for a feedback link…</p>}
      {share.isError && (
        <p role="alert">
          {share.error.message}{' '}
          <button type="button" className="button" onClick={() => share.refetch()}>
            Retry
          </button>
        </p>
      )}
      {active && (
        <>
          <p className="note">
            Shared revision {active.prototype_revision} · Expires{' '}
            {new Date(active.expires_at).toLocaleString()}
          </p>
          {active.prototype_revision !== revision && (
            <p className="note">Revoke this link to share the newer saved revision.</p>
          )}
          <FormField id="prototype-share-url" label="Feedback link">
            <input
              className="field-control"
              readOnly
              value={url}
              onFocus={(event) => event.target.select()}
            />
          </FormField>
          <div className="form-actions">
            <button type="button" className="button button--primary" onClick={copy}>
              Copy feedback link
            </button>
            <button type="button" className="button" onClick={() => setConfirm(true)}>
              Revoke link
            </button>
          </div>
          {copyStatus && <p role="status">{copyStatus}</p>}
        </>
      )}
      {share.isSuccess && !active && (
        <div className="form-actions">
          <button
            type="button"
            className="button button--primary"
            disabled={hasUnsavedEdits || create.isPending}
            onClick={() => create.mutate()}
          >
            {create.isPending ? 'Creating link…' : 'Create feedback link'}
          </button>
          {hasUnsavedEdits && <p className="note">Save your edits before sharing.</p>}
        </div>
      )}
      {create.isError && <p role="alert">{create.error.message}</p>}
      {active && (
        <ConfirmDialog
          open={confirm}
          title="Revoke this feedback link?"
          message="Guests will lose access to this link. Feedback already submitted will stay in the project."
          confirmLabel="Revoke feedback link"
          confirmDisabled={revoke.isPending}
          danger
          onConfirm={() => revoke.mutate(active.id)}
          onCancel={() => {
            if (!revoke.isPending) {
              revoke.reset()
              setConfirm(false)
            }
          }}
        >
          {revoke.isError && <p role="alert">{revoke.error.message}</p>}
        </ConfirmDialog>
      )}
    </section>
  )
}
