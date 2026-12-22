import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { OPEN_LOCALES, resolveLocale } from '@/i18n/locale'

// 영어를 닫아 둔 동안에는 쿠키에 영어가 남았든 브라우저가 영어든 한국어다.
test.each([
  ['en', 'en-US,en;q=0.9'],
  ['en', null],
  [undefined, 'en-US,en;q=0.9'],
  [undefined, 'fr'],
  [undefined, 'ko;q=0'],
  [undefined, null],
])('English is closed: resolveLocale(%s, %s) = ko', (cookie, accept) => {
  expect(OPEN_LOCALES).toEqual(['ko'])
  expect(resolveLocale(cookie, accept)).toBe('ko')
})

// 영어를 다시 열었을 때 (OPEN_LOCALES에 'en'을 더한 뒤)
test.each([
  ['en', 'ko-KR,ko;q=0.9', 'en'], // 쿠키가 이긴다
  [undefined, 'ko-KR,ko;q=0.9,en;q=0.8', 'ko'],
  [undefined, 'fr-FR,en;q=0.5,ko;q=0.9', 'ko'], // q 순서
  [undefined, 'en-US,en;q=0.9', 'en'],
  [undefined, 'fr', 'en'],
  [undefined, null, 'en'],
  ['xx', null, 'en'], // 모르는 쿠키 값은 무시
  [undefined, 'ko;q=0', 'en'], // q=0은 "원하지 않음"
])('both open: resolveLocale(%s, %s) = %s', (cookie, accept, want) => {
  expect(resolveLocale(cookie, accept, ['ko', 'en'])).toBe(want)
})

function flatKeys(v: unknown, prefix = ''): string[] {
  if (typeof v !== 'object' || v === null) return [prefix]
  return Object.entries(v).flatMap(([k, x]) => flatKeys(x, prefix ? `${prefix}.${k}` : k))
}

test('ko and en messages have the same keys', () => {
  const ko = flatKeys(JSON.parse(readFileSync('messages/ko.json', 'utf8'))).sort()
  const en = flatKeys(JSON.parse(readFileSync('messages/en.json', 'utf8'))).sort()
  expect(ko.length).toBeGreaterThan(0)
  expect(en).toEqual(ko)
})
