import { useEffect, useMemo, useState } from 'react'

import { ThemeContext } from './themeContext.js'

const STORAGE_KEY = 'tenor.theme'
const preferences = new Set(['system', 'light', 'dark'])

function readPreference() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    return preferences.has(saved) ? saved : 'system'
  } catch {
    return 'system'
  }
}

function systemPrefersLight() {
  return Boolean(
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches,
  )
}

export function ThemeProvider({ children }) {
  const [preference, setPreference] = useState(readPreference)
  const [systemLight, setSystemLight] = useState(systemPrefersLight)
  const resolvedTheme = preference === 'system' ? (systemLight ? 'light' : 'dark') : preference

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: light)')
    if (!media) return undefined
    const update = (event) => setSystemLight(event.matches)
    media.addEventListener?.('change', update)
    return () => media.removeEventListener?.('change', update)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = resolvedTheme
    root.dataset.themePreference = preference
    root.style.colorScheme = resolvedTheme
    try {
      window.localStorage.setItem(STORAGE_KEY, preference)
    } catch {
      // Storage can be unavailable in private browsing; the in-memory choice still applies.
    }
  }, [preference, resolvedTheme])

  const value = useMemo(
    () => ({ preference, resolvedTheme, setPreference }),
    [preference, resolvedTheme],
  )
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
