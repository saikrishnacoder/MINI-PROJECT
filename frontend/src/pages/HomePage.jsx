import { useState, useEffect } from 'react'
import ProductExperience from '../components/ProductExperience.jsx'
import WaitlistImpactPreview from '../components/WaitlistImpactPreview.jsx'
import TraceHero from '../components/TraceHero.jsx'
import { useMedia } from '../lib/useMedia.js'
import '../styles/home.css'

export default function HomePage() {
  const [shortened, setShortened] = useState(false)
  const motion = useMedia('(prefers-reduced-motion: no-preference)')
  useEffect(() => {
    if (!motion || navigator.connection?.saveData || !window.IntersectionObserver) return
    let disposed = false
    const controls = []
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          observer.unobserve(entry.target)
          import('motion/mini')
            .then(({ animate }) => {
              if (disposed) return
              const children = entry.target.querySelectorAll(':scope > *')
              children.forEach((el, index) => {
                controls.push(
                  animate(
                    el,
                    { opacity: [0.4, 1], transform: ['translateY(22px)', 'translateY(0)'] },
                    { duration: 0.55, delay: index * 0.075, ease: [0.22, 1, 0.36, 1] },
                  ),
                )
              })
            })
            .catch(() => {
              /* Content is visible even when motion is unavailable. */
            })
        }
      },
      { rootMargin: '0px 0px -32px' },
    )
    document
      .querySelectorAll('.waitlist-preview,.home-explorer,.experience-how > div')
      .forEach((el) => observer.observe(el))
    return () => {
      disposed = true
      observer.disconnect()
      controls.forEach((control) => control.cancel())
    }
  }, [motion])
  return (
    <ProductExperience
      homeHero={
        <>
          <TraceHero changed={shortened} />
          <WaitlistImpactPreview shortened={shortened} setShortened={setShortened} />
        </>
      }
    />
  )
}
