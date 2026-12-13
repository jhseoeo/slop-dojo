// 리뷰 답 채점 (설계 3.7). 이 계획은 줄 위치로만 채점한다.
// 웹 앱 2의 AI 채점이 범위 밖 표시를 다시 판정하고, AI가 실패하면 이 채점으로 돌아온다.
import { z } from 'zod'
import type { ContentBundle } from '../content/build.ts'
import type { Issue } from '../content/schema.ts'
import { pickText } from '../content/text.ts'
import type { Locale } from '../i18n/locale.ts'

import { MAX_MARKS, MAX_REASON, type ReviewGradeResult, type ReviewMark } from './types.ts'

export { MAX_MARKS, MAX_REASON, type ReviewGradeResult, type ReviewMark, type Verdict } from './types.ts'

// issue마다 처음 맞힌 표시만 correct, 같은 issue를 또 맞힌 표시는 neutral, 어디에도 안 맞으면 wrong.
export function gradeByLines(issues: Issue[], marks: ReviewMark[]): ReviewGradeResult['marks'] {
  const claimed = new Set<number>()
  return marks.map((m) => {
    const issue = issues.findIndex((i) => i.file === m.file && i.lines[0] <= m.line && m.line <= i.lines[1])
    if (issue < 0) return { verdict: 'wrong' }
    if (claimed.has(issue)) return { verdict: 'neutral', issue }
    claimed.add(issue)
    return { verdict: 'correct', issue }
  })
}

const InputSchema = z.strictObject({
  problemId: z.string(),
  marks: z
    .array(
      z.strictObject({
        file: z.string(),
        line: z.number().int().min(1),
        reason: z.string().trim().min(1).max(MAX_REASON),
      }),
    )
    .min(1)
    .max(MAX_MARKS),
})

function badInput(): Error {
  return new Error('E_BAD_INPUT')
}

// 서버 액션의 몸통. 검증에 실패하면 E_BAD_INPUT을 throw하고 정답 키는 내주지 않는다.
export function gradeReviewInput(content: ContentBundle, input: unknown, locale: Locale): ReviewGradeResult {
  const parsed = InputSchema.safeParse(input)
  if (!parsed.success) throw badInput()
  const { problemId, marks } = parsed.data
  const problem = Object.hasOwn(content.problems, problemId) ? content.problems[problemId] : undefined
  if (!problem || problem.type !== 'review') throw badInput()

  const lineCounts = new Map((problem.files.code ?? []).map((f) => [f.name, lineCount(f.content)]))
  const seen = new Set<string>()
  for (const m of marks) {
    const count = lineCounts.get(m.file)
    const key = `${m.file}:${m.line}`
    if (count === undefined || m.line > count || seen.has(key)) throw badInput()
    seen.add(key)
  }

  const issues = problem.review.issues
  return {
    marks: gradeByLines(issues, marks),
    issues: issues.map((i) => {
      const pitfall = content.pitfalls.find((p) => p.id === i.pitfall)
      return {
        file: i.file,
        lines: i.lines,
        pitfallId: i.pitfall,
        pitfallName: pitfall ? pickText(pitfall.name, locale) : i.pitfall,
        explanation: pickText(i.explanation, locale),
      }
    }),
  }
}

// highlightGo와 같은 규칙: 끝 줄바꿈 뒤에는 줄이 없다.
function lineCount(content: string): number {
  return (content.endsWith('\n') ? content.slice(0, -1) : content).split('\n').length
}
