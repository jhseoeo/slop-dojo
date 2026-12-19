import { expect, test } from 'vitest'
import { safeNext } from '@/auth/next'

test.each([
  [undefined, '/'],
  [null, '/'],
  ['', '/'],
  ['/learn/go/basics/maps?step=2', '/learn/go/basics/maps?step=2'],
  ['//evil.example', '/'],
  ['/\\evil.example', '/'],
  ['https://evil.example', '/'],
  ['learn', '/'],
  ['/\t/evil.example', '/'],
  ['/\n/evil.example', '/'],
  ['/x\\y', '/'],
  ['/.//evil.example', '/'],
  ['/a/..//evil.example', '/'],
  ['/%2e//evil.example', '/'],
])('safeNext(%j) = %j', (raw, want) => expect(safeNext(raw)).toBe(want))
