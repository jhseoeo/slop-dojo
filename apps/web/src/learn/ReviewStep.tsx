'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { CodeView, type LineState } from '@/code/CodeView'
import type { CodeFileView } from '@/code/highlight'
import type { ProblemView } from '@/content/views'
import { Markdown } from '@/markdown/Markdown'
import { gradeReview, revealReview } from '@/review/actions'
import { applyGrades, canRewrite, marksToSend, solvedIssues, withOpened, type WorkMark } from '@/review/rewrite'
import { MAX_MARKS, MAX_REASON, foundIssues, summarizeMarks, type OpenedReview, type ReviewGradeResult, type ReviewKey, type ReviewMark, type Verdict } from '@/review/types'
import { useCombo, type ComboResult } from './combo'
import { useRecall } from './recall'
import type { SavedReview } from './savedAnswer'
import { AnswerBox } from './AnswerBox'
import { CardRecall } from './CardRecall'
import { ChangeFiles, panelId } from './ChangeFiles'
import { FeedbackText } from './FeedbackText'
import { MissExamples } from './MissExamples'
import { GradeAlerts, LearnedBanner, RequestPanel, RewriteBar, useGradeSubmit } from './GradeParts'
import { SummaryQuestion } from './SummaryQuestion'
import { useVisibleTestCode } from './VisibleTestCode'
import { useVisibleTests, VisibleTestResults } from './VisibleTests'
import { useLanguage } from './LanguageProvider'
import { missedCards } from './missedCards'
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
  empty: ReactNode
  lineState: (line: number) => LineState
  lineNote: (line: number) => ReactNode
  onLineClick?: (line: number) => void
  onSide?: (step: 1 | -1) => void
}) {
  return (
    <div className="space-y-3">
      {items.size === 0 && empty && <p className="text-sm text-graphite">{empty}</p>}
      <CodeView file={file} wrap after={(n) => items.get(n)} {...code} />
    </div>
  )
}

// onOpen이 있으면(변경 리뷰) 눌러서 그 파일의 그 줄로 간다.
function Lines({ file, lines: [from, to], onOpen }: { file: string; lines: [number, number]; onOpen?: (file: string, line: number) => void }) {
  const text = `${file}:${from === to ? from : `${from}-${to}`}`
  const look = 'font-mono text-sm font-normal text-graphite'
  if (!onOpen) return <span className={look}>{text}</span>
  return (
    <button type="button" onClick={() => onOpen(file, from)} className={`${look} underline underline-offset-4 hover:text-ink`}>
      {text}
    </button>
  )
}

// 리뷰 문제 (설계 구조·지시 4.1): 요청을 읽고, 코드가 무엇을 하는지 고른 뒤에(①) 요청과 어긋난 줄을 눌러
// AI에게 보낼 지시를 한 줄씩 쓴다(②). 보이는 테스트는 언제든 돌려 볼 수 있다(늘 통과한다).
// 채점 뒤에는 판정과 피드백만 보여 주고, 틀림·거의인 지시를 그 자리에서 고쳐 다시 낸다. 모범 지시와 해설(key)은
// 다 잡았거나 "답 보기"를 눌렀을 때 서버에서 받는다. 받은 뒤에는 다시 낼 수 없어서 베껴 낼 수 없다.
// ①의 답은 저장하지 않는다: 답을 열기 전에 새로고침하면 줄 표시와 함께 처음 상태(잠김)로 돌아간다.
// 복습(hideCounts)에는 "고칠 것 없음"이 늘 있다. 고칠 것 없는 코드면 무엇을 내든 해설(clean)이 바로 열리고 끝난다.
// saved: 새로고침하기 전에 낸 첫 답. 답을 이미 열었으면 열린 채로 시작한다.
// lessonCard: 레슨에서 풀 때 그 레슨의 설명 카드. 답 밑에 다시 넣지 않는다.
// 변경 리뷰(view.code에 change가 있다)는 파일을 탭으로 나누고 하나만 연다. 어느 파일을 볼지는 배우는 사람이 고른다.
// hideCounts: 복습에서는 몇 곳인지 미리 알려 주지 않는다. AI 코드를 받을 때도 모르기 때문이다. 제출하면 남은 수가 나온다.
export function ReviewStep({
  view,
  hideCounts = false,
  lessonCard,
  saved,
}: {
  view: Extract<ProblemView, { type: 'review' }>
  hideCounts?: boolean
  lessonCard?: string
  saved?: SavedReview
}) {
  const language = useLanguage()
  const t = useTranslations('review')
  const reopened = saved && (saved.key || saved.result.clean) ? saved : null
  const [current, setMarks] = useState<WorkMark[]>(reopened?.first ?? [])
  const [first, setFirst] = useState<WorkMark[] | null>(saved?.first ?? null) // 첫 답과 그 판정
  const [result, setResult] = useState<ReviewGradeResult | null>(reopened?.result ?? null) // 마지막 채점
  const [key, setKey] = useState<ReviewKey | null>(reopened?.key ?? null)
  const firstResult = useRef<ComboResult | null>(null) // 이 화면에서 낸 첫 답의 결과
  const { submitting, failed, expiredNext, submit: grade } = useGradeSubmit()
  const [showMissing, setShowMissing] = useState(false)
  const [summaryPick, setSummaryPick] = useState<number | null>(null)
  const { report, update } = useCombo()
  const tests = useVisibleTests(view.files, view.tests)
  const testCode = useVisibleTestCode(view.testCode)
  const clean = result?.clean ?? null // 고칠 것 없는 코드의 해설
  const over = key !== null || clean !== null // 답이 열려서 더 낼 수 없다
  // 끝 화면에서 다시 열면 고쳐 쓴 답 대신 첫 답을 보여 준다.
  const recall = useRecall() && over
  const marks = recall && first ? first : current
  const unlocked = summaryPick !== null || over
  const issueCount = view.counts.mismatch + view.counts.practice
  const solved = solvedIssues(marks)

  // 지문의 첫 문단은 요청을 여는 말이고 나머지는 코드 설명이다 (SCHEMA.md). 설명이 요청 앞에 오면 시킨 말로 읽힌다.
  const [intro = '', ...codeNotes] = view.prompt.split('\n\n')

  const change = view.code.some((f) => f.change)
  const [picked, setPicked] = useState<string | null>(null) // 변경 리뷰에서 연 파일
  // 답이 열린 채 시작했으면 놓친 파일부터, 없으면 표시한 파일을 연다.
  const missedFile = (k: ReviewKey | null, ms: WorkMark[]) => k?.find((_, i) => !solvedIssues(ms).has(i))?.file
  const openFile = picked ?? (over ? (missedFile(key, marks) ?? marks[0]?.file ?? clean?.[0]?.file ?? null) : null)

  function showLine(file: string, line: number) {
    flushSync(() => setPicked(file))
    const panel = document.getElementById(panelId(view.id, file))
    panel?.focus({ preventScroll: true })
    panel?.querySelector(`[data-line="${line}"]`)?.scrollIntoView({ block: 'center' })
  }

  // 코드에서 ←→로 옆 파일에 간다. 그 파일에서 마지막으로 있던 줄로 들어간다.
  function sideFile(from: string, step: 1 | -1) {
    const names = view.code.map((f) => f.name)
    const to = names[(names.indexOf(from) + step + names.length) % names.length]!
    flushSync(() => setPicked(to))
    document.getElementById(panelId(view.id, to))?.querySelector<HTMLElement>('[data-line][tabindex="0"]')?.focus()
  }

  // 해설은 요청과 질문 아래에 생겨 화면 밖일 때가 많다. 채점이 끝나거나 답을 열면 오른쪽 열을 결과 처음으로 옮긴다.
  const outcomeRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (result) outcomeRef.current?.scrollIntoView({ block: 'start' })
  }, [result, key])

  // 요청이 길면 질문이 화면 아래에 있다. 보기에는 초점을 주지 않는다: Enter를 한 번 더 누르면 답이 골라진다.
  const questionRef = useRef<HTMLDivElement>(null)
  function showQuestion() {
    questionRef.current?.focus({ preventScroll: true })
    questionRef.current?.scrollIntoView({ block: 'nearest' })
  }
  const locked = t.rich('railLocked', {
    question: t(change ? 'summary.changeQuestion' : 'summary.question'),
    link: (text) => (
      <button type="button" onClick={showQuestion} className="cursor-pointer text-ink underline underline-offset-4 hover:text-graphite">
        {text}
      </button>
    ),
  })

  function pickSummary(i: number) {
    if (summaryPick !== null) return
    setSummaryPick(i)
    report(i === view.summary.answer ? 'correct' : 'wrong', 'combo')
  }

  const markIndex = (file: string, line: number) => marks.findIndex((m) => m.file === file && m.line === line)

  function toggle(file: string, line: number) {
    if (over || !unlocked || submitting) return // 채점 중에는 표시를 바꾸지 않는다 (결과 marks[i]와 줄이 어긋난다)
    const i = markIndex(file, line)
    // 줄이 맞은 표시는 지우지 않고 지시 칸으로 옮긴다.
    if (i >= 0 && !removable(marks[i]!)) document.getElementById(inputId(marks[i]!))?.focus()
    else if (i >= 0) setMarks((ms) => ms.filter((_, j) => j !== i))
    else if (marks.length < MAX_MARKS) setMarks((ms) => [...ms, { file, line, reason: '' }])
  }

  const removable = (m: WorkMark) => !over && (!m.graded || (m.graded.verdict === 'wrong' && m.graded.issue === undefined))

  // 줄은 맞고 지시를 고칠 표시는 줄과 지시를 따로 판정한다. 도장 하나에 "틀림"이라고 하면 줄까지 틀린 것으로 읽힌다.
  const rightLine = (g: NonNullable<WorkMark['graded']>) => g.issue !== undefined && (g.verdict === 'wrong' || g.verdict === 'partial')

  function lineState(file: string) {
    const found = foundIssues(marks.flatMap((m) => (m.graded ? [m.graded] : [])))
    return (line: number): LineState => {
      const m = marks[markIndex(file, line)]
      // 줄이 맞았으면 지시가 틀렸어도 줄을 빨갛게 하지 않는다. 지시의 판정은 지시 칸에 있다.
      if (m?.graded) return m.graded.verdict === 'wrong' && rightLine(m.graded) ? 'partial' : VERDICT_STATE[m.graded.verdict]
      if (!key) return m ? 'selected' : 'none'
      // 답을 열면 아무도 맞히지 못한 issue의 줄을 정답으로 보여 준다.
      return key.some((is, k) => !found.has(k) && is.file === file && is.lines[0] <= line && line <= is.lines[1])
        ? 'answer'
        : 'none'
    }
  }

  // 답을 열었다. 정답을 알려 줘서 숨겼던 피드백도 이때부터 보인다.
  function openAnswer({ key, withheld }: OpenedReview, at: WorkMark[]) {
    setKey(key)
    const missed = missedFile(key, at)
    if (missed) setPicked(missed)
    setMarks((ms) => withOpened(ms, withheld))
    setFirst((f) => f && withOpened(f, withheld))
  }

  const inputId = (m: ReviewMark) => `${view.id}-${m.file}-${m.line}`

  // 표시 없이 내면 "고칠 것 없음"이다. 표시가 없을 때만 누를 수 있다.
  async function submit() {
    const sent = marksToSend(marks)
    // 버튼은 막아 두지 않는다: 이유가 빈 표시가 있으면 그 옆에 안내를 띄우고 첫 빈 칸으로 옮긴다.
    const missing = sent.map((i) => marks[i]!).find((m) => m.reason.trim().length === 0)
    if (missing) {
      flushSync(() => {
        setShowMissing(true)
        setPicked(missing.file)
      })
      document.getElementById(inputId(missing))?.focus()
      return
    }
    await grade(
      async () => {
        const r = await gradeReview(language, {
          problemId: view.id,
          marks: sent.map((i) => ({ file: marks[i]!.file, line: marks[i]!.line, reason: marks[i]!.reason })),
          ...(sent.length === 0 && { nothing: true }),
        })
        if ('error' in r) return r
        const next = applyGrades(marks, sent, r)
        // 다 잡았으면 바로 답을 연다. 못 받아도 채점은 남기고 "답 보기"로 다시 받는다.
        const k = !r.clean && solvedIssues(next).size === issueCount ? await revealReview(language, view.id).catch(() => null) : null
        return { r, next, opened: k && !('error' in k) ? k : null }
      },
      ({ r, next, opened }) => {
        setMarks(next)
        setFirst((f) => (!r.retry || !f ? next : f))
        setResult(r)
        if (opened) openAnswer(opened, next)
        setShowMissing(false)
        // 콤보와 단계 결과는 첫 답만. 새로고침한 뒤의 답(retry)은 콤보에 넣지 않는다.
        if (!r.retry || !firstResult.current) {
          firstResult.current = summarizeMarks(r.marks, issueCount)
          report(firstResult.current, r.retry ? 'step' : undefined)
        } else if (!r.clean && firstResult.current !== 'correct' && solvedIssues(next).size === issueCount) update({ fixed: true })
        update({ open: !opened && !r.clean, ...(r.clean && { clean: true }), ...(opened && { names: opened.key.map((is) => is.pitfallName) }) })
      },
    )
  }

  const reveal = () =>
    grade(
      () => revealReview(language, view.id),
      (k) => {
        openAnswer(k, marks)
        update({ open: false, names: k.key.map((is) => is.pitfallName) })
      },
      'reveal',
    )

  // 줄이 맞았고 AI가 지시를 채점하지 못했으면 지시의 판정은 없다.
  function verdictWord(graded: NonNullable<WorkMark['graded']>) {
    const { verdict: v, issue } = graded
    if (clean) return t('verdict.fine')
    if (v === 'neutral' || v === 'correct') return t(v === 'neutral' && issue === undefined ? 'verdict.goodCatch' : `verdict.${v}`)
    return rightLine(graded) ? (graded.ai ? t(`verdict.said.${v}`) : null) : t('verdict.wrongLine')
  }

  // 탭 끝 글자: 놓친 곳이 있는 파일, 채점한 표시 중 가장 낮은 판정(자리가 하나라 고칠 것만), 아직 채점하지 않은 표시의 수.
  function fileNote(file: string) {
    if (view.code.some((f) => f.name === file && f.lines.some((_, i) => lineState(file)(i + 1) === 'answer'))) return <span className="font-sans font-semibold text-blue-pencil">{t('note.missed')}</span>
    const here = marks.filter((m) => m.file === file)
    const graded = here.flatMap((m) => (m.graded ? [m.graded] : []))
    const worst = graded.find((g) => g.verdict === 'wrong' && !rightLine(g)) ?? (['wrong', 'partial', 'neutral', 'correct'] as const).flatMap((v) => graded.filter((g) => g.verdict === v))[0]
    if (worst && here.length === graded.length) return <span className={`font-sans font-semibold ${VERDICT_COLOR[worst.verdict]}`}>{verdictWord(worst) ?? t('verdict.rightLine')}</span>
    return here.length > 0 ? <span className="font-sans">{t('change.marks', { n: here.length })}</span> : null
  }

  // 줄 끝 글자: 채점한 줄마다 판정, 놓친 정답 줄에는 파란 연필 글자 (상태를 색만으로 알리지 않는다).
  // 판정은 여기 한 곳에만 둔다. 지시 칸 밑에는 해설만 붙는다.
  function lineNote(file: string) {
    const state = lineState(file)
    return (line: number) => {
      const s = state(line)
      if (s === 'answer') return <span className="text-blue-pencil">{t('note.missed')}</span>
      const graded = marks[markIndex(file, line)]?.graded
      if (!graded) return null
      const v = graded.verdict
      return (
        <>
          {rightLine(graded) && <span className="mr-1 text-jade">{t('verdict.rightLine')} </span>}
          <span data-verdict={v} className={v === 'correct' ? 'stamp' : VERDICT_COLOR[v]}>
            {verdictWord(graded)}
          </span>
        </>
      )
    }
  }

  function markItem(m: WorkMark, i: number) {
    const id = inputId(m)
    const empty = showMissing && !over && m.reason.trim().length === 0
    const graded = m.graded
    const open = !over && canRewrite(m, solved)
    // 채점기의 피드백이 정답을 말해서 걸러졌으면 정해 둔 안내를 보여 준다.
    const noted = clean?.some((n) => n.file === m.file && n.lines[0] <= m.line && m.line <= n.lines[1])
    const wrong = () => (graded!.trace ? t('feedback.trace', { situation: graded!.trace }) : t('feedback.wrong'))
    const guide = () => (graded!.verdict !== 'partial' ? wrong() : graded!.concrete ? t('feedback.concrete', { reveal: t('rewrite.reveal') }) : t('feedback.partial'))
    const feedback = clean ? t(noted ? 'clean.noted' : 'clean.notNoted') : graded?.feedback || (open && graded!.ai ? guide() : '')
    // 다시 쓰는 동안 무엇을 고칠지: 줄부터 틀렸는지, 줄은 맞고 지시만 고치면 되는지. 채점이 틀렸을 수도 있으면(concrete) 고치라고 하지 않는다.
    const hint = open ? (!graded!.ai ? 'ungraded' : graded!.concrete ? null : 'rightLine') : graded && removable(m) ? 'wrongLine' : null
    return (
      <>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={id} className="min-w-0 truncate text-sm text-graphite">
            {t('instructionLabel', { line: m.line })}
          </label>
          {removable(m) && (
            <button type="button" disabled={submitting} onClick={() => toggle(m.file, m.line)} className="text-sm text-graphite underline underline-offset-4 hover:text-ink">
              {t('remove')}
            </button>
          )}
        </div>
        <AnswerBox
          id={id}
          name={`reason-${m.file}-${m.line}`}
          autoComplete="off"
          aria-invalid={empty}
          aria-describedby={empty ? `${id}-missing` : hint ? `${id}-hint` : undefined}
          value={m.reason}
          maxLength={MAX_REASON}
          disabled={over || submitting || (graded !== undefined && !open)}
          placeholder={t('instructionPlaceholder', { language })}
          onChange={(v) => setMarks((ms) => ms.map((x, j) => (j === i ? { ...x, reason: v } : x)))}
        />
        {empty && (
          <p id={`${id}-missing`} className="text-sm text-red-pen">
            {t('missingReason')}
          </p>
        )}
        {hint && (
          <p id={`${id}-hint`} data-hint={hint} className="text-sm">
            {t(change && hint !== 'ungraded' ? `change.${hint}` : `rewrite.${hint}`)}
          </p>
        )}
        {feedback && (
          <p data-feedback className="text-sm text-graphite">
            <FeedbackText text={feedback} />
          </p>
        )}
      </>
    )
  }

  const outside = (is: ReviewKey[number], k: number) =>
    marks.filter((m) => m.graded?.issue === k && (m.file !== is.file || m.line < is.lines[0] || m.line > is.lines[1])).sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)

  const openIssues = new Set(marks.flatMap((m) => (canRewrite(m, solved) ? [m.graded!.issue!] : [])))
  const notFound = issueCount - solved.size - openIssues.size
  const examples = result?.examples?.filter((e) => !solved.has(e.issue)) ?? []
  const left = [...(openIssues.size > 0 ? [t('rewrite.open', { n: openIssues.size })] : []), ...(notFound > 0 ? [t('rewrite.notFound', { n: notFound })] : [])]

  const codeFile = (f: CodeFileView) => (
    <ReviewFile
      key={f.name}
      file={f}
      empty={over ? null : unlocked ? t(change ? 'change.railEmpty' : 'railEmpty') : locked}
      lineState={lineState(f.name)}
      lineNote={lineNote(f.name)}
      // 무엇을 하는 코드인지 고르기 전에는 줄이 버튼이 아니다(눌러도 아무 일 없다).
      onLineClick={over || !unlocked ? undefined : (n) => toggle(f.name, n)}
      onSide={change ? (step) => sideFile(f.name, step) : undefined}
      items={new Map(marks.flatMap((m, i) => (m.file === f.name ? [[m.line, markItem(m, i)] as const] : [])))}
    />
  )

  return (
    <Workspace
      code={
        change ? (
          <ChangeFiles id={view.id} files={view.code} open={openFile} onOpen={setPicked} note={fileNote} empty={t('change.pick')}>
            {codeFile}
          </ChangeFiles>
        ) : (
          view.code.map(codeFile)
        )
      }
    >
      {testCode.inIntro(intro) ?? <Markdown source={intro} />}
      <RequestPanel request={view.request} />
      {codeNotes.length > 0 && (
        <div data-code-notes className="space-y-1">
          <p className="text-sm text-graphite">{t('codeNotes')}</p>
          <Markdown source={codeNotes.join('\n\n')} />
        </div>
      )}
      <SummaryQuestion ref={questionRef} summary={view.summary} picked={summaryPick} open={over} change={change} onPick={pickSummary} />
      {/* 개수를 숨긴 복습은 채점하면 이 자리를 걷는다. 결과가 남은 수를 제목으로 보여 준다 */}
      {!(hideCounts && result) && (
        <div className="space-y-1">
          <p data-counts={hideCounts ? 'hidden' : 'shown'} className="text-headline-md tabular-nums">
            {hideCounts
              ? t('counts.hidden')
              : view.counts.practice > 0
                ? t('counts.both', { mismatch: t('counts.mismatch', { n: view.counts.mismatch }), practice: t('counts.practice', { n: view.counts.practice }) })
                : t('counts.mismatch', { n: view.counts.mismatch })}
          </p>
          {unlocked && !result && <p className="text-sm text-graphite">{t(hideCounts ? 'howToHidden' : 'howTo')}</p>}
        </div>
      )}
      {/* 채점하면 버튼 줄을 통째로 걷는다. 다시 제출은 결과 자리에 있다 */}
      {!result && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" disabled={marks.length === 0 || submitting} onClick={submit} className="btn btn-primary">
            {submitting ? t('submitting') : t('submit')}
          </button>
          {/* 고칠 것이 있는 문제에도 똑같이 나온다. 버튼이 답을 알려 주지 않는다 */}
          {hideCounts && (
            <button type="button" disabled={!unlocked || marks.length > 0 || submitting} onClick={submit} className="btn">
              {t('nothing')}
            </button>
          )}
          <button type="button" disabled={tests.busy} onClick={tests.run} className="btn">
            {t('runTests')}
          </button>
          <GradeAlerts failed={failed} expiredNext={expiredNext} />
        </div>
      )}
      {testCode.code}
      <VisibleTestResults busy={tests.busy} shown={tests.shown} />
      {result && (
        <div ref={outcomeRef} data-outcome role="status" className="scroll-mt-6 space-y-4">
          {clean && (
            <div data-clean className="space-y-2">
              <p className="text-headline-md">{t(marks.length === 0 ? 'clean.right' : 'clean.marked')}</p>
              <p className="text-sm text-graphite">{t(marks.length === 0 ? 'clean.rightBody' : 'clean.markedBody')}</p>
            </div>
          )}
          {!over && result.marks.length === 0 && <p>{t('clean.notClean')}</p>}
          {!key && result.fallback && <p className="text-sm text-graphite">{t(`fallback.${result.fallback}`)}</p>}
          <LearnedBanner learned={result.learned} />
          {key && result.retry && solved.size === issueCount && <p className="text-sm text-graphite">{t('rewrite.solved')}</p>}
          {key && (recall || reopened) && first?.length === 0 && <p className="text-sm text-graphite">{t('saidNothing')}</p>}
          {!over && (
            <RewriteBar left={left} settled={result.settled} submitting={submitting} canSubmit={marksToSend(marks).length > 0} onSubmit={submit} onReveal={reveal} examples={examples.length > 0 && <MissExamples examples={examples} open={openIssues} files={view.files} />}>
              <GradeAlerts failed={failed} expiredNext={expiredNext} />
            </RewriteBar>
          )}
          {clean?.map((n, k) => (
            <div key={k} className="space-y-3 border-t border-rule pt-4">
              <p className="font-semibold">
                {t('clean.why')} <Lines {...n} onOpen={change ? showLine : undefined} />
              </p>
              <Markdown source={n.explanation} />
            </div>
          ))}
          {key?.map((is, k) => (
            <div key={k} className="space-y-3 border-t border-rule pt-4">
              <div className="space-y-1">
                <p className="font-semibold">
                  {is.pitfallName} <Lines {...is} onOpen={change ? showLine : undefined} />
                </p>
                {/* 정답 줄 밖에 적었는데 이곳을 고치는 지시로 채점받았으면, 판정이 붙은 줄과 위의 줄 번호가 왜 다른지 알려 준다. */}
                {outside(is, k).length > 0 && (
                  <p data-also-line className="text-sm text-graphite">
                    {change
                      ? t('change.alsoLine', { places: outside(is, k).map((m) => `${m.file}:${m.line}`).join(', ') })
                      : t('alsoLine', { lines: outside(is, k).map((m) => m.line).join(', ') })}
                  </p>
                )}
              </div>
              {/* 학습자가 연습하는 것은 지시 한 줄이라, 긴 해설보다 먼저 자기 지시와 비교할 예를 둔다. */}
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
      {key && <CardRecall cards={missedCards(key, solvedIssues(first ?? []), lessonCard)} />}
    </Workspace>
  )
}
