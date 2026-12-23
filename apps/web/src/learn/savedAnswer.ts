// 시도 기록에서 첫 답을 되살린다. 새로고침한 뒤에도 끝 화면에서 답이 열린 문제로 돌아가 볼 수 있게 한다.
// 정답 키와 숨긴 피드백은 이미 답을 연 문제에만 싣는다. 아직 안 연 문제는 첫 답만 돌려준다.
import { openBriefKey } from '../brief/service.ts'
import type { BriefWork } from '../brief/rewrite.ts'
import type { BriefGradeResult, BriefKey, BriefVerdict } from '../brief/types.ts'
import type { BundledProblem, ContentBundle } from '../content/build.ts'
import type { Locale } from '../i18n/locale.ts'
import { firstRow, solvedKeys, type AttemptRow } from '../progress/results.ts'
import { cleanNotes } from '../review/grade.ts'
import type { WorkMark } from '../review/rewrite.ts'
import { openReviewKey } from '../review/service.ts'
import type { ReviewGradeResult, ReviewKey, Verdict } from '../review/types.ts'

export type SavedReview = { type: 'review'; first: WorkMark[]; result: ReviewGradeResult; key: ReviewKey | null }
export type SavedBrief = { type: 'brief'; first: BriefAnswer; result: BriefGradeResult; key: BriefKey | null }
// picked: 고른 보기. 고른 것을 저장하기 전의 기록이라 모르면 -1.
export type SavedQuiz = { type: 'quiz'; picked: number }
export type SavedAnswer = SavedReview | SavedBrief | SavedQuiz
export type BriefAnswer = { lines: string[]; work: BriefWork[] | null }

export async function savedAnswer(content: ContentBundle, problem: BundledProblem, rows: AttemptRow[], locale: Locale): Promise<SavedAnswer | undefined> {
  const row = firstRow(rows)
  if (!row) return undefined
  const d = row.detail
  const opened = (keyCount: number) => rows.some((r) => r.detail?.revealed) || new Set(rows.flatMap((r) => solvedKeys(r.detail))).size === keyCount
  switch (problem.type) {
    case 'quiz':
      return { type: 'quiz', picked: d?.picked ?? (row.result === 'correct' ? problem.quiz.answer : -1) }
    case 'review': {
      const clean = cleanNotes(problem, locale)
      const open = !clean && opened(problem.review.issues.length)
      const mode = d?.mode ?? 'lines'
      const marks = (d?.marks ?? []).map((m) => ({
        file: m.file ?? '',
        line: m.line ?? 0,
        reason: m.reason ?? '',
        graded: { verdict: m.verdict as Verdict, ...(typeof m.issue === 'number' && { issue: m.issue }), feedback: (open && m.withheld) || m.feedback, reason: m.reason ?? '', ai: mode === 'ai' },
      }))
      const result: ReviewGradeResult = { mode, marks: marks.map((m) => m.graded), retry: false, settled: true, learned: [], ...(clean && { clean }) }
      return { type: 'review', first: marks, result, key: open ? await openReviewKey(content, problem, locale) : null }
    }
    case 'brief': {
      const lines = d?.lines ?? []
      const open = opened(problem.brief.conditions.length)
      const work =
        d?.conditions?.map((c) => {
          const box = typeof c.line === 'number' ? c.line - 1 : null
          return { verdict: c.verdict as BriefVerdict, box, said: box === null ? '' : (lines[box] ?? ''), sent: lines, feedback: (open && c.withheld) || (c.feedback ?? '') }
        }) ?? null
      const conditions = work?.map((w) => ({ verdict: w.verdict, line: w.box === null ? null : w.box + 1, feedback: w.feedback })) ?? null
      const result: BriefGradeResult = { conditions, fallback: null, retry: false, settled: true, learned: [] }
      return { type: 'brief', first: { lines, work }, result, key: open ? await openBriefKey(content, problem, locale) : null }
    }
    default:
      return undefined
  }
}

// 답이 열렸는지, 열렸으면 다룬 밑구조의 이름.
export function openedNames(saved: SavedAnswer | undefined): string[] | null {
  if (saved?.type === 'review') return saved.key?.map((k) => k.pitfallName) ?? (saved.result.clean ? [] : null)
  if (saved?.type === 'brief') return saved.key?.map((k) => k.name) ?? null
  return null
}
