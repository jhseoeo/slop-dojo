'use client'

import { useTranslations } from 'next-intl'
import type { ProblemView } from '@/content/views'
import { InlineMarkdown, Markdown } from '@/markdown/Markdown'
import type { Ref } from 'react'
import { ChoiceButton, ChoiceFeedback, choiceResult } from './Choice'

type Summary = Extract<ProblemView, { type: 'review' }>['summary']

// 리뷰 ① "이 코드는 무엇을 하나?" (설계 구조·지시 4.1). 출력 퀴즈처럼 한 번 고르면 잠그고 정답·해설을 보여 준다.
// 고른 값은 리뷰 화면이 갖는다: 고른 뒤에야 줄 표시가 열린다.
// 고른 값은 저장하지 않는다. 답이 열린 문제를 되살렸으면(open) 무엇을 골랐는지 모르므로 정답과 해설만 보여 준다.
export function SummaryQuestion({
  summary,
  picked,
  open,
  change = false,
  onPick,
  ref,
}: {
  summary: Summary
  picked: number | null
  open: boolean
  change?: boolean
  onPick: (i: number) => void
  ref?: Ref<HTMLDivElement>
}) {
  const t = useTranslations('review')
  const at = picked ?? (open ? -1 : null)
  return (
    // 코드 위 안내를 누르면 초점이 여기로 온다. 이미 보이는 자리여도 어디인지 알게 테두리가 생긴다.
    <div ref={ref} data-summary tabIndex={-1} className="-mx-3 scroll-my-6 space-y-3 rounded-sm px-3 focus:outline-2 focus:outline-offset-4 focus:outline-blue-pencil">
      <p className="text-headline-md">{t(change ? 'summary.changeQuestion' : 'summary.question')}</p>
      <div className="border-t border-rule">
        {summary.choices.map((c, i) => (
          <ChoiceButton
            key={i}
            result={choiceResult(i, at, summary.answer)}
            locked={at !== null}
            onPick={() => onPick(i)}
          >
            <InlineMarkdown source={c} />
          </ChoiceButton>
        ))}
      </div>
      {/* 리뷰 채점 결과의 role="status"와 겹치지 않게 live 영역만 둔다. */}
      <div aria-live="polite">
        {picked !== null && <ChoiceFeedback correct={picked === summary.answer} explanation={summary.explanation} />}
        {picked === null && open && <Markdown source={summary.explanation} />}
      </div>
    </div>
  )
}
