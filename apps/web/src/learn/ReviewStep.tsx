'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { CodeView, type LineState } from '@/code/CodeView'
import type { ProblemView } from '@/content/views'
import { Markdown } from '@/markdown/Markdown'
import { gradeReview } from '@/review/actions'
import { MAX_MARKS, MAX_REASON, type ReviewGradeResult, type ReviewMark, type Verdict } from '@/review/types'

const VERDICT_STATE: Record<Verdict, LineState> = { correct: 'correct', partial: 'neutral', wrong: 'wrong', neutral: 'neutral' }

// 리뷰 문제: 문제 있는 줄을 눌러 표시하고 한 줄 이유를 쓴다 (설계 3.4, 3.7).
export function ReviewStep({ view }: { view: Extract<ProblemView, { type: 'review' }> }) {
  const t = useTranslations('review')
  const [marks, setMarks] = useState<ReviewMark[]>([])
  const [result, setResult] = useState<ReviewGradeResult | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [failed, setFailed] = useState(false)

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

  async function submit() {
    setSubmitting(true)
    setFailed(false)
    try {
      setResult(await gradeReview({ problemId: view.id, marks }))
    } catch {
      setFailed(true)
    } finally {
      setSubmitting(false)
    }
  }

  const ready = marks.length > 0 && marks.every((m) => m.reason.trim().length > 0)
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
            const id = `${view.id}-${m.file}-${m.line}`
            const verdict = result?.marks[i]?.verdict
            return (
              <li key={`${m.file}:${m.line}`} className="flex items-center gap-3">
                <label htmlFor={id} className="w-24 shrink-0 font-mono text-sm">
                  {m.file}:{m.line}
                </label>
                <input
                  id={id}
                  value={m.reason}
                  maxLength={MAX_REASON}
                  disabled={result !== null}
                  placeholder={t('reasonPlaceholder')}
                  onChange={(e) => setMarks((ms) => ms.map((x, j) => (j === i ? { ...x, reason: e.target.value } : x)))}
                  className="flex-1 rounded border border-zinc-300 bg-transparent px-3 py-1.5 text-sm dark:border-zinc-700"
                />
                {verdict ? (
                  <span data-verdict={verdict} className="w-32 shrink-0 text-sm">
                    {t(`verdict.${verdict}`)}
                  </span>
                ) : (
                  <button type="button" onClick={() => toggle(m.file, m.line)} className="btn">
                    {t('remove')}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {!result && (
        <div className="flex items-center gap-3">
          <button type="button" disabled={!ready || submitting} onClick={submit} className="btn btn-primary">
            {t('submit')}
          </button>
          {failed && (
            <p role="alert" className="text-sm text-rose-600">
              {t('error')}
            </p>
          )}
        </div>
      )}
      {result && (
        <div className="space-y-4">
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
