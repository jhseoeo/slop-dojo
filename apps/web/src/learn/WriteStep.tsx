'use client'

import { go } from '@codemirror/lang-go'
import { editorHighlight } from '@/code/editorTheme'
import type { RunOutcome, SourceFile, TestOutcome } from '@prolang/runner'
import CodeMirror, { type Extension } from '@uiw/react-codemirror'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import type { ProblemView } from '@/content/views'
import type { LanguageId } from '@/languages'
import { Markdown } from '@/markdown/Markdown'
import { recordAttemptAction } from '@/progress/actions'
import { useCombo } from './combo'
import { ShownPanel, type Shown } from './OutcomePanel'
import { PrepareStatus } from '@/runner/PrepareStatus'
import { useRunner } from '@/runner/RunnerProvider'
import { useLanguage } from './LanguageProvider'
import { Workspace } from './Workspace'

const GO = go()

// 편집기의 문법. Go 말고는 압축해 30KB쯤씩이라 그 언어를 여는 사람만 받는다. 오기 전에는 색 없이 쓸 수 있다.
const GRAMMARS: Partial<Record<LanguageId, () => Promise<Extension>>> = {
  typescript: () => import('@codemirror/lang-javascript').then((m) => m.javascript({ typescript: true })),
  python: () => import('@codemirror/lang-python').then((m) => m.python()),
}

function useSyntax(language: LanguageId): Extension {
  const [loaded, setLoaded] = useState<Extension>([])
  const load = GRAMMARS[language]
  useEffect(() => {
    load?.().then(setLoaded, (e: unknown) => console.warn('editor grammar not loaded', e))
  }, [load])
  return load ? loaded : GO
}

// 쓰기 문제: 브라우저에서 실행하고 숨긴 테스트로 채점한다 (설계 3.4, 4.3).
export function WriteStep({ view }: { view: Extract<ProblemView, { type: 'write' }> }) {
  const language = useLanguage()
  const syntax = useSyntax(language)
  const t = useTranslations('write')
  const { runner, prepare } = useRunner()
  const [files, setFiles] = useState<SourceFile[]>(view.starter)
  const [active, setActive] = useState(0)
  const [busy, setBusy] = useState(false)
  const [shown, setShown] = useState<Shown>(null)
  const [explain, setExplain] = useState(false)
  const [graded, setGraded] = useState(false)
  const busyRef = useRef(false)
  const [passed, setPassed] = useState(false)
  const { report } = useCombo()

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
        setGraded(true)
        const result = r.kind === 'tested' && r.allPassed ? 'correct' : 'wrong'
        // 콤보는 처음 통과할 때만 올린다. 실패한 채점은 코드를 고쳐 가는 과정이라 콤보를 끊지 않고 단계 결과로만 남긴다.
        // 한 번 통과했으면 그 뒤에 고치다 실패해도 통과로 둔다.
        if (!passed) report(result, result === 'correct' ? undefined : 'step')
        recordAttemptAction({ language, problemId: view.id, result }).catch((e: unknown) => console.warn('attempt not saved', e))
      }
      if (r.kind === 'tested' && r.allPassed) {
        setExplain(true)
        setPassed(true)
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
    <Workspace
      code={
        <div translate="no" className="overflow-hidden rounded-md border border-rule bg-screen">
          {/* 파일이 하나면 읽기 화면의 코드 패널과 같은 파일 이름 줄, 여럿일 때만 탭 */}
          {files.length === 1 ? (
            <p className="border-b border-rule px-3 py-1 font-mono text-code-sm text-graphite">{files[0]!.name}</p>
          ) : (
            <div className="flex border-b border-rule text-code-sm">
              {files.map((f, i) => (
                <button
                  key={f.name}
                  type="button"
                  aria-pressed={i === active}
                  onClick={() => setActive(i)}
                  className="px-3 py-1.5 font-mono text-graphite aria-pressed:bg-surface aria-pressed:text-ink"
                >
                  {f.name}
                </button>
              ))}
            </div>
          )}
          {file && (
            <CodeMirror
              value={file.content}
              onChange={(content) => setFiles((fs) => fs.map((f, i) => (i === active ? { ...f, content } : f)))}
              extensions={[syntax, editorHighlight]}
              theme="none"
              // 괄호 자동 닫기와 자동 완성은 끈다: 학습자가 친 그대로 들어가야 한다.
              basicSetup={{ closeBrackets: false, autocompletion: false, foldGutter: false, syntaxHighlighting: false }}
              minHeight="24rem"
              className="cm-night text-sm"
            />
          )}
        </div>
      }
    >
      <Markdown source={view.prompt} />
      <PrepareStatus />
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => start(() => runner.run(files))} className="btn">
          {t('run')}
        </button>
        <button type="button" disabled={busy} onClick={() => start(() => runner.test(files, view.tests), true)} className={`btn ${passed ? '' : 'btn-primary'}`}>
          {t('grade')}
        </button>
        {busy && (
          <button type="button" onClick={() => runner.cancel()} className="btn">
            {t('stop')}
          </button>
        )}
      </div>
      <div aria-live="polite" className="space-y-6">
        {busy && <p className="text-sm text-graphite">{t('running')}</p>}
        <ShownPanel shown={shown} />
      </div>
      {explain && (
        <div className="rounded-md bg-surface p-4">
          <Markdown source={view.explanation} />
        </div>
      )}
      {/* 해설은 한 번 채점해 본 뒤에만 열 수 있다. 초기화와 해설은 주 동작이 아니라 글자 버튼이다. */}
      <div className="flex flex-wrap gap-6 text-sm text-graphite">
        <button type="button" disabled={busy} onClick={() => setFiles(view.starter)} className="underline underline-offset-4 hover:text-ink disabled:opacity-50">
          {t('reset')}
        </button>
        {graded && (
          <button type="button" onClick={() => setExplain((x) => !x)} className="underline underline-offset-4 hover:text-ink">
            {explain ? t('hideExplanation') : t('showExplanation')}
          </button>
        )}
      </div>
    </Workspace>
  )
}
