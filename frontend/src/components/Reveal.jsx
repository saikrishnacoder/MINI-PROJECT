import { useEffect, useRef, useState } from 'react'

export default function Reveal({
  as: Tag = 'div',
  children,
  className = '',
  delay = 0,
  y = 22,
  ...rest
}) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return undefined
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true)
      return undefined
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '0px 0px -32px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  /** @type {any} */
  const Component = Tag
  return (
    <Component
      {...rest}
      ref={ref}
      className={`reveal ${className}`.trim()}
      data-reveal={visible ? 'shown' : 'pending'}
      style={{ '--reveal-delay': `${delay}s`, '--reveal-y': `${y}px`, ...rest.style }}
    >
      {children}
    </Component>
  )
}
