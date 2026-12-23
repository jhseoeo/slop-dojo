import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { LANGUAGES, languageName, type LanguageId } from '@/languages'

export const otherOpenLanguages = (current: LanguageId): LanguageId[] =>
  LANGUAGES.filter((l) => l.status === 'open' && l.id !== current).map((l) => l.id)

// 제목 옆에서 다른 언어로 가는 글자 링크 (설계 2026-12-23 6장). 열린 언어가 하나뿐이면 아무것도 그리지 않는다.
// due: 그 언어에 지금 할 복습 수. 있을 때만 이름 뒤에 붙인다.
export async function LanguageLinks({ current, path, due = {} }: { current: LanguageId; path: (l: LanguageId) => string; due?: Partial<Record<LanguageId, number>> }) {
  const others = otherOpenLanguages(current)
  if (others.length === 0) return null
  const t = await getTranslations('home')
  return (
    <nav aria-label={t('otherLanguages')} data-languages className="flex gap-4 text-label-md">
      {others.map((l) => (
        <Link key={l} href={path(l)} className="text-graphite underline underline-offset-4 hover:text-ink">
          {due[l] ? t('languageWithReviews', { language: languageName(l), n: due[l] }) : languageName(l)}
        </Link>
      ))}
    </nav>
  )
}
