'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useEffect, useState, type ReactNode } from 'react'
import type { ProblemView } from '@/content/views'
import { completeRoundAction, saveStepAction } from '@/progress/actions'
import { useRunner } from '@/runner/RunnerProvider'
import { useCombo } from './combo'

// extra: 스케줄러가 덧붙인 복습 문제 (설계 3.6)
export type RoundStep = { id: string; type: ProblemView['type']; node: ReactNode; extra?: boolean }

// 회차 진행: 카드 → 실습 → 평가. 모든 단계를 마운트해 두고 현재 것만 보인다
// (뒤로 가도 쓰기 문제의 편집 내용이 남는다).
// 현재 단계는 URL(?step=, 1부터)에 담는다: 새로고침해도 그 자리에서 이어 간다. 단계 수 + 1은 마친 화면, 범위 밖이면 처음.
// 마친 화면에서도 ?step을 남겨 두어야 새로고침 때 서버가 덧붙인 복습 문제를 다시 고르지 않는다.
export function RoundSession({
  unitId,
  roundId,
  steps,
  next,
  initialStep,
}: {
  unitId: string
  roundId: string
  steps: RoundStep[]
  next: string | null
  initialStep: number
}) {
  const t = useTranslations()
  const [index, setIndex] = useState(() => (initialStep >= 1 && initialStep <= steps.length + 1 ? initialStep - 1 : 0))
  const { prepare } = useRunner()
  const { combo } = useCombo()
  const hasWrite = steps.some((s) => s.type === 'write')

  // 설계 4.3: 학습자가 카드를 읽는 동안 실행기를 미리 받는다.
  useEffect(() => {
    if (hasWrite) prepare()
  }, [hasWrite, prepare])

  // 진도 저장 (웹 앱 2). 실패해도 학습은 막지 않는다.
  function save(to: number) {
    const p = to < steps.length ? saveStepAction(unitId, roundId, to + 1) : completeRoundAction(unitId, roundId)
    p.catch((e: unknown) => console.warn('progress not saved', e))
  }

  // 회차를 연 것도 "마지막 위치"다.
  const initialIndex = useState(index)[0]
  useEffect(() => {
    save(initialIndex)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 열 때 한 번
  }, [])

  function go(to: number) {
    setIndex(to)
    save(to)
    const url = new URL(window.location.href)
    url.searchParams.set('step', String(to + 1))
    window.history.replaceState(null, '', url)
    window.scrollTo({ top: 0 }) // 숨겨 둔 단계를 바꿔 보여 주므로 스크롤이 그대로 남지 않게
  }

  const done = index >= steps.length
  return (
    <div className="space-y-6">
      {steps.map((s, i) => (
        <div key={s.id} hidden={i !== index} data-step={s.id} data-extra={s.extra || undefined}>
          {s.extra && (
            <p className="mb-4 inline-block rounded bg-sky-100 px-2 py-0.5 text-sm text-sky-800 dark:bg-sky-950 dark:text-sky-200">
              {t('round.review')}
            </p>
          )}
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
          onClick={() => go(index - 1)}
          className="rounded px-4 py-2 enabled:hover:bg-zinc-100 disabled:opacity-30 dark:enabled:hover:bg-zinc-800"
        >
          {t('common.prev')}
        </button>
        <div className="flex items-center gap-3">
          {!done && (
            <span className="text-sm tabular-nums text-zinc-500">
              {index + 1} / {steps.length}
            </span>
          )}
          <span aria-live="polite">
            {combo >= 2 && (
              // key로 숫자가 바뀔 때마다 다시 붙여 pop 애니메이션을 다시 튼다
              <span key={combo} data-combo className={`combo ${combo >= 10 ? 'combo-blaze' : combo >= 5 ? 'combo-hot' : ''}`}>
                {t('round.combo', { n: combo })}
              </span>
            )}
          </span>
        </div>
        <button
          type="button"
          disabled={done}
          onClick={() => go(index + 1)}
          className="rounded bg-zinc-900 px-4 py-2 text-white enabled:hover:bg-zinc-700 disabled:opacity-30 dark:bg-zinc-100 dark:text-zinc-900 dark:enabled:hover:bg-zinc-300"
        >
          {t('common.next')}
        </button>
      </nav>
    </div>
  )
}
