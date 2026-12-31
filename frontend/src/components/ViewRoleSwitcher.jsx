import { ChevronDown } from 'lucide-react'
import { viewRoles } from '../hooks/useViewRole.js'
import '../styles/view-role-switcher.css'

export default function ViewRoleSwitcher({ role, onChange }) {
  return (
    <label className="view-role-switcher">
      <span className="visually-hidden">View as</span>
      <span className="view-role-display" aria-hidden="true">
        <span className="view-role-prefix">View as</span>
        {viewRoles[role].name} <ChevronDown size={14} />
      </span>
      <select value={role} onChange={(event) => onChange(event.target.value)}>
        {Object.entries(viewRoles).map(([id, { name, description }]) => (
          <option key={id} value={id}>
            {`${name} — ${description}`}
          </option>
        ))}
      </select>
    </label>
  )
}
