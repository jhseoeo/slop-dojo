// 조건 쓰기 채점의 한도와 결과 타입 (설계 구조·지시 4.2). 클라이언트(BriefStep)도 쓰므로 서버 의존성을 두지 않는다.
import type { GradingFallback } from '../grading/budget.ts'
import type { LearnedEvent } from '../mastery/learned.ts'

export { MAX_REASON } from '../review/types.ts' // 줄 하나의 글자 수 한도 (리뷰 지시와 같다)
export const MAX_LINES = 5

export type BriefVerdict = 'covered' | 'partial' | 'missed'

// 정답 키(조건 글·해설)는 채점 뒤에만 보낸다. conditions[k]는 키의 k번째 조건.
// fallback(하루 한도·AI 실패)이면 채점하지 않았으므로 verdict·line이 null이고 feedback은 빈 글이다.
// line: 그 조건을 다룬 학습자 줄(1부터).
export type BriefGradeResult = {
  conditions: { name: string; text: string; explanation: string; verdict: BriefVerdict | null; line: number | null; feedback: string }[]
  fallback: GradingFallback | null
  learned: LearnedEvent[]
}

export type BriefSummary = 'correct' | 'partial' | 'wrong'

// covered가 하나 이상이고 missed가 없으면 correct, missed가 있으면 wrong, 그 밖은 partial.
// 서버(시도 기록)와 클라이언트(콤보)가 같이 쓴다.
export function summarizeBrief(verdicts: readonly BriefVerdict[]): BriefSummary {
  if (verdicts.includes('missed')) return 'wrong'
  return verdicts.includes('covered') ? 'correct' : 'partial'
}

// 조건별 결과 (숙련도용): covered → correct, partial → partial, missed → wrong.
export const VERDICT_RESULT: Record<BriefVerdict, BriefSummary> = { covered: 'correct', partial: 'partial', missed: 'wrong' }
