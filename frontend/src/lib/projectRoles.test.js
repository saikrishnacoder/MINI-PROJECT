import { expect, it } from 'vitest'
import { hasEditorLevel } from './projectRoles.js'

it.each([
  ['owner', true],
  ['approver', true],
  ['editor', true],
  ['developer', false],
  ['viewer', false],
  ['unknown', false],
])('matches minimum editor policy for %s', (role, allowed) => {
  expect(hasEditorLevel(role)).toBe(allowed)
})
