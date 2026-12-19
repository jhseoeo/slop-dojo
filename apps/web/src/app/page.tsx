import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { requirePageUser } from '@/auth/server'
import { findRound, getContent } from '@/content/server'
import { getDb } from '@/db/client'
import type { Locale } from '@/i18n/locale'
import { LANGUAGES, languageName, openLanguage } from '@/languages'
import { roundLabel } from '@/learn/roundLabel'
import { learnPath } from '@/paths'
import { continueTarget } from '@/progress/continue'
import { getLastPosition } from '@/progress/repo'

// 첫 화면: 배울 언어 고르기 (설계 4.4: 큰 그림은 여러 언어, 첫 출시는 Go만). 준비 중인 언어는 보이지만 들어갈 수 없다.
// 진도가 있으면 언어와 상관없이 마지막으로 연 회차를 "이어서 하기"로 띄운다.
export default async function LanguagePicker() {
  const user = await requirePageUser('/')
  const locale = (await getLocale()) as Locale
  const t = await getTranslations('picker')
  const resume = await resumeTarget(user.id, locale)
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-headline-lg text-balance">{t('title')}</h1>
        <p className="text-graphite">{t('intro')}</p>
      </header>
      {resume && (
        <Link
          href={resume.href}
          className="block rounded-lg bg-ink px-5 py-4 text-label-md text-surface transition-colors hover:bg-ink/85"
        >
          {t('continue', { language: resume.language, round: resume.round })}
        </Link>
      )}
      <ul className="grid grid-cols-2 gap-4">
        {LANGUAGES.map((l) => (
          <li key={l.id} data-language={l.id} data-status={l.status}>
            {l.status === 'open' ? (
              <Link
                href={learnPath(l.id)}
                className="flex items-center justify-between rounded-lg border border-rule bg-surface px-4 py-3 transition-colors hover:border-graphite"
              >
                <span className="text-headline-md">{l.name}</span>
              </Link>
            ) : (
              <div
                aria-disabled="true"
                className="flex items-center justify-between rounded-lg border border-dashed border-rule px-4 py-3 text-graphite"
              >
                <span className="text-headline-md">{l.name}</span>
                <span className="text-sm">{t('soon')}</span>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

async function resumeTarget(userId: string, locale: Locale): Promise<{ href: string; language: string; round: string } | null> {
  const last = await getLastPosition(getDb(), userId)
  const language = openLanguage(last?.language)
  if (!last || !language) return null
  const { curriculum, concepts } = getContent(language)
  const target = continueTarget(language, curriculum, last)
  const found = target && findRound(language, target.unitId, target.roundId)
  return target && found ? { href: target.href, language: languageName(language), round: roundLabel(found.round, concepts, locale) } : null
}
