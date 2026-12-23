'use client'

import type { SourceFile } from '@prolang/runner'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { PrepareStatus } from '@/runner/PrepareStatus'
import { useRunner } from '@/runner/RunnerProvider'
import { ShownPanel, type Shown } from './OutcomePanel'

// 테스트 파일을 브라우저에서 돌린다. 멈췄으면 null이다.
export function useTestRun() {
  const { runner, prepare } = useRunner()
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)

  // 다른 화면으로 가면 진행 중인 실행을 멈춘다.
  useEffect(
    () => () => {
      if (busyRef.current) runner.cancel()
    },
    [runner],
  )

  async function run(files: SourceFile[], tests: SourceFile[]): Promise<Shown> {
    busyRef.current = true
    setBusy(true)
    try {
      prepare()
      const r = await runner.test(files, tests)
      return r.kind === 'cancelled' ? null : { outcome: r }
    } catch (e) {
      return { error: e }
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  return { busy, run }
}

// 리뷰 문제의 보이는 테스트: AI 코드와 함께 온 테스트 (설계 구조·지시 4.1).
// 늘 통과한다. 통과하는데도 요청과 어긋난다는 것이 이 문제의 핵심이다. 채점·시도 기록과는 상관없다.
export function useVisibleTests(files: SourceFile[], tests: SourceFile[]) {
  const { busy, run } = useTestRun()
  const [shown, setShown] = useState<Shown>(null)
  return { busy, shown, run: async () => setShown((await run(files, tests)) ?? shown) }
}

export function VisibleTestResults({ busy, shown }: { busy: boolean; shown: Shown }) {
  const t = useTranslations('write')
  const ref = useRef<HTMLDivElement>(null)
  // 버튼 아래가 화면 밖일 때가 많다. 누르면 받는 상태가 보이게 내리고, 그 자리에 나올 결과나 오류의 몫만큼 아래를 비워 둔다.
  useEffect(() => {
    if (busy) ref.current?.scrollIntoView({ block: 'nearest' })
  }, [busy])
  return (
    <div ref={ref} aria-live="polite" className="scroll-mb-24 space-y-3">
      {/* 실행기 받는 상태는 학습자가 테스트를 돌릴 때만 보여 준다(회차가 미리 받는 중일 수 있다). */}
      {busy && <PrepareStatus />}
      {busy && <p className="text-sm text-graphite">{t('running')}</p>}
      <ShownPanel shown={shown} />
    </div>
  )
}
