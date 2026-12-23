'use client'

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'

// 연속 정답 콤보 (설계 3.8). 브라우저 탭 안에서만 이어진다(sessionStorage): 새로고침·회차 이동에도 남는다.
// correct +1, wrong 0, partial은 그대로 (설계 3.7).
export type ComboResult = 'correct' | 'partial' | 'wrong'
// only: 'combo'는 단계 안의 중간 답(리뷰의 "무엇을 하는 코드인가")이라 단계 결과로는 치지 않는다.
// 'step'은 콤보를 끊지 않는 결과(고쳐 가는 중인 쓰기 채점)라 단계 결과로만 남긴다.
// update: 단계 결과(첫 답)는 그대로 두고 진행만 알린다. open은 아직 고쳐 쓸 수 있는 중, fixed는 다시 써서 맞힘, clean은 고칠 것 없는 코드였음, names는 답이 열려서 알려 줘도 되는 밑구조 이름.
export type StepProgress = { open?: boolean; fixed?: boolean; clean?: true; names?: string[] }
type Combo = {
  combo: number
  report: (r: ComboResult, only?: 'combo' | 'step') => void
  update: (p: StepProgress) => void
}

const KEY = 'prolang.combo'
const noop = () => {}
// Provider 밖(단계 컴포넌트만 렌더할 때)에서는 아무것도 하지 않는다.
export const ComboContext = createContext<Combo>({ combo: 0, report: () => {}, update: () => {} })

export function ComboProvider({ children }: { children: ReactNode }) {
  const [combo, setCombo] = useState(0)
  useEffect(() => {
    const saved = Number(sessionStorage.getItem(KEY))
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 서버 렌더와 맞추려고 마운트 뒤에 읽는다
    if (Number.isInteger(saved) && saved > 0) setCombo(saved)
  }, [])
  const report = useCallback((r: ComboResult) => {
    setCombo((c) => {
      const n = r === 'correct' ? c + 1 : r === 'wrong' ? 0 : c
      sessionStorage.setItem(KEY, String(n))
      return n
    })
  }, [])
  return <ComboContext value={{ combo, report, update: noop }}>{children}</ComboContext>
}

export const useCombo = () => useContext(ComboContext)

// 회차 안의 한 단계: 결과를 콤보에도 알리고, 회차가 마친 화면에서 쓰도록 onResult로도 넘긴다.
export function StepResults({ onResult, onUpdate, children }: { onResult: (r: ComboResult) => void; onUpdate: (p: StepProgress) => void; children: ReactNode }) {
  const parent = useContext(ComboContext)
  const report = useCallback(
    (r: ComboResult, only?: 'combo' | 'step') => {
      if (only !== 'step') parent.report(r)
      if (only !== 'combo') onResult(r)
    },
    [parent, onResult],
  )
  return <ComboContext value={{ combo: parent.combo, report, update: onUpdate }}>{children}</ComboContext>
}
