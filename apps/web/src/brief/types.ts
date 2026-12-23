// 조건 쓰기 채점의 한도와 결과 타입 (설계 구조·지시 4.2). 클라이언트(BriefStep)도 쓰므로 서버 의존성을 두지 않는다.
import type { GradingFallback } from '../grading/budget.ts'
import type { LessonCard } from '../learn/lessonCard.ts'
import type { LearnedEvent } from '../mastery/learned.ts'

export { MAX_REASON } from '../review/types.ts' // 줄 하나의 글자 수 한도 (리뷰 지시와 같다)
export const MAX_LINES = 5

export type BriefVerdict = 'covered' | 'partial' | 'missed'

// line: 그 조건을 다룬 학습자 줄(1부터), missed면 null.
export type BriefMark = { verdict: BriefVerdict; line: number | null; feedback: string }

// conditions[k]는 키의 k번째 조건. 조건 글과 해설(BriefKey)은 싣지 않는다: 다 적었거나 "답 보기"를 눌렀을 때 revealBrief로 받는다.
// 놓친 조건의 feedback은 무엇을 놓쳤는지 알려 주므로 빈 글로 보낸다.
// fallback(하루 한도·AI 실패)이면 채점하지 않았으므로 conditions가 null이다.
export type BriefGradeResult = {
  conditions: BriefMark[] | null
  fallback: GradingFallback | null
  retry: boolean // 첫 답이 이미 있어서 도감과 복습 날짜에 넣지 않은 채점
  settled: boolean // 이 문제의 첫 답이 정해졌다 (이번 답이거나 그 전 답). 채점을 못 했으면 아직 아니다
  learned: LearnedEvent[]
}

// 정답 키: 꼭 적어야 할 조건. card: 그 밑구조를 가르친 설명 카드(없으면 뺀다).
export type BriefKey = { name: string; text: string; explanation: string; card?: LessonCard }[]

// 답을 열었을 때 받는 것. withheld: 정답을 알려 줘서 그때까지 숨긴 피드백. 어느 답에 쓴 것인지는 낸 줄로 찾는다(rewrite.ts withOpened).
export type OpenedBrief = { key: BriefKey; withheld: { condition: number; lines: string[]; feedback: string }[] }

export type BriefSummary = 'correct' | 'partial' | 'wrong'

// covered가 하나 이상이고 missed가 없으면 correct, missed가 있으면 wrong, 그 밖은 partial.
// 서버(시도 기록)와 클라이언트(콤보)가 같이 쓴다.
export function summarizeBrief(verdicts: readonly BriefVerdict[]): BriefSummary {
  if (verdicts.includes('missed')) return 'wrong'
  return verdicts.includes('covered') ? 'correct' : 'partial'
}

// 조건별 결과 (숙련도용): covered → correct, partial → partial, missed → wrong.
export const VERDICT_RESULT: Record<BriefVerdict, BriefSummary> = { covered: 'correct', partial: 'partial', missed: 'wrong' }
