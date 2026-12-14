'use client'

import { useTranslations } from 'next-intl'
import { kindOfCode } from './errors'
import { useRunner } from './RunnerProvider'

// 실행 환경(컴파일러·표준 라이브러리) 받는 상태. 준비됐거나 시작 전이면 아무것도 그리지 않는다.
export function PrepareStatus() {
  const t = useTranslations('runner')
  const { prepareState: s, prepare } = useRunner()
  if (s.status === 'loading') {
    const percent = s.totalBytes > 0 ? Math.floor((s.loadedBytes / s.totalBytes) * 100) : 0
    return (
      <p role="status" className="text-sm tabular-nums text-graphite">
        {t('preparing', { percent })}
      </p>
    )
  }
  if (s.status === 'error') {
    return (
      <div role="alert" className="flex items-center gap-3 rounded-lg bg-red-pen-tint px-4 py-2 text-sm">
        <span>{t(`errors.${kindOfCode(s.code)}`)}</span>
        <span className="font-mono text-xs text-graphite">{s.code}</span>
        <button type="button" onClick={prepare} className="ml-auto rounded border border-current px-2 py-0.5">
          {t('retry')}
        </button>
      </div>
    )
  }
  return null
}
