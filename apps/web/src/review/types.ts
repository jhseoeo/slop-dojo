// 리뷰 채점의 한도와 결과 타입. 클라이언트(ReviewStep)도 쓰므로 zod 같은 서버 의존성을 두지 않는다.
import type { LearnedEvent } from '../mastery/learned.ts'

export const MAX_MARKS = 10
export const MAX_REASON = 200

export type ReviewMark = { file: string; line: number; reason: string }
export type Verdict = 'correct' | 'partial' | 'wrong' | 'neutral'
// mode: ai면 AI 판정, lines면 줄 위치만. fallback: lines로 돌아간 이유 (limit = 하루 한도, error = AI 실패).
// neutral: issue가 있으면 이미 잡은 issue를 또 표시한 것, 없으면 정답 키 밖의 타당한 지적(설계 3.7).
export type ReviewGradeResult = {
  mode: 'ai' | 'lines'
  fallback?: 'limit' | 'error'
  marks: { verdict: Verdict; issue?: number; feedback?: string }[] // marks[i]는 입력 marks[i]의 판정. feedback은 AI 모드만
  // instruction: AI에게 이렇게 보내면 된다는 지시의 예. 정답 키라서 채점 결과에만 싣는다.
  issues: { file: string; lines: [number, number]; pitfallId: string; pitfallName: string; explanation: string; instruction: string }[]
  // 이번 채점으로 도감이 바뀐 함정 (처음 잡음, 마스터)
  learned: LearnedEvent[]
}

export type ReviewSummary = 'correct' | 'partial' | 'wrong'

// 모든 issue를 correct로 잡고 wrong이 없으면 correct, 하나도 못 잡았으면(partial 포함) wrong, 그 밖은 partial.
// 서버(시도 기록)와 클라이언트(콤보)가 같이 쓴다.
export function summarizeMarks(marks: ReviewGradeResult['marks'], issueCount: number): ReviewSummary {
  const caught = new Set(marks.filter((m) => m.verdict === 'correct').map((m) => m.issue))
  const touched = new Set(marks.filter((m) => m.verdict === 'correct' || m.verdict === 'partial').map((m) => m.issue))
  const anyWrong = marks.some((m) => m.verdict === 'wrong')
  if (caught.size === issueCount && !anyWrong) return 'correct'
  if (touched.size === 0) return 'wrong'
  return 'partial'
}

// 표시가 짚은 issue 번호 집합: correct나 partial로 맞춘 표시가 하나라도 있으면 찾은 것이다 (화면의 "놓친 곳" 판정용).
export function foundIssues(marks: ReviewGradeResult['marks']): Set<number> {
  const found = new Set<number>()
  for (const m of marks) if ((m.verdict === 'correct' || m.verdict === 'partial') && m.issue !== undefined) found.add(m.issue)
  return found
}

// issue별 결과: correct 표시가 있으면 correct, partial이면 partial, 없으면 wrong (숙련도용).
export function issueResults(marks: ReviewGradeResult['marks'], issueCount: number): ReviewSummary[] {
  return Array.from({ length: issueCount }, (_, k) => {
    const vs = marks.filter((m) => m.issue === k).map((m) => m.verdict)
    return vs.includes('correct') ? 'correct' : vs.includes('partial') ? 'partial' : 'wrong'
  })
}
