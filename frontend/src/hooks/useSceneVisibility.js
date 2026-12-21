import { useEffect, useRef, useState } from 'react'

/** Keep the static preview until the user approaches it. Load each scene only once. */
export default function useSceneVisibility(enabled) {
  const ref = useRef(null)
  const [reached, setReached] = useState(false)
  useEffect(() => {
    if (
      !enabled ||
      reached ||
      !ref.current ||
      navigator.connection?.saveData ||
      !window.IntersectionObserver ||
      !window.ResizeObserver ||
      !window.WebGL2RenderingContext
    )
      return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setReached(true)
          observer.disconnect()
        }
      },
      { rootMargin: '160px' },
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [enabled, reached])
  return { ref, load: enabled && reached }
}
