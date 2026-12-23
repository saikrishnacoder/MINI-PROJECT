import useReveal from '../hooks/useReveal.js'

export default function Reveal({
  as: Tag = 'div',
  children,
  className = '',
  delay = 0,
  y = 22,
  ...rest
}) {
  const { ref, phase } = useReveal()

  /** @type {any} */
  const Component = Tag
  return (
    <Component
      {...rest}
      ref={ref}
      className={`reveal ${className}`.trim()}
      data-reveal={phase}
      style={{ '--reveal-delay': `${delay}s`, '--reveal-y': `${y}px`, ...rest.style }}
    >
      {children}
    </Component>
  )
}
