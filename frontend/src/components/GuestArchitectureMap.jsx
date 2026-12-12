import { useState } from 'react'
import { guestLayoutKey, loadGuestMap, saveGuestMap } from '../lib/guestMap.js'

import ArchitectureEditor from './ArchitectureEditor.jsx'
import ArchitectureMap from './ArchitectureMap.jsx'

export default function GuestArchitectureMap({ requirements, drafts }) {
  const [model, setModel] = useState(() => loadGuestMap().model)
  const [editing, setEditing] = useState(null)
  const [message, setMessage] = useState('')

  function save(draft) {
    setModel(draft)
    setEditing(null)
    try {
      saveGuestMap(draft)
      setMessage('Map saved in this browser.')
    } catch {
      setMessage('Map updated for this visit. Browser storage is unavailable.')
    }
  }

  return (
    <>
      {message && (
        <p className="inline-message" role="status">
          {message}
        </p>
      )}
      {editing ? (
        <ArchitectureEditor
          model={model}
          scope={requirements.map(({ id }) => ({
            version_id: id,
            key: id,
            version_number: 1,
            text: drafts[id],
          }))}
          layoutKey={guestLayoutKey}
          initialSelection={editing.id}
          saveLabel="Save sample map"
          onSave={save}
          onCancel={() => setEditing(null)}
        />
      ) : (
        <ArchitectureMap
          model={model}
          layoutKey={guestLayoutKey}
          defaultOpen
          onEdit={(id) => {
            setMessage('')
            setEditing({ id })
          }}
        />
      )}
    </>
  )
}
