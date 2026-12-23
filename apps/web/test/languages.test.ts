import { afterEach, expect, test, vi } from 'vitest'
import { LANGUAGES, getLanguage, isLanguageId, openLanguage } from '@/languages'
import { dexPath, learnPath, roundPath } from '@/paths'

test('first release opens Go only; the rest are coming soon', () => {
  expect(LANGUAGES.filter((l) => l.status === 'open').map((l) => l.id)).toEqual(['go'])
  expect(LANGUAGES.filter((l) => l.status === 'soon').map((l) => l.id)).toEqual(expect.arrayContaining(['python', 'typescript', 'rust']))
  expect(new Set(LANGUAGES.map((l) => l.id)).size).toBe(LANGUAGES.length)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

// e2e 서버만 준비 중인 언어를 미리 연다. 변수 하나만 잘못 들어간 배포에서는 열리지 않아야 한다.
test('a coming-soon language opens only on the e2e server', async () => {
  const typescript = async () => {
    vi.resetModules()
    return (await import('@/languages')).openLanguage('typescript')
  }
  expect(await typescript()).toBeNull()
  vi.stubEnv('PROLANG_PREVIEW_LANGUAGES', 'typescript')
  expect(await typescript()).toBeNull()
  vi.stubEnv('PROLANG_E2E', '1')
  expect(await typescript()).toBe('typescript')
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
