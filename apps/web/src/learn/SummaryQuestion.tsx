'use client'

import { useTranslations } from 'next-intl'
import type { ProblemView } from '@/content/views'
import { InlineMarkdown } from '@/markdown/Markdown'
import { ChoiceButton, ChoiceFeedback, choiceResult } from './Choice'

type Summary = Extract<ProblemView, { type: 'review' }>['summary']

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
  const t = useTranslations('review')
  return (
    <div data-summary className="space-y-3">
      <p className="text-headline-md">{t('summary.question')}</p>
      <div className="border-t border-rule">
        {summary.choices.map((c, i) => (
          <ChoiceButton
            key={i}
            result={choiceResult(i, picked, summary.answer)}
            locked={picked !== null}
            onPick={() => onPick(i)}
          >
            <InlineMarkdown source={c} />
          </ChoiceButton>
        ))}
      </div>
      {/* 리뷰 채점 결과의 role="status"와 겹치지 않게 live 영역만 둔다. */}
      <div aria-live="polite">
        {picked !== null && <ChoiceFeedback correct={picked === summary.answer} explanation={summary.explanation} />}
      </div>
    </div>
  )
}
