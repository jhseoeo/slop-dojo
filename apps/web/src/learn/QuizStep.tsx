'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { CodeView } from '@/code/CodeView'
import type { ProblemView } from '@/content/views'
import { Markdown } from '@/markdown/Markdown'
import { recordAttemptAction } from '@/progress/actions'
import { ChoiceButton, ChoiceFeedback, choiceResult } from './Choice'
import { useCombo } from './combo'
import { useLanguage } from './LanguageProvider'
import type { SavedQuiz } from './savedAnswer'
import { CardRecall } from './CardRecall'
import type { LessonCard } from './lessonCard'
import { Workspace } from './Workspace'

// 출력 예측 퀴즈. 한 번 고르면 잠그고 정답·해설을 보여 준다. card: 틀렸을 때 답 밑에 둘 설명 카드.
// saved: 새로고침하기 전에 고른 답.
export function QuizStep({ view, card, saved }: { view: Extract<ProblemView, { type: 'quiz' }>; card?: LessonCard; saved?: SavedQuiz }) {
  const language = useLanguage()
  const t = useTranslations('quiz')
  const [picked, setPicked] = useState<number | null>(saved?.picked ?? null)
  const { report } = useCombo()
  function pick(i: number) {
    setPicked(i)
    report(i === view.answer ? 'correct' : 'wrong')
    recordAttemptAction({ language, problemId: view.id, result: i === view.answer ? 'correct' : 'wrong', picked: i }).catch((e: unknown) =>
      console.warn('attempt not saved', e),
    )
  }
  return (
    <Workspace
      code={view.code.map((f) => (
        <CodeView key={f.name} file={f} />
      ))}
    >
      <Markdown source={view.prompt} />
      <p className="font-semibold">{t('question')}</p>
      <div className="border-t border-rule">
        {view.choices.map((c, i) => (
          <ChoiceButton key={i} result={choiceResult(i, picked, view.answer)} locked={picked !== null} onPick={() => pick(i)}>
            <span data-choice translate="no" className="block whitespace-pre font-mono text-sm">
              {c}
            </span>
          </ChoiceButton>
        ))}
      </div>
      {picked !== null && <ChoiceFeedback data-outcome role="status" correct={picked === view.answer} explanation={view.explanation} />}
      {picked !== null && picked !== view.answer && card && <CardRecall cards={[card]} />}
    </Workspace>
  )
}
