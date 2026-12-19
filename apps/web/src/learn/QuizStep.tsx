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
import { Workspace } from './Workspace'

// 출력 예측 퀴즈. 한 번 고르면 잠그고 정답·해설을 보여 준다.
export function QuizStep({ view }: { view: Extract<ProblemView, { type: 'quiz' }> }) {
  const language = useLanguage()
  const t = useTranslations('quiz')
  const [picked, setPicked] = useState<number | null>(null)
  const { report } = useCombo()
  function pick(i: number) {
    setPicked(i)
    report(i === view.answer ? 'correct' : 'wrong')
    recordAttemptAction({ language, problemId: view.id, result: i === view.answer ? 'correct' : 'wrong' }).catch((e: unknown) =>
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
      <p className="font-mono text-label-md text-graphite">{t('question')}</p>
      <div className="grid gap-2">
        {view.choices.map((c, i) => (
          <ChoiceButton key={i} result={choiceResult(i, picked, view.answer)} locked={picked !== null} onPick={() => pick(i)}>
            <span data-choice translate="no" className="block whitespace-pre font-mono text-sm">
              {c}
            </span>
          </ChoiceButton>
        ))}
      </div>
      {picked !== null && <ChoiceFeedback role="status" correct={picked === view.answer} explanation={view.explanation} />}
    </Workspace>
  )
}
