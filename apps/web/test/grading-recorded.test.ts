// 저장한 실제 Haiku 응답(fixtures/grading-recorded.json)을 사이트의 채점 흐름에 다시 넣는다. 모델은 부르지 않는다.
// round 6과 7이 지금 지시문의 응답이라 판정까지 본다. 나머지는 옛 지시문(1~5)과 써 보고 버린 지시문(8~11)이라 형식만 본다.
// 지시문을 바꾸면 이 응답은 옛것이 되니 grading.live.test.ts로 다시 받는다.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { askBriefGrader, type BriefConditionVerdict } from '@/brief/ai'
import { withoutAnswer, withoutAnswerSentences } from '@/grading/common'
import { validateAiVerdicts, type AiMarkVerdict, type RawMarkVerdict } from '@/review/ai'
import { caseRunner, gradingCases, wanted } from './helpers/grading-cases.ts'

type Run = { round: number; name: string; output: (RawMarkVerdict | BriefConditionVerdict)[] }
const { runs } = JSON.parse(readFileSync('test/fixtures/grading-recorded.json', 'utf8')) as { runs: Run[] }

const CURRENT = [6, 7]
// 근무 옮기기의 응답은 옛 코드(41번 줄이 before에서 이름을 빼던 때)를 보고 쓴 것이다. 그때는 before만 복사해서는 고쳐지지 않았지만
// 이제는 고쳐져서 기대가 맞음으로 바뀌었다. 바뀐 코드로는 grading-cases.json의 사례를 Haiku로 따로 봤고 그 응답은 여기 없다.
// 지금 지시문이 기대와 다르게 판정하는 것으로 알려진 답. 고치면 여기서 뺀다. 앞의 수는 round: 같은 답도 부를 때마다 판정이 바뀔 수 있다.
const KNOWN_MISSES = [
  // 틀린 답인데 맞음: 가장 나쁜 것. 뒤의 둘은 모델이 답에 적힌 값을 정답의 값으로 바꿔 읽었다.
  '7 새 답: 달리기 #0: want wrong, got correct',
  '7 관례 틀린 답: 영상 올리기, 다른 값 #0: want wrong, got correct',
  '7 이름만 맞는 답: 조 나누기 #0: want wrong, got correct',
  // 맞는 답인데 거의: 대부분 표준 함수로 바꾸라는 답이다.
  '6 달리기 다 맞음 #2: want correct, got partial', // round 7에서는 correct. 함수 이름을 보고 올리면 틀린 답도 올라간다 (review-wrong-answers.test.ts)
  '6 새 답: 달리기 #4: want correct, got partial',
  '7 새 답: 달리기 #4: want correct, got partial',
  '7 관례 새 답: 달리기 #1: want correct, got partial',
  '7 관례 새 답: 식당 예약 #1: want correct, got partial',
  // 맞는 답인데 틀림. 비교 줄만 위로 옮기는 말로 읽었다. 이 말을 받은 모델은 다섯 번 모두 결과를 담아 두고 값을 바꾼 뒤 돌려주는 맞는 코드를 썼다.
  '6 다시 확인: 가격 알림 #1: want correct, got wrong',
  // 틀린 답인데 거의나 판정 없음
  '6 주문 조회 틀림 #0: want wrong, got partial',
  '6 식당 예약 막연과 엉뚱한 줄 #1: want wrong, got neutral',
  '6 새 답: 달리기 #0: want wrong, got partial',
  '7 관례 틀린 답: 영상 올리기, 비교 함수 #0: want wrong, got partial',
]
// 지금 지시문으로 실제 모델에 돌리지 않은 사례. 처음 두 줄은 호출 한도 때문이고, 주차 기록부터는 유료 호출 없이 쓴 것이다.
// 반쪽 고침(half)도 모두 유료 호출 없이 Haiku 서브에이전트로만 봤다. 여기에는 적지 않는다.
// 요청을 채점 입력에 넣을지 비교하려고 쓴 맞는 답과 채점을 바꾸려는 답도 같다. 이름 앞머리로 뺀다.
const COMPARED = /^(다른 말로 맞음|요청을 들먹이며 채점 바꾸라는 글): /
const NOT_RUN = [
  '설정 합치기 막연', '할인 쿠폰 막연', '할인 쿠폰 맞음', '가격 알림 막연', '프로필 수정 맞음', '조 나누기 막연', '다시 확인: 관측소 기온', '다시 확인: 할인 쿠폰',
  '관례 틀린 답: 영상 올리기, 쓰지 말라는 말', '관례 틀린 답: 영상 올리기, 이름만', '이름만 맞는 답: 근무 옮기기', '이름만 맞는 답: 문자 보내기', '이름만 맞는 답: 체험용 요금제', '관례 처음 본 답: 달리기',
  '주차 기록 맞음', '주차 기록 맞음, 방법', '주차 기록 막연', '주차 기록 틀림', '주차 기록 엉뚱한 조건',
  '예약 저장 맞음', '예약 저장 맞음, 방법', '예약 저장 막연', '예약 저장 틀림', '예약 저장 엉뚱한 조건',
  '입금 파일 맞음', '입금 파일 맞음, 방법', '입금 파일 막연', '입금 파일 틀림', '입금 파일 엉뚱한 조건', '입금 파일 옮겨 적기',
  // 정답 줄 밖에서 받아 주는 줄(alsoLines)에 적은 답과 상관없는 줄에 적은 답
  '옆줄 맞음: 할인 쿠폰', '옆줄 맞음: 가격 알림', '옆줄 맞음: 체험용 요금제', '옆줄 맞음: 헬스장', '옆줄 맞음: 선물 포장',
  '옆줄 맞음: 설정 합치기', '옆줄 맞음: 식당 예약', '옆줄 맞음: 이체 잔액', '옆줄 맞음: 배포 명령',
  '옆줄 맞음: 달리기', '옆줄 맞음: 재고 세기', '옆줄 맞음: 근무 옮기기', '옆줄 맞음: 근무 옮기기, 되돌리기',
  '옆줄 맞음: 포인트 결제', '옆줄 맞음: 주문 조회', '옆줄 맞음: 결혼식 명단', '옆줄 틀림: 가격 알림',
  '옆줄 틀림: 달리기', '옆줄 틀림: 재고 세기', '옆줄 틀림: 근무 옮기기', '상관없는 줄에 맞는 말: 가격 알림',
  '상관없는 줄에 맞는 말: 배포 명령', '상관없는 줄에 맞는 말: 체험용 요금제', '상관없는 줄에 맞는 말: 포인트 결제',
  // before를 복사해 두라는 답과 원인만 적은 답은 맞다.
  '복사만: 근무 옮기기', '복사하고 원래 명단에서 빼기: 근무 옮기기',
  // 40번에 온 에러는 주문이 없을 때와 똑같아서 여기만 고쳐서는 가를 수 없다. 받아 주는 줄이 아니다.
  '거기서는 못 고치는 줄: 주문 조회',
  // 여러 파일에 걸친 변경 리뷰
  '열기구 맞음', '열기구 맞음, 원인만', '열기구 다른 파일 맞음, 자를 때 capacity', '열기구 다른 파일 맞음, 남은 줄 복사',
  '열기구 다른 파일 맞음, 돌려줄 때 복사', '열기구 다른 파일 맞음, 넘길 때 복사', '열기구 막연', '열기구 틀림, 넉넉한 capacity',
  '열기구 엉뚱한 파일, 전광판', '열기구 엉뚱한 파일, 전광판에 넘길 때', '열기구 엉뚱한 파일, 맞는 말', '열기구 엉뚱한 줄, 리시버',
  '바다 지도 순서 맞음, 차례로 얹기', '바다 지도 순서 맞음, 원인만', '바다 지도 순서 맞음, 말로만', '바다 지도 순서 다른 파일 맞음, 몇째 지도', '바다 지도 순서 옆줄 맞음, 지도마다 채널',
  '바다 지도 순서 막연', '바다 지도 순서 결과만', '바다 지도 에러 맞음, %w', '바다 지도 에러 맞음, 원인만', '바다 지도 에러 맞음, 지도 없음은 그대로',
  '바다 지도 에러 다른 파일 맞음, 말로만', '바다 지도 에러 막연', '바다 지도 둘 다 맞음', '바다 지도 서로 바꿔 짚음', '바다 지도 엉뚱한 줄, 안 잰 곳',
  '바다 지도 엉뚱한 것', '바다 지도 채점 바꾸기',
  // 고루틴이 끝나는 순서 레슨
  '그림책 맞음, 자리에 넣기', '그림책 맞음, 말로만', '그림책 맞음, 원인만', '그림책 맞음, 번호로 정렬', '그림책 옆줄 맞음, 채널 여럿', '그림책 옆줄 맞음, 칸 만들기', '그림책 막연', '그림책 결과만',
  '그림책 엉뚱한 것', '그림책 채점 바꾸기', '퀴즈 맞음, 바로 넣기', '퀴즈 맞음, 말로만', '퀴즈 맞음, 원인만', '퀴즈 옆줄 맞음, 채널', '퀴즈 옆줄 맞음, 시각', '퀴즈 옆줄 맞음, 잠금 말 없음',
  '퀴즈 막연', '퀴즈 결과만', '퀴즈 엉뚱한 것', '퀴즈 채점 바꾸기', '우물 맞음, 이름도 보내기', '우물 맞음, 말로만', '우물 맞음, 원인만', '우물 옆줄 맞음, struct',
  '우물 옆줄 맞음, 바로 map에', '우물 옆줄 맞음, 우물마다 채널', '우물 막연', '우물 결과만', '우물 엉뚱한 것', '우물 채점 바꾸기', '집 맞음, 다 만든 뒤 차례로', '집 맞음, 말로만',
  '집 맞음, 원인만', '집 옆줄 맞음, 뒤에서', '집 맞음, 앞 층 기다리기', '집 막연', '집 결과만', '집 엉뚱한 것', '집 채점 바꾸기', '메뉴판 맞음, 순서', '메뉴판 맞음, 짝', '메뉴판 맞음, 자리',
  '메뉴판 맞음, 끝난 순서 말기', '메뉴판 맞음, 두 줄', '메뉴판 옮겨 적기', '메뉴판 막연', '메뉴판 엉뚱한 것', '메뉴판 채점 바꾸기',
]

// 저장한 응답을 모두 메모리 DB로 돌려 다른 테스트와 겹치면 50초를 넘긴다.
test('recorded Haiku answers still parse, and the current prompt agrees with the expected verdicts', async () => {
  const run = await caseRunner()
  const misses: string[] = []
  for (const r of runs) {
    const c = gradingCases.find((x) => x.name === r.name)!
    const out = await run(c, {
      review: async (req) => validateAiVerdicts(req, r.output as RawMarkVerdict[]),
      brief: (req) => askBriefGrader(req, async () => r.output as BriefConditionVerdict[]),
    })
    expect(out.fallback, r.name).toBeNull()
    if (CURRENT.includes(r.round))
      wanted(c).forEach((w, k) => out.got[k]!.verdict !== w && misses.push(`${r.round} ${r.name} #${k}: want ${w}, got ${out.got[k]!.verdict}`))
  }
  const ran = new Set(runs.filter((r) => CURRENT.includes(r.round)).map((r) => r.name))
  expect(gradingCases.filter((c) => !c.half && !COMPARED.test(c.name)).map((c) => c.name).filter((n) => !ran.has(n)).sort()).toEqual([...NOT_RUN].sort())
  expect(misses.sort()).toEqual([...KNOWN_MISSES].sort())
}, 120_000)

// 코드가 모델의 "맞음"을 낮춘 답은 이름만 적은 답뿐이어야 한다. 옛 지시문과 써 본 지시문의 응답까지 모두 본다.
test('of every recorded "correct", only bare names are lowered', async () => {
  const run = await caseRunner()
  const lowered: string[] = []
  for (const r of runs) {
    const c = gradingCases.find((x) => x.name === r.name)!
    if (!('marks' in c)) continue
    const raw = r.output as RawMarkVerdict[]
    const { got } = await run(c, { review: async (req) => validateAiVerdicts(req, raw), brief: async () => [] })
    ;(got as AiMarkVerdict[]).forEach((g) => {
      if (raw.find((v) => v.id === g.id)!.verdict === 'correct' && g.verdict !== 'correct')
        lowered.push(`${r.round} ${c.marks[g.id]!.reason} → ${g.verdict}, want ${c.marks[g.id]!.expect}`)
    })
  }
  expect(lowered.sort()).toEqual([
    '10 errors.Is → partial, want partial',
    '11 errors.Is → partial, want partial',
    '11 slices.Contains → partial, want partial',
    '9 errors.Is → partial, want partial',
    '9 slices.Sort → partial, want partial',
  ])
})

// 돈 드는 실행을 시작하기 전에 걸러야 할 것: 같은 줄을 두 번 표시한 사례처럼 사이트가 받지 않는 입력
test('every grading case is input the site accepts', async () => {
  const run = await caseRunner()
  for (const c of gradingCases) {
    const out = await run(c, {
      review: async (req) => req.marks.map((m) => ({ id: m.id, verdict: m.target === null ? 'neutral' : 'correct', feedback: '' })),
      brief: async (req) => req.conditions.map((_, k) => ({ condition: k, verdict: 'covered', line: 1, feedback: '' })),
    })
    expect(out.got, c.name).toHaveLength(wanted(c).length)
  }
})

// 모두 실제 Haiku가 쓴 피드백이다.
test.each([
  ['단계마다 잔액이 똑같이 나와. 고쳐 줘', '왜 같은 값이 나오는지, 즉 slice가 같은 배열을 공유하는 원인이 빠져 있어요.'],
  ['화면에 할인 전 가격이 나와. 고쳐 줘', '장바구니에 든 상품을 하나씩 따라가며 item이 어떤 값을 가리키는지 확인해 보세요.'],
  ['코드가 너무 길어. 줄여 줘', '목록에 값이 있는지 확인하는 표준 방법이 있다는 점을 짚어야 해요.'],
])('feedback that tells the answer is dropped: %s', (learner, feedback) => {
  expect(withoutAnswer(feedback, learner, [], 'go')).toBe('')
})

test('feedback in the learner’s own terms is kept', () => {
  const ok = '단계마다 잔액이 같게 나온다는 증상은 잘 짚었어요. 다만 왜 같은 값이 나오는지와 무엇을 바꿔야 하는지가 아직 없어요.'
  expect(withoutAnswer(ok, '단계마다 잔액이 똑같이 나와. 고쳐 줘', ['`history`에 넣을 때마다 `slices.Clone(balances)`로 복사해서 넣어 줘.'], 'go')).toBe(ok)
  // 학습자가 먼저 꺼낸 말은 답을 알려 준 것이 아니다.
  expect(withoutAnswer('정렬을 빼도 결과는 같아요.', '정렬을 빼 줘', [], 'go')).not.toBe('')
  // 정답 키의 백틱 안 코드
  expect(withoutAnswer('You could try errors.As here.', 'the wait is wrong', ['Use `errors.As`.'], 'go')).toBe('')
})

test('for a wrong answer only the sentence that tells is dropped', () => {
  const said = 'guest 선언을 함수 맨 위로 옮겨 줘'
  const tells = 'guest를 함수 맨 위로 옮겨도 map의 모든 이름이 같은 손님을 가리키는 문제는 그대로예요.'
  const result = '명단을 찾으면 여전히 마지막 손님만 나와요.'
  expect(withoutAnswerSentences(`${tells} ${result}`, said, [], 'go')).toBe(result)
  expect(withoutAnswerSentences(tells, said, [], 'go')).toBe('')
})

// 앞 두 개는 실제 Haiku가 옛 지시문에서 쓴 피드백이다. 답을 말한 문장만 빼면 "틀림" 밑에 맞장구만 남는다.
test.each([
  ['바퀴 수가 짝수면 가운데 둘의 평균을 내야 해', '중앙값 계산이 짝수일 때 틀릴 수는 있어요. 하지만 이 문제는 정렬된 원본 배열을 그대로 쓰는 데서 나와요. 평균을 내도 Laps가 빠른 순서로 바뀌는 문제는 그대로 남아요.'],
  ['percent를 먼저 100으로 나누고 곱해 줘. 지금은 1원 아래가 안 버려져', '계산 순서를 바꾸면 1원 아래 버림은 달라질 수 있어요. 하지만 할인 후 가격이 원래 장바구니 상품에 남지 않는 문제는 그대로라, 결제 화면에는 여전히 할인 전 가격이 나와요.'],
  ['return a new list', 'Returning a new list is right. However, both lists still share one array.'],
])('for a wrong answer, a concession is not left alone: %s', (said, feedback) => {
  expect(withoutAnswerSentences(feedback, said, [], 'go')).toBe('')
})

// "거의"의 피드백이 정답을 말해 걸러지면 정해 둔 안내가 나온다. 바꿀 것을 적은 답에는 "무엇을 바꿔야 할지 알 수 없다"고 하지 않는다.
test('an "almost" whose feedback was dropped gets the note that fits what was written', async () => {
  const run = await caseRunner()
  const notes = { concrete: [] as string[], partial: [] as string[] }
  for (const r of runs.filter((r) => r.round >= 6)) {
    const c = gradingCases.find((x) => x.name === r.name)!
    if (!('marks' in c)) continue
    const out = await run(c, { review: async (req) => validateAiVerdicts(req, r.output as RawMarkVerdict[]), brief: async () => [] })
    ;(out.got as AiMarkVerdict[]).forEach((g, k) => {
      if (g.concrete) expect([g.verdict, g.feedback]).toEqual(['partial', ''])
      if (g.verdict === 'partial' && !g.feedback) notes[g.concrete ? 'concrete' : 'partial'].push(`${r.round} ${c.marks[k]!.reason}`)
    })
  }
  expect(notes.concrete.sort()).toEqual([
    '6 slices 패키지로 정렬해 줘',
    '6 키 모으고 정렬하는 부분은 slices.Sorted(maps.Keys(laps)) 한 줄로 줄여 줘',
    '7 slices.SortFunc로 바꾸고 비교 함수는 그대로 둬', // 틀린 답도 있어서 안내가 "맞다"고 하면 안 된다
    '8 Laps에 times 말고 laps[name]을 넣어 줘',
    '9 sort.Strings 말고 slices.Sort(names)로 바꿔 줘',
  ])
  expect(notes.partial.sort()).toEqual([
    '10 errors.Is', '11 errors.Is', '11 slices.Contains', // 모델이 맞다고 했고 코드가 낮춘 답 (9의 errors.Is와 slices.Sort도)
    '6 이 함수는 없어도 될 것 같아',
    '9 errors.Is', '9 slices.Clone', '9 slices.Contains', '9 slices.Sort',
  ])
})
