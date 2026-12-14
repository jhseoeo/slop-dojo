'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useState } from 'react'
import { CodeView, type LineState } from '@/code/CodeView'
import type { ProblemView } from '@/content/views'
import { Markdown } from '@/markdown/Markdown'
import { gradeReview } from '@/review/actions'
import { MAX_MARKS, MAX_REASON, summarizeMarks, type ReviewGradeResult, type ReviewMark, type Verdict } from '@/review/types'
import { useCombo } from './combo'

const VERDICT_STATE: Record<Verdict, LineState> = { correct: 'correct', partial: 'partial', wrong: 'wrong', neutral: 'neutral' }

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

  return (
    <section className="space-y-6">
      <Markdown source={view.prompt} />
      <p className="font-semibold">{t('issueCount', { count: view.issueCount })}</p>
      <p className="text-sm text-zinc-500">{t('howTo', { max: MAX_MARKS })}</p>
      {view.code.map((f) => (
        <CodeView key={f.name} file={f} lineState={lineState(f.name)} onLineClick={result ? undefined : (n) => toggle(f.name, n)} />
      ))}
      {marks.length > 0 && (
        <ul className="space-y-2">
          {marks.map((m, i) => {
            const id = inputId(m)
            const empty = showMissing && m.reason.trim().length === 0
            const verdict = result?.marks[i]?.verdict
            return (
              <li key={`${m.file}:${m.line}`} className="space-y-1">
                <div className="flex items-center gap-3">
                  <label htmlFor={id} title={`${m.file}:${m.line}`} className="max-w-48 min-w-24 shrink-0 truncate font-mono text-sm">
                    {m.file}:{m.line}
                  </label>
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
                    className="min-w-0 flex-1 rounded border border-zinc-300 bg-transparent px-3 py-1.5 text-sm aria-invalid:border-rose-500 dark:border-zinc-700"
                  />
                  {empty && (
                    <span id={`${id}-missing`} className="shrink-0 text-sm text-rose-600">
                      {t('missingReason')}
                    </span>
                  )}
                  {verdict ? (
                    <span data-verdict={verdict} className="w-56 shrink-0 text-sm">
                      {verdict === 'neutral' && result?.marks[i]?.issue === undefined ? t('verdict.goodCatch') : t(`verdict.${verdict}`)}
                    </span>
                  ) : (
                    <button type="button" onClick={() => toggle(m.file, m.line)} className="btn">
                      {t('remove')}
                    </button>
                  )}
                </div>
                {result?.marks[i]?.feedback && (
                  <p data-feedback className="pl-27 text-sm text-zinc-600 dark:text-zinc-400">
                    {result.marks[i]!.feedback}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {!result && (
        <div className="flex items-center gap-3">
          <button type="button" disabled={marks.length === 0 || submitting} onClick={submit} className="btn btn-primary">
            {submitting ? t('submitting') : t('submit')}
          </button>
          {failed && (
            <p role="alert" className="text-sm text-rose-600">
              {t('error')}
            </p>
          )}
          {expiredNext && (
            <p role="alert" className="text-sm text-rose-600">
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
          {result.fallback && <p className="text-sm text-zinc-500">{t(`fallback.${result.fallback}`)}</p>}
          {result.learned.length > 0 && (
            <div data-learned className="flex items-center gap-3 rounded-lg border-2 border-amber-400 px-4 py-3">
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
            <div key={k} className="space-y-2 rounded-lg bg-zinc-50 p-4 dark:bg-zinc-900">
              <p className="font-semibold">
                {is.pitfallName}{' '}
                <span className="font-mono text-sm font-normal text-zinc-500">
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
