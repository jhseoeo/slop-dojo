import { getContent, getProblem } from '@/content/server'
import { problemLabel } from '@/content/label'
import { pickText } from '@/content/text'
import { toProblemView, type ProblemView } from '@/content/views'
import type { Locale } from '@/i18n/locale'
import type { LanguageId } from '@/languages'
import type { AttemptRow } from '@/progress/results'
import { BriefStep } from './BriefStep'
import { CardStep } from './CardStep'
import { conceptCard, type LessonCard } from './lessonCard'
import { QuizStep } from './QuizStep'
import { ReviewStep } from './ReviewStep'
import type { RoundStep } from './RoundSession'
import { openedNames, savedAnswer, type SavedAnswer } from './savedAnswer'
import { WriteStep } from './WriteStep'

// 문제 id 목록을 학습 화면의 단계로. 회차와 복습이 같이 쓴다. review: 복습으로 내는 문제인지.
// lessonCard: 레슨에 든 문제면 그 레슨의 설명 카드. 앞 단계에 있어서 틀려도 답 밑에 다시 넣지 않는다.
// attempts: 이번에 연 뒤에 낸 답. 답이 열린 문제는 열린 채로 되살린다.
export function problemSteps(
  language: LanguageId,
  ids: string[],
  locale: Locale,
  opts: { review?: boolean; lessonCard?: string; attempts?: Map<string, AttemptRow[]> } = {},
): Promise<RoundStep[]> {
  const content = getContent(language)
  return Promise.all(
    ids.map(async (id) => {
      const p = getProblem(language, id)
      if (!p) throw new Error(`missing problem ${id}`)
      const v = await toProblemView(p, locale)
      const card = v.type === 'quiz' ? await conceptCard(content, p.concepts, locale) : undefined
      const saved = await savedAnswer(content, p, opts.attempts?.get(id) ?? [], locale)
      const names = openedNames(saved)
      const concepts = p.concepts.flatMap((c) => content.concepts.find((x) => x.id === c) ?? []).map((c) => pickText(c.name, locale))
      return {
        id: v.id,
        type: v.type,
        label: problemLabel(p, locale),
        // 리뷰와 조건 쓰기의 이름은 답을 연 뒤에만 보낸다. 그 전에는 페이지 데이터에도 없다.
        names: names ?? (v.type === 'quiz' || v.type === 'write' ? concepts : []),
        opened: names !== null || saved?.type === 'quiz',
        node: renderStep(v, opts, card?.id === opts.lessonCard ? undefined : card, saved),
      }
    }),
  )
}

function renderStep(v: ProblemView, { review = false, lessonCard }: { review?: boolean; lessonCard?: string }, card?: LessonCard, saved?: SavedAnswer) {
  switch (v.type) {
    case 'card':
      return <CardStep view={v} />
    case 'quiz':
      return <QuizStep view={v} card={card} saved={saved?.type === 'quiz' ? saved : undefined} />
    case 'write':
      return <WriteStep view={v} />
    case 'review':
      return <ReviewStep view={v} hideCounts={review} lessonCard={lessonCard} saved={saved?.type === 'review' ? saved : undefined} />
    case 'brief':
      return <BriefStep view={v} lessonCard={lessonCard} saved={saved?.type === 'brief' ? saved : undefined} />
  }
}
