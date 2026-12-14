// 리뷰 채점 흐름 (설계 3.7, 5.2): 검증 → 줄 위치로 겨냥한 issue 정하기 → 하루 한도 예약 → AI 판정 → 합치기 → 시도 기록.
// AI가 실패하면 한도를 돌려주고 줄 위치 채점으로 답한다.
import type { ContentBundle } from '../content/build.ts'
import { pickText } from '../content/text.ts'
import type { Db } from '../db/client.ts'
import type { Locale } from '../i18n/locale.ts'
import { recordAttempt, type AttemptResult } from '../progress/repo.ts'
import type { AiMark, ReviewGrader } from './ai.ts'
import { prepareReview } from './grade.ts'
import type { ReviewGradeResult } from './types.ts'
import { refundGrading, reserveGrading, utcDay } from './usage.ts'

export type ReviewDeps = { content: ContentBundle; db: Db; grader: ReviewGrader; limit: number; now: () => Date }

export async function gradeReviewForUser(deps: ReviewDeps, userId: string, input: unknown, locale: Locale): Promise<ReviewGradeResult> {
  const { content, db, grader, limit, now } = deps
  const prep = prepareReview(content, input, locale)
  const { problem, marks, lineMarks, issues } = prep

  // 줄 위치로 issue를 처음 잡은 표시(correct)와 키 밖 표시(wrong)만 AI가 본다. 이미 잡은 issue의 중복 표시는 neutral 그대로.
  const toJudge: AiMark[] = []
  lineMarks.forEach((lm, i) => {
    const m = marks[i]!
    if (lm.verdict === 'correct') toJudge.push({ id: i, ...m, target: lm.issue ?? null })
    else if (lm.verdict === 'wrong') toJudge.push({ id: i, ...m, target: null })
  })

  let result: ReviewGradeResult
  const day = utcDay(now())
  if (!(await reserveGrading(db, userId, day, limit))) {
    result = { mode: 'lines', fallback: 'limit', marks: lineMarks, issues }
  } else {
    try {
      const verdicts = await grader({
        files: problem.files.code ?? [],
        issues: problem.review.issues.map((is, k) => ({
          file: is.file,
          lines: is.lines,
          pitfallName: issues[k]!.pitfallName,
          explanation: pickText(is.explanation, 'en'),
        })),
        marks: toJudge,
        locale,
      })
      const byId = new Map(verdicts.map((v) => [v.id, v]))
      result = {
        mode: 'ai',
        issues,
        marks: lineMarks.map((lm, i) => {
          const v = byId.get(i)
          if (!v) return lm
          const keepIssue = (v.verdict === 'correct' || v.verdict === 'partial') && lm.issue !== undefined
          return keepIssue ? { verdict: v.verdict, issue: lm.issue, feedback: v.feedback } : { verdict: v.verdict, feedback: v.feedback }
        }),
      }
    } catch (e) {
      console.error('AI review grading failed, falling back to line positions', e)
      await refundGrading(db, userId, day)
      result = { mode: 'lines', fallback: 'error', marks: lineMarks, issues }
    }
  }

  await recordAttempt(db, userId, {
    problemId: problem.id,
    type: 'review',
    result: summarize(result, issues.length),
    detail: {
      mode: result.mode,
      fallback: result.fallback ?? null,
      marks: marks.map((m, i) => ({ ...m, verdict: result.marks[i]!.verdict, issue: result.marks[i]!.issue ?? null })),
    },
  })
  return result
}

// 모든 issue를 correct로 잡고 wrong이 없으면 correct, 하나도 못 잡았으면(partial 포함) wrong, 그 밖은 partial.
function summarize(r: ReviewGradeResult, issueCount: number): AttemptResult {
  const caught = new Set(r.marks.filter((m) => m.verdict === 'correct').map((m) => m.issue))
  const touched = new Set(r.marks.filter((m) => m.verdict === 'correct' || m.verdict === 'partial').map((m) => m.issue))
  const anyWrong = r.marks.some((m) => m.verdict === 'wrong')
  if (caught.size === issueCount && !anyWrong) return 'correct'
  if (touched.size === 0) return 'wrong'
  return 'partial'
}
