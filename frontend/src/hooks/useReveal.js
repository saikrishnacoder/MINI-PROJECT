import { useEffect, useRef, useState } from 'react'

// Leave prerendered and already-visible content alone. Only animate elements
// we actually observed below the fold, a little before they enter the viewport.
export default function useReveal() {
  const ref = useRef(null)
  const [phase, setPhase] = useState(null)
  useEffect(() => {
    const node = ref.current
    if (
      !node ||
      !window.IntersectionObserver ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    )
      return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          observer.disconnect()
          setPhase((previous) => (previous === 'pending' ? 'shown' : null))
        } else if (entry.boundingClientRect?.top > entry.rootBounds?.bottom) {
          setPhase('pending')
        }
      },
      { rootMargin: '0px 0px 96px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return { ref, phase }
}
