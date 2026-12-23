import { expect, test } from 'vitest'
import type { BundledProblem, ContentBundle } from '@/content/build'
import type { Round } from '@/content/schema'
import type { SkillKind, SkillState } from '@/mastery/rules'
import { missingPrereqs, nextReviewAt, pickExtras, pickReview } from '@/mastery/schedule'

const NOW = new Date('2026-12-14T00:00:00Z')
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86400_000)

const prob = (id: string, concepts: string[], prereqs: string[] = [], pitfalls: string[] = []): BundledProblem => {
  const [type] = id.split('.') as [BundledProblem['type']]
  return { id, type, status: 'approved', concepts, pitfalls, prereqs, prompt: { ko: '' }, files: {}, ...(type === 'review' && { review: { issues: [] } }) } as unknown as BundledProblem
}
const problems = [
  prob('card.maps.001', ['maps']),
  prob('quiz.maps.001', ['maps']),
  prob('quiz.maps.002', ['maps']),
  prob('quiz.maps.003', ['maps']),
  prob('write.maps.001', ['maps']),
  prob('card.structs.001', ['structs']),
  prob('write.structs.001', ['structs']),
  prob('review.nil-map-write.001', ['maps'], ['maps'], ['zero-value']),
  prob('review.nil-map-write.002', ['maps'], ['maps'], ['zero-value']),
  prob('brief.window.001', ['slices'], ['slices'], ['slice-window']),
  prob('review.goroutine-leak.001', ['goroutines'], ['goroutines'], ['goroutine-leak']),
  prob('review.slice-alias.001', ['slices'], ['slices'], ['slice-alias']),
]
const pitfall = (id: string, difficulty: number) => ({ id, name: { ko: id }, summary: { ko: '' }, concepts: [], difficulty, kind: 'structure' })
const mapsRound: Round = { id: 'maps', concepts: ['maps'], card: 'card.maps.001', practice: ['quiz.maps.001'], assessment: ['review.nil-map-write.001'] }
const content = {
  concepts: [],
  pitfalls: [pitfall('goroutine-leak', 2), pitfall('zero-value', 1), pitfall('slice-alias', 1), pitfall('slice-window', 1)],
  curriculum: {
    units: [
      {
        id: 'basics',
        title: { ko: '' },
        rounds: [
          mapsRound,
          { id: 'slices', concepts: ['slices'], card: 'card.maps.001', practice: [], assessment: [] },
          { id: 'alias', concepts: [], card: 'card.maps.001', practice: [], assessment: ['review.slice-alias.001'] },
        ],
      },
    ],
  },
  problems: Object.fromEntries(problems.map((p) => [p.id, p])),
} as unknown as ContentBundle

const sk = (kind: SkillKind, tagId: string, dueAt: Date | null): SkillState => ({
  kind,
  tagId,
  count: 1,
  problems: [],
  lastCountedAt: null,
  dueAt,
  firstCaughtAt: null,
  masteredAt: null,
  updatedAt: null,
})
// 모든 함정을 "이미 봄, 아직 복습 때 아님"으로 둔다 .
const seenPitfalls = ['goroutine-leak', 'zero-value', 'slice-alias', 'slice-window'].map((id) => sk('pitfall', id, daysAgo(-10)))

const pick = (skills: SkillState[], learned: string[], lastAttempt = new Map<string, Date>(), round = mapsRound) =>
  pickExtras({ content, round, skills, lastAttempt, learned: new Set(learned), now: NOW })

test('picks a due pitfall problem not in the round', () => {
  const skills = [...seenPitfalls.filter((s) => s.tagId !== 'zero-value'), sk('pitfall', 'zero-value', daysAgo(1))]
  expect(pick(skills, ['maps'])).toEqual(['review.nil-map-write.002'])
})

test('prefers unattempted, then oldest attempt', () => {
  const skills = [...seenPitfalls, sk('concept', 'maps', daysAgo(1))]
  const all = new Map([
    ['quiz.maps.002', daysAgo(4)],
    ['quiz.maps.003', daysAgo(8)],
    ['review.nil-map-write.002', daysAgo(5)],
  ])
  expect(pick(skills, ['maps'], all)).toEqual(['quiz.maps.003'])
  all.delete('quiz.maps.002')
  expect(pick(skills, ['maps'], all)).toEqual(['quiz.maps.002'])
})

test('prefers a problem that still counts over one already counted, even if attempted later', () => {
  const due = { ...sk('concept', 'maps', daysAgo(1)), problems: ['quiz.maps.002', 'review.nil-map-write.002'] }
  const all = new Map([
    ['quiz.maps.002', daysAgo(9)],
    ['quiz.maps.003', daysAgo(4)],
    ['review.nil-map-write.002', daysAgo(8)],
  ])
  expect(pick([...seenPitfalls, due], ['maps'], all)).toEqual(['quiz.maps.003'])
})

test('skips problems whose prereqs are not learned', () => {
  const skills = [...seenPitfalls, sk('concept', 'goroutines', daysAgo(1))]
  expect(pick(skills, ['maps'])).toEqual([])
  expect(pick(skills, ['maps', 'goroutines'])).toEqual(['review.goroutine-leak.001'])
})

test('never introduces an unseen item', () => {
  expect(pick([], ['maps', 'slices', 'goroutines'])).toEqual([])
  // 한 번도 안 본 함정의 리뷰 문제는 복습 때가 된 개념이 있어도 그 함정을 소개하는 용도로는 안 고른다 (due 태그와 무관).
  expect(pick([sk('pitfall', 'slice-alias', daysAgo(-3))], ['maps', 'slices', 'goroutines'])).toEqual([])
})

test('a due pitfall can pick its brief problem', () => {
  const skills = [...seenPitfalls.filter((s) => s.tagId !== 'slice-window'), sk('pitfall', 'slice-window', daysAgo(1))]
  expect(pick(skills, ['maps', 'slices'])).toEqual(['brief.window.001'])
})

test('never returns cards, writes or round problems; caps at 2', () => {
  const skills = [
    ...seenPitfalls.filter((s) => s.tagId !== 'zero-value'),
    sk('concept', 'structs', daysAgo(9)),
    sk('concept', 'maps', daysAgo(5)),
    sk('pitfall', 'zero-value', daysAgo(3)),
    sk('concept', 'slices', daysAgo(2)),
  ]
  expect(pick(skills, ['maps', 'slices', 'structs'])).toEqual(['quiz.maps.002', 'review.nil-map-write.002'])
})

test('one problem covers several due tags', () => {
  // 두 문제를 센 개념이라 조건 쓰기 차례다.
  const skills = [{ ...sk('concept', 'slices', daysAgo(2)), problems: ['quiz.slices.001', 'quiz.slices.002'] }, sk('pitfall', 'slice-alias', daysAgo(1))]
  // slices로 고른 문제에 slice-alias가 없으면 따로 고르고, 있으면 다시 고르지 않는다.
  expect(pick(skills, ['slices'])).toEqual(['brief.window.001', 'review.slice-alias.001'])
  expect(pick([sk('pitfall', 'slice-alias', daysAgo(2)), sk('concept', 'slices', daysAgo(1))], ['slices'])).toEqual(['review.slice-alias.001'])
  // 같이 다루는 문제를 이미 셌으면 아직 안 센 문제도 낸다.
  const counted = { ...sk('pitfall', 'zero-value', daysAgo(1)), problems: ['review.nil-map-write.002'] }
  const other = { ...sk('concept', 'maps', daysAgo(2)), problems: ['quiz.maps.002', 'quiz.maps.003'] }
  const inRound = { ...mapsRound, assessment: [] }
  const tried = new Map([['review.nil-map-write.001', daysAgo(4)]])
  expect(pick([other, counted], ['maps'], tried, inRound)).toEqual(['review.nil-map-write.002', 'review.nil-map-write.001'])
})

test('review on its own picks from every lesson, more than a lesson adds', () => {
  const skills = [
    sk('concept', 'maps', daysAgo(5)),
    { ...sk('concept', 'slices', daysAgo(4)), problems: ['quiz.slices.001', 'quiz.slices.002'] },
    sk('pitfall', 'zero-value', daysAgo(3)),
    sk('pitfall', 'goroutine-leak', daysAgo(2)),
  ]
  const args = { content, skills, lastAttempt: new Map<string, Date>(), learned: new Set(['maps', 'slices', 'goroutines']), finished: new Map<string, Date>(), now: NOW }
  expect(pickReview(args)).toEqual(['quiz.maps.001', 'brief.window.001', 'review.nil-map-write.001', 'review.goroutine-leak.001'])
})

test('nextReviewAt is the earliest later due that has a problem', () => {
  const at = (skills: SkillState[], learned = ['maps', 'slices']) => nextReviewAt({ content, skills, lastAttempt: new Map(), learned: new Set(learned), finished: new Map(), now: NOW })
  expect(at([])).toBeNull()
  expect(at([sk('concept', 'maps', daysAgo(-3)), sk('pitfall', 'zero-value', daysAgo(-1)), sk('concept', 'slices', daysAgo(2))])).toEqual(daysAgo(-1))
  // 낼 문제가 없는 개념(structs)의 날짜는 알리지 않는다.
  expect(at([sk('concept', 'structs', daysAgo(-1)), sk('concept', 'maps', daysAgo(-3))])).toEqual(daysAgo(-3))
})

// 틀린 문제는 답을 본 다음 날 다시 내지 않는다. 같은 밑구조의 다른 문제를 내고, 없으면 쉬는 날이 끝날 때까지 미룬다.
test('a problem rests for days after an attempt; another of the same pitfall goes out meanwhile', () => {
  const [first, second] = ['review.nil-map-write.001', 'review.nil-map-write.002']
  const input = (last: [string, Date][], now = NOW) =>
    ({ content, skills: [sk('pitfall', 'zero-value', daysAgo(1))], lastAttempt: new Map(last), learned: new Set(['maps']), finished: new Map<string, Date>(), now })
  expect(pickReview(input([[first!, daysAgo(1)]]))).toEqual([second])
  // 이미 센 문제라도 어제 틀린 문제보다 먼저다.
  const counted = { ...input([[first!, daysAgo(1)], [second!, daysAgo(9)]]), skills: [{ ...sk('pitfall', 'zero-value', daysAgo(1)), problems: [second!] }] }
  expect(pickReview(counted)).toEqual([second])
  expect(pickReview(input([[first!, daysAgo(3)], [second!, daysAgo(1)]]))).toEqual([first])

  // 둘 다 쉬면 비우고, 먼저 풀리는 때를 알린다. 그때 열면 실제로 나온다.
  const both: [string, Date][] = [[first!, daysAgo(2)], [second!, daysAgo(1)]]
  expect(pickReview(input(both))).toEqual([])
  expect(nextReviewAt(input(both))).toEqual(daysAgo(-1))
  expect(pickReview(input(both, new Date(daysAgo(-1).getTime() - 1)))).toEqual([])
  expect(pickReview(input(both, daysAgo(-1)))).toEqual([first])
})

// 복습할 때가 쉬는 날보다 먼저 와도, 문제가 나오는 날을 알려야 한다.
test('nextReviewAt does not promise a day on which every problem still rests', () => {
  const at = (due: number, last: number) =>
    nextReviewAt({ content, skills: [sk('pitfall', 'goroutine-leak', daysAgo(-due))], lastAttempt: new Map([['review.goroutine-leak.001', daysAgo(last)]]), learned: new Set(['goroutines']), finished: new Map(), now: NOW })
  expect(at(1, 0)).toEqual(daysAgo(-3))
  expect(at(7, 0)).toEqual(daysAgo(-7))
})

test('nothing due gives nothing', () => {
  expect(pick(seenPitfalls, ['maps'])).toEqual([])
})

test('missingPrereqs links to the round that teaches the concept', () => {
  const alias = content.curriculum.units[0]!.rounds[2]!
  expect(missingPrereqs('go', content, alias, new Set())).toEqual([{ conceptId: 'slices', href: '/learn/go/basics/slices' }])
  expect(missingPrereqs('go', content, alias, new Set(['slices']))).toEqual([])
  expect(missingPrereqs('go', content, mapsRound, new Set())).toEqual([]) // 회차 자신의 개념은 빼고 본다
})

test('a problem with one pitfall comes before one that mixes several', () => {
  const mixed = prob('review.a-mixed.001', [], ['maps'], ['zero-value', 'slice-alias'])
  const plain = prob('review.b-plain.001', [], ['maps'], ['zero-value'])
  const c = { ...content, problems: Object.fromEntries([mixed, plain].map((p) => [p.id, p])) } as unknown as ContentBundle
  const run = (lastAttempt: Map<string, Date>) =>
    pickReview({ content: c, skills: [sk('pitfall', 'zero-value', daysAgo(1))], lastAttempt, learned: new Set(['maps']), finished: new Map(), now: NOW })
  expect(run(new Map())).toEqual(['review.b-plain.001'])
  expect(run(new Map([['review.b-plain.001', daysAgo(4)]]))).toEqual(['review.a-mixed.001'])
})

// 조건 쓰기는 같은 밑구조를 두 문제에서 맞힌 다음 차례다. id 순에 맡기면 brief가 review보다 늘 먼저 나온다.
test('a brief waits until two problems of its pitfall are counted, then goes first', () => {
  const ids = ['review.zero-value.001', 'review.zero-value.002', 'brief.zero-value.001']
  const mixed = prob('review.zero-value.003', [], ['maps'], ['zero-value', 'slice-alias'])
  const c = { ...content, problems: Object.fromEntries([...ids.map((id) => prob(id, [], ['maps'], ['zero-value'])), mixed].map((p) => [p.id, p])) } as unknown as ContentBundle
  const next = (counted: string[], tried: string[] = counted) =>
    pickReview({ content: c, skills: [{ ...sk('pitfall', 'zero-value', daysAgo(1)), problems: counted }], lastAttempt: new Map(tried.map((id) => [id, daysAgo(4)])), learned: new Set(['maps']), finished: new Map(), now: NOW })
  expect(next(['review.zero-value.009'])).toEqual(['review.zero-value.001'])
  expect(next(['review.zero-value.009', 'review.zero-value.001'])).toEqual(['brief.zero-value.001'])
  expect(next([], ['review.zero-value.001', 'review.zero-value.002'])).toEqual(['brief.zero-value.001']) // 섞은 문제보다는 먼저
})

// 고칠 것 없는 문제는 태그로 고르지 않는다. 레슨 밖의 복습을 하루 전에 풀어 봤고, 다른 고칠 것 없는 문제와 떨어져 있을 때 하나만 끼운다.
test('clean reviews: one at a time, not on the first day, spaced out', () => {
  const clean = (n: number) => ({ ...prob(`review.x-clean.00${n}`, ['maps'], ['maps']), review: { issues: [], clean: [{}] } })
  const c = { ...content, problems: { ...content.problems, ...Object.fromEntries([1, 2].map((n) => [clean(n).id, clean(n)])) } } as unknown as ContentBundle
  const due = [sk('concept', 'maps', daysAgo(1))]
  const cleans = (last: [string, Date][], skills = due, learned = ['maps']) =>
    pickReview({ content: c, skills, lastAttempt: new Map(last), learned: new Set(learned), finished: new Map(), now: NOW }).filter((id) => id.includes('clean'))
  const kept: [string, Date] = ['review.nil-map-write.002', daysAgo(1)]
  expect(cleans([])).toEqual([])
  expect(cleans([['review.nil-map-write.001', daysAgo(1)]])).toEqual([]) // 레슨에서 푼 리뷰
  expect(cleans([['review.nil-map-write.002', daysAgo(0.1)]])).toEqual([]) // 첫 복습과 같은 날
  expect(cleans([kept])).toEqual(['review.x-clean.001'])
  expect(cleans([kept], [])).toEqual([]) // 다른 복습이 없으면 이것만 내지 않는다
  expect(cleans([kept], due, [])).toEqual([])
  expect(cleans([kept, ['review.x-clean.001', daysAgo(6)]])).toEqual([])
  expect(cleans([kept, ['review.x-clean.001', daysAgo(7)]])).toEqual(['review.x-clean.002'])
  expect(cleans([kept, ['review.x-clean.001', daysAgo(20)], ['review.x-clean.002', daysAgo(10)]])).toEqual([])
  expect(cleans([kept, ['review.x-clean.001', daysAgo(31)], ['review.x-clean.002', daysAgo(10)]])).toEqual(['review.x-clean.001'])
  // 레슨에 덧붙이는 복습에는 내지 않고, 낼 복습이 이것뿐인 날을 알리지도 않는다.
  expect(pickExtras({ content: c, round: mapsRound, skills: due, lastAttempt: new Map([kept]), learned: new Set(['maps']), now: NOW }).join()).not.toContain('clean')
})

// 변경 리뷰는 레슨 여럿의 구조를 섞고 무엇을 볼지 알려 주지 않는다. 필요한 레슨을 다 끝내고 하루 가까이 지나야 나온다.
test('change reviews: after every lesson they draw on, a week apart, on days without much else', () => {
  const change = (n: number, prereqs: string[]) => ({ ...prob(`review.change.00${n}`, ['maps'], prereqs, ['zero-value']), review: { issues: [], change: true } })
  const c = { ...content, problems: { ...content.problems, ...Object.fromEntries([change(1, ['maps']), change(2, ['maps', 'slices'])].map((p) => [p.id, p])) } } as unknown as ContentBundle
  const input = (finished: [string, number][], last: [string, number][] = [], skills: SkillState[] = []) => ({
    content: c,
    skills,
    lastAttempt: new Map(last.map(([id, d]) => [id, daysAgo(d)])),
    learned: new Set(['maps', 'slices', 'structs', 'goroutines']),
    finished: new Map(finished.map(([id, d]) => [id, daysAgo(d)])),
    now: NOW,
  })
  const [one, two] = ['review.change.001', 'review.change.002']
  const both: [string, number][] = [['maps', 9], ['slices', 9]]
  expect(pickReview(input([]))).toEqual([]) // 레슨 밖에서 맞혀 본 개념(learned)만으로는 안 된다
  expect(pickReview(input([['maps', 0.5]]))).toEqual([])
  expect(nextReviewAt(input([['maps', 0.5]]))).toEqual(new Date(daysAgo(0.5).getTime() + 20 * 3600_000))
  expect(pickReview(input([['maps', 1]]))).toEqual([one]) // 다른 복습이 없는 날에도 나온다
  expect(pickReview(input(both))).toEqual([one])
  // 하나를 풀면 이레 쉬고 안 푼 것을 낸다. 둘 다 풀었으면 서른 날 뒤에 먼저 푼 것부터 낸다.
  expect(pickReview(input(both, [[one!, 6]]))).toEqual([])
  expect(nextReviewAt(input(both, [[one!, 6]]))).toEqual(daysAgo(-1))
  expect(pickReview(input(both, [[one!, 7]]))).toEqual([two])
  expect(pickReview(input([['maps', 9]], [[one!, 7]]))).toEqual([])
  expect(pickReview(input(both, [[one!, 29], [two!, 20]]))).toEqual([])
  expect(pickReview(input(both, [[one!, 30], [two!, 20]]))).toEqual([one])
  // 다른 복습 뒤에 붙는다. 그날 복습이 셋이면 내지 않는다.
  const due = [sk('concept', 'maps', daysAgo(5)), sk('pitfall', 'slice-window', daysAgo(3)), sk('pitfall', 'goroutine-leak', daysAgo(2))]
  expect(pickReview(input(both, [], due.slice(0, 2)))).toEqual(['quiz.maps.001', 'brief.window.001', one])
  expect(pickReview(input(both, [], due))).toEqual(['quiz.maps.001', 'brief.window.001', 'review.goroutine-leak.001'])
  // 놓친 구조는 한 파일짜리 문제로 복습한다. 태그로는 변경 리뷰를 고르지 않는다.
  expect(pickReview({ ...input([], [], [sk('pitfall', 'zero-value', daysAgo(1))]) })).toEqual(['review.nil-map-write.001'])
})
