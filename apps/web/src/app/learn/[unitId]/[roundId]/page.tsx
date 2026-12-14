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
import { CardStep } from '@/learn/CardStep'
import { QuizStep } from '@/learn/QuizStep'
import { ReviewStep } from '@/learn/ReviewStep'
import { WriteStep } from '@/learn/WriteStep'
import { RoundSession, type RoundStep } from '@/learn/RoundSession'
import { roundLabel } from '@/learn/roundLabel'
import { getLastAttempts, getLearnedConcepts, getRoundExtras, getSkills, setRoundExtras } from '@/mastery/repo'
import { missingPrereqs, pickExtras } from '@/mastery/schedule'

export default async function RoundPage({
  params,
  searchParams,
}: {
  params: Promise<{ unitId: string; roundId: string }>
  searchParams: Promise<{ step?: string | string[] }>
}) {
  const { unitId, roundId } = await params
  const { step } = await searchParams
  const resuming = typeof step === 'string'
  const user = await requirePageUser(`/learn/${unitId}/${roundId}${resuming ? `?step=${encodeURIComponent(step)}` : ''}`)
  const found = findRound(unitId, roundId)
  if (!found) notFound()
  const { unit, round } = found
  const locale = (await getLocale()) as Locale
  const t = await getTranslations('round')
  const content = getContent()
  const db = getDb()

  // 복습 문제 (설계 3.6). 새로 열 때(?step 없음) 고르고 저장해 두고, 이어서 할 때는 저장한 것을 그대로 쓴다.
  const learned = await getLearnedConcepts(db, user.id, content, round)
  let extras = resuming ? await getRoundExtras(db, user.id, unit.id, round.id) : null
  if (extras === null) {
    const [skills, lastAttempt] = await Promise.all([getSkills(db, user.id), getLastAttempts(db, user.id)])
    extras = pickExtras({ content, round, skills, lastAttempt, learned, now: new Date() })
    await setRoundExtras(db, user.id, unit.id, round.id, extras)
  }
  extras = extras.filter((id) => getProblem(id)) // 콘텐츠에서 빠진 문제는 버린다
  const missing = missingPrereqs(content, round, learned)
  const conceptName = new Map(content.concepts.map((c) => [c.id, pickText(c.name, locale)]))

  const base = [round.card, ...round.practice, ...round.assessment]
  const ids = [...base, ...extras]
  const views = await Promise.all(
    ids.map((id) => {
      const p = getProblem(id)
      if (!p) throw new Error(`round ${unit.id}/${round.id} points to missing problem ${id}`)
      return toProblemView(p, locale)
    }),
  )
  const steps: RoundStep[] = views.map((v, i) => ({ id: v.id, type: v.type, node: renderStep(v), extra: i >= base.length }))
  const nr = nextRound(content.curriculum, unit.id, round.id)

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm text-zinc-500">{pickText(unit.title, locale)}</p>
        <h1 className="text-2xl font-semibold text-balance">{roundLabel(round, content.concepts, locale)}</h1>
      </header>
      {missing.length > 0 && (
        <aside data-prereq-hint className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm dark:border-amber-800 dark:bg-amber-950/40">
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
        next={nr ? `/learn/${nr.unitId}/${nr.roundId}` : null}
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
  }
}
