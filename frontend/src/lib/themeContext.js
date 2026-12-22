import { createContext } from 'react'

/** @type {import('react').Context<{ preference: string, resolvedTheme: string, setPreference: (value: string | ((previous: string) => string)) => void }>} */
export const ThemeContext = createContext({
  preference: 'system',
  resolvedTheme: 'dark',
  setPreference: () => {},
})
