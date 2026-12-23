// 리뷰 답의 줄 위치 채점 (설계 3.7). 각 표시가 어느 issue를 겨냥했는지 정하고,
// AI 채점(service.ts)이 실패하거나 하루 한도를 넘으면 이 결과를 그대로 쓴다.
import { z } from 'zod'
import type { ContentBundle } from '../content/build.ts'
import type { BundledProblem } from '../content/build.ts'
import type { Issue } from '../content/schema.ts'
import { pickText } from '../content/text.ts'
import type { Locale } from '../i18n/locale.ts'

import { MAX_MARKS, MAX_REASON, type CleanNote, type ReviewGradeResult, type ReviewKey, type ReviewMark } from './types.ts'

export { MAX_MARKS, MAX_REASON, type ReviewGradeResult, type ReviewMark, type Verdict } from './types.ts'

// 이 issue를 두고 한 표시로 볼 줄: 정답 줄과, 정답 줄 밖이지만 맞는 지시를 적을 만한 줄(alsoLines).
const covers = (i: Issue, m: ReviewMark) =>
  (i.file === m.file && i.lines[0] <= m.line && m.line <= i.lines[1]) || (i.alsoLines ?? []).some((a) => (a.file ?? i.file) === m.file && a.line === m.line)

// 표시와 issue를 이분 매칭해 맞힌 issue 수가 가장 많게 짝짓는다 (줄 범위가 겹쳐도 표시 순서와 상관없이).
// 짝지은 표시는 correct, 짝은 없지만 어떤 issue를 두고 한 표시면 neutral(이미 잡은 문제), 어디에도 안 맞으면 wrong.
export function gradeByLines(issues: Issue[], marks: ReviewMark[]): ReviewGradeResult['marks'] {
  const hits = marks.map((m) => issues.flatMap((i, k) => (covers(i, m) ? [k] : [])))
  const owner = new Map<number, number>() // issue → 표시
  const augment = (mi: number, seen: Set<number>): boolean => {
    for (const k of hits[mi]!) {
      if (seen.has(k)) continue
      seen.add(k)
      const cur = owner.get(k)
      if (cur === undefined || augment(cur, seen)) {
        owner.set(k, mi)
        return true
      }
    }
    return false
  }
  marks.forEach((_, mi) => augment(mi, new Set()))
  const matched = new Map([...owner].map(([k, mi]) => [mi, k]))
  return marks.map((_, mi) => {
    const issue = matched.get(mi)
    if (issue !== undefined) return { verdict: 'correct', issue }
    const first = hits[mi]![0]
    return first === undefined ? { verdict: 'wrong' } : { verdict: 'neutral', issue: first }
  })
}

// nothing: "고칠 것 없음". 표시가 없는 답은 이것뿐이다.
const InputSchema = z
  .strictObject({
    problemId: z.string(),
    nothing: z.literal(true).optional(),
    marks: z
      .array(
        z.strictObject({
          file: z.string(),
          line: z.number().int().min(1),
          reason: z.string().trim().min(1).max(MAX_REASON),
        }),
      )
      .max(MAX_MARKS),
  })
  .refine((i) => (i.marks.length === 0) === (i.nothing === true))

function badInput(): Error {
  return new Error('E_BAD_INPUT')
}

export type PreparedReview = {
  problem: Extract<BundledProblem, { type: 'review' }>
  marks: ReviewMark[]
  lineMarks: ReviewGradeResult['marks']
}

export function findReview(content: ContentBundle, problemId: unknown): PreparedReview['problem'] {
  const problem = typeof problemId === 'string' && Object.hasOwn(content.problems, problemId) ? content.problems[problemId] : undefined
  if (!problem || problem.type !== 'review') throw badInput()
  return problem
}

export function reviewKey(content: ContentBundle, problem: PreparedReview['problem'], locale: Locale): ReviewKey {
  return problem.review.issues.map((i) => {
    const pitfall = content.pitfalls.find((p) => p.id === i.pitfall)
    return {
      file: i.file,
      lines: i.lines,
      pitfallId: i.pitfall,
      pitfallName: pitfall ? pickText(pitfall.name, locale) : i.pitfall,
      explanation: pickText(i.explanation, locale),
      instruction: pickText(i.instruction, locale),
    }
  })
}

// 고칠 것 없는 코드의 해설. 고칠 것이 있는 문제면 undefined.
export function cleanNotes(problem: PreparedReview['problem'], locale: Locale): CleanNote[] | undefined {
  return problem.review.clean?.map((n) => ({ file: n.file, lines: n.lines, explanation: pickText(n.explanation, locale) }))
}

// 입력 검증 + 줄 위치 채점. 검증에 실패하면 E_BAD_INPUT을 throw한다.
export function prepareReview(content: ContentBundle, input: unknown): PreparedReview {
  const parsed = InputSchema.safeParse(input)
  if (!parsed.success) throw badInput()
  const { problemId, marks } = parsed.data
  const problem = findReview(content, problemId)

  const lineCounts = new Map((problem.files.code ?? []).map((f) => [f.name, lineCount(f.content)]))
  const seen = new Set<string>()
  for (const m of marks) {
    const count = lineCounts.get(m.file)
    const key = `${m.file}:${m.line}`
    if (count === undefined || m.line > count || seen.has(key)) throw badInput()
    seen.add(key)
  }

  return { problem, marks, lineMarks: gradeByLines(problem.review.issues, marks) }
}

// 줄 위치로 돌아간 채점은 이유(지시)를 보지 않았으므로, 줄을 맞혀도 correct가 아니라 partial이다.
export function fallbackMarks(marks: ReviewGradeResult['marks']): ReviewGradeResult['marks'] {
  return marks.map((m) => (m.verdict === 'correct' ? { ...m, verdict: 'partial' } : m))
}

// highlightCode와 같은 규칙: 끝 줄바꿈 뒤에는 줄이 없다.
function lineCount(content: string): number {
  return (content.endsWith('\n') ? content.slice(0, -1) : content).split('\n').length
}
