import { expect, test } from 'vitest'
import type { BundledProblem, ContentBundle } from '@/content/build'
import type { Round } from '@/content/schema'
import type { SkillKind, SkillState } from '@/mastery/rules'
import { missingPrereqs, pickExtras } from '@/mastery/schedule'

const NOW = new Date('2026-12-14T00:00:00Z')
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86400_000)

const prob = (id: string, concepts: string[], prereqs: string[] = []): BundledProblem => {
  const [type, topic] = id.split('.') as [BundledProblem['type'], string]
  const pitfalls = type === 'review' ? [topic === 'nil-map-write' ? 'zero-value' : topic] : [] // 함정 id는 문제 id의 topic과 다르다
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
  prob('review.nil-map-write.001', ['maps'], ['maps']),
  prob('review.nil-map-write.002', ['maps'], ['maps']),
  prob('review.goroutine-leak.001', ['goroutines'], ['goroutines']),
  prob('review.slice-alias.001', ['slices'], ['slices']),
]
const pitfall = (id: string, difficulty: number) => ({ id, name: { ko: id }, summary: { ko: '' }, concepts: [], difficulty, kind: 'structure' })
const mapsRound: Round = { id: 'maps', concepts: ['maps'], card: 'card.maps.001', practice: ['quiz.maps.001'], assessment: ['review.nil-map-write.001'] }
const content = {
  concepts: [],
  pitfalls: [pitfall('goroutine-leak', 2), pitfall('zero-value', 1), pitfall('slice-alias', 1)],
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
// 모든 함정을 "이미 봄, 아직 복습 때 아님"으로 둔다 (새 함정 소개를 빼고 보려고).
const seenPitfalls = ['goroutine-leak', 'zero-value', 'slice-alias'].map((id) => sk('pitfall', id, daysAgo(-10)))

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

test('skips problems whose prereqs are not learned', () => {
  const skills = [...seenPitfalls, sk('concept', 'goroutines', daysAgo(1))]
  expect(pick(skills, ['maps'])).toEqual([])
  expect(pick(skills, ['maps', 'goroutines'])).toEqual(['review.goroutine-leak.001'])
})

test('introduces at most one new pitfall, easiest first', () => {
  expect(pick([], ['maps', 'slices', 'goroutines'])).toEqual(['review.nil-map-write.002'])
})

test('a due tag that brings in a new pitfall uses up the new-pitfall slot', () => {
  const tried = new Map([
    ['quiz.maps.002', daysAgo(1)],
    ['quiz.maps.003', daysAgo(1)],
  ])
  // 개념 maps 복습으로 처음 보는 함정 zero-value의 리뷰가 들어오면, slice-alias를 또 소개하지 않는다.
  expect(pick([sk('concept', 'maps', daysAgo(1))], ['maps', 'slices'], tried)).toEqual(['review.nil-map-write.002'])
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

test('nothing due and no new pitfall gives nothing', () => {
  expect(pick(seenPitfalls, ['maps'])).toEqual([])
})

test('missingPrereqs links to the round that teaches the concept', () => {
  const alias = content.curriculum.units[0]!.rounds[2]!
  expect(missingPrereqs(content, alias, new Set())).toEqual([{ conceptId: 'slices', href: '/learn/basics/slices' }])
  expect(missingPrereqs(content, alias, new Set(['slices']))).toEqual([])
  expect(missingPrereqs(content, mapsRound, new Set())).toEqual([]) // 회차 자신의 개념은 빼고 본다
})
