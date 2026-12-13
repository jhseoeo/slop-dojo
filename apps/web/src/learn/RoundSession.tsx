'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useEffect, useState, type ReactNode } from 'react'
import type { ProblemView } from '@/content/views'
import { useRunner } from '@/runner/RunnerProvider'

export type RoundStep = { id: string; type: ProblemView['type']; node: ReactNode }

// 회차 진행: 카드 → 실습 → 평가. 모든 단계를 마운트해 두고 현재 것만 보인다
// (뒤로 가도 쓰기 문제의 편집 내용이 남는다).
export function RoundSession({ steps, next }: { steps: RoundStep[]; next: string | null }) {
  const t = useTranslations()
  const [index, setIndex] = useState(0)
  const { prepare } = useRunner()
  const hasWrite = steps.some((s) => s.type === 'write')

  // 설계 4.3: 학습자가 카드를 읽는 동안 실행기를 미리 받는다.
  useEffect(() => {
    if (hasWrite) prepare()
  }, [hasWrite, prepare])

  const done = index >= steps.length
  return (
    <div className="space-y-6">
      {steps.map((s, i) => (
        <div key={s.id} hidden={i !== index} data-step={s.id}>
          {s.node}
        </div>
      ))}
      {done && (
        <div className="space-y-4 rounded-lg border border-zinc-200 p-8 text-center dark:border-zinc-800">
          <p className="text-lg font-semibold">{t('round.done')}</p>
          {next ? (
            <Link href={next} className="inline-block rounded bg-zinc-900 px-4 py-2 text-white dark:bg-zinc-100 dark:text-zinc-900">
              {t('round.nextRound')}
            </Link>
          ) : (
            <Link href="/" className="inline-block rounded bg-zinc-900 px-4 py-2 text-white dark:bg-zinc-100 dark:text-zinc-900">
              {t('round.backToList')}
            </Link>
          )}
        </div>
      )}
      <nav className="flex items-center justify-between border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => setIndex((i) => i - 1)}
          className="rounded px-4 py-2 disabled:opacity-30"
        >
          {t('common.prev')}
        </button>
        {!done && (
          <span className="text-sm text-zinc-500">
            {index + 1} / {steps.length}
          </span>
        )}
        <button
          type="button"
          disabled={done}
          onClick={() => setIndex((i) => i + 1)}
          className="rounded bg-zinc-900 px-4 py-2 text-white disabled:opacity-30 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {t('common.next')}
        </button>
      </nav>
    </div>
  )
}
