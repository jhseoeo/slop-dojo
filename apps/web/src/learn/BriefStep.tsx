'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { gradeBrief } from '@/brief/actions'
import { MAX_REASON, summarizeBrief, type BriefGradeResult, type BriefVerdict } from '@/brief/types'
import { CodeView } from '@/code/CodeView'
import type { ProblemView } from '@/content/views'
import { Markdown } from '@/markdown/Markdown'
import { useCombo } from './combo'
import { GradeAlerts, LearnedBanner, RequestPanel, useGradeSubmit } from './GradeParts'
import { useLanguage } from './LanguageProvider'
import { Workspace } from './Workspace'

const VERDICT_COLOR: Record<BriefVerdict, string> = { covered: 'text-jade', partial: 'text-ink', missed: 'text-red-pen' }
const VERDICT_BORDER: Record<BriefVerdict, string> = { covered: 'border-jade', partial: 'border-rule', missed: 'border-red-pen' }

// 조건 쓰기 (설계 구조·지시 4.2): 요청(과 읽기 전용 코드)을 보고, AI에게 맡기기 전에 꼭 적을 조건을 한 줄에 하나씩 쓴다.
// 빈 칸은 보내지 않는다. 꼭 적어야 할 조건(정답 키)은 채점한 뒤에 서버가 보낸다.
export function BriefStep({ view }: { view: Extract<ProblemView, { type: 'brief' }> }) {
  const language = useLanguage()
  const t = useTranslations('brief')
  const [lines, setLines] = useState<string[]>(() => Array.from({ length: view.maxLines }, () => ''))
  const [result, setResult] = useState<BriefGradeResult | null>(null)
  const [showEmpty, setShowEmpty] = useState(false)
  const { submitting, failed, expiredNext, submit: grade } = useGradeSubmit()
  const { report } = useCombo()

  const inputId = (i: number) => `${view.id}-line-${i}`
  // 보낸 줄 번호(1부터) → 입력 칸. 빈 칸을 건너뛰고 보내므로 둘이 다를 수 있다.
  const filled = lines.flatMap((l, i) => (l.trim() ? [i] : []))
  // 칸은 하나로 시작해 마지막 칸에 글을 쓰면 하나씩 늘어난다. 채점 뒤에는 쓴 칸만 남긴다.
  const shown = result
    ? filled
    : Array.from({ length: Math.min(view.maxLines, Math.max(1, (filled.at(-1) ?? -1) + 2)) }, (_, i) => i)

  async function submit() {
    if (filled.length === 0) {
      setShowEmpty(true)
      document.getElementById(inputId(0))?.focus()
      return
    }
    setShowEmpty(false)
    await grade(
      () => gradeBrief(language, { problemId: view.id, lines: filled.map((i) => lines[i]!.trim()) }),
      (r) => {
        setResult(r)
        // 대체 채점(한도·실패)은 채점하지 않았으므로 콤보에 넣지 않는다.
        if (!r.fallback) report(summarizeBrief(r.conditions.map((c) => c.verdict ?? 'missed')))
      },
    )
  }

  return (
    <Workspace
      code={
        view.code.length > 0
          ? view.code.map((f) => <CodeView key={f.name} file={f} />)
          : undefined
      }
    >
      <Markdown source={view.prompt} />
      <RequestPanel request={view.request} />
      <div className="space-y-1">
        <h2 className="text-headline-md">{t('title')}</h2>
        <p className="text-sm text-graphite">{t('howTo', { max: view.maxLines })}</p>
      </div>
      <ol className="space-y-2">
        {shown.map((i) => (
          <li key={i} className="flex items-center gap-3">
            <label htmlFor={inputId(i)} className="w-12 shrink-0 text-label-md text-graphite">
              {t('lineLabel', { n: i + 1 })}
            </label>
            <input
              id={inputId(i)}
              name={`condition-${i + 1}`}
              autoComplete="off"
              value={lines[i]}
              maxLength={MAX_REASON}
              disabled={result !== null || submitting}
              aria-invalid={showEmpty && i === 0}
              aria-describedby={showEmpty && i === 0 ? `${view.id}-empty` : undefined}
              placeholder={i === 0 ? t('placeholder') : undefined}
              onChange={(e) => setLines((ls) => ls.map((x, j) => (j === i ? e.target.value : x)))}
              className="w-full rounded-sm border border-rule bg-screen px-2.5 py-1.5 text-sm placeholder:text-graphite aria-invalid:border-red-pen disabled:opacity-70"
            />
          </li>
        ))}
      </ol>
      <div className="flex items-center gap-3">
        {!result && (
          <button type="button" disabled={submitting} onClick={submit} className="btn btn-primary">
            {submitting ? t('submitting') : t('submit')}
          </button>
        )}
        {showEmpty && (
          <p id={`${view.id}-empty`} role="alert" className="text-sm text-red-pen">
            {t('empty')}
          </p>
        )}
        <GradeAlerts failed={failed} expiredNext={expiredNext} />
      </div>
      {result && (
        <div role="status" className="space-y-4">
          {result.fallback && <p className="text-sm text-graphite">{t(`fallback.${result.fallback}`)}</p>}
          <LearnedBanner learned={result.learned} />
          <p className="font-semibold">{t('keyHeading')}</p>
          <ol className="space-y-3">
            {result.conditions.map((c, k) => (
              <li
                key={k}
                data-condition={k}
                data-verdict={c.verdict ?? undefined}
                className={`space-y-2 rounded-lg border bg-surface p-4 ${c.verdict ? VERDICT_BORDER[c.verdict] : 'border-rule'}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold">
                    {c.text} <span className="text-sm font-normal text-graphite">{c.name}</span>
                  </p>
                  {c.verdict && (
                    <span className={`shrink-0 text-label-md ${VERDICT_COLOR[c.verdict]}`}>{t(`verdict.${c.verdict}`)}</span>
                  )}
                </div>
                {c.line !== null && filled[c.line - 1] !== undefined && (
                  <p className="text-sm text-graphite">
                    {t('lineLabel', { n: filled[c.line - 1]! + 1 })}: {lines[filled[c.line - 1]!]}
                  </p>
                )}
                <Markdown source={c.explanation} />
                {c.feedback && (
                  <p data-feedback className="text-sm text-graphite">
                    {c.feedback}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
    </Workspace>
  )
}
