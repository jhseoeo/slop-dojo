import { expect, test } from 'vitest'
import type { BundledProblem, ContentBundle } from '@/content/build'
import type { Round } from '@/content/schema'
import type { SkillKind, SkillState } from '@/mastery/rules'
import { missingPrereqs, pickExtras } from '@/mastery/schedule'

const NOW = new Date('2026-12-14T00:00:00Z')
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86400_000)

const prob = (id: string, concepts: string[], prereqs: string[] = [], pitfalls: string[] = []): BundledProblem => {
  const [type] = id.split('.') as [BundledProblem['type']]
  return { id, type, status: 'approved', concepts, pitfalls, prereqs, prompt: { ko: '' }, files: {} } as unknown as BundledProblem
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
    ['quiz.maps.002', daysAgo(1)],
    ['quiz.maps.003', daysAgo(5)],
    ['review.nil-map-write.002', daysAgo(2)],
  ])
  expect(pick(skills, ['maps'], all)).toEqual(['quiz.maps.003'])
  all.delete('quiz.maps.002')
  expect(pick(skills, ['maps'], all)).toEqual(['quiz.maps.002'])
})

test('prefers a problem that still counts over one already counted, even if attempted later', () => {
  const due = { ...sk('concept', 'maps', daysAgo(1)), problems: ['quiz.maps.002', 'review.nil-map-write.002'] }
  const all = new Map([
    ['quiz.maps.002', daysAgo(9)],
    ['quiz.maps.003', daysAgo(2)],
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

test('nothing due gives nothing', () => {
  expect(pick(seenPitfalls, ['maps'])).toEqual([])
})

test('missingPrereqs links to the round that teaches the concept', () => {
  const alias = content.curriculum.units[0]!.rounds[2]!
  expect(missingPrereqs('go', content, alias, new Set())).toEqual([{ conceptId: 'slices', href: '/learn/go/basics/slices' }])
  expect(missingPrereqs('go', content, alias, new Set(['slices']))).toEqual([])
  expect(missingPrereqs('go', content, mapsRound, new Set())).toEqual([]) // 회차 자신의 개념은 빼고 본다
})
