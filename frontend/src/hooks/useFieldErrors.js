import { useEffect, useRef, useState } from 'react'

export default function useFieldErrors() {
  const formRef = useRef(null)
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}))

  useEffect(() => {
    if (Object.keys(errors).length) {
      formRef.current?.querySelector('[aria-invalid="true"]')?.focus({ focusVisible: true })
    }
  }, [errors])

  return { formRef, errors, setErrors }
}
