import { expect, it } from 'vitest'
import { emailError, passwordError } from './authValidation.js'

it('validates auth fields before submission and counts Unicode characters', () => {
  expect(emailError('no-at-sign')).toBeTruthy()
  expect(emailError('name@example.com')).toBe('')
  expect(passwordError('short', true)).toBeTruthy()
  expect(passwordError('short')).toBe('')
  expect(passwordError('🔑'.repeat(128), true)).toBe('')
  expect(passwordError('x'.repeat(129))).toBeTruthy()
})
