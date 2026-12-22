import { sql } from 'drizzle-orm'
import { beforeEach, expect, test } from 'vitest'
import type { Curriculum } from '@/content/schema'
import { user } from '@/db/auth-schema'
import type { Db } from '@/db/client'
import { continueTarget } from '@/progress/continue'
import { completeRound, getHomeProgress, getLastPosition, saveStep } from '@/progress/repo'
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
  await saveStep(db, uid, 'go', 'basics', 'maps', 3, t(0))
  expect(await getHomeProgress(db, uid, 'go')).toEqual({ last: { unitId: 'basics', roundId: 'maps', step: 3, completed: false }, completed: [] })
})

test('completeRound keeps first completedAt and marks completed', async () => {
  await completeRound(db, uid, 'go', 'basics', 'maps', t(1))
  await completeRound(db, uid, 'go', 'basics', 'maps', t(2))
  const p = await getHomeProgress(db, uid, 'go')
  expect(p.completed).toEqual(['basics/maps'])
  expect(p.last).toMatchObject({ unitId: 'basics', roundId: 'maps', completed: true })
  const r = (await db.execute(sql`select completed_at from round_progress`)) as unknown as { rows: { completed_at: Date }[] }
  expect(new Date(r.rows[0]!.completed_at).toISOString()).toBe(t(1).toISOString())
})

test('saveStep after completion keeps it completed', async () => {
  await completeRound(db, uid, 'go', 'basics', 'maps', t(1))
  await saveStep(db, uid, 'go', 'basics', 'maps', 2, t(2))
  const p = await getHomeProgress(db, uid, 'go')
  expect(p.completed).toEqual(['basics/maps'])
  expect(p.last).toEqual({ unitId: 'basics', roundId: 'maps', step: 2, completed: true })
})

test('last is the most recently updated round', async () => {
  await saveStep(db, uid, 'go', 'basics', 'maps', 2, t(5))
  await saveStep(db, uid, 'go', 'basics', 'slices', 1, t(3))
  expect((await getHomeProgress(db, uid, 'go')).last).toMatchObject({ roundId: 'maps', step: 2 })
  await saveStep(db, uid, 'go', 'basics', 'slices', 4, t(6))
  expect((await getHomeProgress(db, uid, 'go')).last).toMatchObject({ roundId: 'slices', step: 4 })
})

test('progress is per user', async () => {
  await saveStep(db, uid, 'go', 'basics', 'maps', 3, t(0))
  expect(await getHomeProgress(db, other, 'go')).toEqual({ last: null, completed: [] })
})

test('progress is per language; the same unit/round ids do not collide', async () => {
  await completeRound(db, uid, 'go', 'basics', 'maps', t(1))
  await saveStep(db, uid, 'python', 'basics', 'maps', 2, t(2))
  expect(await getHomeProgress(db, uid, 'go')).toEqual({
    last: { unitId: 'basics', roundId: 'maps', step: 1, completed: true },
    completed: ['basics/maps'],
  })
  expect(await getHomeProgress(db, uid, 'python')).toEqual({
    last: { unitId: 'basics', roundId: 'maps', step: 2, completed: false },
    completed: [],
  })
})

test('getLastPosition is the latest round across languages', async () => {
  expect(await getLastPosition(db, uid)).toBeNull()
  await saveStep(db, uid, 'go', 'basics', 'maps', 2, t(1))
  await saveStep(db, uid, 'python', 'intro', 'lists', 1, t(2))
  expect(await getLastPosition(db, uid)).toEqual({ language: 'python', unitId: 'intro', roundId: 'lists', step: 1, completed: false })
  await saveStep(db, uid, 'go', 'basics', 'maps', 3, t(3))
  expect(await getLastPosition(db, uid)).toMatchObject({ language: 'go', step: 3 })
})

const round = (id: string) => ({ id, concepts: [], card: `card.${id}`, practice: [], assessment: [] })
const curriculum: Curriculum = { units: [{ id: 'basics', title: { ko: '기초' }, rounds: [round('maps'), round('slices')] }] }

test.each([
  ['no last', null, [], null],
  ['unfinished round resumes at step', { unitId: 'basics', roundId: 'maps', step: 2, completed: false }, [], '/learn/go/basics/maps?step=2'],
  ['completed round goes to next round', { unitId: 'basics', roundId: 'maps', step: 4, completed: true }, ['basics/maps'], '/learn/go/basics/slices'],
  ['next round already done has no target', { unitId: 'basics', roundId: 'maps', step: 1, completed: true }, ['basics/maps', 'basics/slices'], null],
  ['last round done goes back to a skipped one', { unitId: 'basics', roundId: 'slices', step: 1, completed: true }, ['basics/slices'], '/learn/go/basics/maps'],
  ['round removed from curriculum', { unitId: 'gone', roundId: 'x', step: 1, completed: false }, ['basics/maps'], '/learn/go/basics/slices'],
] as const)('continueTarget: %s', (_, last, completed, href) => {
  expect(continueTarget('go', curriculum, { last, completed: [...completed] })?.href ?? null).toBe(href)
})
