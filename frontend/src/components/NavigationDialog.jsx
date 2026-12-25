import { useLayoutEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

/** Mount only while open. Native modality keeps the rest of the page inert. */
export default function NavigationDialog({ label, className, onClose, children }) {
  const dialogRef = useRef(null)
  const { key } = useLocation()
  const openedAt = useRef(key)
  useLayoutEffect(() => {
    if (openedAt.current !== key) onClose()
  }, [key, onClose])
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    const opener = document.activeElement
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')
    const first = dialog.querySelector('[data-initial-focus]') ?? dialog.querySelector('button')
    first?.focus({ preventScroll: true })
    return () => {
      if (dialog.open) dialog.close?.()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])

  useLayoutEffect(() => {
    function closeOnEscape(event) {
      if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing) {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [onClose])

  return (
    <dialog
      ref={dialogRef}
      aria-label={label}
      className={className}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
        if (
          event.clientX < left ||
          event.clientX > right ||
          event.clientY < top ||
          event.clientY > bottom
        )
          onClose()
      }}
    >
      {children}
    </dialog>
  )
}
