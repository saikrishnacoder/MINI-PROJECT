import { useEffect, useRef, useState } from 'react'

export default function AnimatedHeadline({ as: Tag = 'h2', text, className = '', delay = 0, id }) {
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
      { threshold: 0.55 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const words = text.split(' ')
  /** @type {any} */
  const Component = Tag
  return (
    <Component
      ref={ref}
      id={id}
      className={`headline-reveal ${className}`.trim()}
      aria-label={text}
      data-visible={visible ? 'true' : 'false'}
      style={{ '--headline-delay': `${delay}s` }}
    >
      {words.map((word, index) => (
        <span
          className="headline-word"
          key={`${word}-${index}`}
          aria-hidden="true"
          style={/** @type {any} */ ({ '--word-index': index })}
        >
          <span>{word}</span>
          {index < words.length - 1 ? ' ' : null}
        </span>
      ))}
    </Component>
  )
}
