import { expect, test } from 'vitest'
import { runnerErrorKind } from '@/runner/errors'

test.each([
  ['E_FETCH', 'download'],
  ['E_HASH_MISMATCH', 'download'],
  ['E_MISSING_FILE', 'download'],
  ['E_PREPARE_FAILED', 'download'],
  ['E_BUILD_TIMEOUT', 'buildTimeout'],
  ['E_TOOLCHAIN_TRAP', 'outOfMemory'],
  ['E_EXEC_FAILED', 'internal'],
])('%s → %s', (code, kind) => {
  expect(runnerErrorKind(Object.assign(new Error(`${code} detail`), { code }))).toBe(kind)
})

test('non-runner error is internal', () => {
  expect(runnerErrorKind(new TypeError('x'))).toBe('internal')
  expect(runnerErrorKind('E_FETCH')).toBe('internal')
  expect(runnerErrorKind(null)).toBe('internal')
})
