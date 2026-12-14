'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { CodeView } from '@/code/CodeView'
import type { ProblemView } from '@/content/views'
import { Markdown } from '@/markdown/Markdown'
import { recordAttemptAction } from '@/progress/actions'
import { useCombo } from './combo'

type Result = 'correct' | 'wrong' | 'answer' | 'none'

// 출력 예측 퀴즈. 한 번 고르면 잠그고 정답·해설을 보여 준다.
export function QuizStep({ view }: { view: Extract<ProblemView, { type: 'quiz' }> }) {
  const t = useTranslations('quiz')
  const [picked, setPicked] = useState<number | null>(null)
  const { report } = useCombo()
  const resultOf = (i: number): Result => {
    if (picked === null) return 'none'
    if (i === view.answer) return i === picked ? 'correct' : 'answer'
    return i === picked ? 'wrong' : 'none'
  }
  function pick(i: number) {
    setPicked(i)
    report(i === view.answer ? 'correct' : 'wrong')
    recordAttemptAction({ problemId: view.id, result: i === view.answer ? 'correct' : 'wrong' }).catch((e: unknown) =>
      console.warn('attempt not saved', e),
    )
  }
  const style: Record<Result, string> = {
    none: 'border-rule bg-surface',
    correct: 'border-jade bg-jade-tint',
    answer: 'border-jade border-dashed bg-surface',
    wrong: 'border-red-pen bg-red-pen-tint',
  }
  return (
    <section className="space-y-6">
      <Markdown source={view.prompt} />
      {view.code.map((f) => (
        <CodeView key={f.name} file={f} />
      ))}
      <p className="text-sm text-graphite">{t('question')}</p>
      <div className="grid grid-cols-2 gap-3">
        {view.choices.map((c, i) => (
          <button
            key={i}
            type="button"
            disabled={picked !== null}
            data-result={resultOf(i)}
            onClick={() => pick(i)}
            className={`rounded-lg border-2 px-4 py-3 text-left transition-colors enabled:hover:border-graphite ${style[resultOf(i)]} ${resultOf(i) === 'correct' ? 'pop' : ''}`}
          >
            <span data-choice translate="no" className="block whitespace-pre font-mono text-sm">
              {c}
            </span>
          </button>
        ))}
      </div>
      {picked !== null && (
        <div role="status" className="space-y-3 rounded-lg border border-rule bg-surface p-4">
          <p className={`font-semibold ${picked === view.answer ? 'text-jade' : 'text-red-pen'}`}>
            {picked === view.answer ? t('correct') : t('wrong')}
          </p>
          <Markdown source={view.explanation} />
        </div>
      )}
    </section>
  )
}
