import useReveal from '../hooks/useReveal.js'

export default function AnimatedHeadline({ as: Tag = 'h2', text, className = '', delay = 0, id }) {
  const { ref, phase } = useReveal()

  const words = text.split(' ')
  /** @type {any} */
  const Component = Tag
  return (
    <Component
      ref={ref}
      id={id}
      className={`headline-reveal ${className}`.trim()}
      aria-label={text}
      data-reveal={phase}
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
