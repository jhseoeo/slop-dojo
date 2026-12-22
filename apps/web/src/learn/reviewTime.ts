import type { Locale } from '@/i18n/locale'

// 다음 복습이 열리는 시각을 보는 사람의 시간대로. "내일" 같은 말 대신 날짜와 시각을 적어 자정을 넘겨 열어 둔 화면에서도 맞다.
// 분 아래는 올린다: 적힌 시각에 다시 오면 복습이 열려 있어야 한다.
export function formatReviewTime(iso: string, locale: Locale, timeZone?: string): string {
  const at = new Date(Math.ceil(Date.parse(iso) / 60_000) * 60_000)
  return new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone }).format(at)
}
