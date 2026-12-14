import { sql } from 'drizzle-orm'
import { beforeEach, expect, test } from 'vitest'
import type { Curriculum } from '@/content/schema'
import { user } from '@/db/auth-schema'
import type { Db } from '@/db/client'
import { continueTarget } from '@/progress/continue'
import { completeRound, getHomeProgress, recordAttempt, saveStep } from '@/progress/repo'
import { testDb } from './helpers/db.ts'

let db: Db
const uid = 'u1'
const other = 'u2'
const t = (m: number) => new Date(Date.UTC(2026, 11, 14, 0, m))

beforeEach(async () => {
  db = await testDb()
  await db.insert(user).values([
    { id: uid, name: 'A', email: 'a@example.test' },
    { id: other, name: 'B', email: 'b@example.test' },
  ])
})

test('saveStep then getHomeProgress returns last position', async () => {
  await saveStep(db, uid, 'basics', 'maps', 3, t(0))
  expect(await getHomeProgress(db, uid)).toEqual({ last: { unitId: 'basics', roundId: 'maps', step: 3, completed: false }, completed: [] })
})

test('completeRound keeps first completedAt and marks completed', async () => {
  await completeRound(db, uid, 'basics', 'maps', t(1))
  await completeRound(db, uid, 'basics', 'maps', t(2))
  const p = await getHomeProgress(db, uid)
  expect(p.completed).toEqual(['basics/maps'])
  expect(p.last).toMatchObject({ unitId: 'basics', roundId: 'maps', completed: true })
  const r = (await db.execute(sql`select completed_at from round_progress`)) as unknown as { rows: { completed_at: Date }[] }
  expect(new Date(r.rows[0]!.completed_at).toISOString()).toBe(t(1).toISOString())
})

test('saveStep after completion keeps it completed', async () => {
  await completeRound(db, uid, 'basics', 'maps', t(1))
  await saveStep(db, uid, 'basics', 'maps', 2, t(2))
  const p = await getHomeProgress(db, uid)
  expect(p.completed).toEqual(['basics/maps'])
  expect(p.last).toEqual({ unitId: 'basics', roundId: 'maps', step: 2, completed: true })
})

test('last is the most recently updated round', async () => {
  await saveStep(db, uid, 'basics', 'maps', 2, t(5))
  await saveStep(db, uid, 'basics', 'slices', 1, t(3))
  expect((await getHomeProgress(db, uid)).last).toMatchObject({ roundId: 'maps', step: 2 })
  await saveStep(db, uid, 'basics', 'slices', 4, t(6))
  expect((await getHomeProgress(db, uid)).last).toMatchObject({ roundId: 'slices', step: 4 })
})

test('progress is per user', async () => {
  await saveStep(db, uid, 'basics', 'maps', 3, t(0))
  expect(await getHomeProgress(db, other)).toEqual({ last: null, completed: [] })
})

test('recordAttempt stores result', async () => {
  await recordAttempt(db, uid, { problemId: 'quiz.maps.001', type: 'quiz', result: 'correct' })
  const r = (await db.execute(sql`select user_id, problem_id, type, result from attempt`)) as unknown as { rows: unknown[] }
  expect(r.rows).toEqual([{ user_id: uid, problem_id: 'quiz.maps.001', type: 'quiz', result: 'correct' }])
})

const round = (id: string) => ({ id, concepts: [], card: `card.${id}`, practice: [], assessment: [] })
const curriculum: Curriculum = { units: [{ id: 'basics', title: { ko: '기초' }, rounds: [round('maps'), round('slices')] }] }

test.each([
  ['no last', null, null],
  ['unfinished round resumes at step', { unitId: 'basics', roundId: 'maps', step: 2, completed: false }, '/learn/basics/maps?step=2'],
  ['completed round goes to next round', { unitId: 'basics', roundId: 'maps', step: 4, completed: true }, '/learn/basics/slices'],
  ['completed last round has no target', { unitId: 'basics', roundId: 'slices', step: 1, completed: true }, null],
  ['round removed from curriculum', { unitId: 'gone', roundId: 'x', step: 1, completed: false }, null],
] as const)('continueTarget: %s', (_, last, href) => {
  expect(continueTarget(curriculum, last)?.href ?? null).toBe(href)
})
