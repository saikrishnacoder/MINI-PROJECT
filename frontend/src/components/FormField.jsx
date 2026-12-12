import { cloneElement, isValidElement } from 'react'

/**
 * A label above one form control, with hint text and an error below it.
 * The child control receives aria-invalid and aria-describedby automatically.
 *
 * @param {object} props
 * @param {string} props.id
 * @param {string} props.label
 * @param {import('react').ReactNode} props.children
 * @param {string} [props.error]
 * @param {string} [props.hint]
 * @param {boolean} [props.optional]
 * @returns {import('react').ReactElement}
 */
export default function FormField({ id, label, children, error, hint, optional = false }) {
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  let control = children
  if (isValidElement(children)) {
    const describedBy = [children.props['aria-describedby'], hintId, errorId]
      .filter(Boolean)
      .join(' ')
    control = cloneElement(children, {
      id,
      'aria-invalid': error ? true : children.props['aria-invalid'],
      'aria-describedby': describedBy || undefined,
    })
  }

  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
        {optional ? <span className="field-optional"> (optional)</span> : null}
      </label>
      {control}
      {hint ? (
        <p className="field-hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="field-error" id={errorId} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
