import type { ReactNode } from 'react'
import { RunnerProvider } from '@/runner/RunnerProvider'

// 회차를 옮겨 다녀도 실행기(받아 둔 툴체인)가 살아 있게 학습 화면 전체를 감싼다.
export default function LearnLayout({ children }: { children: ReactNode }) {
  return <RunnerProvider>{children}</RunnerProvider>
}
