import { sql } from 'drizzle-orm'
import { beforeAll, beforeEach, expect, test } from 'vitest'
import { buildContentBundle, type ContentBundle } from '@/content/build'
import { user } from '@/db/auth-schema'
import type { Db } from '@/db/client'
import {
  getFinishedConcepts,
  getLastAttempts,
  getLearnedConcepts,
  getReviewStatus,
  getRoundExtras,
  getSkills,
  openReview,
  openRoundExtras,
  recordAndLearn,
  setRoundExtras,
  storedRoundExtras,
} from '@/mastery/repo'
import { completeRound, getHomeProgress, saveStep } from '@/progress/repo'
import { fakeGrader } from '@/review/fake'
import { gradeReviewForUser } from '@/review/service'
import { testDb } from './helpers/db.ts'

let content: ContentBundle
let db: Db
const uid = 'u1'
const T0 = new Date('2026-12-14T00:00:00Z')

beforeAll(async () => {
  content = await buildContentBundle('test/fixtures/content/go', { includeCandidates: false })
})
beforeEach(async () => {
  db = await testDb()
  await db.insert(user).values({ id: uid, name: 'A', email: 'a@example.test' })
})

const count = async (table: string) =>
  Number(((await db.execute(sql.raw(`select count(*) as n from ${table}`))) as unknown as { rows: { n: number }[] }).rows[0]!.n)

test('recordAndLearn writes attempt and skills', async () => {
  const events = await recordAndLearn(db, uid, 'go', content.problems['quiz.maps.001']!, { result: 'correct' }, T0)
  expect(await count('attempt')).toBe(1)
  expect(events).toEqual([{ kind: 'concept', tagId: 'maps', event: 'first', count: 1 }])
  const skills = await getSkills(db, uid, 'go')
  expect(skills).toEqual([
    {
      kind: 'concept',
      tagId: 'maps',
      count: 1,
      problems: ['quiz.maps.001'],
      lastCountedAt: T0,
      dueAt: new Date('2026-12-15T00:00:00Z'),
      firstCaughtAt: T0,
      masteredAt: null,
      updatedAt: T0,
    },
  ])
})

test('partial on a new tag counts nothing but books a review in a day', async () => {
  await recordAndLearn(db, uid, 'go', content.problems['quiz.maps.001']!, { result: 'partial' }, T0)
  expect(await count('attempt')).toBe(1)
  expect(await getSkills(db, uid, 'go')).toMatchObject([{ tagId: 'maps', count: 0, dueAt: new Date(T0.getTime() + 24 * 3600_000) }])
})

test('returns pitfall events', async () => {
  const events = await recordAndLearn(
    db,
    uid,
    'go',
    content.problems['review.nil-map-write.001']!,
    { result: 'correct', keyResults: ['correct'] },
    T0,
  )
  expect(events).toContainEqual({ kind: 'pitfall', tagId: 'zero-value', event: 'first', count: 1 })
})

test('review service reports learned', async () => {
  const deps = { language: 'go' as const, content, db, grader: fakeGrader, limit: 3, now: () => T0 }
  const input = { problemId: 'review.nil-map-write.001', marks: [{ file: 'main.go', line: 18, reason: 'nil map write panics' }] }
  const r = await gradeReviewForUser(deps, uid, input, 'ko')
  expect(r.learned).toEqual([{ pitfallId: 'zero-value', name: expect.any(String), event: 'first' }])
  const again = await gradeReviewForUser(deps, uid, input, 'ko')
  expect(again.learned).toEqual([])
})

test('round extras round-trip and stay per round', async () => {
  expect(await getRoundExtras(db, uid, 'go', 'basics', 'maps')).toBeNull()
  await setRoundExtras(db, uid, 'go', 'basics', 'maps', ['quiz.maps.002'])
  await setRoundExtras(db, uid, 'go', 'basics', 'maps', ['review.nil-map-write.001', 'quiz.maps.002'])
  expect(await getRoundExtras(db, uid, 'go', 'basics', 'maps')).toEqual(['review.nil-map-write.001', 'quiz.maps.002'])
  expect(await getRoundExtras(db, uid, 'go', 'basics', 'maps-draft')).toBeNull()
  // 덧붙인 문제를 고르는 것만으로는 "이어서 하기" 위치가 생기지 않는다
  expect((await getHomeProgress(db, uid, 'go')).last).toBeNull()
})

test('learned concepts include completed rounds, the current round and counted concepts', async () => {
  const round = (id: string, concepts: string[]) => ({ id, concepts, card: 'card.maps.001', practice: [], assessment: [] })
  const c = {
    ...content,
    curriculum: { units: [{ id: 'u', title: { ko: '' }, rounds: [round('a', ['slices']), round('b', ['structs']), round('c', ['errors'])] }] },
  } as ContentBundle
  await completeRound(db, uid, 'go', 'u', 'a')
  await saveStep(db, uid, 'go', 'u', 'b', 1) // 열기만 하고 안 끝냄
  await recordAndLearn(db, uid, 'go', content.problems['quiz.maps.001']!, { result: 'correct' }, T0)
  const goQuiz = { ...content.problems['quiz.maps.001']!, id: 'quiz.goroutines.001', concepts: ['goroutines'] }
  await recordAndLearn(db, uid, 'go', goQuiz, { result: 'wrong' }, T0) // 틀리기만 한 개념(count 0)은 아님
  const learned = await getLearnedConcepts(db, uid, 'go', c, round('c', ['errors']))
  expect([...learned].sort()).toEqual(['errors', 'maps', 'slices'])
})

// 변경 리뷰는 레슨을 끝낸 구조만 섞는다. 열기만 했거나 다른 언어에서 끝낸 것은 세지 않는다.
test('finished concepts come from completed rounds with the time each was completed', async () => {
  const round = (id: string, concepts: string[]) => ({ id, concepts, card: 'card.maps.001', practice: [], assessment: [] })
  const c = { ...content, curriculum: { units: [{ id: 'u', title: { ko: '' }, rounds: [round('a', ['slices']), round('b', ['structs']), round('c', ['errors'])] }] } } as ContentBundle
  const before = Date.now()
  await completeRound(db, uid, 'go', 'u', 'a')
  await completeRound(db, uid, 'go', 'u', 'gone') // 콘텐츠에서 빠진 레슨
  await saveStep(db, uid, 'go', 'u', 'b', 1)
  await completeRound(db, uid, 'typescript', 'u', 'c')
  const finished = await getFinishedConcepts(db, uid, 'go', c)
  expect([...finished.keys()]).toEqual(['slices'])
  expect(finished.get('slices')!.getTime()).toBeGreaterThanOrEqual(before - 1000)
})

test('last attempts keep the latest time per problem', async () => {
  const later = new Date(T0.getTime() + 3600_000)
  await recordAndLearn(db, uid, 'go', content.problems['quiz.maps.001']!, { result: 'wrong' }, T0)
  await recordAndLearn(db, uid, 'go', content.problems['quiz.maps.001']!, { result: 'correct' }, later)
  expect(await getLastAttempts(db, uid, 'go')).toEqual(new Map([['quiz.maps.001', later]]))
})

test('openRoundExtras picks and stores on a fresh open and reuses on resume', async () => {
  const round = content.curriculum.units[0]!.rounds[0]!
  const learned = new Set(['maps'])
  // 회차에 없는 승인된 문제가 없으므로 새로 고르면 빈 목록이다. 저장된 목록을 심어 재사용을 본다.
  expect(await openRoundExtras(db, uid, 'go', content, 'basics', round, { resuming: false, learned, now: T0 })).toEqual([])
  expect(await getRoundExtras(db, uid, 'go', 'basics', round.id)).toEqual([])
  await setRoundExtras(db, uid, 'go', 'basics', round.id, ['quiz.maps.001', 'quiz.gone.001'])
  // 이어서 하기: 저장한 것을 그대로 (콘텐츠에서 빠진 문제는 버림)
  expect(await openRoundExtras(db, uid, 'go', content, 'basics', round, { resuming: true, learned, now: T0 })).toEqual(['quiz.maps.001'])
  expect(await storedRoundExtras(db, uid, 'go', content, 'basics', round.id)).toEqual(['quiz.maps.001'])
  // 새로 열기: 다시 고르고 덮어쓴다
  expect(await openRoundExtras(db, uid, 'go', content, 'basics', round, { resuming: false, learned, now: T0 })).toEqual([])
  expect(await storedRoundExtras(db, uid, 'go', content, 'basics', round.id)).toEqual([])
})

test('resuming without stored extras picks new ones', async () => {
  const round = content.curriculum.units[0]!.rounds[0]!
  expect(await openRoundExtras(db, uid, 'go', content, 'basics', round, { resuming: true, learned: new Set(), now: T0 })).toEqual([])
  expect(await getRoundExtras(db, uid, 'go', 'basics', round.id)).toEqual([])
})

test('review opens a day after solving, survives reload and is done once solved', async () => {
  const day = 86400_000
  const at = (d: number) => new Date(T0.getTime() + d * day)
  const quiz = content.problems['quiz.maps.001']!
  expect(await getReviewStatus(db, uid, 'go', content, T0)).toEqual({ due: 0, nextAt: null })
  await recordAndLearn(db, uid, 'go', quiz, { result: 'correct' }, T0)
  expect(await getReviewStatus(db, uid, 'go', content, at(0.9))).toEqual({ due: 0, nextAt: at(1) })
  expect(await openReview(db, uid, 'go', content, { resuming: false, now: at(0.9) })).toEqual([])
  expect(await getReviewStatus(db, uid, 'go', content, at(1))).toEqual({ due: 1, nextAt: null })

  const ids = await openReview(db, uid, 'go', content, { resuming: false, now: at(1) })
  expect(ids).toHaveLength(1)
  await recordAndLearn(db, uid, 'go', content.problems[ids[0]!]!, { result: 'wrong' }, at(1))
  // 풀고 나면 틀렸어도 오늘 할 복습은 끝이고, 새로고침(resuming)하면 푼 문제가 그대로 남아 있다.
  expect((await getReviewStatus(db, uid, 'go', content, at(1))).due).toBe(0)
  expect(await openReview(db, uid, 'go', content, { resuming: true, now: at(1) })).toEqual(ids)
  expect((await getHomeProgress(db, uid, 'go')).last).toBeNull() // 회차 진도는 건드리지 않는다
})

// 쉬는 날이 생기기 전에 저장된 기록: 어제 틀려서 오늘 다시 나오기로 한 문제. 화면이 알리는 때와 실제로 열리는 때가 같아야 한다.
test('a record saved before problems rested waits, and opens when the screen says', async () => {
  const at = (d: number) => new Date(T0.getTime() + d * 86400_000)
  const only = { ...content, problems: { 'quiz.maps.001': content.problems['quiz.maps.001']! } } as ContentBundle
  await recordAndLearn(db, uid, 'go', only.problems['quiz.maps.001']!, { result: 'correct' }, at(-9))
  await recordAndLearn(db, uid, 'go', only.problems['quiz.maps.001']!, { result: 'wrong' }, T0)
  expect((await getSkills(db, uid, 'go'))[0]).toMatchObject({ dueAt: at(1), updatedAt: T0 })

  expect(await getReviewStatus(db, uid, 'go', only, at(1))).toEqual({ due: 0, nextAt: at(3) })
  expect(await openReview(db, uid, 'go', only, { resuming: false, now: at(1) })).toEqual([])
  expect(await getReviewStatus(db, uid, 'go', only, at(3))).toEqual({ due: 1, nextAt: null })
  expect(await openReview(db, uid, 'go', only, { resuming: false, now: at(3) })).toEqual(['quiz.maps.001'])
})

test('line-only grading never counts the catch', async () => {
  const deps = { language: 'go' as const, content, db, grader: fakeGrader, limit: 0, now: () => T0 } // 한도 0 → 줄 위치 채점
  const marks = [
    { file: 'main.go', line: 18, reason: 'x' },
    { file: 'main.go', line: 5, reason: 'y' },
  ]
  const r = await gradeReviewForUser(deps, uid, { problemId: 'review.nil-map-write.001', marks }, 'ko')
  expect(r.mode).toBe('lines')
  expect(r.learned).toEqual([])
  expect((await getSkills(db, uid, 'go')).filter((s) => s.kind === 'pitfall')).toMatchObject([{ count: 0 }])
  // 틀린 표시가 없어도 줄 위치 채점은 partial이라 세지 않는다 (지시를 보지 못했다)
  const only = await gradeReviewForUser(deps, uid, { problemId: 'review.nil-map-write.001', marks: [marks[0]!] }, 'ko')
  expect(only.learned).toEqual([])
  expect((await getSkills(db, uid, 'go')).filter((s) => s.kind === 'pitfall')).toMatchObject([{ count: 0 }])
})
