import { notFound } from 'next/navigation'
import { RunnerProvider } from '@/runner/RunnerProvider'
import { RunnerCheck } from './RunnerCheck'

// 실행기 스모크용 개발 페이지 (e2e/smoke.spec.ts). PROLANG_E2E=1로 빌드했을 때만 열린다.
export const dynamic = 'force-dynamic'

export default function RunnerCheckPage() {
  if (process.env.PROLANG_E2E !== '1') notFound()
  return (
    <RunnerProvider language="go">
      <RunnerCheck />
    </RunnerProvider>
  )
}
