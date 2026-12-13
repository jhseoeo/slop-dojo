// 리뷰 채점의 한도와 결과 타입. 클라이언트(ReviewStep)도 쓰므로 zod 같은 서버 의존성을 두지 않는다.
export const MAX_MARKS = 10
export const MAX_REASON = 200

export type ReviewMark = { file: string; line: number; reason: string }
export type Verdict = 'correct' | 'partial' | 'wrong' | 'neutral' // partial은 웹 앱 2(AI 채점)
export type ReviewGradeResult = {
  marks: { verdict: Verdict; issue?: number; feedback?: string }[] // marks[i]는 입력 marks[i]의 판정
  issues: { file: string; lines: [number, number]; pitfallId: string; pitfallName: string; explanation: string }[]
}
