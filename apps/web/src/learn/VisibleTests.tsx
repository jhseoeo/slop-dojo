'use client'

import type { SourceFile } from '@prolang/go-runner'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { runnerErrorCode, runnerErrorKind } from '@/runner/errors'
import { PrepareStatus } from '@/runner/PrepareStatus'
import { useRunner } from '@/runner/RunnerProvider'
import { OutcomePanel, type Outcome } from './OutcomePanel'

type Shown = { outcome: Outcome } | { error: unknown } | null

// 리뷰 문제의 보이는 테스트: AI 코드와 함께 온 테스트를 브라우저에서 돌린다 (설계 구조·지시 4.1).
// 늘 통과한다. 통과하는데도 요청과 어긋난다는 것이 이 문제의 핵심이다. 채점·시도 기록과는 상관없다.
export function useVisibleTests(files: SourceFile[], tests: SourceFile[]) {
  const { runner, prepare } = useRunner()
  const [busy, setBusy] = useState(false)
  const [shown, setShown] = useState<Shown>(null)
  const busyRef = useRef(false)

  // 다른 화면으로 가면 진행 중인 실행을 멈춘다.
  useEffect(
    () => () => {
      if (busyRef.current) runner.cancel()
    },
    [runner],
  )

  async function run() {
    prepare()
    busyRef.current = true
    setBusy(true)
    try {
      const r = await runner.test(files, tests)
      if (r.kind !== 'cancelled') setShown({ outcome: r })
    } catch (e) {
      setShown({ error: e })
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  return { busy, shown, run }
}

export function VisibleTestResults({ busy, shown }: { busy: boolean; shown: Shown }) {
  const t = useTranslations()
  return (
    <div aria-live="polite" className="space-y-3">
      {/* 실행기 받는 상태는 학습자가 테스트를 돌릴 때만 보여 준다(회차가 미리 받는 중일 수 있다). */}
      {busy && <PrepareStatus />}
      {busy && <p className="text-sm text-graphite">{t('write.running')}</p>}
      {shown && 'error' in shown && (
        <div role="alert" className="rounded-lg bg-red-pen-tint px-4 py-2 text-sm">
          {t(`runner.errors.${runnerErrorKind(shown.error)}`)}{' '}
          <span className="font-mono text-xs text-graphite">{runnerErrorCode(shown.error)}</span>
        </div>
      )}
      {shown && 'outcome' in shown && <OutcomePanel outcome={shown.outcome} />}
    </div>
  )
}
