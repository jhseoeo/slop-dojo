import { expect, test } from 'vitest'
import type { BundledProblem } from '@/content/build'
import { applyOutcome, outcomesFor, type SkillState, type TagOutcome } from '@/mastery/rules'

const T0 = new Date('2026-12-14T00:00:00Z')
const at = (hours: number) => new Date(T0.getTime() + hours * 3600_000)
const days = (d: number) => at(d * 24)
const pit = (result: TagOutcome['result']): TagOutcome => ({ kind: 'pitfall', tagId: 'zero-value', result })

// 결과를 차례로 적용한다. [문제 id, 결과, 시각]
function run(steps: [string, TagOutcome['result'], Date][]) {
  let s: SkillState | undefined
  const events = []
  for (const [pid, r, now] of steps) {
    const out = applyOutcome(s, pit(r), pid, now)
    s = out.next
    events.push(out.event)
  }
  return { s: s!, events }
}

test('first correct counts and schedules +1 day', () => {
  const out = applyOutcome(undefined, pit('correct'), 'p1', T0)
  expect(out.changed).toBe(true)
  expect(out.next).toMatchObject({ count: 1, problems: ['p1'], lastCountedAt: T0, dueAt: days(1), firstCaughtAt: T0, masteredAt: null })
  expect(out.event).toEqual({ kind: 'pitfall', tagId: 'zero-value', event: 'first', count: 1 })
})

test('same problem counts once', () => {
  const { s, events } = run([
    ['p1', 'correct', T0],
    ['p1', 'correct', days(2)],
  ])
  expect(s.count).toBe(1)
  expect(events[1]).toBeUndefined()
})

// 문제가 하나뿐인 태그도 날마다 같은 문제가 복습으로 나오지 않게 다음 복습을 미룬다.
test('a counted problem solved again when due moves the next review without counting', () => {
  const first = applyOutcome(undefined, pit('correct'), 'p1', T0).next
  const again = applyOutcome(first, pit('correct'), 'p1', days(2))
  expect(again.changed).toBe(true)
  expect(again.event).toBeUndefined()
  expect(again.next).toMatchObject({ count: 1, problems: ['p1'], lastCountedAt: T0, dueAt: days(5) })
  // 아직 복습할 때가 아니면 그대로 둔다.
  expect(applyOutcome(first, pit('correct'), 'p1', at(2)).changed).toBe(false)
})

// 문제가 하나뿐인 태그는 count가 늘지 않는다. 그래도 맞힐 때마다 간격은 길어져야 같은 문제가 3일마다 나오지 않는다.
test('a tag with a single problem comes back at growing gaps', () => {
  let s = applyOutcome(undefined, pit('correct'), 'p1', T0).next
  const gaps: number[] = []
  for (let i = 0; i < 5; i++) {
    const now = s.dueAt!
    s = applyOutcome(s, pit('correct'), 'p1', now).next
    gaps.push((s.dueAt!.getTime() - now.getTime()) / 86_400_000)
  }
  expect(gaps).toEqual([3, 7, 14, 30, 30])
  expect(s.count).toBe(1)
})

// 쉬는 문제 대신 이미 센 문제가 나올 수 있다. 센 지 오래됐다고 틀린 태그를 한 달 뒤로 미루면 묻힌다.
test('a counted problem solved after a miss starts over from the short gap', () => {
  const steps: [string, TagOutcome['result'], Date][] = [
    ['p1', 'correct', T0],
    ['p2', 'wrong', days(40)],
    ['p1', 'correct', days(41)],
  ]
  expect(run(steps).s.dueAt).toEqual(days(44))
  expect(run([...steps, ['p1', 'correct', days(44)]]).s.dueAt).toEqual(days(51))
})

test('correct within min gap does not count', () => {
  const { s } = run([
    ['p1', 'correct', T0],
    ['p2', 'correct', at(19)],
  ])
  expect(s.count).toBe(1)
  expect(s.problems).toEqual(['p1'])
})

test('third spaced correct masters', () => {
  const { s, events } = run([
    ['p1', 'correct', T0],
    ['p2', 'correct', days(1)],
    ['p3', 'correct', days(4)],
  ])
  expect(s.count).toBe(3)
  expect(s.masteredAt).toEqual(days(4))
  expect(s.dueAt).toEqual(days(4 + 7))
  expect(events.map((e) => e?.event)).toEqual(['first', 'counted', 'mastered'])
})

test('partial changes nothing', () => {
  const { s } = run([['p1', 'correct', T0]])
  const out = applyOutcome(s, pit('partial'), 'p2', at(12)) // 복습할 때가 되기 전
  expect(out.changed).toBe(false)
  expect(out.next).toEqual(s)
  expect(out.event).toBeUndefined()
})

test('wrong pulls due date to +1 day and keeps count', () => {
  const { s } = run([
    ['p1', 'correct', T0],
    ['p2', 'correct', days(1)],
  ])
  expect(s.dueAt).toEqual(days(1 + 3))
  const out = applyOutcome(s, pit('wrong'), 'p3', days(2))
  expect(out.next).toMatchObject({ count: 2, dueAt: days(3), masteredAt: null })
  // 이미 더 이르면 그대로
  const again = applyOutcome(out.next, pit('wrong'), 'p3', days(2.5))
  expect(again.next.dueAt).toEqual(days(3))
})

// 이미 지난 복습을 틀리거나 "거의"면 내일 다시 낸다. 안 그러면 방금 푼 복습이 끝나지 않는다.
test.each(['wrong', 'partial'] as const)('%s on an overdue review comes back in a day', (result) => {
  const { s } = run([['p1', 'correct', T0]])
  const out = applyOutcome(s, pit(result), 'p2', days(4))
  expect(out.next).toEqual({ ...s, dueAt: days(5), updatedAt: days(4) })
  expect(out.changed).toBe(true)
})

test.each(['wrong', 'partial'] as const)('%s on new tag creates due state', (result) => {
  const out = applyOutcome(undefined, pit(result), 'p1', T0)
  expect(out.changed).toBe(true)
  expect(out.next).toMatchObject({ count: 0, problems: [], dueAt: days(1), firstCaughtAt: null })
})

test('review outcomes per issue', () => {
  const issue = (pitfall: string) => ({ pitfall, file: 'main.go', lines: [1, 1] as [number, number], explanation: { ko: '' } })
  const p = {
    id: 'review.x.001',
    type: 'review',
    concepts: ['maps', 'goroutines'],
    pitfalls: ['zero-value', 'goroutine-leak'],
    review: { issues: [issue('zero-value'), issue('goroutine-leak'), issue('zero-value')] },
  } as unknown as BundledProblem
  expect(outcomesFor(p, 'partial', ['wrong', 'wrong', 'correct'])).toEqual([
    { kind: 'concept', tagId: 'maps', result: 'partial' },
    { kind: 'concept', tagId: 'goroutines', result: 'partial' },
    { kind: 'pitfall', tagId: 'zero-value', result: 'correct' },
    { kind: 'pitfall', tagId: 'goroutine-leak', result: 'wrong' },
  ])
  const quiz = { id: 'quiz.maps.001', type: 'quiz', concepts: ['maps'], pitfalls: [] } as unknown as BundledProblem
  expect(outcomesFor(quiz, 'correct')).toEqual([{ kind: 'concept', tagId: 'maps', result: 'correct' }])
})

test('brief outcomes per condition; ungraded brief changes nothing', () => {
  const cond = (pitfall: string) => ({ pitfall, text: { ko: '' }, explanation: { ko: '' } })
  const p = {
    id: 'brief.x.001',
    type: 'brief',
    concepts: ['maps'],
    pitfalls: ['zero-value', 'slice-window'],
    brief: { conditions: [cond('zero-value'), cond('slice-window')] },
  } as unknown as BundledProblem
  expect(outcomesFor(p, 'wrong', ['correct', 'wrong'])).toEqual([
    { kind: 'concept', tagId: 'maps', result: 'wrong' },
    { kind: 'pitfall', tagId: 'zero-value', result: 'correct' },
    { kind: 'pitfall', tagId: 'slice-window', result: 'wrong' },
  ])
  expect(outcomesFor(p, 'partial').every((o) => o.result === 'partial')).toBe(true)
})
