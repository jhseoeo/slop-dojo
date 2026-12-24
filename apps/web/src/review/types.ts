// 리뷰 채점의 한도와 결과 타입. 클라이언트(ReviewStep)도 쓰므로 zod 같은 서버 의존성을 두지 않는다.
import type { SourceFile } from '@prolang/runner'
import type { LessonCard } from '../learn/lessonCard.ts'
import type { LearnedEvent } from '../mastery/learned.ts'

export const MAX_MARKS = 10
export const MAX_REASON = 200

export type ReviewMark = { file: string; line: number; reason: string }
export type Verdict = 'correct' | 'partial' | 'wrong' | 'neutral'
// mode: ai면 AI 판정, lines면 줄 위치만, code면 AI를 부르지 않고 정해진 답("고칠 것 없음"을 냈거나 고칠 것 없는 코드).
// fallback: lines로 돌아간 이유 (limit = 하루 한도, error = AI 실패).
// neutral: issue가 있으면 이미 잡은 issue를 또 표시한 것, 없으면 정답 키 밖의 타당한 지적(설계 3.7).
// wrong: issue가 있으면 줄은 맞고 지시가 틀린 것, 없으면 줄부터 틀린 것. 다시 쓸 때 안내가 다르다.
// 정답 키(ReviewKey)는 여기 싣지 않는다. 다 잡았거나 "답 보기"를 눌렀을 때 revealReview로 따로 받는다.
export type ReviewGradeResult = {
  mode: 'ai' | 'lines' | 'code'
  fallback?: 'limit' | 'error'
  // marks[i]는 입력 marks[i]의 판정. feedback과 concrete(ai.ts)는 AI 모드만. trace는 틀린 지시의 feedback이 정답을 말해서 모두 가려졌을 때 대신 보여 줄 상황
  marks: { verdict: Verdict; issue?: number; feedback?: string; concrete?: true; trace?: string }[]
  retry: boolean // 첫 답이 이미 있어서 도감과 복습 날짜에 넣지 않은 채점
  settled: boolean // 이 문제의 첫 답이 정해졌다 (이번 답이거나 그 전 답). 채점을 못 했으면 아직 아니다
  // 이번 채점으로 도감이 바뀐 함정 (처음 잡음, 마스터)
  learned: LearnedEvent[]
  clean?: CleanNote[] // 고칠 것 없는 코드였다. 고쳐 쓸 것이 없으니 해설을 바로 준다
  examples?: Example[] // 이번 답이 못 맞힌 곳의 예시. 첫 답이 정해진 뒤에만 준다
}

// 받은 코드가 이 어긋난 곳 때문에 잘못 도는 때. file을 받은 코드와 함께 브라우저에서 돌리면 steps마다 한 줄이 나온다.
// 나와야 하는 값은 싣지 않는다: 무엇이 틀렸는지는 요청과 비교해서 찾는다.
export type Example = { issue: number; steps: string[]; file: SourceFile }

// 고칠 곳처럼 보이지만 이 요청에서는 맞는 줄과 그 이유.
export type CleanNote = { file: string; lines: [number, number]; explanation: string }

// 정답 키. instruction: AI에게 이렇게 보내면 된다는 지시의 예. card: 그 밑구조를 가르친 설명 카드(없으면 뺀다).
export type ReviewKey = { file: string; lines: [number, number]; pitfallId: string; pitfallName: string; explanation: string; instruction: string; card?: LessonCard }[]

// 답을 열었을 때 받는 것. withheld: 정답을 알려 줘서 그때까지 숨긴 피드백. 어느 답에 쓴 것인지는 줄과 지시로 찾는다(rewrite.ts withOpened).
export type OpenedReview = { key: ReviewKey; withheld: (ReviewMark & { feedback: string })[] }

export type ReviewSummary = 'correct' | 'partial' | 'wrong'

// 모든 issue를 correct로 잡고 wrong이 없으면 correct, 하나도 못 잡았으면(partial 포함) wrong, 그 밖은 partial.
// 고칠 것 없는 코드(issueCount 0)에서는 표시가 없어야 correct다. 표시한 지적도 그 자체로는 타당할 수 있어 wrong이 아니라 partial이다(콤보를 끊지 않는다).
// 서버(시도 기록)와 클라이언트(콤보)가 같이 쓴다.
export function summarizeMarks(marks: ReviewGradeResult['marks'], issueCount: number): ReviewSummary {
  if (issueCount === 0) return marks.length === 0 ? 'correct' : 'partial'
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
