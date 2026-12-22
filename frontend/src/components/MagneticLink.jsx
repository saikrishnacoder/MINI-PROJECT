import { useRef } from 'react'
import { Link } from 'react-router-dom'

export default function MagneticLink({
  to = undefined,
  href = undefined,
  children,
  className = '',
  strength = 9,
  onPointerMove = undefined,
  onPointerLeave = undefined,
  ...rest
}) {
  const ref = useRef(null)

  const reset = (event) => {
    if (ref.current) ref.current.style.transform = ''
    onPointerLeave?.(event)
  }
  const move = (event) => {
    const node = ref.current
    if (
      node &&
      !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches &&
      event.pointerType !== 'touch'
    ) {
      const bounds = node.getBoundingClientRect()
      if (bounds.width && bounds.height) {
        const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * strength * 2
        const y = ((event.clientY - bounds.top) / bounds.height - 0.5) * strength * 1.4
        node.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`
      }
    }
    onPointerMove?.(event)
  }

  const shared = {
    ref,
    className: `magnetic-link ${className}`,
    onPointerMove: move,
    onPointerLeave: reset,
    ...rest,
  }
  if (to) {
    return (
      <Link to={to} {...shared}>
        {children}
      </Link>
    )
  }
  return (
    <a href={href} {...shared}>
      {children}
    </a>
  )
}
