import { sql } from 'drizzle-orm'
import { beforeAll, beforeEach, expect, test } from 'vitest'
import { buildContentBundle, type ContentBundle } from '@/content/build'
import { user } from '@/db/auth-schema'
import type { Db } from '@/db/client'
import { getSkills, recordAndLearn } from '@/mastery/repo'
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
  const events = await recordAndLearn(db, uid, content.problems['quiz.maps.001']!, { result: 'correct' }, T0)
  expect(await count('attempt')).toBe(1)
  expect(events).toEqual([{ kind: 'concept', tagId: 'maps', event: 'first', count: 1 }])
  const skills = await getSkills(db, uid)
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
    },
  ])
})

test('partial on a new tag writes no skill row', async () => {
  await recordAndLearn(db, uid, content.problems['quiz.maps.001']!, { result: 'partial' }, T0)
  expect(await count('attempt')).toBe(1)
  expect(await getSkills(db, uid)).toEqual([])
})

test('returns pitfall events', async () => {
  const events = await recordAndLearn(
    db,
    uid,
    content.problems['review.nil-map-write.001']!,
    { result: 'correct', issueResults: ['correct'] },
    T0,
  )
  expect(events).toContainEqual({ kind: 'pitfall', tagId: 'nil-map-write', event: 'first', count: 1 })
})

test('review service reports learned', async () => {
  const deps = { content, db, grader: fakeGrader, limit: 3, now: () => T0 }
  const input = { problemId: 'review.nil-map-write.001', marks: [{ file: 'main.go', line: 18, reason: 'nil map write panics' }] }
  const r = await gradeReviewForUser(deps, uid, input, 'ko')
  expect(r.learned).toEqual([{ pitfallId: 'nil-map-write', name: expect.any(String), event: 'first' }])
  const again = await gradeReviewForUser(deps, uid, input, 'ko')
  expect(again.learned).toEqual([])
})
