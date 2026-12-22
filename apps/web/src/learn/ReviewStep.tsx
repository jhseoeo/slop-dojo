'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CodeView, type LineState } from '@/code/CodeView'
import type { CodeFileView } from '@/code/highlight'
import type { ProblemView } from '@/content/views'
import { Markdown } from '@/markdown/Markdown'
import { gradeReview } from '@/review/actions'
import { MAX_MARKS, MAX_REASON, foundIssues, summarizeMarks, type ReviewGradeResult, type ReviewMark, type Verdict } from '@/review/types'
import { useCombo } from './combo'
import { GradeAlerts, LearnedBanner, RequestPanel, useGradeSubmit } from './GradeParts'
import { SummaryQuestion } from './SummaryQuestion'
import { useVisibleTests, VisibleTestResults } from './VisibleTests'
import { useLanguage } from './LanguageProvider'
import { Workspace } from './Workspace'

const VERDICT_STATE: Record<Verdict, LineState> = { correct: 'correct', partial: 'partial', wrong: 'wrong', neutral: 'neutral' }
const VERDICT_COLOR: Record<Verdict, string> = { correct: 'text-jade', partial: 'text-ink', wrong: 'text-red-pen', neutral: 'text-graphite' }

// 코드 패널. 표시한 줄 바로 밑에 "AI에게 보낼 지시" 칸이 열린다 (DESIGN.md Layout: GitHub 리뷰 코멘트 자리).
// 아직 표시한 줄이 없으면 코드 위 한 줄로 무엇을 하면 되는지 알린다.
function ReviewFile({
  file,
  items,
  empty,
  ...code
}: {
  file: CodeFileView
  items: Map<number, ReactNode>
  empty: string | null
  lineState: (line: number) => LineState
  lineNote: (line: number) => ReactNode
  onLineClick?: (line: number) => void
}) {
  return (
    <div className="space-y-3">
      {items.size === 0 && empty && <p className="text-sm text-graphite">{empty}</p>}
      <CodeView file={file} wrap after={(n) => items.get(n)} {...code} />
    </div>
  )
}

// 리뷰 문제 (설계 구조·지시 4.1): 요청을 읽고, 코드가 무엇을 하는지 고른 뒤에(①) 요청과 어긋난 줄을 눌러
// AI에게 보낼 지시를 한 줄씩 쓴다(②). 보이는 테스트는 언제든 돌려 볼 수 있다(늘 통과한다).
// ①의 답은 저장하지 않는다: 새로고침하면 줄 표시와 함께 처음 상태(잠김)로 돌아간다.
export function ReviewStep({ view }: { view: Extract<ProblemView, { type: 'review' }> }) {
  const language = useLanguage()
  const t = useTranslations('review')
  const [marks, setMarks] = useState<ReviewMark[]>([])
  const [result, setResult] = useState<ReviewGradeResult | null>(null)
  const { submitting, failed, expiredNext, submit: grade } = useGradeSubmit()
  const [showMissing, setShowMissing] = useState(false)
  const [summaryPick, setSummaryPick] = useState<number | null>(null)
  const { report } = useCombo()
  const tests = useVisibleTests(view.files, view.tests)
  const unlocked = summaryPick !== null

  // 해설은 요청과 질문 아래에 생겨 화면 밖일 때가 많다. 채점이 끝나면 오른쪽 열을 해설 처음으로 옮긴다.
  const outcomeRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (result) outcomeRef.current?.scrollIntoView({ block: 'start' })
  }, [result])

  function pickSummary(i: number) {
    if (summaryPick !== null) return
    setSummaryPick(i)
    report(i === view.summary.answer ? 'correct' : 'wrong', 'combo')
  }

  const markIndex = (file: string, line: number) => marks.findIndex((m) => m.file === file && m.line === line)

  function toggle(file: string, line: number) {
    if (result || !unlocked || submitting) return // 채점 중에는 표시를 바꾸지 않는다 (결과 marks[i]와 줄이 어긋난다)
    const i = markIndex(file, line)
    if (i >= 0) setMarks((ms) => ms.filter((_, j) => j !== i))
    else if (marks.length < MAX_MARKS) setMarks((ms) => [...ms, { file, line, reason: '' }])
  }

  function lineState(file: string) {
    const found = result ? foundIssues(result.marks) : new Set<number>()
    return (line: number): LineState => {
      const i = markIndex(file, line)
      if (!result) return i >= 0 ? 'selected' : 'none'
      if (i >= 0) return VERDICT_STATE[result.marks[i]?.verdict ?? 'wrong']
      // 아무도 맞히지 못한 issue의 줄을 정답으로 보여 준다.
      return result.issues.some((is, k) => !found.has(k) && is.file === file && is.lines[0] <= line && line <= is.lines[1])
        ? 'answer'
        : 'none'
    }
  }

  const inputId = (m: ReviewMark) => `${view.id}-${m.file}-${m.line}`

  async function submit() {
    // 버튼은 막아 두지 않는다: 이유가 빈 표시가 있으면 그 옆에 안내를 띄우고 첫 빈 칸으로 옮긴다.
    const missing = marks.find((m) => m.reason.trim().length === 0)
    if (missing) {
      setShowMissing(true)
      document.getElementById(inputId(missing))?.focus()
      return
    }
    await grade(
      () => gradeReview(language, { problemId: view.id, marks }),
      (r) => {
        setResult(r)
        report(summarizeMarks(r.marks, r.issues.length))
      },
    )
  }

  // 줄 끝 글자: 채점한 줄마다 판정 낱말 하나, 놓친 정답 줄에는 파란 연필 글자 (상태를 색만으로 알리지 않는다).
  // 판정은 여기 한 곳에만 둔다. 지시 칸 밑에는 해설만 붙는다.
  function lineNote(file: string) {
    const state = lineState(file)
    return (line: number) => {
      const s = state(line)
      if (s === 'answer') return <span className="text-blue-pencil">{t('note.missed')}</span>
      const graded = result?.marks[markIndex(file, line)]
      if (!graded) return null
      const v = graded.verdict
      const word = v === 'neutral' && graded.issue === undefined ? t('verdict.goodCatch') : t(`verdict.${v}`)
      return (
        <span data-verdict={v} className={v === 'correct' ? 'stamp' : VERDICT_COLOR[v]}>
          {word}
        </span>
      )
    }
  }

  function markItem(m: ReviewMark, i: number) {
    const id = inputId(m)
    const empty = showMissing && m.reason.trim().length === 0
    const graded = result?.marks[i]
    const verdict = graded?.verdict
    return (
      <>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={id} className="min-w-0 truncate text-sm text-graphite">
            {t('instructionLabel', { line: m.line })}
          </label>
          {!verdict && (
            <button type="button" disabled={submitting} onClick={() => toggle(m.file, m.line)} className="text-sm text-graphite underline underline-offset-4 hover:text-ink">
              {t('remove')}
            </button>
          )}
        </div>
        <input
          id={id}
          name={`reason-${m.file}-${m.line}`}
          autoComplete="off"
          aria-invalid={empty}
          aria-describedby={empty ? `${id}-missing` : undefined}
          value={m.reason}
          maxLength={MAX_REASON}
          disabled={result !== null || submitting}
          placeholder={t('instructionPlaceholder')}
          onChange={(e) => setMarks((ms) => ms.map((x, j) => (j === i ? { ...x, reason: e.target.value } : x)))}
          className="w-full rounded-sm border border-rule bg-screen px-2.5 py-1.5 text-sm placeholder:text-graphite aria-invalid:border-red-pen disabled:opacity-70"
        />
        {empty && (
          <p id={`${id}-missing`} className="text-sm text-red-pen">
            {t('missingReason')}
          </p>
        )}
        {graded?.feedback && (
          <p data-feedback className="text-sm text-graphite">
            {graded.feedback}
          </p>
        )}
      </>
    )
  }

  return (
    <Workspace
      code={view.code.map((f) => (
        <ReviewFile
          key={f.name}
          file={f}
          empty={result ? null : unlocked ? t('railEmpty') : t('railLocked')}
          lineState={lineState(f.name)}
          lineNote={lineNote(f.name)}
          // 무엇을 하는 코드인지 고르기 전에는 줄이 버튼이 아니다(눌러도 아무 일 없다).
          onLineClick={result || !unlocked ? undefined : (n) => toggle(f.name, n)}
          items={new Map(marks.flatMap((m, i) => (m.file === f.name ? [[m.line, markItem(m, i)] as const] : [])))}
        />
      ))}
    >
      <Markdown source={view.prompt} />
      <RequestPanel request={view.request} />
      <SummaryQuestion summary={view.summary} picked={summaryPick} onPick={pickSummary} />
      <div className="space-y-1">
        <p data-counts className="text-headline-md tabular-nums">
          {view.counts.practice > 0
            ? t('counts.both', { mismatch: t('counts.mismatch', { n: view.counts.mismatch }), practice: t('counts.practice', { n: view.counts.practice }) })
            : t('counts.mismatch', { n: view.counts.mismatch })}
        </p>
        {unlocked && !result && <p className="text-sm text-graphite">{t('howTo')}</p>}
      </div>
      {/* 채점이 끝나면 버튼 줄을 통째로 걷는다 (빈 줄이 남지 않게) */}
      {!result && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" disabled={marks.length === 0 || submitting} onClick={submit} className="btn btn-primary">
            {submitting ? t('submitting') : t('submit')}
          </button>
          <button type="button" disabled={tests.busy} onClick={tests.run} className="btn">
            {t('runTests')}
          </button>
          <GradeAlerts failed={failed} expiredNext={expiredNext} />
        </div>
      )}
      <VisibleTestResults busy={tests.busy} shown={tests.shown} />
      {result && (
        <div ref={outcomeRef} role="status" className="scroll-mt-6 space-y-4">
          {result.fallback && <p className="text-sm text-graphite">{t(`fallback.${result.fallback}`)}</p>}
          <LearnedBanner learned={result.learned} />
          {result.issues.map((is, k) => (
            <div key={k} className="space-y-3 border-t border-rule pt-4">
              <p className="font-semibold">
                {is.pitfallName}{' '}
                <span className="font-mono text-sm font-normal text-graphite">
                  {is.file}:{is.lines[0] === is.lines[1] ? is.lines[0] : `${is.lines[0]}-${is.lines[1]}`}
                </span>
              </p>
              {/* 학습자가 연습하는 것은 지시 한 줄이라, 긴 해설보다 먼저 자기 지시와 견줄 예를 둔다. */}
              <div data-model-instruction className="space-y-2">
                <p className="text-sm text-graphite">{t('modelInstruction')}</p>
                <div className="rounded-md bg-screen px-4 py-3">
                  <Markdown source={is.instruction} />
                </div>
              </div>
              <Markdown source={is.explanation} />
            </div>
          ))}
        </div>
      )}
    </Workspace>
  )
}
