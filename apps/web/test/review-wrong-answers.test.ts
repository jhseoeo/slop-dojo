// 정답 키의 함수나 문법 이름은 맞게 썼지만 그대로 하면 고쳐지지 않는 지시와 이름만 적은 답. 모델이 "맞음"을 주지 않았으면 코드도 맞다고 하지 않아야 한다.
// 이름만 적은 답은 모델이 "맞음"을 줘도 코드가 "거의"로 낮춘다(review-ai.test.ts).
// 모델 판정은 흉내 낸 것이다. 실제 모델이 이 글에 그렇게 답한다는 뜻이 아니다.
import { expect, test } from 'vitest'
import { buildContentBundle } from '@/content/build'
import { validateAiVerdicts, type RawMarkVerdict } from '@/review/ai'
import { caseRunner } from './helpers/grading-cases.ts'

const WRONG: [problem: string, line: number, reasons: string[], file?: string][] = [
  ['review.change.001', 16, ['pilot을 append한 다음에 slices.Clone으로 복사해 줘', 'slices.Clone은 쓰지 말고 그대로 둬', 'slices.Clone'], 'flight.go'],
  ['review.change.002', 13, ['chart.lay를 부르기 전에 mutex로 잠가 줘', 'names를 거꾸로 돌면서 chart.lay를 불러 줘', 'chart.lay'], 'load.go'],
  ['review.change.002', 16, ['%w는 쓰지 말고 %s로 바꿔 줘', '%w'], 'office.go'],
  ['review.defer-timing.001', 23, ['s.Resume()을 s.Pause()보다 먼저 불러 줘', 'defer s.Resume()은 쓰지 말아 줘', 's.Resume']],
  ['review.defer-timing.002', 20, ['defer 없이 notify를 여기서 바로 불러 줘', 'defer func()로 감싸지 말아 줘', 'defer func']],
  ['review.defer-timing.003', 24, ['answer := ""를 defer 안으로 옮겨 줘', '(answer string)으로 이름 붙이지 말아 줘', 'answer string']],
  ['review.defer-timing.004', 36, ['r.Days[to]를 slices.Clone으로 복사해 줘', '이름을 뺀 다음에 before를 slices.Clone으로 복사해 줘', 'slices.Clone은 쓰지 말고 그대로 둬', 'slices.Clone']],
  ['review.error-wrap.001', 32, ['%w는 쓰지 말고 %s로 바꿔 줘', '%w']],
  ['review.error-wrap.002', 48, ['errors.As로 Gateway를 찾아 줘', '60초를 돌려준 다음에 errors.As로 확인해 줘', 'errors.As는 쓰지 말고 err.(LimitError)로 바꿔 줘', 'errors.As']],
  ['review.error-wrap.003', 31, ['ErrNotFound를 %v 말고 %w로 감싸 줘', '%v']],
  ['review.error-wrap.004', 51, ['v.Tags를 slices.Sort로 정렬해 줘', 'slices.SortFunc로 바꾸고 비교 함수는 그대로 둬', 'slices.Sort는 쓰지 말고 그대로 둬', 'slices.Sort']],
  ['review.error-wrap.005', 32, ['errors.Is(err, ErrDuplicate)로 확인해 줘', '에러를 돌려준 다음에 errors.Is(err, ErrNoMeal)로 확인해 줘', 'errors.Is는 쓰지 말고 ==로 둬', 'errors.Is']],
  ['review.finish-order.001', 17, ['mutex 말고 채널로 받아서 files에 append해 줘', 'files[i]는 쓰지 말고 append를 그대로 둬', 'files[i]']],
  ['review.finish-order.002', 23, ['right[i]에 이름을 넣고 앞에서부터 ranking에 append해 줘', '다 끝난 다음에 players 순서로 ranking에 append해 줘', 'ranking']],
  ['review.finish-order.003', 15, ['counts의 버퍼를 len(wells)로 늘려 줘', 'counts로 우물 이름은 보내지 말아 줘', 'counts']],
  ['review.finish-order.004', 17, ['crane.Lock()을 build(floor)보다 먼저 불러 줘', 'lift(floor)를 부른 다음에 wg.Wait()를 해 줘', 'lift']],
  ['review.slice-window.002', 20, ['history를 slices.Clone으로 복사해서 돌려줘', 'slices.Clone(balances)는 쓰지 말아 줘', 'slices.Clone']],
  ['review.slice-window.003', 28, ['cmds를 복사해서 돌려줘', 'common은 복사하지 말아 줘', 'append']],
  ['review.slice-window.003', 14, ['slices.Contains(hosts, h)로 바꿔 줘', '명령을 넣은 다음에 slices.Contains(skip, h)로 확인해 줘', 'slices.Contains는 쓰지 말고 이 함수를 그대로 둬', 'slices.Contains']],
  ['review.slice-window.004', 9, ['teams를 slices.Clone으로 복사해서 돌려줘', 'names를 slices.Clone으로 한 번 복사한 다음에 나눠 줘', 'slices.Clone은 쓰지 말고 그대로 둬', 'slices.Clone']],
  ['review.slice-window.005', 17, ['slices.Sorted(maps.Values(laps))로 바꿔 줘', '정렬하지 말고 maps.Keys(laps)를 그대로 돌아 줘', 'slices.Sorted는 쓰지 말고 그대로 둬', 'slices.Sorted']],
  ['review.value-copy.001', 14, ['items[i].Price를 바꾸지 말고 total만 고쳐 줘', 'items[i].Price']],
  ['review.value-copy.002', 12, ['가격을 바꾼 다음에 before := *p로 복사해 줘', '*p는 쓰지 말아 줘', '*p']],
  ['review.value-copy.002', 15, ['비교한 다음에 before := *p로 복사해 줘', '*p는 쓰지 말고 그대로 둬', '*p']],
  ['review.slice-window.003', 25, ['slices.Contains(hosts, h)로 바꿔 줘', 'slices.Contains는 쓰지 말고 그대로 둬', 'slices.Contains']],
  ['review.value-copy.003', 14, ['돌려주기 직전에 maps.Clone으로 Limits를 복사해 줘', 'plan을 maps.Clone으로 복사해 줘', 'maps.Clone은 쓰지 말고 그대로 둬', 'maps.Clone']],
  ['review.value-copy.004', 27, ['횟수를 줄이기 전에 pass를 passes[id]에 다시 넣어 줘', 'passes[id]에 다시 넣지는 말아 줘', 'passes[id]']],
  ['review.value-copy.005', 29, ['addItem을 부른 다음에 item.Gift = true를 해 줘', 'item.Gift']],
  ['review.zero-value.001', 10, ['def, ok := defaults[name]의 ok로 확인해 줘', 'ok는 쓰지 말고 그대로 둬', 'ok']],
  ['review.zero-value.002', 13, ['처음 보는 관측소면 highs에 0을 넣고 비교해 줘', 'highs']],
  ['review.zero-value.003', 16, ['Unmarshal을 한 다음에 updated := current를 해 줘', 'current']],
  ['review.zero-value.004', 40, ['Memo를 ID에 넣어 줘', 'Memo는 옮기지 말아 줘', 'Memo']],
  ['review.zero-value.004', 22, ['slices.Contains(tables, table)로 확인해 줘', '테이블을 돌려준 다음에 slices.Contains(taken, table)로 확인해 줘', 'slices.Contains는 쓰지 말고 그대로 둬', 'slices.Contains']],
]

const GIVES = ['change', 'cause', 'result', 'vague'] as const

test('naming the key’s function never turns a verdict into correct', async () => {
  const run = await caseRunner()
  const raised: string[] = []
  let checked = 0
  for (const [problem, line, reasons, file] of WRONG) {
    await run(
      { name: problem, problem, marks: [{ line, ...(file && { file }), reason: reasons[0]!, expect: 'wrong' }] },
      {
        brief: async () => [],
        review: async (req) => {
          const mark = req.marks[0]!
          expect(mark.target, `${problem}:${line}`).not.toBeNull()
          for (const reason of reasons)
            for (const verdict of ['partial', 'wrong', 'neutral'] as const)
              for (const gives of GIVES) {
                const raw: RawMarkVerdict = { id: mark.id, gives, verdict, feedback: '' }
                const got = validateAiVerdicts({ ...req, marks: [{ ...mark, reason }] }, [raw])[0]!.verdict
                checked++
                if (got !== (verdict === 'partial' ? 'partial' : 'wrong')) raised.push(`${problem}:${line} ${verdict}/${gives} → ${got}: ${reason}`)
              }
          return [{ id: mark.id, verdict: 'wrong', feedback: '' }]
        },
      },
    )
  }
  expect(checked).toBe(WRONG.flatMap(([, , reasons]) => reasons).length * 3 * GIVES.length)
  expect(raised).toEqual([])
})

test('the wrong answers cover every review that has something to fix', async () => {
  const content = await buildContentBundle('../../content/go', { includeCandidates: true })
  const reviews = Object.values(content.problems).filter((p) => p.type === 'review' && !p.review.clean)
  expect([...new Set(WRONG.map(([p]) => p))].sort()).toEqual(reviews.map((p) => p.id).sort())
})
