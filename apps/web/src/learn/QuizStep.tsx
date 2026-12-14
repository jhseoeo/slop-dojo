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
    none: 'border-zinc-200 dark:border-zinc-800',
    correct: 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40',
    answer: 'border-emerald-500 border-dashed',
    wrong: 'border-rose-500 bg-rose-50 dark:bg-rose-950/40',
  }
  return (
    <section className="space-y-6">
      <Markdown source={view.prompt} />
      {view.code.map((f) => (
        <CodeView key={f.name} file={f} />
      ))}
      <p className="text-sm text-zinc-500">{t('question')}</p>
      <div className="grid grid-cols-2 gap-3">
        {view.choices.map((c, i) => (
          <button
            key={i}
            type="button"
            disabled={picked !== null}
            data-result={resultOf(i)}
            onClick={() => pick(i)}
            className={`rounded-lg border-2 px-4 py-3 text-left enabled:hover:bg-zinc-50 dark:enabled:hover:bg-zinc-900 ${style[resultOf(i)]} ${resultOf(i) === 'correct' ? 'pop' : ''}`}
          >
            <span data-choice translate="no" className="block whitespace-pre font-mono text-sm">
              {c}
            </span>
          </button>
        ))}
      </div>
      {picked !== null && (
        <div role="status" className="space-y-3 rounded-lg bg-zinc-50 p-4 dark:bg-zinc-900">
          <p className={`font-semibold ${picked === view.answer ? 'text-emerald-600' : 'text-rose-600'}`}>
            {picked === view.answer ? t('correct') : t('wrong')}
          </p>
          <Markdown source={view.explanation} />
        </div>
      )}
    </section>
  )
}
