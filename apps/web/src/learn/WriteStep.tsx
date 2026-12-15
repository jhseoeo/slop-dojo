'use client'

import { go } from '@codemirror/lang-go'
import type { RunOutcome, SourceFile, TestOutcome } from '@prolang/go-runner'
import CodeMirror from '@uiw/react-codemirror'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ProblemView } from '@/content/views'
import { Markdown } from '@/markdown/Markdown'
import { recordAttemptAction } from '@/progress/actions'
import { useCombo } from './combo'
import { OutcomePanel, type Outcome } from './OutcomePanel'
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
      <div translate="no" className="overflow-hidden rounded-lg border border-rule bg-surface">
        <div className="flex border-b border-rule bg-page text-code-sm">
          {files.map((f, i) => (
            <button
              key={f.name}
              type="button"
              aria-pressed={i === active}
              onClick={() => setActive(i)}
              className="px-3 py-1 font-mono text-graphite aria-pressed:bg-surface aria-pressed:text-ink"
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
      {busy && <p className="text-sm text-graphite">{t('running')}</p>}
      {shown && 'error' in shown && (
        <div role="alert" className="rounded-lg bg-red-pen-tint px-4 py-2 text-sm">
          {tr(`errors.${runnerErrorKind(shown.error)}`)}{' '}
          <span className="font-mono text-xs text-graphite">{runnerErrorCode(shown.error)}</span>
        </div>
      )}
      {shown && 'outcome' in shown && <OutcomePanel outcome={shown.outcome} />}
      </div>
      {explain && (
        <div className="rounded-lg border border-rule bg-surface p-4">
          <Markdown source={view.explanation} />
        </div>
      )}
    </section>
  )
}
