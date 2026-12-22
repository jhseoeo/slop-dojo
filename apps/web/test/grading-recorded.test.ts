// 저장한 실제 Haiku 응답(fixtures/grading-recorded.json)을 사이트의 채점 흐름에 다시 넣는다. 모델은 부르지 않는다.
// round 1은 지시문을 고치기 전, 2는 고치는 중, 3과 4가 지금 지시문이다. 지시문을 바꾸면 이 응답은 옛것이 되니 grading.live.test.ts로 다시 받는다.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { validateBriefVerdicts, type BriefConditionVerdict } from '@/brief/ai'
import { withoutAnswer } from '@/grading/common'
import { validateAiVerdicts, type AiMarkVerdict } from '@/review/ai'
import { caseRunner, gradingCases, wanted } from './helpers/grading-cases.ts'

type Run = { round: number; name: string; output: (AiMarkVerdict | BriefConditionVerdict)[] }
const { runs } = JSON.parse(readFileSync('test/fixtures/grading-recorded.json', 'utf8')) as { runs: Run[] }

// 지금 지시문이 맞는 답을 "거의"로 깎는 것으로 알려진 사례. 고치면 여기서 뺀다.
const KNOWN_MISSES = ['새 답: 설정 합치기 #1', '새 답: 할인 쿠폰 #1', '새 답: 조건 쓰기 #0']

test('recorded Haiku answers still parse, and the current prompt agrees with the expected verdicts', async () => {
  const run = await caseRunner()
  const misses: string[] = []
  for (const r of runs) {
    const c = gradingCases.find((x) => x.name === r.name)!
    const out = await run(c, {
      review: async (req) => validateAiVerdicts(req, r.output as AiMarkVerdict[]),
      brief: async (req) => validateBriefVerdicts(req, r.output as BriefConditionVerdict[]),
    })
    expect(out.fallback, r.name).toBeNull()
    if (r.round >= 3) wanted(c).forEach((w, k) => out.got[k]!.verdict !== w && misses.push(`${r.name} #${k}`))
  }
  expect(misses.sort()).toEqual([...KNOWN_MISSES].sort())
})

// 모두 실제 Haiku가 쓴 피드백이다.
test.each([
  ['단계마다 잔액이 똑같이 나와. 고쳐 줘', '왜 같은 값이 나오는지, 즉 slice가 같은 배열을 공유하는 원인이 빠져 있어요.'],
  ['화면에 할인 전 가격이 나와. 고쳐 줘', '장바구니에 든 상품을 하나씩 따라가며 item이 어떤 값을 가리키는지 확인해 보세요.'],
  ['코드가 너무 길어. 줄여 줘', '목록에 값이 있는지 확인하는 표준 방법이 있다는 점을 짚어야 해요.'],
])('feedback that tells the answer is dropped: %s', (learner, feedback) => {
  expect(withoutAnswer(feedback, learner, [])).toBe('')
})

test('feedback in the learner’s own terms is kept', () => {
  const ok = '단계마다 잔액이 같게 나온다는 증상은 잘 짚었어요. 다만 왜 같은 값이 나오는지와 무엇을 바꿔야 하는지가 아직 없어요.'
  expect(withoutAnswer(ok, '단계마다 잔액이 똑같이 나와. 고쳐 줘', ['`history`에 넣을 때마다 `slices.Clone(balances)`로 복사해서 넣어 줘.'])).toBe(ok)
  // 학습자가 먼저 꺼낸 말은 답을 알려 준 것이 아니다.
  expect(withoutAnswer('정렬을 빼도 결과는 같아요.', '정렬을 빼 줘', [])).not.toBe('')
  // 정답 키의 백틱 안 코드
  expect(withoutAnswer('You could try errors.As here.', 'the wait is wrong', ['Use `errors.As`.'])).toBe('')
})
