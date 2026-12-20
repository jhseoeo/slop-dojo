'use client'

import { useTranslations } from 'next-intl'
import type { ComponentProps, ReactNode } from 'react'
import { Markdown } from '@/markdown/Markdown'

// 한 번 고르면 잠기는 객관식 (출력 예측 퀴즈, 리뷰의 "이 코드는 무엇을 하나?").
export type ChoiceResult = 'correct' | 'wrong' | 'answer' | 'none'

export function choiceResult(i: number, picked: number | null, answer: number): ChoiceResult {
  if (picked === null) return 'none'
  if (i === answer) return i === picked ? 'correct' : 'answer'
  return i === picked ? 'wrong' : 'none'
}

const STYLE: Record<ChoiceResult, string> = {
  none: 'border-rule bg-surface',
  correct: 'border-jade bg-jade-tint',
  answer: 'border-jade bg-jade-tint',
  wrong: 'border-red-pen bg-red-pen-tint',
}

// 보기 버튼. 고른 뒤 결과는 data-result로도 알린다 (e2e 훅).
export function ChoiceButton({
  result,
  locked,
  onPick,
  className = '',
  children,
}: {
  result: ChoiceResult
  locked: boolean
  onPick: () => void
  className?: string
  children: ReactNode
}) {
  const t = useTranslations('quiz')
  const tag = result === 'correct' || result === 'answer' ? t('answerTag') : result === 'wrong' ? t('mineTag') : null
  return (
    <button
      type="button"
      disabled={locked}
      data-result={result}
      onClick={onPick}
      className={`rounded-md border px-4 py-3 text-left text-sm transition-colors enabled:hover:border-graphite ${STYLE[result]} ${result === 'correct' ? 'pop' : ''} ${className}`}
    >
      <span className="flex items-start justify-between gap-4">
        <span className="min-w-0">{children}</span>
        {tag && <span className={`shrink-0 text-xs font-semibold ${result === 'wrong' ? 'text-red-pen' : 'text-jade'}`}>{tag}</span>}
      </span>
    </button>
  )
}

// 고른 뒤의 맞았다/틀렸다와 해설.
export function ChoiceFeedback({ correct, explanation, ...props }: { correct: boolean; explanation: string } & ComponentProps<'div'>) {
  const t = useTranslations('quiz')
  return (
    <div {...props} className="space-y-3 rounded-md bg-surface p-4">
      <p className={`font-semibold ${correct ? 'text-jade' : 'text-red-pen'}`}>{correct ? t('correct') : t('wrong')}</p>
      <Markdown source={explanation} />
    </div>
  )
}
