// 리뷰 채점 흐름 (설계 3.7, 5.2): 검증 → 줄 위치로 겨냥한 issue 정하기 → 하루 한도 예약 → AI 판정 → 합치기 → 시도 기록.
// AI가 실패하면 한도를 돌려주고 줄 위치 채점으로 답한다. 정답 키는 답에 싣지 않고 revealReviewForUser로만 준다.
import type { ContentBundle } from '../content/build.ts'
import { graderExplanation, pickText } from '../content/text.ts'
import type { Db } from '../db/client.ts'
import type { LanguageId } from '../languages.ts'
import type { Locale } from '../i18n/locale.ts'
import { withGradingBudget } from '../grading/budget.ts'
import { pitfallCard } from '../learn/lessonCard.ts'
import { learnedFrom } from '../mastery/learned.ts'
import { firstAnswerGiven, getWithheld, isFirstAnswer, recordAndLearn, revealAnswer } from '../mastery/repo.ts'
import type { AiMark, AiMarkVerdict, ReviewGrader } from './ai.ts'
import { cleanNotes, fallbackMarks, findReview, prepareReview, reviewKey, type PreparedReview } from './grade.ts'
import { issueResults, summarizeMarks, type Example, type OpenedReview, type ReviewGradeResult, type ReviewKey } from './types.ts'

export type ReviewDeps = { language: LanguageId; content: ContentBundle; db: Db; grader: ReviewGrader; limit: number; now: () => Date }

// withheld는 시도 기록에만 남긴다. 답을 열기 전의 응답에 실으면 정답이 보인다.
type Graded = Pick<ReviewGradeResult, 'mode' | 'fallback'> & { marks: (ReviewGradeResult['marks'][number] & { withheld?: string })[] }

export async function gradeReviewForUser(deps: ReviewDeps, userId: string, input: unknown, locale: Locale): Promise<ReviewGradeResult> {
  const { language, content, db, now } = deps
  const prepared = prepareReview(content, input)
  const { problem, marks } = prepared
  const issueCount = problem.review.issues.length
  const clean = cleanNotes(problem, locale)
  // "고칠 것 없음"과 고칠 것 없는 코드는 답이 정해져 있어 AI도 하루 한도도 쓰지 않는다.
  // 고칠 것 없는 코드에 남긴 표시는 틀렸다고 하지 않는다: 이 요청에는 필요 없을 뿐 그 자체로는 맞는 말일 수 있다.
  const graded: Graded =
    clean || marks.length === 0 ? { mode: 'code', marks: marks.map(() => ({ verdict: 'neutral' })) } : await judge(deps, userId, prepared, locale)

  const detail = {
    mode: graded.mode,
    fallback: graded.fallback ?? null,
    marks: marks.map((m, i) => ({ ...m, verdict: graded.marks[i]!.verdict, issue: graded.marks[i]!.issue ?? null, feedback: graded.marks[i]!.feedback, withheld: graded.marks[i]!.withheld })),
  }
  const retry = await firstAnswerGiven(db, userId, language, problem.id, now())
  // 줄 위치로 돌아간 채점도 판정은 판정이라 숙련도에 반영한다.
  const events = await recordAndLearn(
    db,
    userId,
    language,
    problem,
    {
      result: summarizeMarks(graded.marks, issueCount),
      keyResults: issueResults(graded.marks, issueCount),
      detail,
      retry,
    },
    now(),
  )
  const shown = graded.marks.map(({ withheld, ...m }) => {
    // 가려진 글 대신 따라가 볼 상황을 준다. 이 줄에 낸 지시가 틀렸을 때만이라 답을 내기 전의 화면에는 없다.
    const trace = withheld && !m.feedback && m.verdict === 'wrong' && m.issue !== undefined ? problem.review.issues[m.issue]!.trace : undefined
    return trace ? { ...m, trace: pickText(trace, locale) } : m
  })
  const settled = retry || isFirstAnswer(detail)
  // 첫 답이 정해지기 전에 예시를 주면 예시를 보고 쓴 답이 첫 답으로 남는다.
  const examples = settled ? missedExamples(problem, shown, locale) : []
  return { ...graded, marks: shown, retry, settled, ...(examples.length > 0 && { examples }), learned: learnedFrom(events, content, locale), ...(clean && { clean }) }
}

// 이번 답이 맞히지 못한 곳의 예시. 다시 낸 답은 고친 표시만 보내므로 전에 맞힌 곳은 화면이 뺀다.
function missedExamples(problem: PreparedReview['problem'], marks: ReviewGradeResult['marks'], locale: Locale): Example[] {
  return problem.review.issues.flatMap((is, issue) => {
    const file = is.example && problem.files.examples?.find((f) => f.name === is.example!.file)
    if (!file || marks.some((m) => m.verdict === 'correct' && m.issue === issue)) return []
    return [{ issue, steps: is.example!.steps.map((s) => pickText(s.does, locale)), file }]
  })
}

async function judge(deps: ReviewDeps, userId: string, { problem, marks, lineMarks }: PreparedReview, locale: Locale): Promise<Graded> {
  const { language, content, db, grader, limit, now } = deps
  const issues = reviewKey(content, problem, locale)

  // 모든 표시를 AI가 본다. 정답 줄이나 받아 줄 줄(alsoLines)의 표시는 줄 위치로 정한 issue를 target으로(같은 issue를 또 표시한 것도),
  // 키 밖 표시는 target 없이 보낸다.
  const toJudge: AiMark[] = marks.map((m, i) => ({ id: i, ...m, target: lineMarks[i]!.issue ?? null }))

  const outcome = await withGradingBudget({ db, userId, now: now(), limit }, 'review', () =>
    grader({
      language,
      request: pickText(problem.review.request, locale),
      files: problem.files.code ?? [],
      issues: problem.review.issues.map((is, k) => ({
        file: is.file,
        lines: is.lines,
        kind: is.kind,
        pitfallName: issues[k]!.pitfallName,
        explanation: graderExplanation(is),
        instruction: pickText(is.instruction, 'en'),
      })),
      marks: toJudge,
      locale,
    }),
  )
  return 'graded' in outcome
    ? { mode: 'ai', marks: mergeVerdicts(toJudge, outcome.graded) }
    : { mode: 'lines', fallback: outcome.fallback, marks: fallbackMarks(lineMarks) }
}

// 정답 키와 그때까지 숨긴 피드백. 한 번이라도 답을 낸 문제만 준다.
export async function revealReviewForUser(
  { language, content, db }: Pick<ReviewDeps, 'language' | 'content' | 'db'>,
  userId: string,
  problemId: unknown,
  locale: Locale,
): Promise<OpenedReview> {
  const problem = findReview(content, problemId)
  if (!(await revealAnswer(db, userId, language, problem.id))) throw new Error('E_BAD_INPUT')
  const withheld = (await getWithheld(db, userId, language, problem.id)).flatMap((d) =>
    (d.marks ?? []).flatMap((m) => (m.withheld ? [{ file: m.file ?? '', line: m.line ?? 0, reason: m.reason ?? '', feedback: m.withheld }] : [])),
  )
  return { key: await openReviewKey(content, problem, locale), withheld }
}

// 답을 연 사람에게 주는 키: 정답과 밑구조를 가르친 설명 카드. 답을 열었는지는 부르는 쪽이 확인한다.
export function openReviewKey(content: ContentBundle, problem: PreparedReview['problem'], locale: Locale): Promise<ReviewKey> {
  return Promise.all(
    reviewKey(content, problem, locale).map(async (is) => {
      const card = await pitfallCard(content, is.pitfallId, locale)
      return card ? { ...is, card } : is
    }),
  )
}

const RANK = { correct: 2, partial: 1, wrong: 0, neutral: -1 } as const

// issue마다 가장 좋은 판정(correct > partial, 같으면 먼저 표시한 것)이 그 issue를 잡는다.
// 같은 issue의 다른 표시는 맞았으면 neutral(이미 잡음). 지시가 틀렸으면 wrong이고 겨냥한 issue는 남긴다(줄은 맞았다). 키 밖 표시는 AI 판정(neutral | wrong) 그대로.
function mergeVerdicts(judged: AiMark[], verdicts: AiMarkVerdict[]): Graded['marks'] {
  const byId = new Map(verdicts.map((v) => [v.id, v]))
  const owner = new Map<number, number>() // issue → 표시 id
  for (const m of judged) {
    const v = byId.get(m.id)!
    if (m.target === null || v.verdict === 'wrong') continue
    const cur = owner.get(m.target)
    if (cur === undefined || RANK[v.verdict] > RANK[byId.get(cur)!.verdict]) owner.set(m.target, m.id)
  }
  return judged.map((m) => {
    const v = byId.get(m.id)!
    const said = { feedback: v.feedback, ...(v.withheld && { withheld: v.withheld }) }
    if (m.target === null) return { verdict: v.verdict, ...said }
    if (v.verdict === 'wrong') return { verdict: 'wrong', issue: m.target, ...said }
    if (owner.get(m.target) === m.id) return { verdict: v.verdict, issue: m.target, ...said, ...(v.concrete && { concrete: v.concrete }) }
    return { verdict: 'neutral', issue: m.target, ...said }
  })
}
