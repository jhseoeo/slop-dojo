'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useRef, useState, type ReactNode } from 'react'
import { CodeView, type LineState } from '@/code/CodeView'
import type { CodeFileView } from '@/code/highlight'
import type { ProblemView } from '@/content/views'
import { Markdown } from '@/markdown/Markdown'
import { gradeReview } from '@/review/actions'
import { MAX_MARKS, MAX_REASON, summarizeMarks, type ReviewGradeResult, type ReviewMark, type Verdict } from '@/review/types'
import { useCombo } from './combo'
import { MarkRail, type RailItem } from './MarkRail'

const VERDICT_STATE: Record<Verdict, LineState> = { correct: 'correct', partial: 'partial', wrong: 'wrong', neutral: 'neutral' }
const VERDICT_COLOR: Record<Verdict, string> = { correct: 'text-jade', partial: 'text-ink', wrong: 'text-red-pen', neutral: 'text-graphite' }

// 코드 패널과 그 옆 표시 칸 (DESIGN.md Layout: 리뷰 코멘트가 diff 줄 옆에 붙는 자리).
function ReviewFile({
  file,
  items,
  ...code
}: {
  file: CodeFileView
  items: RailItem[]
  lineState: (line: number) => LineState
  lineNote: (line: number) => ReactNode
  onLineClick?: (line: number) => void
}) {
  const ref = useRef<HTMLElement>(null)
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-6">
      <CodeView ref={ref} file={file} {...code} />
      <MarkRail code={ref} items={items} />
    </div>
  )
}

// 리뷰 문제: 문제 있는 줄을 눌러 표시하고 한 줄 이유를 쓴다 (설계 3.4, 3.7).
export function ReviewStep({ view }: { view: Extract<ProblemView, { type: 'review' }> }) {
  const t = useTranslations('review')
  const [marks, setMarks] = useState<ReviewMark[]>([])
  const [result, setResult] = useState<ReviewGradeResult | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [failed, setFailed] = useState(false)
  const [expiredNext, setExpiredNext] = useState<string | null>(null)
  const [showMissing, setShowMissing] = useState(false)
  const { report } = useCombo()

  const markIndex = (file: string, line: number) => marks.findIndex((m) => m.file === file && m.line === line)

  function toggle(file: string, line: number) {
    if (result) return
    const i = markIndex(file, line)
    if (i >= 0) setMarks((ms) => ms.filter((_, j) => j !== i))
    else if (marks.length < MAX_MARKS) setMarks((ms) => [...ms, { file, line, reason: '' }])
  }

  function lineState(file: string) {
    return (line: number): LineState => {
      const i = markIndex(file, line)
      if (!result) return i >= 0 ? 'selected' : 'none'
      if (i >= 0) return VERDICT_STATE[result.marks[i]?.verdict ?? 'wrong']
      // 아무도 맞히지 못한 issue의 줄을 정답으로 보여 준다.
      const found = new Set(result.marks.filter((m) => m.verdict === 'correct').map((m) => m.issue))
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
    setSubmitting(true)
    setFailed(false)
    setExpiredNext(null)
    try {
      const r = await gradeReview({ problemId: view.id, marks })
      if ('error' in r) setExpiredNext(window.location.pathname + window.location.search)
      else {
        setResult(r)
        report(summarizeMarks(r.marks, r.issues.length))
      }
    } catch {
      setFailed(true)
    } finally {
      setSubmitting(false)
    }
  }

  // 줄 끝 글자: 잡은 줄에는 초록 도장, 놓친 정답 줄에는 파란 연필 글자 (상태를 색만으로 알리지 않는다).
  function lineNote(file: string) {
    const state = lineState(file)
    return (line: number) => {
      const s = state(line)
      if (s === 'correct') return <span className="stamp">{t('note.caught')}</span>
      if (s === 'answer') return <span className="text-blue-pencil">{t('note.missed')}</span>
      return null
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
          <label htmlFor={id} title={`${m.file}:${m.line}`} className="min-w-0 truncate font-mono text-code-sm text-graphite">
            {m.file}:{m.line}
          </label>
          {verdict ? (
            <span data-verdict={verdict} className={`text-label-md ${VERDICT_COLOR[verdict]}`}>
              {verdict === 'neutral' && graded?.issue === undefined ? t('verdict.goodCatch') : t(`verdict.${verdict}`)}
            </span>
          ) : (
            <button type="button" onClick={() => toggle(m.file, m.line)} className="btn px-2 py-0.5 text-xs">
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
          disabled={result !== null}
          placeholder={t('reasonPlaceholder')}
          onChange={(e) => setMarks((ms) => ms.map((x, j) => (j === i ? { ...x, reason: e.target.value } : x)))}
          className="w-full rounded-sm border border-rule bg-surface px-2.5 py-1.5 text-sm placeholder:text-graphite aria-invalid:border-red-pen disabled:bg-page"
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
    <section className="space-y-6">
      <Markdown source={view.prompt} />
      <p className="font-semibold">{t('issueCount', { count: view.counts.mismatch + view.counts.practice })}</p>
      <p className="text-sm text-graphite">{t('howTo', { max: MAX_MARKS })}</p>
      {view.code.map((f) => (
        <ReviewFile
          key={f.name}
          file={f}
          lineState={lineState(f.name)}
          lineNote={lineNote(f.name)}
          onLineClick={result ? undefined : (n) => toggle(f.name, n)}
          items={marks.flatMap((m, i) => (m.file === f.name ? [{ line: m.line, key: `${m.file}:${m.line}`, node: markItem(m, i) }] : [])).sort((a, b) => a.line - b.line)}
        />
      ))}
      {!result && (
        <div className="flex items-center gap-3">
          <button type="button" disabled={marks.length === 0 || submitting} onClick={submit} className="btn btn-primary">
            {submitting ? t('submitting') : t('submit')}
          </button>
          {failed && (
            <p role="alert" className="text-sm text-red-pen">
              {t('error')}
            </p>
          )}
          {expiredNext && (
            <p role="alert" className="text-sm text-red-pen">
              {t('sessionExpired')}{' '}
              <Link href={`/login?next=${encodeURIComponent(expiredNext)}`} className="underline">
                {t('login')}
              </Link>
            </p>
          )}
        </div>
      )}
      {result && (
        <div role="status" className="space-y-4">
          {result.fallback && <p className="text-sm text-graphite">{t(`fallback.${result.fallback}`)}</p>}
          {result.learned.length > 0 && (
            <div data-learned className="flex items-center gap-3 rounded-lg border border-jade bg-jade-tint px-4 py-3">
              <ul className="flex-1 space-y-1 font-semibold">
                {result.learned.map((l) => (
                  <li key={l.pitfallId}>{t(`learned.${l.event}`, { name: l.name })}</li>
                ))}
              </ul>
              <Link href="/dex" className="text-sm underline">
                {t('learned.open')}
              </Link>
            </div>
          )}
          {result.issues.map((is, k) => (
            <div key={k} className="space-y-2 rounded-lg border border-rule bg-surface p-4">
              <p className="font-semibold">
                {is.pitfallName}{' '}
                <span className="font-mono text-sm font-normal text-graphite">
                  {is.file}:{is.lines[0] === is.lines[1] ? is.lines[0] : `${is.lines[0]}-${is.lines[1]}`}
                </span>
              </p>
              <Markdown source={is.explanation} />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
