import { expect, test } from 'vitest'
import { diffLines, splitLines } from '@/code/diff'

const diff = (before: string, after: string) => diffLines([...before], [...after])

test('added and removed lines, numbered in their own file', () => {
  expect(diff('abc', 'abc')).toEqual({ added: [], removed: [] })
  expect(diff('abc', 'abxc')).toEqual({ added: [3], removed: [] })
  expect(diff('abc', 'ac')).toEqual({ added: [], removed: [{ at: 2, line: 2 }] })
  expect(diff('ab', 'abcd')).toEqual({ added: [3, 4], removed: [] })
  expect(diff('abcd', 'ab')).toEqual({ added: [], removed: [{ at: 3, line: 3 }, { at: 3, line: 4 }] })
})

// 바꾼 줄은 없어진 줄이 새 줄보다 위에 온다.
test('a replaced line shows the old one above the new one', () => {
  expect(diff('abc', 'axc')).toEqual({ added: [2], removed: [{ at: 2, line: 2 }] })
  expect(diff('abcd', 'axyd')).toEqual({ added: [2, 3], removed: [{ at: 2, line: 2 }, { at: 2, line: 3 }] })
})

test('the final newline is not a line', () => {
  expect(splitLines('a\nb\n')).toEqual(['a', 'b'])
  expect(splitLines('a\n\n')).toEqual(['a', ''])
  expect(splitLines('a')).toEqual(['a'])
})
