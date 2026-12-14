import { expect, test } from 'vitest'
import { safeNext } from '@/auth/next'

test.each([
  [undefined, '/'],
  [null, '/'],
  ['', '/'],
  ['/learn/basics/maps?step=2', '/learn/basics/maps?step=2'],
  ['//evil.example', '/'],
  ['/\\evil.example', '/'],
  ['https://evil.example', '/'],
  ['learn', '/'],
])('safeNext(%j) = %j', (raw, want) => expect(safeNext(raw)).toBe(want))
