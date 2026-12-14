// e2e·테스트용 가짜 채점기. 이유에 넣은 표지로 결과를 정한다.
// [partial] → partial, [good] → (키 밖) neutral, [fail] → 실패. 그 밖에는 키 안이면 correct, 밖이면 wrong.
import type { AiMarkVerdict, ReviewGrader } from './ai.ts'

export const fakeGrader: ReviewGrader = async (req) => {
  if (req.marks.some((m) => m.reason.includes('[fail]'))) throw new Error('fake grader failure')
  return req.marks.map((m): AiMarkVerdict => {
    const verdict =
      m.target === null ? (m.reason.includes('[good]') ? 'neutral' : 'wrong') : m.reason.includes('[partial]') ? 'partial' : 'correct'
    return { id: m.id, verdict, feedback: `fake ${verdict}` }
  })
}
