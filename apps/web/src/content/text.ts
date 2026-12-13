import type { Locale } from '../i18n/locale.ts'
import type { Text } from './schema.ts'

// 화면 언어 값이 없으면 원문(한국어). candidate에는 영어가 없을 수 있다.
export function pickText(t: Text, locale: Locale): string {
  return t[locale] ?? t.ko
}
