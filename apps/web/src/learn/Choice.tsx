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
  answer: 'border-jade border-dashed bg-surface',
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
  return (
    <button
      type="button"
      disabled={locked}
      data-result={result}
      onClick={onPick}
      className={`rounded-lg border-2 px-4 py-3 text-left transition-colors enabled:hover:border-graphite ${STYLE[result]} ${result === 'correct' ? 'pop' : ''} ${className}`}
    >
      {children}
    </button>
  )
}

// 고른 뒤의 맞았다/틀렸다와 해설.
export function ChoiceFeedback({ correct, explanation, ...props }: { correct: boolean; explanation: string } & ComponentProps<'div'>) {
  const t = useTranslations('quiz')
  return (
    <div {...props} className="space-y-3 rounded-lg border border-rule bg-surface p-4">
      <p className={`font-semibold ${correct ? 'text-jade' : 'text-red-pen'}`}>{correct ? t('correct') : t('wrong')}</p>
      <Markdown source={explanation} />
    </div>
  )
}
