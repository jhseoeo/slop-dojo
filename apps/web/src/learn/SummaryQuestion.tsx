'use client'

import { useTranslations } from 'next-intl'
import type { ProblemView } from '@/content/views'
import { Markdown } from '@/markdown/Markdown'

type Summary = Extract<ProblemView, { type: 'review' }>['summary']
type Result = 'correct' | 'wrong' | 'answer' | 'none'

const STYLE: Record<Result, string> = {
  none: 'border-rule bg-surface',
  correct: 'border-jade bg-jade-tint',
  answer: 'border-jade border-dashed bg-surface',
  wrong: 'border-red-pen bg-red-pen-tint',
}

// 리뷰 ① "이 코드는 무엇을 하나?" (설계 구조·지시 4.1). 출력 퀴즈처럼 한 번 고르면 잠그고 정답·해설을 보여 준다.
// 고른 값은 리뷰 화면이 갖는다: 고른 뒤에야 줄 표시가 열린다.
export function SummaryQuestion({
  summary,
  picked,
  onPick,
}: {
  summary: Summary
  picked: number | null
  onPick: (i: number) => void
}) {
  const t = useTranslations()
  const resultOf = (i: number): Result => {
    if (picked === null) return 'none'
    if (i === summary.answer) return i === picked ? 'correct' : 'answer'
    return i === picked ? 'wrong' : 'none'
  }
  return (
    <div data-summary className="space-y-3">
      <p className="font-semibold">{t('review.summary.question')}</p>
      <div className="space-y-2">
        {summary.choices.map((c, i) => (
          <button
            key={i}
            type="button"
            disabled={picked !== null}
            data-result={resultOf(i)}
            onClick={() => onPick(i)}
            className={`block w-full rounded-lg border-2 px-4 py-3 text-left transition-colors enabled:hover:border-graphite ${STYLE[resultOf(i)]} ${resultOf(i) === 'correct' ? 'pop' : ''}`}
          >
            {c}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {picked !== null && (
          <div className="space-y-2 rounded-lg border border-rule bg-surface p-4">
            <p className={`font-semibold ${picked === summary.answer ? 'text-jade' : 'text-red-pen'}`}>
              {picked === summary.answer ? t('quiz.correct') : t('quiz.wrong')}
            </p>
            <Markdown source={summary.explanation} />
          </div>
        )}
      </div>
    </div>
  )
}
