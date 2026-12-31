import { ChevronDown } from 'lucide-react'
import { viewRoles } from '../hooks/useViewRole.js'

export default function ViewRoleSwitcher({ role, onChange }) {
  const restoring = role === null

  return (
    <label className="view-role-switcher" data-restoring={restoring || undefined}>
      <span className="visually-hidden">View as</span>
      <span className="view-role-display" aria-hidden="true">
        {restoring ? (
          <span>View as</span>
        ) : (
          <>
            <span className="view-role-prefix">View as</span>
            {viewRoles[role].name}
          </>
        )}
        <ChevronDown size={14} />
      </span>
      <select
        disabled={restoring}
        value={role ?? ''}
        onChange={(event) => onChange(event.target.value)}
      >
        {restoring && <option value="">Loading view…</option>}
        {Object.entries(viewRoles).map(([id, { name, description }]) => (
          <option key={id} value={id}>
            {`${name} — ${description}`}
          </option>
        ))}
      </select>
    </label>
  )
}
