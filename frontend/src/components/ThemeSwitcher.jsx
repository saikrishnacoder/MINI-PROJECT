import { useSyncExternalStore } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'

import { useTheme } from '../lib/useTheme.js'

// ThemeContext already subscribes to changes. During hydration match the
// prerendered selection until React can apply the browser's saved preference.
const subscribe = () => () => {}
const serverPreference = () => 'system'

const options = [
  { id: 'dark', label: 'Dark theme', Icon: Moon },
  { id: 'light', label: 'Light theme', Icon: Sun },
  { id: 'system', label: 'System theme', Icon: Monitor },
]

export default function ThemeSwitcher({ className = '' }) {
  const { preference, setPreference } = useTheme()
  const selected = useSyncExternalStore(subscribe, () => preference, serverPreference)
  return (
    <div className={`theme-switcher ${className}`} role="group" aria-label="Color theme">
      {options.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          aria-label={label}
          aria-pressed={selected === id}
          title={label}
          onClick={() => setPreference(id)}
        >
          <Icon size={15} aria-hidden="true" />
        </button>
      ))}
    </div>
  )
}
