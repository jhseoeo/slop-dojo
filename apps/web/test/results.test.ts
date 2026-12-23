// 끝 화면의 결과를 시도 기록에서 되살리기 (새로고침, 이어서 하기).
import { beforeAll, beforeEach, describe, expect, test } from 'vitest'
import { buildContentBundle, type ContentBundle } from '@/content/build'
import { user } from '@/db/auth-schema'
import type { Db } from '@/db/client'
import { getReviewAttempts, getRoundOutcomes, openReview, openRoundExtras, outcomesOf, recordAndLearn } from '@/mastery/repo'
import { mergeOutcome, resumeStep, stepOutcome, type AnswerDetail, type AttemptRow } from '@/progress/results'
import { testDb } from './helpers/db.ts'

const row = (type: string, result: AttemptRow['result'], detail: AnswerDetail | null = null): AttemptRow => ({ problemId: 'p', type, result, detail })
const mark = (verdict: string, issue: number | null = null) => ({ verdict, issue })

describe('stepOutcome', () => {
  test('nothing answered or graded', () => {
    expect(stepOutcome([], 0)).toBeNull()
    expect(stepOutcome([row('brief', 'partial', { ungraded: true, fallback: 'error' })], 2)).toBeNull()
  })
  test('a quiz keeps its first answer', () => {
    expect(stepOutcome([row('quiz', 'wrong'), row('quiz', 'correct')], 0)).toEqual({ result: 'wrong', fixed: false, settled: true })
  })
  test('a write passes once any run passed', () => {
    expect(stepOutcome([row('write', 'wrong')], 0)!.result).toBe('wrong')
    expect(stepOutcome([row('write', 'wrong'), row('write', 'correct'), row('write', 'wrong')], 0)!.result).toBe('correct')
  })
  test('a review is fixed when rewrites together cover every issue', () => {
    const first = row('review', 'partial', { marks: [mark('correct', 0), mark('partial', 1)] })
    expect(stepOutcome([first], 2)).toEqual({ result: 'partial', fixed: false, settled: true })
    expect(stepOutcome([first, row('review', 'partial', { retry: true, marks: [mark('correct', 1)] })], 2)).toEqual({ result: 'partial', fixed: true, settled: true })
  })
  test('an answer the AI could not grade gives way to the next one', () => {
    const lines = row('review', 'wrong', { fallback: 'error', marks: [mark('partial', 0)] })
    expect(stepOutcome([lines], 1)).toMatchObject({ result: 'wrong', settled: false })
    expect(stepOutcome([lines, row('review', 'correct', { marks: [mark('correct', 0)] })], 1)).toEqual({ result: 'correct', fixed: false, settled: true })
  })
  test('covered conditions add up', () => {
    const c = (...v: string[]) => v.map((verdict) => ({ verdict }))
    const rows = [row('brief', 'wrong', { conditions: c('covered', 'missed') }), row('brief', 'partial', { retry: true, conditions: c('partial', 'covered') })]
    expect(stepOutcome(rows, 2)).toEqual({ result: 'wrong', fixed: true, settled: true })
  })
})

test('mergeOutcome keeps the first answer and marks a later correct one as fixed', () => {
  const wrong = { result: 'wrong' as const, fixed: false, settled: true }
  expect(mergeOutcome(undefined, undefined, 'review')).toBeNull()
  expect(mergeOutcome(undefined, { result: 'partial' }, 'review')).toEqual({ result: 'partial', fixed: false })
  expect(mergeOutcome(wrong, undefined, 'review')).toEqual(wrong)
  expect(mergeOutcome(wrong, { result: 'correct' }, 'review')).toEqual({ result: 'wrong', fixed: true })
  expect(mergeOutcome(wrong, { result: 'correct' }, 'quiz')).toMatchObject({ result: 'wrong', fixed: false })
  expect(mergeOutcome({ ...wrong, settled: false }, { result: 'correct' }, 'write')).toEqual({ result: 'correct', fixed: false })
})

test('a clean review keeps its first answer: the notes were already shown', () => {
  const marked = { result: 'partial' as const, fixed: false, settled: true, clean: true as const }
  expect(mergeOutcome(undefined, { result: 'partial', clean: true }, 'review')).toEqual({ result: 'partial', fixed: false, clean: true })
  expect(mergeOutcome(marked, { result: 'correct', clean: true }, 'review')).toEqual(marked)
})

test('resumeStep skips answered steps, so a problem added in the middle does not send people back', () => {
  const ids = ['card', 'newquiz', 'r1', 'r2', 'brief'] // newquiz가 생기기 전에는 r1이 2, r2가 3, brief가 4였다
  const at = (step: number, ...done: string[]) => resumeStep(ids, step, (id) => done.includes(id))
  expect(at(1)).toBe(1)
  expect(at(2)).toBe(2) // r1을 열어 둔 채였으면 새 문제부터
  expect(at(3, 'r1')).toBe(4)
  expect(at(4, 'r1', 'r2')).toBe(5)
  expect(at(5, 'r1', 'r2', 'brief')).toBe(5)
  expect(at(9)).toBe(5)
})

describe('getRoundOutcomes', () => {
  let content: ContentBundle
  let db: Db
  const at = (m: number) => new Date(Date.UTC(2026, 11, 22, 0, m))
  beforeAll(async () => {
    content = await buildContentBundle('../../content/go', { includeCandidates: true })
  })
  beforeEach(async () => {
    db = await testDb()
    await db.insert(user).values({ id: 'u1', name: 'A', email: 'a@example.test' })
  })

  test('counts answers since the lesson was opened anew, across reloads', async () => {
    const round = content.curriculum.units.flatMap((u) => u.rounds).find((r) => r.id === 'slice-window')!
    const open = (resuming: boolean, m: number) => openRoundExtras(db, 'u1', 'go', content, 'review', round, { resuming, learned: new Set(), now: at(m) })
    const outcomes = () => getRoundOutcomes(db, 'u1', 'go', content, 'review', round.id)
    expect(await outcomes()).toEqual({})
    await open(false, 0)
    await recordAndLearn(db, 'u1', 'go', content.problems['quiz.slices.001']!, { result: 'wrong' }, at(1))
    await open(true, 2) // 새로고침
    expect(await outcomes()).toEqual({ 'quiz.slices.001': { result: 'wrong', fixed: false, settled: true } })
    await open(false, 3) // 처음부터 다시 열면 비운다
    expect(await outcomes()).toEqual({})
  })

  test('"nothing to fix" answers survive a reload', async () => {
    await openReview(db, 'u1', 'go', content, { resuming: false, now: at(0) })
    const record = (id: string, result: 'correct' | 'partial' | 'wrong', m: number, detail: object) => recordAndLearn(db, 'u1', 'go', content.problems[id]!, { result, detail }, at(m))
    await record('review.slice-window.006', 'partial', 1, { mode: 'code', marks: [mark('neutral')] })
    await record('review.value-copy.004', 'wrong', 2, { mode: 'code', marks: [] })
    await record('review.value-copy.004', 'correct', 3, { mode: 'ai', retry: true, marks: [mark('correct', 0)] })
    expect(outcomesOf(content, await getReviewAttempts(db, 'u1', 'go'))).toEqual({
      'review.slice-window.006': { result: 'partial', fixed: false, settled: true, clean: true },
      'review.value-copy.004': { result: 'wrong', fixed: true, settled: true },
    })
  })

  test('reviews keep their own list', async () => {
    await openReview(db, 'u1', 'go', content, { resuming: false, now: at(0) })
    await recordAndLearn(db, 'u1', 'go', content.problems['quiz.maps.001']!, { result: 'correct' }, at(1))
    expect(outcomesOf(content, await getReviewAttempts(db, 'u1', 'go'))).toMatchObject({ 'quiz.maps.001': { result: 'correct' } })
  })
})
