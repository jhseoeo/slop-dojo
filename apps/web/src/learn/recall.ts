'use client'

import { createContext, useContext } from 'react'

// 끝 화면에서 답이 열린 문제를 다시 열었는지. 그때는 고쳐 쓴 답이 아니라 처음 낸 답을 보여 준다.
export const RecallContext = createContext(false)
export const useRecall = () => useContext(RecallContext)
