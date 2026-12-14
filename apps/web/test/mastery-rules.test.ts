import { expect, test } from 'vitest'
import type { BundledProblem } from '@/content/build'
import { applyOutcome, outcomesFor, type SkillState, type TagOutcome } from '@/mastery/rules'

const T0 = new Date('2026-12-14T00:00:00Z')
const at = (hours: number) => new Date(T0.getTime() + hours * 3600_000)
const days = (d: number) => at(d * 24)
const pit = (result: TagOutcome['result']): TagOutcome => ({ kind: 'pitfall', tagId: 'nil-map-write', result })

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
  expect(out.event).toEqual({ kind: 'pitfall', tagId: 'nil-map-write', event: 'first', count: 1 })
})

test('same problem counts once', () => {
  const { s, events } = run([
    ['p1', 'correct', T0],
    ['p1', 'correct', days(2)],
  ])
  expect(s.count).toBe(1)
  expect(events[1]).toBeUndefined()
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
  const out = applyOutcome(s, pit('partial'), 'p2', days(2))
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

test('wrong on new tag creates due state', () => {
  const out = applyOutcome(undefined, pit('wrong'), 'p1', T0)
  expect(out.changed).toBe(true)
  expect(out.next).toMatchObject({ count: 0, problems: [], dueAt: days(1), firstCaughtAt: null })
})

test('review outcomes per issue', () => {
  const issue = (pitfall: string) => ({ pitfall, file: 'main.go', lines: [1, 1] as [number, number], explanation: { ko: '' } })
  const p = {
    id: 'review.x.001',
    type: 'review',
    concepts: ['maps', 'goroutines'],
    pitfalls: ['nil-map-write', 'goroutine-leak'],
    review: { issues: [issue('nil-map-write'), issue('goroutine-leak'), issue('nil-map-write')] },
  } as unknown as BundledProblem
  expect(outcomesFor(p, 'partial', ['wrong', 'wrong', 'correct'])).toEqual([
    { kind: 'concept', tagId: 'maps', result: 'partial' },
    { kind: 'concept', tagId: 'goroutines', result: 'partial' },
    { kind: 'pitfall', tagId: 'nil-map-write', result: 'correct' },
    { kind: 'pitfall', tagId: 'goroutine-leak', result: 'wrong' },
  ])
  const quiz = { id: 'quiz.maps.001', type: 'quiz', concepts: ['maps'], pitfalls: [] } as unknown as BundledProblem
  expect(outcomesFor(quiz, 'correct')).toEqual([{ kind: 'concept', tagId: 'maps', result: 'correct' }])
})
