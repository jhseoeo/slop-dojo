import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { requirePageUser } from '@/auth/server'
import { PageFrame } from '@/components/PageFrame'
import { findRound, getContent } from '@/content/server'
import { pickText } from '@/content/text'
import { getDb } from '@/db/client'
import type { Locale } from '@/i18n/locale'
import { requireOpenLanguage } from '@/language-param'
import { LANGUAGES, languageName } from '@/languages'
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
  const soon = LANGUAGES.filter((l) => l.status !== 'open')
  const firstUnit = curriculum.units.find((u) => u.rounds.length > 0)
  const firstRound = firstUnit?.rounds[0]
  const first = firstUnit && firstRound ? { unit: firstUnit, round: firstRound } : null
  const targetKey = target ? `${target.unitId}/${target.roundId}` : null
  return (
    <PageFrame narrow>
      <div className="space-y-10">
        <header className="space-y-2">
          <h1 className="text-headline-lg">{languageName(language)}</h1>
          <p className="text-graphite tabular-nums">{t('progress', { done: done.size, total: curriculum.units.reduce((n, u) => n + u.rounds.length, 0) })}</p>
        </header>
        {target && targetRound ? (
          <Link href={target.href} className="btn btn-primary">
            {t('continue', { round: roundLabel(targetRound.round, concepts, locale) })}
          </Link>
        ) : (
          first &&
          done.size === 0 && (
            <Link href={roundPath(language, first.unit.id, first.round.id)} className="btn btn-primary">
              {t('begin', { round: roundLabel(first.round, concepts, locale) })}
            </Link>
          )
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
                      {isDone && (
                        <span role="img" aria-label={t('completed')} className="text-label-md text-jade">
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
        {soon.length > 0 && (
          <p data-soon className="text-sm text-graphite">
            {t('soon', {
              // 영어는 "A, B, and C"로 잇는다. 한국어는 쉼표만 쓴다("및"은 딱딱하다).
              languages: locale === 'en' ? new Intl.ListFormat('en', { type: 'conjunction' }).format(soon.map((l) => l.name)) : soon.map((l) => l.name).join(', '),
            })}
          </p>
        )}
      </div>
    </PageFrame>
  )
}
