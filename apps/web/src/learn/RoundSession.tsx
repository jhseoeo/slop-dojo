'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { ProblemView } from '@/content/views'
import { languageName } from '@/languages'
import { dexPath, learnPath } from '@/paths'
import { completeRoundAction, saveStepAction } from '@/progress/actions'
import { mergeOutcome, type StepOutcome } from '@/progress/results'
import { useRunner } from '@/runner/RunnerProvider'
import { Recap, StepResult, type RecapRow } from './Recap'
import { RecallContext } from './recall'
import { StepResults, useCombo, type ComboResult, type StepProgress } from './combo'
import { useLanguage } from './LanguageProvider'
import { stepIndex, stepNumber } from './stepNumber'

// label: 어느 문제인지 떠올릴 한 줄. opened: 새로고침하기 전에 답을 열었다. names: 답이 열렸을 때 적을 밑구조나 개념 이름.
// extra: 스케줄러가 덧붙인 복습 문제 (설계 3.6)
export type RoundStep = { id: string; type: ProblemView['type']; label: string; names: string[]; opened: boolean; node: ReactNode; extra?: boolean }

// 회차 진행: 카드 → 실습 → 평가. 모든 단계를 마운트해 두고 현재 것만 보인다
// (뒤로 가도 쓰기 문제의 편집 내용이 남는다).
// 현재 단계는 URL(?step=, 1부터)에 담는다: 새로고침해도 그 자리에서 이어 간다. 단계 수 + 1은 마친 화면, 범위 밖이면 처음.
// 선택 문제(optional)는 마친 화면에서 열고 단계 수 + 2부터의 번호를 쓴다. 단계 수에도 진도에도 들어가지 않는다.
// 번호는 설명 카드가 몇 장이든 카드를 한 단계로 센다(stepNumber). 둘째 카드부터는 ?card=를 덧붙인다.
// 마친 화면에서도 ?step을 남겨 두어야 새로고침 때 서버가 덧붙인 복습 문제를 다시 고르지 않는다.
export function RoundSession({
  heading,
  round,
  steps,
  optional = [],
  next,
  initialStep,
  cards = 1,
  initialCard = 1,
  before = {},
}: {
  heading: ReactNode
  // null이면 복습만 푸는 화면이다. 회차 진도("마지막 위치")를 건드리지 않는다.
  round: { unitId: string; roundId: string } | null
  steps: RoundStep[]
  optional?: RoundStep[]
  next: string | null
  initialStep: number
  cards?: number // 맨 앞에 이어지는 설명 카드 수
  initialCard?: number
  // 새로고침하기 전에 푼 문제의 결과 (문제 id → 결과)
  before?: Record<string, StepOutcome>
}) {
  const t = useTranslations()
  const [index, setIndex] = useState(() => (initialStep >= 1 && initialStep <= stepNumber(steps.length + optional.length, cards) ? stepIndex(initialStep, cards, initialCard) : 0))
  // 끝 화면에서 줄을 눌러 연 문제. recall은 이미 답이 열려 있어서 다시 보기만 한다. 주소와 진도는 끝 화면에 그대로 둔다.
  const [visit, setVisit] = useState<{ id: string; recall: boolean } | null>(null)
  const [left, setLeft] = useState<string | null>(null) // 방금 보고 온 문제. 끝 화면에서 그 줄에 포커스를 되돌린다
  const { prepare } = useRunner()
  const language = useLanguage()
  const { combo } = useCombo()
  // 이 화면에서 푼 단계별 결과. 새로고침 전에 푼 것은 before에 있고, 마친 화면은 둘을 합쳐 보여 준다(shownResult).
  // result는 첫 답이고, 다시 써서 맞히면 fixed가 붙는다.
  const [results, setResults] = useState<Record<string, { result?: ComboResult } & StepProgress>>({})
  const record = useCallback(
    (id: string, p: { result?: ComboResult } & StepProgress) => setResults((m) => ({ ...m, [id]: { ...m[id], ...p } })),
    [],
  )
  // 선택 문제는 열었을 때만 실행기를 받는다. 안 푸는 사람이 툴체인을 내려받지 않게 한다.
  const hasWrite = steps.some((s) => s.type === 'write') || index > steps.length

  // 설계 4.3: 학습자가 카드를 읽는 동안 실행기를 미리 받는다.
  useEffect(() => {
    if (hasWrite) prepare()
  }, [hasWrite, prepare])

  // 진도 저장 (웹 앱 2). 실패해도 학습은 막지 않는다.
  function save(to: number) {
    if (!round || to > steps.length) return // 선택 문제는 레슨을 끝낸 뒤라 저장할 것이 없다
    const { unitId, roundId } = round
    const p = to < steps.length ? saveStepAction(language, unitId, roundId, stepNumber(to, cards)) : completeRoundAction(language, unitId, roundId)
    p.catch((e: unknown) => console.warn('progress not saved', e))
  }

  // 회차를 연 것도 "마지막 위치"다.
  const initialIndex = useState(index)[0]
  useEffect(() => {
    save(initialIndex)
    // 복습은 풀면 "할 복습"에서 빠진다. 첫 문제부터 주소에 단계를 남겨야 새로고침해도 같은 문제가 나온다.
    if (!round) showStep(initialIndex)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 열 때 한 번
  }, [])

  // 숨겨 둔 단계를 바꿔 보여 주므로 스크롤이 그대로 남지 않게: 새로 보인 단계의 두 열을 맨 위로.
  // 숨겨진(display:none) 동안에는 스크롤을 바꿀 수 없어 보인 뒤에 한다.
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    document.querySelectorAll<HTMLElement>(`[data-step-index="${index}"] [data-scroll]`).forEach((el) => el.scrollTo({ top: 0 }))
    // 누른 줄이 사라지므로 포커스를 연 문제로 옮긴다. 다시 볼 때는 오른쪽은 해설, 왼쪽은 내가 표시한 줄(없으면 놓친 줄)로 옮긴다.
    if (!visit) return
    const step = document.querySelector<HTMLElement>(`[data-step-index="${index}"]`)
    step?.focus({ preventScroll: true })
    if (!visit.recall) return
    // 출력 예측은 해설 바로 위에 내가 고른 보기가 있어서 둘 다 보일 만큼만 내린다.
    step?.querySelector('[data-outcome]')?.scrollIntoView({ block: step.querySelector('[data-choice]') ? 'nearest' : 'start' })
    // 변경 리뷰는 열지 않은 파일도 숨겨 둔 채 그려져 있다. 보이는 것만 찾는다.
    const code = step?.querySelector('[data-code-column]')
    const visible = (selector: string) => [...(code?.querySelectorAll<HTMLElement>(selector) ?? [])].find((el) => el.offsetParent !== null)
    ;(visible('textarea') ?? visible('[data-state="answer"]'))?.scrollIntoView({ block: 'center' })
  }, [index, visit])

  const returnRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (left) returnRef.current?.focus()
  }, [left])

  function open({ step, opened }: RecapRow) {
    setLeft(null)
    setVisit({ id: step.id, recall: opened && step.type !== 'write' }) // 쓰기는 고친 코드가 그대로 남아 있어 이어서 고칠 수 있다
    setIndex(steps.indexOf(step))
  }

  function back() {
    setLeft(visit!.id)
    setVisit(null)
    setIndex(steps.length)
  }

  function go(to: number) {
    setIndex(to)
    save(to)
    showStep(to)
  }

  function showStep(to: number) {
    const url = new URL(window.location.href)
    url.searchParams.set('step', String(stepNumber(to, cards)))
    if (to > 0 && to < cards) url.searchParams.set('card', String(to + 1))
    else url.searchParams.delete('card')
    window.history.replaceState(null, '', url)
  }

  // 답이 열렸는지. 쓰기의 해설은 통과해야 열리고, 새로고침하면 코드와 함께 사라진다.
  function isOpened(s: RoundStep) {
    const r = results[s.id]
    if (s.type === 'write') return r?.result === 'correct'
    return s.opened || (s.type === 'quiz' ? r?.result !== undefined : r?.open === false)
  }
  const shownResult = (s: RoundStep) => mergeOutcome(before[s.id], results[s.id], s.type)
  const done = index === steps.length
  const extraStep = optional[index - steps.length - 1] // 열어 둔 선택 문제
  const all = [...steps, null, ...optional] // 번호 순서. null은 마친 화면 자리
  const current = steps[index] ?? extraStep
  const currentResult = current && results[current.id]
  // 설명 카드, 그리고 답을 내고 결과가 나온 단계에서는 다음이 그 화면의 주 버튼이다 (DESIGN.md: 노란 버튼은 화면에 하나).
  // 쓰기는 실패하면 고쳐서 다시 채점하는 것이 먼저라 통과한 뒤에만. 리뷰와 조건 쓰기도 고쳐 쓰는 중(open)에는 다시 제출이 주 버튼이다.
  const solved = currentResult?.result
  const nextIsPrimary =
    current?.type === 'card' ||
    (current?.type === 'write' ? solved === 'correct' : currentResult?.open === undefined ? solved !== undefined || current?.opened : !currentResult.open)
  return (
    <div className="flex h-[calc(100dvh-var(--spacing-header))] flex-col">
      <div className="flex min-h-12 items-center gap-6 border-b border-rule px-6 py-2">
        <div className="min-w-0 flex-1">{heading}</div>
        <span aria-live="polite">
          {combo >= 2 && (
            // key로 숫자가 바뀔 때마다 다시 붙여 pop 애니메이션을 다시 튼다
            <span key={combo} data-combo className="combo">
              {t('round.combo', { n: combo })}
            </span>
          )}
        </span>
        <div className="flex items-center gap-3">
          <span aria-hidden className="step-meter">
            {steps.map((s, i) => (
              <span key={s.id} data-filled={i < index || undefined} data-current={i === index || undefined} />
            ))}
          </span>
          {index < steps.length && (
            <span className="font-mono text-label-md tabular-nums text-graphite">
              {index + 1} / {steps.length}
            </span>
          )}
        </div>
      </div>
      <div className="relative min-h-0 flex-1">
        {all.map(
          (s, i) =>
            s && (
              <div key={s.id} hidden={i !== index} tabIndex={-1} data-step={s.id} data-step-index={i} data-extra={s.extra || undefined} className="h-full outline-none">
                <RecallContext value={visit?.recall === true && visit.id === s.id}>
                  <StepNode id={s.id} record={record}>
                    {s.node}
                  </StepNode>
                </RecallContext>
              </div>
            ),
        )}
        {done && (
          <div className="h-full overflow-y-auto px-8 py-16">
            <div className="max-w-2xl space-y-6">
              <h2 className="text-headline-lg">{round ? t('round.done') : t('round.reviewDone')}</h2>
              {steps.some((s) => s.type !== 'card') && (
                <Recap
                  rows={steps
                    .filter((s) => s.type !== 'card')
                    .map((s) => ({ step: s, outcome: shownResult(s), opened: isOpened(s), names: [...new Set(results[s.id]?.names ?? s.names)] }))}
                  onOpen={open}
                  focusRef={returnRef}
                  focusId={left}
                />
              )}
              <div className="flex flex-wrap gap-3">
                {next ? (
                  <Link href={next} className="btn btn-primary">
                    {t('round.nextRound')}
                  </Link>
                ) : (
                  <Link href={learnPath(language)} className="btn btn-primary">
                    {t('round.backToList')}
                  </Link>
                )}
                <Link href={dexPath(language)} className="btn">
                  {t('round.openDex')}
                </Link>
              </div>
              {optional.map((s, i) => (
                <div key={s.id} data-optional={s.id} className="space-y-3 border-t border-rule pt-6">
                  <h3 className="text-headline-md">{t('round.optional.title')}</h3>
                  <p className="text-graphite">{t('round.optional.body', { language: languageName(language) })}</p>
                  <div className="flex items-center gap-4">
                    <button type="button" onClick={() => go(steps.length + 1 + i)} className="btn">
                      {t('round.optional.open')}
                    </button>
                    {shownResult(s) && <StepResult r={shownResult(s)!.result} />}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      {/* 끝 화면에는 바를 두지 않는다: 할 일은 화면 안의 다음 레슨 버튼 하나다 */}
      {!done && (
        <nav className="flex items-center justify-between border-t border-rule px-6 py-3">
          {!extraStep && !visit && (
            <button type="button" disabled={index === 0} onClick={() => go(index - 1)} className="btn">
              {t('common.prev')}
            </button>
          )}
          {extraStep && <p className="text-sm text-graphite">{t('round.optional.note')}</p>}
          {visit && <p className="text-sm text-graphite">{visit.recall && t('round.recap.note')}</p>}
          {current?.extra && (
            <span className="rounded-sm bg-blue-pencil-tint px-2 py-0.5 text-label-md text-blue-pencil">{t('round.review')}</span>
          )}
          <button type="button" onClick={() => (visit ? back() : go(extraStep ? steps.length : index + 1))} className={`btn ${nextIsPrimary ? 'btn-primary' : ''}`}>
            {extraStep || visit ? t('round.optional.back') : t('common.next')}
          </button>
        </nav>
      )}
    </div>
  )
}

// 단계마다 결과를 받아 회차 상태에 적는다. id를 묶어 둬서 StepResults의 onResult가 렌더마다 바뀌지 않는다.
function StepNode({ id, record, children }: { id: string; record: (id: string, p: { result?: ComboResult } & StepProgress) => void; children: ReactNode }) {
  const onResult = useCallback((r: ComboResult) => record(id, { result: r }), [id, record])
  const onUpdate = useCallback((p: StepProgress) => record(id, p), [id, record])
  return <StepResults onResult={onResult} onUpdate={onUpdate}>{children}</StepResults>
}
