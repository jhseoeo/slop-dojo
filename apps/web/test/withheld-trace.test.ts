// 틀린 지시의 채점 글이 정답을 말해서 모두 가려졌을 때만 따라가 볼 상황(issue.trace)을 보낸다.
import { beforeAll, beforeEach, expect, test } from 'vitest'
import { buildContentBundle, type ContentBundle } from '@/content/build'
import { toProblemView } from '@/content/views'
import { user } from '@/db/auth-schema'
import type { Db } from '@/db/client'
import { gradingWords } from '@/grading/language'
import type { LanguageId } from '@/languages'
import { savedAnswer } from '@/learn/savedAnswer'
import { getReviewAttempts } from '@/mastery/repo'
import { fakeGrader } from '@/review/fake'
import type { ReviewGrader } from '@/review/ai'
import { gradeReviewForUser, type ReviewDeps } from '@/review/service'
import { testDb } from './helpers/db.ts'

const LANGUAGES = ['go', 'typescript', 'python'] as const
const real = {} as Record<LanguageId, ContentBundle>
let db: Db
beforeAll(async () => {
  for (const l of LANGUAGES) real[l] = await buildContentBundle(`../../content/${l}`, { includeCandidates: true })
})
beforeEach(async () => {
  db = await testDb()
  await db.insert(user).values({ id: 'u1', name: 'A', email: 'a@example.test' })
})

const reviews = (l: LanguageId) => Object.values(real[l].problems).flatMap((p) => (p.type === 'review' ? [p] : []))
const traced = (l: LanguageId) => reviews(l).flatMap((p) => p.review.issues.flatMap((is) => (is.trace ? [{ p, is, trace: is.trace.ko }] : [])))
const grade = (language: LanguageId, problemId: string, marks: [file: string, line: number, reason: string][], grader: ReviewGrader = fakeGrader) => {
  const deps: ReviewDeps = { language, content: real[language], db, grader, limit: 1000, now: () => new Date('2026-12-14T00:00:00Z') }
  return gradeReviewForUser(deps, 'u1', { problemId, marks: marks.map(([file, line, reason]) => ({ file, line, reason })) }, 'ko')
}

const WELLS = 'review.finish-order.003'
const at = (reason: string): [string, number, string][] => [['main.go', 15, reason]]
const wells = () => real.go.problems[WELLS]!

test('only a wrong instruction whose feedback was all withheld comes with the situation', async () => {
  const { trace } = traced('go').find((x) => x.p.id === WELLS)!
  expect((await grade('go', WELLS, at('[wrong] [quiet] x'))).marks).toEqual([{ verdict: 'wrong', issue: 0, feedback: '', trace }])
  for (const reason of ['[wrong] x', '[partial] [quiet] x', '[partial] x', '[quiet] x', 'x'])
    expect((await grade('go', WELLS, at(reason))).marks[0], reason).not.toHaveProperty('trace')
  // 줄부터 틀렸으면 이 줄의 상황이 아니다
  expect((await grade('go', WELLS, [['main.go', 22, '[wrong] [quiet] x']])).marks[0]).not.toHaveProperty('trace')
  // 한 문장이라도 남았으면 그 글을 보여 준다
  const some: ReviewGrader = async (r) => r.marks.map((m) => ({ id: m.id, verdict: 'wrong', feedback: '우물이 그대로 잠겨요.', withheld: '우물이 그대로 잠겨요. 이름도 보내야 해요.' }))
  expect((await grade('go', WELLS, at('x'), some)).marks[0]).not.toHaveProperty('trace')
})

test('the page never carries the situation or the withheld text, before or after an answer', async () => {
  const page = async () => JSON.stringify([await toProblemView(wells(), 'ko'), (await savedAnswer(real.go, wells(), (await getReviewAttempts(db, 'u1', 'go')).get(WELLS) ?? [], 'ko')) ?? null])
  const { trace } = traced('go').find((x) => x.p.id === WELLS)!
  expect(await page()).not.toContain(trace)
  await grade('go', WELLS, at('[wrong] [quiet] x'))
  const after = await page()
  expect(after).not.toContain(trace)
  expect(after).not.toContain('hidden wrong')
})

// 순서나 시작하는 때가 곧 정답인 문제에서는 채점 글이 절반 넘게 가려진다 (grading/language.ts order).
test('every review whose answer is an order has a situation', () => {
  let seen = 0
  for (const l of LANGUAGES) {
    const order = gradingWords(l).order
    for (const p of reviews(l))
      for (const is of p.review.issues)
        if (order?.key.test(is.instruction.ko)) {
          expect(is.trace, `${l} ${p.id}`).toBeDefined()
          seen++
        }
  }
  expect(seen).toBe(9)
})

test('a situation asks, and names no line, reason or fix', () => {
  for (const l of LANGUAGES)
    for (const { p, is, trace } of traced(l)) {
      expect(trace, p.id).toMatch(/[?]$/)
      expect(trace, p.id).not.toMatch(/번 줄|어긋|고치|바꾸|바꿔|순서|먼저|나중|차례|한꺼번에|동시에|하나씩|기다/)
      const code = [...is.instruction.ko.matchAll(/`([^`]+)`/g)].map((m) => m[1]!)
      const inTrace = [...trace.matchAll(/`([^`]+)`/g)].map((m) => m[1]!)
      for (const c of inTrace) expect(p.files.code!.some((f) => f.content.includes(c)), `${p.id} ${c}`).toBe(true)
      expect(inTrace.some((c) => c.includes('(')), p.id).toBe(false)
      expect(code.filter((c) => c.includes('(') && trace.includes(c)), p.id).toEqual([])
    }
})
