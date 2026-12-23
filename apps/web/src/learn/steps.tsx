import { getContent, getProblem } from '@/content/server'
import { toProblemView, type ProblemView } from '@/content/views'
import type { Locale } from '@/i18n/locale'
import type { LanguageId } from '@/languages'
import { BriefStep } from './BriefStep'
import { CardStep } from './CardStep'
import { conceptCard, type LessonCard } from './lessonCard'
import { QuizStep } from './QuizStep'
import { ReviewStep } from './ReviewStep'
import type { RoundStep } from './RoundSession'
import { WriteStep } from './WriteStep'

// 문제 id 목록을 학습 화면의 단계로. 회차와 복습이 같이 쓴다. review: 복습으로 내는 문제인지.
// lessonCard: 레슨에 든 문제면 그 레슨의 설명 카드. 앞 단계에 있어서 틀려도 답 밑에 다시 넣지 않는다.
export function problemSteps(language: LanguageId, ids: string[], locale: Locale, opts: { review?: boolean; lessonCard?: string } = {}): Promise<RoundStep[]> {
  return Promise.all(
    ids.map(async (id) => {
      const p = getProblem(language, id)
      if (!p) throw new Error(`missing problem ${id}`)
      const v = await toProblemView(p, locale)
      const card = v.type === 'quiz' ? await conceptCard(getContent(language), p.concepts, locale) : undefined
      return { id: v.id, type: v.type, node: renderStep(v, opts, card?.id === opts.lessonCard ? undefined : card) }
    }),
  )
}

function renderStep(v: ProblemView, { review = false, lessonCard }: { review?: boolean; lessonCard?: string }, card?: LessonCard) {
  switch (v.type) {
    case 'card':
      return <CardStep view={v} />
    case 'quiz':
      return <QuizStep view={v} card={card} />
    case 'write':
      return <WriteStep view={v} />
    case 'review':
      return <ReviewStep view={v} hideCounts={review} lessonCard={lessonCard} />
    case 'brief':
      return <BriefStep view={v} lessonCard={lessonCard} />
  }
}
