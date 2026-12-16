import { createContext, useContext, useEffect } from 'react'

export const UnsavedChangesContext = createContext(null)

export function useUnsavedChanges(dirty) {
  const setCount = useContext(UnsavedChangesContext)

  useEffect(() => {
    if (!dirty || !setCount) return undefined
    setCount((count) => count + 1)
    return () => setCount((count) => count - 1)
  }, [dirty, setCount])
}
