import { expect, it } from 'vitest'
import { emailError, passwordError } from './authValidation.js'

it('validates auth fields before submission and counts Unicode characters', () => {
  expect(emailError('no-at-sign')).toBeTruthy()
  expect(emailError('name@example.com')).toBe('')
  expect(passwordError('short', true)).toBeTruthy()
  expect(passwordError('short')).toBe('')
  expect(passwordError('aaaaaaaa', true)).toBe(
    'Use at least 4 different characters and avoid excessive repetition.',
  )
  expect(passwordError('aaaaabcd', true)).toBe(
    'Use at least 4 different characters and avoid excessive repetition.',
  )
  expect(passwordError('🔑🔒✨🌱'.repeat(32), true)).toBe('')
  expect(passwordError('x'.repeat(129), true)).toBe('Use no more than 128 characters.')
  expect(passwordError('x'.repeat(129))).toBeTruthy()
})
