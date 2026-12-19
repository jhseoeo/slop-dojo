// 리뷰 채점 흐름 (설계 3.7, 5.2): 검증 → 줄 위치로 겨냥한 issue 정하기 → 하루 한도 예약 → AI 판정 → 합치기 → 시도 기록.
// AI가 실패하면 한도를 돌려주고 줄 위치 채점으로 답한다.
import type { ContentBundle } from '../content/build.ts'
import { pickText } from '../content/text.ts'
import type { Db } from '../db/client.ts'
import type { LanguageId } from '../languages.ts'
import type { Locale } from '../i18n/locale.ts'
import { withGradingBudget } from '../grading/budget.ts'
import { learnedFrom } from '../mastery/learned.ts'
import { recordAndLearn } from '../mastery/repo.ts'
import type { AiMark, AiMarkVerdict, ReviewGrader } from './ai.ts'
import { fallbackMarks, prepareReview } from './grade.ts'
import { issueResults, summarizeMarks, type ReviewGradeResult } from './types.ts'

export type ReviewDeps = { language: LanguageId; content: ContentBundle; db: Db; grader: ReviewGrader; limit: number; now: () => Date }

export async function gradeReviewForUser(deps: ReviewDeps, userId: string, input: unknown, locale: Locale): Promise<ReviewGradeResult> {
  const { language, content, db, grader, limit, now } = deps
  const prep = prepareReview(content, input, locale)
  const { problem, marks, lineMarks, issues } = prep

  // 모든 표시를 AI가 본다. 정답 키 안의 표시는 줄 위치로 정한 issue를 target으로(같은 issue를 또 표시한 것도),
  // 키 밖 표시는 target 없이 보낸다.
  const toJudge: AiMark[] = marks.map((m, i) => ({ id: i, ...m, target: lineMarks[i]!.issue ?? null }))

  const outcome = await withGradingBudget({ db, userId, now: now(), limit }, 'review', () =>
    grader({
      files: problem.files.code ?? [],
      issues: problem.review.issues.map((is, k) => ({
        file: is.file,
        lines: is.lines,
        kind: is.kind,
        pitfallName: issues[k]!.pitfallName,
        explanation: pickText(is.explanation, 'en'),
        instruction: pickText(is.instruction, 'en'),
      })),
      marks: toJudge,
      locale,
    }),
  )
  const result: ReviewGradeResult =
    'graded' in outcome
      ? { mode: 'ai', issues, marks: mergeVerdicts(toJudge, outcome.graded), learned: [] }
      : { mode: 'lines', fallback: outcome.fallback, marks: fallbackMarks(lineMarks), issues, learned: [] }

  // 줄 위치로 돌아간 채점도 판정은 판정이라 숙련도에 반영한다.
  const events = await recordAndLearn(
    db,
    userId,
    language,
    problem,
    {
      result: summarizeMarks(result.marks, issues.length),
      keyResults: issueResults(result.marks, issues.length),
      detail: {
        mode: result.mode,
        fallback: result.fallback ?? null,
        marks: marks.map((m, i) => ({ ...m, verdict: result.marks[i]!.verdict, issue: result.marks[i]!.issue ?? null })),
      },
    },
    now(),
  )
  result.learned = learnedFrom(events, content, locale)
  return result
}

const RANK = { correct: 2, partial: 1, wrong: 0, neutral: -1 } as const

// issue마다 가장 좋은 판정(correct > partial, 같으면 먼저 표시한 것)이 그 issue를 잡는다.
// 같은 issue의 다른 표시는 맞았으면 neutral(이미 잡음), 틀렸으면 wrong. 키 밖 표시는 AI 판정(neutral | wrong) 그대로.
function mergeVerdicts(judged: AiMark[], verdicts: AiMarkVerdict[]): ReviewGradeResult['marks'] {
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
    if (m.target === null || v.verdict === 'wrong') return { verdict: v.verdict, feedback: v.feedback }
    if (owner.get(m.target) === m.id) return { verdict: v.verdict, issue: m.target, feedback: v.feedback }
    return { verdict: 'neutral', issue: m.target, feedback: v.feedback }
  })
}
