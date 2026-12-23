'use client'

import { DEFAULT_TIMEOUT_MS, type RunOutcome, type TestOutcome } from '@prolang/runner'
import { useTranslations } from 'next-intl'
import type { CSSProperties } from 'react'
import { languageName } from '@/languages'
import { runnerErrorCode, runnerErrorKind } from '@/runner/errors'
import { useRunner } from '@/runner/RunnerProvider'

export type Outcome = Exclude<RunOutcome | TestOutcome, { kind: 'cancelled' }>
// 마지막 실행의 결과나 실행기 오류(받기 실패 등). 아직 돌리지 않았으면 null.
export type Shown = { outcome: Outcome } | { error: unknown } | null

// 실행 결과 또는 실행기 오류 안내.
export function ShownPanel({ shown }: { shown: Shown }) {
  const t = useTranslations('runner')
  const { language } = useRunner()
  if (!shown) return null
  if ('outcome' in shown) return <OutcomePanel outcome={shown.outcome} />
  return (
    <div role="alert" className="rounded-md bg-red-pen-tint px-4 py-2 text-sm">
      {t(`errors.${runnerErrorKind(shown.error)}`, { language: languageName(language) })}{' '}
      <span className="font-mono text-xs text-graphite">{runnerErrorCode(shown.error)}</span>
    </div>
  )
}

// 실행·테스트 결과 (쓰기 문제의 실행·채점, 리뷰 문제의 보이는 테스트).
export function OutcomePanel({ outcome }: { outcome: Outcome }) {
  const t = useTranslations('write')
  const { language } = useRunner()
  if (outcome.kind === 'compile-error') {
    return (
      <div className="space-y-1">
        <p className="text-sm font-semibold text-red-pen">{t('compileError', { language })}</p>
        <pre data-testid="diagnostics" translate="no" className="output">
          {outcome.diagnostics.length > 0
            ? outcome.diagnostics
                .map((d) =>
                  d.code === 'unavailable-package'
                    ? `${d.file}:${d.line}:${d.column}: ${t('unavailablePackage', { pkg: d.pkg ?? '' })}`
                    : `${d.file}:${d.line}:${d.column}: ${d.message}`,
                )
                .join('\n')
            : outcome.raw}
        </pre>
      </div>
    )
  }
  const { exec } = outcome
  return (
    <div className="space-y-3">
      {outcome.kind === 'tested' && (
        <div className="space-y-2">
          <p className={`font-semibold ${outcome.allPassed ? 'text-jade' : 'text-red-pen'}`}>
            {outcome.allPassed
              ? t('allPassed')
              : t('someFailed', { failed: outcome.tests.filter((c) => !c.passed).length, total: outcome.tests.length })}
          </p>
          <ul className="space-y-1">
            {outcome.tests.map((c, i) => {
              const status = c.passed ? 'pass' : c.skipped ? 'skip' : 'fail'
              return (
                // 테스트 항목이 하나씩 켜진다 (설계 3.8)
                <li key={c.name} data-testid="test-result" data-test-result={status} className="light-up text-sm" style={{ '--i': i } as CSSProperties}>
                  <span
                    data-status={status}
                    className={`mr-2 inline-block w-14 rounded-sm px-1 text-center text-xs font-semibold ${
                      status === 'pass' ? 'bg-jade-tint text-jade' : status === 'skip' ? 'bg-page text-graphite' : 'bg-red-pen-tint text-red-pen'
                    }`}
                  >
                    {t(status === 'pass' ? 'passed' : status === 'skip' ? 'skipped' : 'failed')}
                  </span>
                  <span className="font-mono">{c.name}</span>
                  {!c.passed && c.output && <pre translate="no" className="output mt-1">{c.output}</pre>}
                </li>
              )
            })}
          </ul>
          {/* init panic처럼 테스트별 출력이 없이 실패하면 프로그램 출력 전체로 이유를 보여 준다. */}
          {!outcome.allPassed && !outcome.tests.some((c) => !c.passed && c.output) && (exec.stdout || exec.stderr) && (
            <div className="space-y-1">
              <p className="text-sm text-graphite">{t('rawOutput')}</p>
              <pre translate="no" className="output">{exec.stdout + exec.stderr}</pre>
            </div>
          )}
        </div>
      )}
      {exec.timedOut && <p className="text-sm text-red-pen">{t('timedOut', { seconds: DEFAULT_TIMEOUT_MS / 1000 })}</p>}
      {exec.truncated && <p className="text-sm text-red-pen">{t('truncated')}</p>}
      {outcome.kind === 'executed' && (
        <div className="space-y-1">
          <p className="text-sm text-graphite">{t('stdout')}</p>
          <pre data-testid="stdout" translate="no" className="output">
            {exec.stdout}
          </pre>
        </div>
      )}
      {outcome.kind === 'executed' && exec.stderr && (
        <div className="space-y-1">
          <p className="text-sm text-graphite">{t('stderr')}</p>
          <pre translate="no" className="output text-red-pen">{exec.stderr}</pre>
        </div>
      )}
      {outcome.kind === 'executed' && exec.exitCode > 0 && (
        <p className="text-sm text-graphite">{t('exitCode', { code: exec.exitCode })}</p>
      )}
    </div>
  )
}
