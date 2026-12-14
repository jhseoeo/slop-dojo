'use client'

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'

// 연속 정답 콤보 (설계 3.8). 브라우저 탭 안에서만 이어진다(sessionStorage): 새로고침·회차 이동에도 남는다.
// correct +1, wrong 0, partial은 그대로 (설계 3.7).
export type ComboResult = 'correct' | 'partial' | 'wrong'
type Combo = { combo: number; report: (r: ComboResult) => void }

const KEY = 'prolang.combo'
// Provider 밖(단계 컴포넌트만 렌더할 때)에서는 아무것도 하지 않는다.
const ComboContext = createContext<Combo>({ combo: 0, report: () => {} })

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
  return <ComboContext value={{ combo, report }}>{children}</ComboContext>
}

export const useCombo = () => useContext(ComboContext)
