'use client'

import { go } from '@codemirror/lang-go'
import { DEFAULT_TIMEOUT_MS, type RunOutcome, type SourceFile, type TestOutcome } from '@prolang/go-runner'
import CodeMirror from '@uiw/react-codemirror'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import type { ProblemView } from '@/content/views'
import { Markdown } from '@/markdown/Markdown'
import { recordAttemptAction } from '@/progress/actions'
import { useCombo } from './combo'
import { runnerErrorCode, runnerErrorKind } from '@/runner/errors'
import { PrepareStatus } from '@/runner/PrepareStatus'
import { useRunner } from '@/runner/RunnerProvider'

// CodeMirror 테마를 OS 색 설정에 맞춘다.
function usePrefersDark(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia('(prefers-color-scheme: dark)')
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    () => window.matchMedia('(prefers-color-scheme: dark)').matches,
    () => false,
  )
}

type Outcome = Exclude<RunOutcome | TestOutcome, { kind: 'cancelled' }>
type Shown = { outcome: Outcome } | { error: unknown } | null

// 쓰기 문제: 브라우저에서 실행하고 숨긴 테스트로 채점한다 (설계 3.4, 4.3).
export function WriteStep({ view }: { view: Extract<ProblemView, { type: 'write' }> }) {
  const t = useTranslations('write')
  const tr = useTranslations('runner')
  const { runner, prepare } = useRunner()
  const [files, setFiles] = useState<SourceFile[]>(view.starter)
  const [active, setActive] = useState(0)
  const [busy, setBusy] = useState(false)
  const [shown, setShown] = useState<Shown>(null)
  const [explain, setExplain] = useState(false)
  const busyRef = useRef(false)
  const passedRef = useRef(false)
  const { report } = useCombo()
  const dark = usePrefersDark()

  // 다른 화면으로 가면 진행 중인 실행을 멈춘다.
  useEffect(
    () => () => {
      if (busyRef.current) runner.cancel()
    },
    [runner],
  )

  async function start(call: () => Promise<RunOutcome | TestOutcome>, tested = false) {
    prepare()
    busyRef.current = true
    setBusy(true)
    try {
      const r = await call()
      if (r.kind === 'cancelled') return
      setShown({ outcome: r })
      // "테스트" 결과만 시도로 남긴다. 실행기 오류(받기 실패 등)는 남기지 않는다.
      if (tested && (r.kind === 'tested' || r.kind === 'compile-error')) {
        const result = r.kind === 'tested' && r.allPassed ? 'correct' : 'wrong'
        recordAttemptAction({ problemId: view.id, result }).catch((e: unknown) => console.warn('attempt not saved', e))
      }
      if (r.kind === 'tested' && r.allPassed) {
        setExplain(true)
        // 콤보는 처음 통과할 때만 올린다. 실패한 실행은 코드를 고쳐 가는 과정이라 콤보를 끊지 않는다.
        if (!passedRef.current) report('correct')
        passedRef.current = true
      }
    } catch (e) {
      setShown({ error: e })
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  const file = files[active] ?? files[0]
  return (
    <section className="space-y-6">
      <Markdown source={view.prompt} />
      <PrepareStatus />
      <div translate="no" className="overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
        <div className="flex border-b border-zinc-200 bg-zinc-50 text-xs dark:border-zinc-800 dark:bg-zinc-900">
          {files.map((f, i) => (
            <button
              key={f.name}
              type="button"
              aria-pressed={i === active}
              onClick={() => setActive(i)}
              className="px-3 py-1 font-mono text-zinc-500 aria-pressed:bg-white aria-pressed:text-zinc-900 dark:aria-pressed:bg-zinc-950 dark:aria-pressed:text-zinc-100"
            >
              {f.name}
            </button>
          ))}
        </div>
        {file && (
          <CodeMirror
            value={file.content}
            onChange={(content) => setFiles((fs) => fs.map((f, i) => (i === active ? { ...f, content } : f)))}
            extensions={[go()]}
            theme={dark ? 'dark' : 'light'}
            // 괄호 자동 닫기와 자동 완성은 끈다: 학습자가 친 그대로 들어가야 한다.
            basicSetup={{ closeBrackets: false, autocompletion: false }}
            minHeight="12rem"
            className="text-sm"
          />
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => start(() => runner.run(files))} className="btn">
          {t('run')}
        </button>
        <button type="button" disabled={busy} onClick={() => start(() => runner.test(files, view.tests), true)} className="btn btn-primary">
          {t('grade')}
        </button>
        {busy && (
          <button type="button" onClick={() => runner.cancel()} className="btn">
            {t('stop')}
          </button>
        )}
        <button type="button" disabled={busy} onClick={() => setFiles(view.starter)} className="btn ml-auto">
          {t('reset')}
        </button>
        <button type="button" onClick={() => setExplain((x) => !x)} className="btn">
          {explain ? t('hideExplanation') : t('showExplanation')}
        </button>
      </div>
      <div aria-live="polite" className="space-y-6">
      {busy && <p className="text-sm text-zinc-500">{t('running')}</p>}
      {shown && 'error' in shown && (
        <div role="alert" className="rounded-lg bg-rose-50 px-4 py-2 text-sm dark:bg-rose-950/40">
          {tr(`errors.${runnerErrorKind(shown.error)}`)}{' '}
          <span className="font-mono text-xs text-zinc-500">{runnerErrorCode(shown.error)}</span>
        </div>
      )}
      {shown && 'outcome' in shown && <OutcomePanel outcome={shown.outcome} />}
      </div>
      {explain && (
        <div className="rounded-lg bg-zinc-50 p-4 dark:bg-zinc-900">
          <Markdown source={view.explanation} />
        </div>
      )}
    </section>
  )
}

function OutcomePanel({ outcome }: { outcome: Outcome }) {
  const t = useTranslations('write')
  if (outcome.kind === 'compile-error') {
    return (
      <div className="space-y-1">
        <p className="text-sm font-semibold text-rose-600">{t('compileError')}</p>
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
          <p className={`font-semibold ${outcome.allPassed ? 'text-emerald-600' : 'text-rose-600'}`}>
            {outcome.allPassed
              ? t('allPassed')
              : t('someFailed', { failed: outcome.tests.filter((c) => !c.passed).length, total: outcome.tests.length })}
          </p>
          <ul className="space-y-1">
            {outcome.tests.map((c, i) => {
              const status = c.passed ? 'pass' : c.skipped ? 'skip' : 'fail'
              return (
                // 테스트 항목이 하나씩 켜진다 (설계 3.8)
                <li key={c.name} data-testid="test-result" className="light-up text-sm" style={{ '--i': i } as CSSProperties}>
                  <span
                    data-status={status}
                    className={`mr-2 inline-block w-14 rounded px-1 text-center text-xs ${
                      status === 'pass' ? 'bg-emerald-100 text-emerald-700' : status === 'skip' ? 'bg-zinc-200' : 'bg-rose-100 text-rose-700'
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
              <p className="text-sm text-zinc-500">{t('rawOutput')}</p>
              <pre translate="no" className="output">{exec.stdout + exec.stderr}</pre>
            </div>
          )}
        </div>
      )}
      {exec.timedOut && <p className="text-sm text-rose-600">{t('timedOut', { seconds: DEFAULT_TIMEOUT_MS / 1000 })}</p>}
      {exec.truncated && <p className="text-sm text-rose-600">{t('truncated')}</p>}
      {outcome.kind === 'executed' && (
        <div className="space-y-1">
          <p className="text-sm text-zinc-500">{t('stdout')}</p>
          <pre data-testid="stdout" translate="no" className="output">
            {exec.stdout}
          </pre>
        </div>
      )}
      {outcome.kind === 'executed' && exec.stderr && (
        <div className="space-y-1">
          <p className="text-sm text-zinc-500">{t('stderr')}</p>
          <pre translate="no" className="output text-rose-700 dark:text-rose-400">{exec.stderr}</pre>
        </div>
      )}
      {outcome.kind === 'executed' && exec.exitCode > 0 && (
        <p className="text-sm text-zinc-500">{t('exitCode', { code: exec.exitCode })}</p>
      )}
    </div>
  )
}
