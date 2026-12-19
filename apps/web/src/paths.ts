// 앱 안 주소. 언어가 들어가는 경로는 여기서만 만든다.
import type { LanguageId } from './languages.ts'

export function learnPath(lang: LanguageId): string {
  return `/learn/${lang}`
}

export function roundPath(lang: LanguageId, unitId: string, roundId: string, step?: number | string): string {
  const base = `/learn/${lang}/${unitId}/${roundId}`
  return step === undefined ? base : `${base}?step=${encodeURIComponent(String(step))}`
}

export function dexPath(lang: LanguageId): string {
  return `/dex/${lang}`
}
