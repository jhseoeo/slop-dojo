import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { resolveLocale } from '@/i18n/locale'

test.each([
  ['en', 'ko-KR,ko;q=0.9', 'en'], // 쿠키가 이긴다
  [undefined, 'ko-KR,ko;q=0.9,en;q=0.8', 'ko'],
  [undefined, 'fr-FR,en;q=0.5,ko;q=0.9', 'ko'], // q 순서
  [undefined, 'en-US,en;q=0.9', 'en'],
  [undefined, 'fr', 'en'],
  [undefined, null, 'en'],
  ['xx', null, 'en'], // 모르는 쿠키 값은 무시
  [undefined, 'ko;q=0', 'en'], // q=0은 "원하지 않음"
])('resolveLocale(%s, %s) = %s', (cookie, accept, want) => {
  expect(resolveLocale(cookie, accept)).toBe(want)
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
