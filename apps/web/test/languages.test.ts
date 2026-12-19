import { expect, test } from 'vitest'
import { LANGUAGES, getLanguage, isLanguageId, openLanguage } from '@/languages'
import { dexPath, learnPath, roundPath } from '@/paths'

test('first release opens Go only; the rest are coming soon', () => {
  expect(LANGUAGES.filter((l) => l.status === 'open').map((l) => l.id)).toEqual(['go'])
  expect(LANGUAGES.filter((l) => l.status === 'soon').map((l) => l.id)).toEqual(expect.arrayContaining(['python', 'typescript', 'rust']))
  expect(new Set(LANGUAGES.map((l) => l.id)).size).toBe(LANGUAGES.length)
})

test.each([
  ['go', 'go'],
  ['python', null], // 준비 중
  ['cobol', null],
  ['Go', null],
  ['', null],
  [undefined, null],
  [42, null],
  ['__proto__', null],
])('openLanguage(%j) = %j', (v, want) => {
  expect(openLanguage(v)).toBe(want)
})

test('isLanguageId knows soon languages too', () => {
  expect(isLanguageId('rust')).toBe(true)
  expect(isLanguageId('toString')).toBe(false)
  expect(getLanguage('go').name).toBe('Go')
})

test('paths carry the language', () => {
  expect(learnPath('go')).toBe('/learn/go')
  expect(roundPath('go', 'basics', 'maps')).toBe('/learn/go/basics/maps')
  expect(roundPath('go', 'basics', 'maps', 3)).toBe('/learn/go/basics/maps?step=3')
  expect(roundPath('go', 'basics', 'maps', '2&x')).toBe('/learn/go/basics/maps?step=2%26x')
  expect(dexPath('go')).toBe('/dex/go')
})
