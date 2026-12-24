'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { gradeBrief, revealBrief } from '@/brief/actions'
import { applyConditions, boxVerdict, withOpened, type BriefWork } from '@/brief/rewrite'
import { MAX_REASON, summarizeBrief, type BriefGradeResult, type BriefKey, type BriefSummary, type BriefVerdict, type OpenedBrief } from '@/brief/types'
import { CodeView } from '@/code/CodeView'
import type { ProblemView } from '@/content/views'
import { InlineMarkdown, Markdown } from '@/markdown/Markdown'
import { AnswerBox } from './AnswerBox'
import { CardRecall } from './CardRecall'
import { FeedbackText } from './FeedbackText'
import { useCombo } from './combo'
import { useRecall } from './recall'
import type { BriefAnswer, SavedBrief } from './savedAnswer'
import { GradeAlerts, LearnedBanner, RequestPanel, RewriteBar, useGradeSubmit } from './GradeParts'
import { useLanguage } from './LanguageProvider'
import { missedCards } from './missedCards'
import { Workspace } from './Workspace'

const VERDICT_COLOR: Record<BriefVerdict, string> = { covered: 'text-jade', partial: 'text-ink', missed: 'text-red-pen' }
const VERDICT_BORDER: Record<BriefVerdict, string> = { covered: 'border-jade', partial: 'border-rule', missed: 'border-red-pen' }

// 조건 쓰기 (설계 구조·지시 4.2): 요청(과 읽기 전용 코드)을 보고, AI에게 맡기기 전에 꼭 적을 조건을 한 줄에 하나씩 쓴다.
// 빈 칸은 보내지 않는다. 채점 뒤에는 칸마다 판정과 피드백, 놓친 조건은 개수만 보여 주고 그 자리에서 고쳐 다시 낸다.
// 꼭 적어야 할 조건(key)은 다 적었거나 "답 보기"를 눌렀을 때 서버에서 받고, 받은 뒤에는 다시 낼 수 없다.
// saved: 새로고침하기 전에 낸 첫 답. 답을 이미 열었으면 열린 채로 시작한다.
// lessonCard: 레슨에서 풀 때 그 레슨의 설명 카드. 답 밑에 다시 넣지 않는다.
export function BriefStep({ view, lessonCard, saved }: { view: Extract<ProblemView, { type: 'brief' }>; lessonCard?: string; saved?: SavedBrief }) {
  const language = useLanguage()
  const t = useTranslations('brief')
  const tr = useTranslations('review')
  const reopened = saved?.key ? saved : null
  const [current, setLines] = useState<string[]>(() => Array.from({ length: view.maxLines }, (_, i) => reopened?.first.lines[i] ?? ''))
  const [first, setFirst] = useState<BriefAnswer | null>(saved?.first ?? null) // 첫 답과 그 판정
  const [result, setResult] = useState<BriefGradeResult | null>(reopened?.result ?? null) // 마지막 채점
  const [currentWork, setWork] = useState<BriefWork[] | null>(reopened?.first.work ?? null) // 조건별 판정 (한 번도 채점받지 못했으면 null)
  const [judged, setJudged] = useState<Record<number, string>>({}) // 채점받은 칸 → 그때 쓴 글
  const [key, setKey] = useState<BriefKey | null>(reopened?.key ?? null)
  // 끝 화면에서 다시 열면 고쳐 쓴 답 대신 첫 답을 보여 준다.
  const recalled = useRecall() && key !== null ? first : null
  const lines = recalled ? recalled.lines : current
  const work = recalled ? recalled.work : currentWork
  const firstResult = useRef<BriefSummary | null>(null) // 이 화면에서 낸 첫 답의 결과
  const [showEmpty, setShowEmpty] = useState(false)
  const { submitting, failed, expiredNext, submit: grade } = useGradeSubmit()
  const { report, update } = useCombo()

  // 채점하면 다시 제출 버튼까지, 답을 열면 답의 처음이 보이게 옮긴다.
  const outcomeRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (result) outcomeRef.current?.scrollIntoView({ block: key ? 'start' : 'nearest' })
  }, [result, key])

  const inputId = (i: number) => `${view.id}-line-${i}`
  // 보낸 줄 번호(1부터) → 입력 칸. 빈 칸을 건너뛰고 보내므로 둘이 다를 수 있다.
  const filled = lines.flatMap((l, i) => (l.trim() ? [i] : []))
  // 칸은 하나로 시작해 마지막 칸에 글을 쓰면 하나씩 늘어난다. 답을 열면 쓴 칸만 남긴다.
  const shown = key
    ? filled
    : Array.from({ length: Math.min(view.maxLines, Math.max(1, (filled.at(-1) ?? -1) + 2)) }, (_, i) => i)

  // 답을 열었다. 정답을 알려 줘서 숨겼던 피드백도 이때부터 보인다.
  function openAnswer({ key, withheld }: OpenedBrief) {
    setKey(key)
    setWork((w) => w && withOpened(w, withheld))
    setFirst((f) => f && { ...f, work: f.work && withOpened(f.work, withheld) })
  }

  async function submit() {
    if (filled.length === 0) {
      setShowEmpty(true)
      document.getElementById(inputId(0))?.focus()
      return
    }
    setShowEmpty(false)
    await grade(
      async () => {
        const r = await gradeBrief(language, { problemId: view.id, lines: filled.map((i) => lines[i]!.trim()) })
        if ('error' in r) return r
        const next = r.conditions && applyConditions(work, r.conditions, filled, lines)
        // 다 적었으면 바로 답을 연다. 못 받아도 채점은 남기고 "답 보기"로 다시 받는다.
        const k = next?.every((w) => w.verdict === 'covered') ? await revealBrief(language, view.id).catch(() => null) : null
        return { r, next, opened: k && !('error' in k) ? k : null }
      },
      ({ r, next, opened }) => {
        setResult(r)
        update({ open: !opened, ...(opened && { names: opened.key.map((c) => c.name) }) })
        const sent = { lines, work: next ?? null }
        setFirst((f) => (!r.retry || !f ? sent : f))
        // 대체 채점(한도·실패)은 채점하지 않았으므로 판정도 콤보도 그대로 둔다.
        if (!r.conditions || !next) return
        setWork(next)
        if (opened) openAnswer(opened)
        setJudged(Object.fromEntries(filled.map((i) => [i, lines[i]!.trim()])))
        // 콤보와 단계 결과는 첫 답만. 새로고침한 뒤의 답(retry)은 콤보에 넣지 않는다.
        if (!r.retry || !firstResult.current) {
          firstResult.current = summarizeBrief(r.conditions.map((c) => c.verdict))
          report(firstResult.current, r.retry ? 'step' : undefined)
        } else if (firstResult.current !== 'correct' && next.every((w) => w.verdict === 'covered')) update({ fixed: true })
      },
    )
  }

  const reveal = () =>
    grade(
      () => revealBrief(language, view.id),
      (k) => {
        openAnswer(k)
        update({ open: false, names: k.key.map((c) => c.name) })
      },
      'reveal',
    )

  // 글을 고쳤거나 아직 채점받지 못했을 때만 다시 낼 것이 있다.
  const changed = !result?.conditions || lines.some((l, i) => l.trim() !== (judged[i] ?? ''))
  const count = (v: BriefVerdict) => work?.filter((w) => w.verdict === v).length ?? 0
  const left = [
    ...(count('partial') > 0 ? [t('rewrite.open', { n: count('partial') })] : []),
    ...(count('missed') > 0 ? [t('rewrite.missing', { n: count('missed') })] : []),
  ]

  // 놓친 조건의 피드백은 무엇을 놓쳤는지 말해 버리므로 답을 열 때까지 서버가 보내지 않는다 (brief/ai.ts). 다른 피드백도 정답을 말하면 그렇다. 그 자리에는 정해 둔 안내를 보여 준다.
  const say = (w: BriefWork) => w.feedback || (w.verdict === 'covered' ? '' : t(w.verdict === 'partial' ? 'feedback.partial' : 'feedback.missed'))

  // 칸 밑의 판정. 고친 글은 아직 채점 전이라 "조건이 아니에요"는 글이 그대로일 때만 보인다.
  function boxNote(i: number) {
    if (!work || key || judged[i] === undefined) return null
    const notes = new Set(work.flatMap((w) => (w.box === i ? [say(w)] : [])))
    const v = boxVerdict(work, i)
    if (v === 'none') return lines[i]!.trim() === judged[i] ? <p className="text-sm text-graphite">{t('rewrite.notNeeded')}</p> : null
    return (
      <>
        <p className={`text-label-md ${VERDICT_COLOR[v]}`}>{t(`verdict.${v}`)}</p>
        {[...notes].filter(Boolean).map((note) => (
          <p key={note} data-feedback className="text-sm text-graphite">
            <FeedbackText text={note} />
          </p>
        ))}
      </>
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
        <p className="text-sm text-graphite">{t('howTo')}</p>
      </div>
      <ol className="space-y-2">
        {shown.map((i) => (
          <li key={i} data-box={i + 1} data-verdict={work && !key && judged[i] !== undefined ? boxVerdict(work, i) : undefined} className="space-y-1.5">
            <div className="flex items-start gap-3">
              <label htmlFor={inputId(i)} className="w-12 shrink-0 pt-2 text-label-md text-graphite">
                {t('lineLabel', { n: i + 1 })}
              </label>
              <AnswerBox
                id={inputId(i)}
                name={`condition-${i + 1}`}
                autoComplete="off"
                value={lines[i]!}
                maxLength={MAX_REASON}
                disabled={key !== null || submitting || (work !== null && boxVerdict(work, i) === 'covered')}
                aria-invalid={showEmpty && i === 0}
                aria-describedby={showEmpty && i === 0 ? `${view.id}-empty` : undefined}
                placeholder={i === 0 ? t('placeholder') : undefined}
                onChange={(v) => setLines((ls) => ls.map((x, j) => (j === i ? v : x)))}
              />
            </div>
            <div className="space-y-1 pl-15 empty:hidden">{boxNote(i)}</div>
          </li>
        ))}
      </ol>
      {/* 채점하면 버튼 줄을 통째로 걷는다. 다시 제출은 결과 자리에 있다 */}
      {(!result || showEmpty) && (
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
          {!result && <GradeAlerts failed={failed} expiredNext={expiredNext} />}
        </div>
      )}
      {result && (
        <div ref={outcomeRef} data-outcome role="status" className="scroll-my-6 space-y-4">
          {!key && result.fallback && <p className="text-sm text-graphite">{t(`fallback.${result.fallback}`)}</p>}
          <LearnedBanner learned={result.learned} />
          {key && result.retry && work?.every((w) => w.verdict === 'covered') && <p className="text-sm text-graphite">{tr('rewrite.solved')}</p>}
          {!key && (
            <RewriteBar left={left} note={count('missed') > 0 ? t('feedback.unmet') : undefined} settled={result.settled} submitting={submitting} canSubmit={changed} onSubmit={submit} onReveal={reveal}>
              <GradeAlerts failed={failed} expiredNext={expiredNext} />
            </RewriteBar>
          )}
          {key && <p className="font-semibold">{t('keyHeading')}</p>}
          {key && (
            <ol className="space-y-3">
              {key.map((c, k) => {
                const w = work?.[k]
                return (
                  <li
                    key={k}
                    data-condition={k}
                    data-verdict={w?.verdict}
                    className={`space-y-2 rounded-lg border bg-surface p-4 ${w ? VERDICT_BORDER[w.verdict] : 'border-rule'}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-semibold">
                        <InlineMarkdown source={c.text} /> <span className="text-sm font-normal text-graphite">{c.name}</span>
                      </p>
                      {w && <span className={`shrink-0 text-label-md ${VERDICT_COLOR[w.verdict]}`}>{t(`verdict.${w.verdict}`)}</span>}
                    </div>
                    {w && w.box !== null && (
                      <p className="text-sm text-graphite">
                        {t('lineLabel', { n: w.box + 1 })}: {w.said}
                      </p>
                    )}
                    <Markdown source={c.explanation} />
                    {w && say(w) && (
                      <p data-feedback className="text-sm text-graphite">
                        <FeedbackText text={say(w)} />
                      </p>
                    )}
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      )}
      {key && <CardRecall cards={missedCards(key, new Set(first?.work?.flatMap((w, k) => (w.verdict === 'covered' ? [k] : []))), lessonCard)} />}
    </Workspace>
  )
}
