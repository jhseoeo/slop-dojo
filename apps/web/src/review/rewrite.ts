// 채점받은 표시를 그 자리에서 고쳐 다시 내는 규칙. 화면(ReviewStep)이 쓰는 순수 함수다.
import type { OpenedReview, ReviewGradeResult, ReviewMark, Verdict } from './types.ts'

// graded: 마지막 채점. reason은 그때 낸 지시, ai는 지시까지 채점했는지(줄 위치만 봤으면 false).
export type WorkMark = ReviewMark & { graded?: { verdict: Verdict; issue?: number; feedback?: string; concrete?: true; trace?: string; reason: string; ai: boolean } }

export function solvedIssues(marks: WorkMark[]): Set<number> {
  return new Set(marks.flatMap((m) => (m.graded?.verdict === 'correct' && m.graded.issue !== undefined ? [m.graded.issue] : [])))
}

// 줄은 맞고 지시만 틀림·거의인 표시. 같은 곳을 다른 표시로 이미 잡았으면 고칠 것이 없다.
export function canRewrite(m: WorkMark, solved: Set<number>): boolean {
  const g = m.graded
  return g?.issue !== undefined && (g.verdict === 'partial' || g.verdict === 'wrong') && !solved.has(g.issue)
}

// 다시 낼 표시의 번호: 새 표시, 지시를 고친 표시, 지시를 채점받지 못한 표시. 이미 채점받은 것은 다시 보내지 않는다.
export function marksToSend(marks: WorkMark[]): number[] {
  const solved = solvedIssues(marks)
  return marks.flatMap((m, i) =>
    !m.graded || (canRewrite(m, solved) && (!m.graded.ai || m.reason.trim() !== m.graded.reason)) ? [i] : [],
  )
}

// 채점 결과를 보낸 표시에 붙인다. 앞에서 이미 잡은 곳을 또 짚었으면 neutral(이미 잡은 곳)이다.
export function applyGrades(marks: WorkMark[], sent: number[], r: Pick<ReviewGradeResult, 'mode' | 'marks'>): WorkMark[] {
  const solved = solvedIssues(marks)
  return marks.map((m, i) => {
    const g = r.marks[sent.indexOf(i)]
    if (!g) return m
    const again = g.issue !== undefined && solved.has(g.issue) && g.verdict !== 'wrong'
    return { ...m, graded: { ...g, verdict: again ? 'neutral' : g.verdict, reason: m.reason.trim(), ai: r.mode === 'ai' } }
  })
}

// 답을 연 뒤: 정답을 알려 줘서 숨겼던 피드백을 그 답에 붙인다. 같은 답을 두 번 냈으면 나중 채점의 글이다.
export function withOpened(marks: WorkMark[], withheld: OpenedReview['withheld']): WorkMark[] {
  return marks.map((m) => {
    const g = m.graded
    const w = g && withheld.filter((x) => x.file === m.file && x.line === m.line && x.reason === g.reason).at(-1)
    return w ? { ...m, graded: { ...g, feedback: w.feedback } } : m
  })
}
