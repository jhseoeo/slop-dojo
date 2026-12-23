// 새로고침한 뒤 끝 화면에서 다시 보는 답. 시도 기록만으로 첫 답을 되살리고, 답을 연 문제에만 정답 키를 싣는다.
import { beforeAll, beforeEach, expect, test } from 'vitest'
import { gradeBriefForUser, revealBriefForUser } from '@/brief/service'
import { fakeBriefGrader } from '@/brief/fake'
import { buildContentBundle, type ContentBundle } from '@/content/build'
import { problemLabel } from '@/content/label'
import { user } from '@/db/auth-schema'
import type { Db } from '@/db/client'
import { openedNames, savedAnswer } from '@/learn/savedAnswer'
import { getReviewAttempts, getSkills, openReview } from '@/mastery/repo'
import type { AnswerDetail, AttemptRow } from '@/progress/results'
import { fakeGrader } from '@/review/fake'
import { gradeReviewForUser, revealReviewForUser } from '@/review/service'
import { testDb } from './helpers/db.ts'

const REVIEW = 'review.nil-map-write.001'
const BRIEF = 'brief.nil-map-write.001'
let content: ContentBundle
let db: Db
const now = () => new Date('2026-12-14T00:00:00Z')
const deps = () => ({ language: 'go' as const, content, db, limit: 100, now })
const saved = async (id: string) => savedAnswer(content, content.problems[id]!, (await getReviewAttempts(db, 'u1', 'go')).get(id) ?? [], 'ko')
const row = (type: string, result: AttemptRow['result'], detail: AnswerDetail | null = null): AttemptRow => ({ problemId: 'p', type, result, detail })

beforeAll(async () => {
  content = await buildContentBundle('test/fixtures/content/go', { includeCandidates: false })
})
beforeEach(async () => {
  db = await testDb()
  await db.insert(user).values({ id: 'u1', name: 'A', email: 'a@example.test' })
  await openReview(db, 'u1', 'go', content, { resuming: false, now: new Date('2026-12-13T23:59:00Z') })
})

const review = (reason: string) => gradeReviewForUser({ ...deps(), grader: fakeGrader }, 'u1', { problemId: REVIEW, marks: [{ file: 'main.go', line: 18, reason }] }, 'ko')

test('a review comes back with its first answer, and with the key only once it was opened', async () => {
  expect(await saved(REVIEW)).toBeUndefined()
  await review('[wrong] first')
  await review('[partial] second')
  const before = await saved(REVIEW)
  expect(before).toMatchObject({ type: 'review', key: null, first: [{ line: 18, reason: '[wrong] first', graded: { verdict: 'wrong', issue: 0, feedback: 'fake wrong' } }] })
  expect(openedNames(before)).toBeNull()
  await revealReviewForUser(deps(), 'u1', REVIEW, 'ko')
  const skills = await getSkills(db, 'u1', 'go')
  const after = await saved(REVIEW)
  expect(after).toMatchObject({ first: [{ reason: '[wrong] first' }], key: [{ card: { id: 'card.maps.001' } }] })
  expect(openedNames(after)).toHaveLength(1)
  expect(await getSkills(db, 'u1', 'go')).toEqual(skills)
})

test('a brief comes back with the lines and verdicts of the first answer', async () => {
  const grade = (...lines: string[]) => gradeBriefForUser({ ...deps(), grader: fakeBriefGrader }, 'u1', { problemId: BRIEF, lines }, 'ko')
  await grade('[ok] a', '[partial] b')
  expect(await saved(BRIEF)).toMatchObject({ key: null })
  await grade('[ok] a', '[ok] c')
  await revealBriefForUser(deps(), 'u1', BRIEF, 'ko')
  expect(await saved(BRIEF)).toMatchObject({
    first: { lines: ['[ok] a', '[partial] b'], work: [{ verdict: 'covered', box: 0, said: '[ok] a' }, { verdict: 'partial', box: 1, said: '[partial] b', feedback: 'fake partial' }] },
  })
  expect(openedNames(await saved(BRIEF))).toHaveLength(2)
})

test('a quiz keeps the picked choice; older rows only know it when it was right', async () => {
  const quiz = content.problems['quiz.maps.001']!
  if (quiz.type !== 'quiz') throw new Error('fixture changed')
  const at = (r: AttemptRow) => savedAnswer(content, quiz, [r], 'ko')
  expect(await at(row('quiz', 'wrong', { picked: 2 }))).toEqual({ type: 'quiz', picked: 2 })
  expect(await at(row('quiz', 'correct'))).toEqual({ type: 'quiz', picked: quiz.quiz.answer })
  expect(await at(row('quiz', 'wrong'))).toEqual({ type: 'quiz', picked: -1 })
})

test('code with nothing to fix is always open once answered, and has no name to show', async () => {
  const s = await savedAnswer(content, content.problems['review.zero-value.002']!, [row('review', 'partial', { mode: 'code', marks: [{ verdict: 'neutral', issue: null, file: 'main.go', line: 8, reason: 'x' }] })], 'ko')
  expect(s).toMatchObject({ key: null, result: { clean: expect.any(Array) } })
  expect(openedNames(s)).toEqual([])
})

test('every real problem has a short label taken from what the learner reads', async () => {
  const real = await buildContentBundle('../../content/go', { includeCandidates: true })
  const labels = Object.values(real.problems).map((p) => problemLabel(p, 'ko'))
  for (const l of labels) {
    expect(l.length).toBeGreaterThan(5)
    expect(l.length).toBeLessThan(80)
  }
})
