// 틀린 답을 낸 뒤에 열어 보는 예시: 받은 코드가 언제 어긋나는지. 언제 무엇이 브라우저로 가는지 본다.
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { buildContentBundle, type ContentBundle } from '@/content/build'
import { toProblemView } from '@/content/views'
import { user } from '@/db/auth-schema'
import type { Db } from '@/db/client'
import type { LanguageId } from '@/languages'
import { savedAnswer } from '@/learn/savedAnswer'
import { getReviewAttempts, getSkills, openReview } from '@/mastery/repo'
import { fakeGrader } from '@/review/fake'
import { gradeReviewForUser, revealReviewForUser, type ReviewDeps } from '@/review/service'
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

const withExamples = (l: LanguageId) =>
  Object.values(real[l].problems).flatMap((p) => (p.type === 'review' && p.review.issues.some((i) => i.example) ? [p] : []))
const deps = (language: LanguageId, over: Partial<ReviewDeps> = {}): ReviewDeps => ({ language, content: real[language], db, grader: fakeGrader, limit: 100, now: () => new Date('2026-12-14T00:00:00Z'), ...over })
type Mark = [file: string, line: number, reason: string]
const grade = (language: LanguageId, problemId: string, marks: Mark[], over: Partial<ReviewDeps> = {}) =>
  gradeReviewForUser(deps(language, over), 'u1', { problemId, marks: marks.map(([file, line, reason]) => ({ file, line, reason })), ...(marks.length === 0 && { nothing: true }) }, 'ko')

// 어긋난 곳이 둘이다: 0은 quake.py 10번 줄(또 울리는 알림), 1은 screen.py 2번 줄(바뀌지 않는 목록)
const TWO = 'review.change.001'
const ALARM: Mark = ['quake.py', 10, '[ok] felt는 빼고 비교해 줘']
const LIST: Mark = ['screen.py', 2, '[ok] settings에서 읽어 줘']
const shown = (r: Awaited<ReturnType<typeof grade>>) => r.examples?.map((e) => [e.issue, e.file.name])

test('only the spots an answer missed come with an example', async () => {
  expect(shown(await grade('python', TWO, [['alarm.py', 7, '[wrong] x']]))).toEqual([[0, 'test_alarm.py'], [1, 'test_list.py']])
  expect(shown(await grade('python', TWO, [ALARM, ['screen.py', 13, '[partial] x']]))).toEqual([[1, 'test_list.py']])
  expect(shown(await grade('python', TWO, [LIST]))).toEqual([[0, 'test_alarm.py']])
  expect(await grade('python', TWO, [ALARM, LIST])).not.toHaveProperty('examples')
})

test('saying there is nothing to fix is a wrong answer too', async () => {
  expect(shown(await grade('python', TWO, []))).toHaveLength(2)
})

// 예시를 보고 쓴 답이 첫 답으로 남으면 도감과 복습 날짜가 바뀐다.
test('no example until the first answer is settled', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const right: Mark = ['quake.py', 10, 'x']
  for (const over of [{ limit: 0 }, { grader: async () => Promise.reject(new Error('boom')) }] as Partial<ReviewDeps>[]) {
    const r = await grade('python', TWO, [right], over)
    expect(r.settled).toBe(false)
    expect(r).not.toHaveProperty('examples')
  }
  expect(await grade('python', TWO, [['quake.py', 10, '[wrong] x']])).toMatchObject({ settled: true, examples: [{}, {}] })
})

test('a right answer after an example changes neither the count nor the review date', async () => {
  await grade('python', TWO, [['quake.py', 10, '[wrong] x'], ['screen.py', 2, '[wrong] x']])
  const before = await getSkills(db, 'u1', 'python')
  expect(await grade('python', TWO, [ALARM, LIST])).toMatchObject({ retry: true, learned: [] })
  expect(await getSkills(db, 'u1', 'python')).toEqual(before)
})

test('the page never carries an example, before or after a wrong answer', async () => {
  let seen = 0
  for (const l of LANGUAGES) {
    await openReview(db, 'u1', l, real[l], { resuming: false, now: new Date('2026-12-13T23:59:00Z') })
    for (const p of withExamples(l)) {
      const page = async () => JSON.stringify([await toProblemView(p, 'ko'), (await savedAnswer(real[l], p, (await getReviewAttempts(db, 'u1', l)).get(p.id) ?? [], 'ko')) ?? null])
      const secret = p.review.issues.flatMap((i) => (i.example ? [i.example.file, i.example.steps[0]!.does.ko] : []))
      const files = p.files.examples!.map((f) => f.content.split('\n').find((x) => /["`]>/.test(x))!.trim())
      const hidden = [...secret, ...files].filter((s) => !p.files.tests!.some((t) => t.name === s))
      const check = async () => {
        const json = await page()
        for (const s of hidden) expect(json, `${l} ${p.id}`).not.toContain(JSON.stringify(s).slice(1, -1))
        expect(json).not.toContain('"steps"')
      }
      await check()
      const { examples } = await grade(l, p.id, [[p.review.issues[0]!.file, p.review.issues[0]!.lines[0], '[wrong] x']])
      expect(examples!.length, `${l} ${p.id}`).toBe(p.review.issues.filter((i) => i.example).length)
      await check()
      await revealReviewForUser(deps(l), 'u1', p.id, 'ko')
      await check()
      seen++
    }
  }
  expect(seen).toBeGreaterThan(0)
})

// 나와야 하는 값과 숨은 테스트는 예시에도 없다. 적어 둔 출력(out)은 검증기만 본다.
test('what is sent holds the situation and the code that runs it, nothing about the fix', async () => {
  for (const l of LANGUAGES)
    for (const p of withExamples(l)) {
      const { examples } = await grade(l, p.id, [[p.review.issues[0]!.file, p.review.issues[0]!.lines[0], '[wrong] x']])
      for (const e of examples!) {
        const is = p.review.issues[e.issue]!
        expect(Object.keys(e).sort()).toEqual(['file', 'issue', 'steps'])
        expect(e.steps).toEqual(is.example!.steps.map((s) => s.does.ko))
        expect(e.file.content, `${l} ${p.id}`).not.toMatch(/expect\(|assert|t\.Error|want/)
        for (const name of is.hiddenTests) expect(e.file.content).not.toContain(name)
        for (const step of e.steps) expect(step, `${l} ${p.id}`).not.toMatch(/번 줄|어긋|고치|바꿔야|`/)
      }
    }
})

test('a problem without an example answers as it did', async () => {
  const id = 'review.falsy-values.001' // 어긋나는 입력을 알아내는 것이 문제라 예시를 두지 않는다
  const r = await grade('python', id, [['main.py', 1, '[wrong] x']])
  expect(real.python.problems[id]!.files).not.toHaveProperty('examples')
  expect(Object.keys(r).sort()).toEqual(['learned', 'marks', 'mode', 'retry', 'settled'])
})
