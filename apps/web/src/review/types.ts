// 리뷰 채점의 한도와 결과 타입. 클라이언트(ReviewStep)도 쓰므로 zod 같은 서버 의존성을 두지 않는다.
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
  issues: { file: string; lines: [number, number]; pitfallId: string; pitfallName: string; explanation: string }[]
}
