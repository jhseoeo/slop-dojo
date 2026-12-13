'use client'

import { GoRunner, type LanguageRunner } from '@prolang/go-runner'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

export type PrepareState =
  | { status: 'idle' }
  | { status: 'loading'; loadedBytes: number; totalBytes: number }
  | { status: 'ready' }
  | { status: 'error'; code: string }

type RunnerContextValue = { runner: LanguageRunner; prepareState: PrepareState; prepare(): void }

const RunnerContext = createContext<{ getRunner(): LanguageRunner; prepareState: PrepareState; prepare(): void } | null>(null)

const ARTIFACTS_URL = process.env.NEXT_PUBLIC_GO_ARTIFACTS_URL ?? '/artifacts/go1.27.4/'

// 탭마다 GoRunner 하나. 처음 쓸 때 만들고 Provider가 사라지면 dispose한다.
export function RunnerProvider({ children }: { children: ReactNode }) {
  const runnerRef = useRef<LanguageRunner | null>(null)
  const loadingRef = useRef(false)
  const [prepareState, setPrepareState] = useState<PrepareState>({ status: 'idle' })

  const getRunner = useCallback(() => {
    runnerRef.current ??= new GoRunner({ artifactsBaseUrl: ARTIFACTS_URL })
    return runnerRef.current
  }, [])

  // 여러 번 불러도 된다. 받는 중이거나 준비됐으면 아무것도 하지 않고, 실패 뒤에 부르면 다시 시도한다.
  const prepare = useCallback(() => {
    if (loadingRef.current) return
    loadingRef.current = true
    setPrepareState((s) => (s.status === 'ready' ? s : { status: 'loading', loadedBytes: 0, totalBytes: 0 }))
    getRunner()
      .prepare((p) => {
        if (p.phase !== 'ready') setPrepareState({ status: 'loading', loadedBytes: p.loadedBytes, totalBytes: p.totalBytes })
      })
      .then(
        () => setPrepareState({ status: 'ready' }),
        (e: unknown) => {
          loadingRef.current = false
          setPrepareState({ status: 'error', code: errorCode(e) })
        },
      )
  }, [getRunner])

  useEffect(
    () => () => {
      runnerRef.current?.dispose()
      runnerRef.current = null
      loadingRef.current = false
    },
    [],
  )

  return <RunnerContext.Provider value={{ getRunner, prepareState, prepare }}>{children}</RunnerContext.Provider>
}

export function useRunner(): RunnerContextValue {
  const ctx = useContext(RunnerContext)
  if (!ctx) throw new Error('useRunner must be used inside <RunnerProvider>')
  return { runner: ctx.getRunner(), prepareState: ctx.prepareState, prepare: ctx.prepare }
}

function errorCode(e: unknown): string {
  const code = (e as { code?: unknown } | null)?.code
  return typeof code === 'string' ? code : 'E_INTERNAL'
}
