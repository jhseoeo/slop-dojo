import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requirePageUser } from '@/auth/server'
import { nextRound } from '@/content/nav'
import { findRound, getContent } from '@/content/server'
import { pickText } from '@/content/text'
import { getDb } from '@/db/client'
import type { Locale } from '@/i18n/locale'
import { requireOpenLanguage } from '@/language-param'
import { RoundSession } from '@/learn/RoundSession'
import { roundLabel } from '@/learn/roundLabel'
import { problemSteps } from '@/learn/steps'
import { getLearnedConcepts, getRoundAttempts, openRoundExtras, outcomesOf } from '@/mastery/repo'
import { missingPrereqs } from '@/mastery/schedule'
import { languageName } from '@/languages'
import { learnPath, roundPath } from '@/paths'

export default async function RoundPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string; unitId: string; roundId: string }>
  searchParams: Promise<{ step?: string | string[]; card?: string | string[] }>
}) {
  const { lang, unitId, roundId } = await params
  const language = requireOpenLanguage(lang)
  const { step, card } = await searchParams
  const resuming = typeof step === 'string'
  const user = await requirePageUser(roundPath(language, unitId, roundId, resuming ? step : undefined))
  const found = findRound(language, unitId, roundId)
  if (!found) notFound()
  const { unit, round } = found
  const locale = (await getLocale()) as Locale
  const t = await getTranslations('round')
  const content = getContent(language)
  const db = getDb()

  // 복습 문제 (설계 3.6). 새로 열 때(?step 없음) 고르고 저장해 두고, 이어서 할 때는 저장한 것을 그대로 쓴다.
  const learned = await getLearnedConcepts(db, user.id, language, content, round)
  const extras = await openRoundExtras(db, user.id, language, content, unit.id, round, { resuming, learned, now: new Date() })
  const attempts = await getRoundAttempts(db, user.id, language, unit.id, round.id)
  const before = outcomesOf(content, attempts)
  const missing = missingPrereqs(language, content, round, learned)
  const conceptName = new Map(content.concepts.map((c) => [c.id, pickText(c.name, locale)]))

  const cards = [round.card, ...(round.moreCards ?? [])]
  const base = [...cards, ...round.practice, ...round.assessment]
  const steps = [
    ...(await problemSteps(language, base, locale, { lessonCard: round.card, attempts })),
    ...(await problemSteps(language, extras, locale, { review: true, attempts })).map((step) => ({ ...step, extra: true })),
  ]
  const optional = await problemSteps(language, round.optional ?? [], locale)
  const nr = nextRound(content.curriculum, unit.id, round.id)

  const heading = (
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1">
      <nav aria-label={t('breadcrumb')} className="flex min-w-0 items-baseline gap-2 text-label-md text-graphite">
        <Link href={learnPath(language)} className="hover:text-ink">
          {languageName(language)}
        </Link>
        <span aria-hidden>/</span>
        <span className="truncate">{pickText(unit.title, locale)}</span>
        <span aria-hidden>/</span>
      </nav>
      <h1 className="truncate text-headline-md">{roundLabel(round, content.concepts, locale)}</h1>
      {missing.length > 0 && (
        <p data-prereq-hint className="text-sm text-blue-pencil">
          {t('prereqHint')}{' '}
          {missing.map((m, i) => (
            <span key={m.conceptId}>
              {i > 0 && ', '}
              {m.href ? (
                <Link href={m.href} className="underline">
                  {conceptName.get(m.conceptId) ?? m.conceptId}
                </Link>
              ) : (
                (conceptName.get(m.conceptId) ?? m.conceptId)
              )}
            </span>
          ))}
        </p>
      )}
    </div>
  )

  return (
    <RoundSession
      heading={heading}
      round={{ unitId: unit.id, roundId: round.id }}
      steps={steps}
      optional={optional}
      next={nr ? roundPath(language, nr.unitId, nr.roundId) : null}
      initialStep={Number(typeof step === 'string' ? step : 1)}
      cards={cards.length}
      initialCard={Number(typeof card === 'string' ? card : 1)}
      before={before}
    />
  )
}
