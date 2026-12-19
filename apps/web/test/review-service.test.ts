import { sql } from 'drizzle-orm'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { buildContentBundle, type ContentBundle } from '@/content/build'
import { user } from '@/db/auth-schema'
import type { Db } from '@/db/client'
import { BilledGraderError, type ReviewGrader } from '@/review/ai'
import { fakeGrader } from '@/review/fake'
import { gradeReviewForUser, type ReviewDeps } from '@/review/service'
import { reserveGrading } from '@/grading/usage'
import { testDb } from './helpers/db.ts'

let content: ContentBundle
let db: Db
const uid = 'u1'
const DAY = '2026-12-14'

beforeAll(async () => {
  content = await buildContentBundle('test/fixtures/content/go', { includeCandidates: false })
})
beforeEach(async () => {
  db = await testDb()
  await db.insert(user).values({ id: uid, name: 'A', email: 'a@example.test' })
})

const deps = (over: Partial<ReviewDeps> = {}): ReviewDeps => ({
  language: 'go',
  content,
  db,
  grader: fakeGrader,
  limit: 3,
  now: () => new Date(`${DAY}T00:00:00Z`),
  ...over,
})
const mk = (line: number, reason: string) => ({ file: 'main.go', line, reason })
const input = (...marks: ReturnType<typeof mk>[]) => ({ problemId: 'review.nil-map-write.001', marks })
const rows = async <T>(q: ReturnType<typeof sql>) => ((await db.execute(q)) as unknown as { rows: T[] }).rows

test('AI verdicts replace line verdicts', async () => {
  const r = await gradeReviewForUser(deps(), uid, input(mk(18, '[partial] panic'), mk(32, '[good] x')), 'ko')
  expect(r.mode).toBe('ai')
  expect(r.fallback).toBeUndefined()
  expect(r.marks).toEqual([
    { verdict: 'partial', issue: 0, feedback: 'fake partial' },
    { verdict: 'neutral', feedback: 'fake neutral' },
  ])
  expect(r.issues).toHaveLength(1)
})

test('AI wrong on a targeted mark drops the issue link', async () => {
  const grader: ReviewGrader = async (req) => req.marks.map((m) => ({ id: m.id, verdict: 'wrong', feedback: 'no' }))
  const r = await gradeReviewForUser(deps({ grader }), uid, input(mk(18, 'data race')), 'ko')
  expect(r.marks).toEqual([{ verdict: 'wrong', feedback: 'no' }])
})

test('falls back to lines and refunds when grader fails', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const r = await gradeReviewForUser(deps({ grader: async () => Promise.reject(new Error('boom')) }), uid, input(mk(18, 'x')), 'ko')
  expect(r).toMatchObject({ mode: 'lines', fallback: 'error', marks: [{ verdict: 'partial', issue: 0 }] })
  expect(error).toHaveBeenCalled()
  error.mockRestore()
  for (let i = 0; i < 3; i++) expect(await reserveGrading(db, uid, DAY, 3)).toBe(true)
})

test('billed grader failure falls back to lines without refunding', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const grader: ReviewGrader = async () => Promise.reject(new BilledGraderError('bad output'))
  const r = await gradeReviewForUser(deps({ grader, limit: 1 }), uid, input(mk(18, 'x')), 'ko')
  expect(r).toMatchObject({ mode: 'lines', fallback: 'error' })
  error.mockRestore()
  expect(await reserveGrading(db, uid, DAY, 1)).toBe(false)
})

test('limit reached grades by lines without calling the grader', async () => {
  const grader = vi.fn(fakeGrader)
  const r = await gradeReviewForUser(deps({ grader, limit: 0 }), uid, input(mk(18, 'x')), 'ko')
  expect(grader).not.toHaveBeenCalled()
  expect(r).toMatchObject({ mode: 'lines', fallback: 'limit', marks: [{ verdict: 'partial', issue: 0 }] })
})

test('fallback marks are partial and recorded as partial', async () => {
  await gradeReviewForUser(deps({ limit: 0 }), uid, input(mk(18, 'x')), 'ko')
  const [a] = await rows<{ result: string }>(sql`select result from attempt`)
  expect(a!.result).toBe('partial')
  expect(await rows(sql`select * from skill`)).toEqual([])
})

function wideContent(): ContentBundle {
  const wide = structuredClone(content)
  const p = wide.problems['review.nil-map-write.001']!
  if (p.type !== 'review') throw new Error('fixture changed')
  p.review.issues[0]!.lines = [17, 18]
  return wide
}

test('every mark in an issue range is judged; the best one owns the issue', async () => {
  const grader = vi.fn(fakeGrader)
  const r = await gradeReviewForUser(deps({ content: wideContent(), grader }), uid, input(mk(17, 'a'), mk(18, 'b')), 'ko')
  expect(grader.mock.calls[0]![0].marks).toEqual([
    { id: 0, file: 'main.go', line: 17, reason: 'a', target: 0 },
    { id: 1, file: 'main.go', line: 18, reason: 'b', target: 0 },
  ])
  expect(r.marks).toEqual([
    { verdict: 'correct', issue: 0, feedback: 'fake correct' },
    { verdict: 'neutral', issue: 0, feedback: 'fake correct' },
  ])
})

test('a right reason on the second mark of an issue still counts', async () => {
  const grader: ReviewGrader = async (req) =>
    req.marks.map((m) => ({ id: m.id, verdict: m.reason === 'right' ? 'correct' : 'wrong', feedback: m.reason }))
  const r = await gradeReviewForUser(deps({ content: wideContent(), grader }), uid, input(mk(17, 'nope'), mk(18, 'right')), 'ko')
  expect(r.marks).toEqual([
    { verdict: 'wrong', feedback: 'nope' },
    { verdict: 'correct', issue: 0, feedback: 'right' },
  ])
})

test('records a review attempt with mark details', async () => {
  await gradeReviewForUser(deps(), uid, input(mk(18, '[partial] panic'), mk(32, '[good] x')), 'ko')
  const [a] = await rows<{ type: string; result: string; detail: { mode: string; marks: { verdict: string; reason: string }[] } }>(
    sql`select type, result, detail from attempt`,
  )
  expect(a).toMatchObject({ type: 'review', result: 'partial' })
  expect(a!.detail.mode).toBe('ai')
  expect(a!.detail.marks[1]).toMatchObject({ verdict: 'neutral', reason: '[good] x', line: 32 })
})

test.each([
  ['all issues correct, no wrong', [mk(18, 'x')], 'correct'],
  ['issue correct but a wrong mark too', [mk(18, 'x'), mk(5, 'y')], 'partial'],
  ['only off-key wrong', [mk(5, 'y')], 'wrong'],
] as const)('attempt result: %s', async (_, marks, want) => {
  await gradeReviewForUser(deps(), uid, input(...marks), 'ko')
  const [a] = await rows<{ result: string }>(sql`select result from attempt`)
  expect(a!.result).toBe(want)
})

test('rejects forged input before reserving', async () => {
  await expect(gradeReviewForUser(deps(), uid, { problemId: 'nope', marks: [mk(1, 'x')] }, 'ko')).rejects.toThrow('E_BAD_INPUT')
  expect(await rows(sql`select * from grading_usage`)).toEqual([])
})
