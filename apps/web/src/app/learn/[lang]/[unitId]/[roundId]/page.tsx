import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requirePageUser } from '@/auth/server'
import { nextRound } from '@/content/nav'
import { findRound, getContent, getProblem } from '@/content/server'
import { pickText } from '@/content/text'
import { toProblemView, type ProblemView } from '@/content/views'
import { getDb } from '@/db/client'
import type { Locale } from '@/i18n/locale'
import { requireOpenLanguage } from '@/language-param'
import { BriefStep } from '@/learn/BriefStep'
import { CardStep } from '@/learn/CardStep'
import { QuizStep } from '@/learn/QuizStep'
import { ReviewStep } from '@/learn/ReviewStep'
import { WriteStep } from '@/learn/WriteStep'
import { RoundSession, type RoundStep } from '@/learn/RoundSession'
import { roundLabel } from '@/learn/roundLabel'
import { getLearnedConcepts, openRoundExtras } from '@/mastery/repo'
import { missingPrereqs } from '@/mastery/schedule'
import { roundPath } from '@/paths'

export default async function RoundPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string; unitId: string; roundId: string }>
  searchParams: Promise<{ step?: string | string[] }>
}) {
  const { lang, unitId, roundId } = await params
  const language = requireOpenLanguage(lang)
  const { step } = await searchParams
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
  const missing = missingPrereqs(language, content, round, learned)
  const conceptName = new Map(content.concepts.map((c) => [c.id, pickText(c.name, locale)]))

  const base = [round.card, ...round.practice, ...round.assessment]
  const ids = [...base, ...extras]
  const views = await Promise.all(
    ids.map((id) => {
      const p = getProblem(language, id)
      if (!p) throw new Error(`round ${unit.id}/${round.id} points to missing problem ${id}`)
      return toProblemView(p, locale)
    }),
  )
  const steps: RoundStep[] = views.map((v, i) => ({ id: v.id, type: v.type, node: renderStep(v), extra: i >= base.length }))
  const nr = nextRound(content.curriculum, unit.id, round.id)

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm text-graphite">{pickText(unit.title, locale)}</p>
        <h1 className="text-headline-lg text-balance">{roundLabel(round, content.concepts, locale)}</h1>
      </header>
      {missing.length > 0 && (
        <aside data-prereq-hint className="max-w-prose rounded-lg border border-blue-pencil/40 bg-blue-pencil-tint px-4 py-3 text-sm">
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
        </aside>
      )}
      <RoundSession
        unitId={unit.id}
        roundId={round.id}
        steps={steps}
        next={nr ? roundPath(language, nr.unitId, nr.roundId) : null}
        initialStep={Number(typeof step === 'string' ? step : 1)}
      />
    </div>
  )
}

function renderStep(v: ProblemView) {
  switch (v.type) {
    case 'card':
      return <CardStep view={v} />
    case 'quiz':
      return <QuizStep view={v} />
    case 'write':
      return <WriteStep view={v} />
    case 'review':
      return <ReviewStep view={v} />
    case 'brief':
      return <BriefStep view={v} />
  }
}
