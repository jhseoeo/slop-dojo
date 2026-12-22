export const LOCALES = ['ko', 'en'] as const
export type Locale = (typeof LOCALES)[number]

export const LOCALE_COOKIE = 'prolang-locale'

// 화면에 여는 언어. 문제, 도감, 단원 이름의 영어 글이 아직 없어서 영어는 닫아 두었다.
// 영어 콘텐츠가 생기면 여기에 'en'만 더한다: 전환 버튼, 쿠키, 브라우저 언어가 함께 돌아온다.
export const OPEN_LOCALES: readonly Locale[] = ['ko']

export function isLocale(v: unknown): v is Locale {
  return (LOCALES as readonly unknown[]).includes(v)
}

export const isOpenLocale = (v: unknown, open = OPEN_LOCALES): v is Locale => isLocale(v) && open.includes(v)

// 쿠키 → Accept-Language에서 q가 높은 순으로 처음 맞는 것(ko-KR도 ko) → en. 닫힌 언어는 어디서 와도 건너뛴다.
export function resolveLocale(cookie: string | undefined, acceptLanguage: string | null, open = OPEN_LOCALES): Locale {
  if (isOpenLocale(cookie, open)) return cookie
  const prefs = (acceptLanguage ?? '')
    .split(',')
    .map((part, i) => {
      const [tag = '', ...params] = part.trim().split(';')
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='))
      return { lang: tag.trim().toLowerCase().split('-')[0], q: q ? Number(q.slice(2)) : 1, i }
    })
    .filter((p) => p.lang && Number.isFinite(p.q) && p.q > 0)
    .sort((a, b) => b.q - a.q || a.i - b.i)
  return prefs.map((p) => p.lang).find((l) => isOpenLocale(l, open)) ?? (open.includes('en') ? 'en' : open[0]!)
}
