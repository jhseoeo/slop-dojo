// e2e·테스트용 가짜 채점기. 이유에 넣은 표지로 결과를 정한다.
// [partial] → partial, [wrong] → 키 안이어도 wrong, [good] → (키 밖) neutral, [fail] → 실패, [quiet] → 피드백을 숨김(정답을 말해서 걸러진 경우. 답을 열면 "hidden …"이 나온다), [change]를 더하면 바꿀 것은 적혀 있다고 읽은 것. [echo] 뒤의 글은 피드백에 그대로 되풀이한다. 그 밖에는 키 안이면 correct, 밖이면 wrong.
import type { AiMarkVerdict, ReviewGrader } from './ai.ts'

export const fakeGrader: ReviewGrader = async (req) => {
  if (req.marks.some((m) => m.reason.includes('[fail]'))) throw new Error('fake grader failure')
  return req.marks.map((m): AiMarkVerdict => {
    const has = (tag: string) => m.reason.includes(tag)
    const verdict: AiMarkVerdict['verdict'] = m.target === null ? (has('[good]') ? 'neutral' : 'wrong') : has('[partial]') ? 'partial' : has('[wrong]') ? 'wrong' : 'correct'
    return { id: m.id, verdict, ...(has('[quiet]') ? { feedback: '', withheld: `hidden ${verdict} ${m.line}` } : { feedback: `fake ${verdict}${m.reason.split('[echo]')[1] ?? ''}` }), ...(has('[change]') && { concrete: true }) }
  })
}
