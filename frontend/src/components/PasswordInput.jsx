import { useState } from 'react'

export default function PasswordInput({
  id = undefined,
  toggleSubject = 'password',
  ...inputProps
}) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="password-input">
      <input
        {...inputProps}
        id={id}
        className="field-control"
        type={visible ? 'text' : 'password'}
      />
      <button
        type="button"
        className="button"
        aria-controls={id}
        onClick={() => setVisible(!visible)}
      >
        {visible ? 'Hide' : 'Show'} {toggleSubject}
      </button>
    </div>
  )
}
