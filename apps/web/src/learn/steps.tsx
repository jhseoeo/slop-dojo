import { getProblem } from '@/content/server'
import { toProblemView, type ProblemView } from '@/content/views'
import type { Locale } from '@/i18n/locale'
import type { LanguageId } from '@/languages'
import { BriefStep } from './BriefStep'
import { CardStep } from './CardStep'
import { QuizStep } from './QuizStep'
import { ReviewStep } from './ReviewStep'
import type { RoundStep } from './RoundSession'
import { WriteStep } from './WriteStep'

// 문제 id 목록을 학습 화면의 단계로. 회차와 복습이 같이 쓴다. review: 복습으로 내는 문제인지.
export function problemSteps(language: LanguageId, ids: string[], locale: Locale, opts: { review?: boolean } = {}): Promise<RoundStep[]> {
  return Promise.all(
    ids.map(async (id) => {
      const p = getProblem(language, id)
      if (!p) throw new Error(`missing problem ${id}`)
      const v = await toProblemView(p, locale)
      return { id: v.id, type: v.type, node: renderStep(v, opts.review ?? false) }
    }),
  )
}

function renderStep(v: ProblemView, review: boolean) {
  switch (v.type) {
    case 'card':
      return <CardStep view={v} />
    case 'quiz':
      return <QuizStep view={v} />
    case 'write':
      return <WriteStep view={v} />
    case 'review':
      return <ReviewStep view={v} hideCounts={review} />
    case 'brief':
      return <BriefStep view={v} />
  }
}
