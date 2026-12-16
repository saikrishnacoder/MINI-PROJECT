import { useEffect, useState } from 'react'

export const phoneWidthQuery = '(width < 600px)'

export function useMedia(query) {
  const [matches, setMatches] = useState(false)
  useEffect(() => {
    const media = window.matchMedia?.(query)
    if (!media) return
    const update = () => setMatches(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [query])
  return matches
}
