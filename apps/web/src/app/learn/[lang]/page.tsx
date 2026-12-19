import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { requirePageUser } from '@/auth/server'
import { PageFrame } from '@/components/PageFrame'
import { findRound, getContent } from '@/content/server'
import { pickText } from '@/content/text'
import { getDb } from '@/db/client'
import type { Locale } from '@/i18n/locale'
import { requireOpenLanguage } from '@/language-param'
import { languageName } from '@/languages'
import { roundLabel } from '@/learn/roundLabel'
import { learnPath, roundPath } from '@/paths'
import { continueTarget } from '@/progress/continue'
import { getHomeProgress } from '@/progress/repo'

// 한 언어의 단원 목록. 권장 순서대로 번호를 붙이지만 어느 회차든 바로 열 수 있다 (설계 3.6 자유 이동).
export default async function UnitList({ params }: { params: Promise<{ lang: string }> }) {
  const language = requireOpenLanguage((await params).lang)
  const user = await requirePageUser(learnPath(language))
  const locale = (await getLocale()) as Locale
  const t = await getTranslations('home')
  const { curriculum, concepts } = getContent(language)
  const progress = await getHomeProgress(getDb(), user.id, language)
  const done = new Set(progress.completed)
  const target = continueTarget(language, curriculum, progress.last)
  const targetRound = target && findRound(language, target.unitId, target.roundId)
  let n = 0
  const targetKey = target ? `${target.unitId}/${target.roundId}` : null
  return (
    <PageFrame narrow>
      <div className="space-y-10">
        <header className="space-y-3">
          <nav className="flex items-baseline gap-2 font-mono text-label-md text-graphite">
            <Link href="/" className="hover:text-ink">
              {t('otherLanguages')}
            </Link>
            <span aria-hidden>/</span>
          </nav>
          <h1 className="text-headline-lg">
            <span aria-label={languageName(language)}>{language}</span>
          </h1>
          <p className="max-w-prose text-graphite">{t('intro')}</p>
        </header>
        {target && targetRound && (
          <Link href={target.href} className="btn btn-primary w-full justify-start py-3">
            <span>{t('continue', { round: roundLabel(targetRound.round, concepts, locale) })}</span>
          </Link>
        )}
        {curriculum.units.length === 0 && <p>{t('empty')}</p>}
        {curriculum.units.map((u) => (
          <section key={u.id} className="space-y-3">
            <h2 className="text-headline-md">{pickText(u.title, locale)}</h2>
            <ol className="border-t border-rule">
              {u.rounds.map((r) => {
                const key = `${u.id}/${r.id}`
                const isDone = done.has(key)
                return (
                  <li key={r.id} className="border-b border-rule">
                    <Link
                      href={roundPath(language, u.id, r.id)}
                      data-next={key === targetKey || undefined}
                      className="round-row"
                    >
                      <span className="w-8 shrink-0 text-right font-mono text-label-md text-graphite tabular-nums">{++n}</span>
                      <span className="min-w-0 flex-1">{roundLabel(r, concepts, locale)}</span>
                      {key === targetKey && !isDone && <span className="font-mono text-label-md text-highlighter">{t('upNext')}</span>}
                      {isDone && (
                        <span role="img" aria-label={t('completed')} className="font-mono text-label-md text-jade">
                          {t('completed')}
                        </span>
                      )}
                    </Link>
                  </li>
                )
              })}
            </ol>
          </section>
        ))}
      </div>
    </PageFrame>
  )
}
