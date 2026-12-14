import { getLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { requirePageUser } from '@/auth/server'
import { nextRound } from '@/content/nav'
import { findRound, getContent, getProblem } from '@/content/server'
import { pickText } from '@/content/text'
import { toProblemView, type ProblemView } from '@/content/views'
import type { Locale } from '@/i18n/locale'
import { CardStep } from '@/learn/CardStep'
import { QuizStep } from '@/learn/QuizStep'
import { ReviewStep } from '@/learn/ReviewStep'
import { WriteStep } from '@/learn/WriteStep'
import { RoundSession, type RoundStep } from '@/learn/RoundSession'
import { roundLabel } from '@/learn/roundLabel'

export default async function RoundPage({
  params,
  searchParams,
}: {
  params: Promise<{ unitId: string; roundId: string }>
  searchParams: Promise<{ step?: string | string[] }>
}) {
  const { unitId, roundId } = await params
  const { step } = await searchParams
  await requirePageUser(`/learn/${unitId}/${roundId}${typeof step === 'string' ? `?step=${encodeURIComponent(step)}` : ''}`)
  const found = findRound(unitId, roundId)
  if (!found) notFound()
  const { unit, round } = found
  const locale = (await getLocale()) as Locale

  const ids = [round.card, ...round.practice, ...round.assessment]
  const views = await Promise.all(
    ids.map((id) => {
      const p = getProblem(id)
      if (!p) throw new Error(`round ${unit.id}/${round.id} points to missing problem ${id}`)
      return toProblemView(p, locale)
    }),
  )
  const steps: RoundStep[] = views.map((v) => ({ id: v.id, type: v.type, node: renderStep(v) }))
  const nr = nextRound(getContent().curriculum, unit.id, round.id)

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm text-zinc-500">{pickText(unit.title, locale)}</p>
        <h1 className="text-2xl font-semibold text-balance">{roundLabel(round, getContent().concepts, locale)}</h1>
      </header>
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
