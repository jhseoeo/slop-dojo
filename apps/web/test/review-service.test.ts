import { sql } from 'drizzle-orm'
import { beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { buildContentBundle, type ContentBundle } from '@/content/build'
import { user } from '@/db/auth-schema'
import type { Db } from '@/db/client'
import { BilledGraderError, type ReviewGrader } from '@/review/ai'
import { fakeGrader } from '@/review/fake'
import { gradeByLines } from '@/review/grade'
import { gradeReviewForUser, revealReviewForUser, type ReviewDeps } from '@/review/service'
import { reserveGrading } from '@/grading/usage'
import { getSkills } from '@/mastery/repo'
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
const mk = (line: number, reason: string, file = 'main.go') => ({ file, line, reason })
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
  expect(r).toMatchObject({ retry: false, settled: true })
})

test('a wrong instruction on the right line keeps the issue, a wrong line has none', async () => {
  const grader: ReviewGrader = async (req) => req.marks.map((m) => ({ id: m.id, verdict: 'wrong', feedback: 'no' }))
  const r = await gradeReviewForUser(deps({ grader }), uid, input(mk(18, 'data race'), mk(5, 'x')), 'ko')
  expect(r.marks).toEqual([
    { verdict: 'wrong', issue: 0, feedback: 'no' },
    { verdict: 'wrong', feedback: 'no' },
  ])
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
  // 세지는 않고 하루 뒤 복습만 잡는다
  const skills = await getSkills(db, uid, 'go')
  expect(skills.length).toBeGreaterThan(0)
  expect(skills.every((s) => s.count === 0 && s.dueAt?.toISOString() === '2026-12-15T00:00:00.000Z')).toBe(true)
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
    { verdict: 'wrong', issue: 0, feedback: 'nope' },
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

describe('rewriting an answer', () => {
  const KEY_TEXT = '먼저 만들고 나서 횟수를 올려 줘'
  const grade = (reason: string, over: Partial<ReviewDeps> = {}, line = 18) => gradeReviewForUser(deps({ limit: 100, ...over }), uid, input(mk(line, reason)), 'ko')
  const at = (iso: string) => ({ now: () => new Date(iso) })

  test('the graded result never carries the answer key', async () => {
    for (const reason of ['x', '[partial] x', '[wrong] x']) expect(JSON.stringify(await grade(reason))).not.toContain(KEY_TEXT)
  })

  test('the key is given only after an attempt', async () => {
    await expect(revealReviewForUser(deps(), uid, 'review.nil-map-write.001', 'ko')).rejects.toThrow('E_BAD_INPUT')
    await grade('[wrong] x')
    const { key: [first] } = await revealReviewForUser(deps(), uid, 'review.nil-map-write.001', 'ko')
    expect(first!.instruction).toContain(KEY_TEXT)
    expect(first!.card).toMatchObject({ id: 'card.maps.001', title: 'map' })
    await expect(revealReviewForUser(deps(), uid, 'brief.nil-map-write.001', 'ko')).rejects.toThrow('E_BAD_INPUT')
    await expect(revealReviewForUser(deps(), uid, null, 'ko')).rejects.toThrow('E_BAD_INPUT')
  })

  test.each(['[wrong] x', '[partial] x'])('after "%s" a right rewrite changes neither count nor review date', async (first) => {
    await grade(first)
    const before = await getSkills(db, uid, 'go')
    const r = await grade('right', at(`${DAY}T01:00:00Z`))
    expect(r).toMatchObject({ retry: true, settled: true, learned: [], marks: [{ verdict: 'correct' }] })
    expect(await getSkills(db, uid, 'go')).toEqual(before)
    expect(before.every((s) => s.count === 0)).toBe(true)
  })

  test('a wrong rewrite does not undo a right first answer', async () => {
    await grade('right')
    const before = await getSkills(db, uid, 'go')
    expect((await grade('[wrong] x', at(`${DAY}T01:00:00Z`))).retry).toBe(true)
    expect(await getSkills(db, uid, 'go')).toEqual(before)
  })

  test('the review a day later is a new first answer, even if rewrites came in between', async () => {
    await grade('[wrong] x')
    await grade('right', at(`${DAY}T15:00:00Z`))
    const r = await grade('right', at('2026-12-15T00:00:00Z'))
    expect(r.retry).toBe(false)
    expect(r.learned).toMatchObject([{ event: 'first' }])
  })

  test('an instruction the AI could not grade is not the first answer yet', async () => {
    const r = await grade('right', { limit: 0 })
    expect(r).toMatchObject({ fallback: 'limit', retry: false, settled: false })
    expect((await grade('right')).learned).toMatchObject([{ event: 'first' }])
  })

  test('a wrong line found by position alone is the first answer', async () => {
    expect(await grade('x', { limit: 0 }, 5)).toMatchObject({ settled: true })
    expect((await grade('right')).retry).toBe(true)
  })

  test('seeing the key before any grading settles the first answer', async () => {
    await grade('x', { limit: 0 })
    await revealReviewForUser(deps(), uid, 'review.nil-map-write.001', 'ko')
    expect(await grade('copied')).toMatchObject({ retry: true, learned: [] })
  })
})

// 실제 콘텐츠에 적힌 받아 줄 줄을 모두 본다.
describe('lines outside the key where the right instruction also fits', () => {
  let real: ContentBundle
  beforeAll(async () => {
    real = await buildContentBundle('../../content/go', { includeCandidates: true })
  })
  const places = () =>
    Object.values(real.problems).flatMap((p) => (p.type === 'review' ? p.review.issues.flatMap((is, issue) => (is.alsoLines ?? []).map((a) => ({ problemId: p.id, issue, is, line: a.line, file: a.file ?? is.file }))) : []))
  // 답마다 첫 답이 되도록 사용자를 새로 만든다.
  let n = 0
  const grade = async (problemId: string, marks: ReturnType<typeof mk>[], grader: ReviewGrader = fakeGrader) => {
    const id = `also-${n++}`
    await db.insert(user).values({ id, name: 'A', email: `${id}@example.test` })
    return { r: await gradeReviewForUser(deps({ content: real, grader }), id, { problemId, marks }, 'ko'), skills: await getSkills(db, id, 'go') }
  }

  test('get the same verdict, record and review date as the key line', async () => {
    expect(places().length).toBeGreaterThan(0)
    for (const { problemId, issue, is, line, file } of places()) {
      for (const say of ['고쳐 줘', '[partial] 고쳐 줘', '[wrong] 고쳐 줘', '[fail] 고쳐 줘']) {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {})
        const there = await grade(problemId, [mk(line, say, file)])
        const key = await grade(problemId, [mk(is.lines[0], say, is.file)])
        error.mockRestore()
        expect(there, `${problemId}:${line} ${say}`).toEqual(key)
        expect(there.r.marks[0]!.issue, `${problemId}:${line}`).toBe(issue)
      }
    }
  })

  test('the model gets the line that was clicked, aimed at the issue', async () => {
    const seen = vi.fn(fakeGrader)
    for (const { problemId, issue, line, file } of places()) {
      await grade(problemId, [mk(line, 'x', file)], seen)
      expect(seen.mock.lastCall![0].marks).toEqual([{ id: 0, file, line, reason: 'x', target: issue }])
    }
  })

  test('with the key line in the same answer, one is right and the other already caught', async () => {
    for (const { problemId, issue, is, line, file } of places()) {
      const { r } = await grade(problemId, [mk(line, 'x', file), mk(is.lines[0], 'x', is.file)])
      expect(r.marks, `${problemId}:${line}`).toMatchObject([{ verdict: 'correct', issue }, { verdict: 'neutral', issue }])
      const late = await grade(problemId, [mk(line, '[wrong] x', file), mk(is.lines[0], 'x', is.file)])
      expect(late.r.marks, `${problemId}:${line}`).toMatchObject([{ verdict: 'wrong', issue }, { verdict: 'correct', issue }])
    }
  })

  test('every other line is still off the key', async () => {
    for (const p of Object.values(real.problems)) {
      if (p.type !== 'review' || p.review.clean) continue
      for (const { name, content } of p.files.code!) {
        const lines = content.trimEnd().split('\n').length
        const taken = p.review.issues.flatMap((is) => [
          ...(is.file === name ? Array.from({ length: is.lines[1] - is.lines[0] + 1 }, (_, k) => is.lines[0] + k) : []),
          ...(is.alsoLines ?? []).filter((a) => (a.file ?? is.file) === name).map((a) => a.line),
        ])
        expect(new Set(taken).size, `${p.id} ${name}`).toBe(taken.length) // 한 줄은 한 정답에만 걸린다
        const off = Array.from({ length: lines }, (_, k) => k + 1).filter((l) => !taken.includes(l))
        expect(gradeByLines(p.review.issues, off.map((l) => mk(l, 'x', name))), `${p.id} ${name}`).toEqual(off.map(() => ({ verdict: 'wrong' })))
      }
    }
  })
})

describe('nothing to fix', () => {
  const CLEAN = 'review.slice-window.006'
  const ISSUE = 'review.nil-map-write.001'
  let real: ContentBundle
  beforeAll(async () => {
    real = await buildContentBundle('../../content/go', { includeCandidates: true })
  })
  const grader = vi.fn(fakeGrader)
  const grade = (problemId: string, over: Partial<ReviewDeps>, ...marks: ReturnType<typeof mk>[]) =>
    gradeReviewForUser(deps({ content: real, grader, limit: 0, ...over }), uid, { problemId, marks, ...(marks.length === 0 && { nothing: true }) }, 'ko')
  const attempts = () => rows<{ result: string; detail: object }>(sql`select result, detail from attempt order by id`)

  test('clean code: "nothing to fix" is right, with the notes and no model, budget or skills', async () => {
    const r = await grade(CLEAN, {})
    expect(r).toMatchObject({ mode: 'code', marks: [], retry: false, settled: true, learned: [] })
    expect(r.fallback).toBeUndefined()
    expect(r.clean!.map((n) => n.lines)).toEqual([[13, 13], [21, 21]])
    expect((await attempts())[0]!.result).toBe('correct')
    expect(await getSkills(db, uid, 'go')).toEqual([])
    expect(await rows(sql`select * from grading_usage`)).toEqual([])
    expect(grader).not.toHaveBeenCalled()
  })

  test('clean code with marks: neutral, partial, still no model; a later answer is a retry', async () => {
    const r = await grade(CLEAN, {}, mk(13, 'slices.Clone으로 복사해 줘'), mk(28, 'x'))
    expect(r).toMatchObject({ mode: 'code', marks: [{ verdict: 'neutral' }, { verdict: 'neutral' }], settled: true })
    expect(r.clean).toHaveLength(2)
    expect((await attempts())[0]).toMatchObject({ result: 'partial', detail: { marks: [{ line: 13, reason: 'slices.Clone으로 복사해 줘' }, {}] } })
    expect(await getSkills(db, uid, 'go')).toEqual([])
    expect((await grade(CLEAN, {})).retry).toBe(true)
    expect(grader).not.toHaveBeenCalled()
  })

  test('"nothing to fix" on code with an issue is a wrong first answer that gives nothing away', async () => {
    const r = await grade(ISSUE, { content })
    expect(r).toEqual({ mode: 'code', marks: [], retry: false, settled: true, learned: [] })
    expect((await attempts())[0]!.result).toBe('wrong')
    const skills = await getSkills(db, uid, 'go')
    expect(skills.length).toBeGreaterThan(0)
    expect(skills.every((s) => s.count === 0 && s.dueAt?.toISOString() === '2026-12-15T00:00:00.000Z')).toBe(true)
    expect(await grade(ISSUE, { content, limit: 1 }, mk(18, 'right'))).toMatchObject({ retry: true, marks: [{ verdict: 'correct' }] })
    expect(await getSkills(db, uid, 'go')).toEqual(skills)
  })

  test('no marks without saying so, or both at once, is bad input', async () => {
    for (const bad of [{ marks: [] }, { marks: [mk(18, 'x')], nothing: true }, { marks: [], nothing: false }]) {
      await expect(gradeReviewForUser(deps(), uid, { problemId: ISSUE, ...bad }, 'ko')).rejects.toThrow('E_BAD_INPUT')
    }
  })
})
