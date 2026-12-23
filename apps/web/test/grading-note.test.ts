// 채점기에만 주는 글(gradingNote)은 채점 요청에만 들어간다. 화면으로 가는 데이터에 실리면 답을 내기 전에 정답이 보인다.
// 브라우저로 가는 값을 만드는 함수를 실제 콘텐츠 전부로 불러 본다. 페이지와 서버 액션의 응답은 e2e/grading-note.spec.ts가 본다.
import { readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import type { BriefGrader } from '@/brief/ai'
import { gradeBriefForUser, revealBriefForUser } from '@/brief/service'
import { buildContentBundle } from '@/content/build'
import { graderExplanation } from '@/content/text'
import { toProblemView } from '@/content/views'
import { user } from '@/db/auth-schema'
import { savedAnswer } from '@/learn/savedAnswer'
import { getReviewAttempts, openReview } from '@/mastery/repo'
import type { ReviewGrader } from '@/review/ai'
import { gradeReviewForUser, revealReviewForUser } from '@/review/service'
import { testDb } from './helpers/db.ts'

test('the note follows the explanation as further paragraphs', () => {
  expect(graderExplanation({ explanation: { ko: '해설' } })).toBe('해설')
  expect(graderExplanation({ explanation: { ko: '해설' }, gradingNote: { ko: '글' } })).toBe('해설\n\n글')
  expect(graderExplanation({ explanation: { ko: '해설', en: 'why' }, gradingNote: { ko: '글', en: 'note' } })).toBe('why\n\nnote')
})

test.each([
  ['go', 'test/fixtures/content/go'],
  ['go', '../../content/go'],
  ['typescript', '../../content/typescript'],
  ['python', '../../content/python'],
] as const)('%s (%s): the grader gets every note, the browser gets none', async (language, dir) => {
  const content = await buildContentBundle(dir, { includeCandidates: true })
  const db = await testDb()
  await db.insert(user).values({ id: 'u1', name: 'A', email: 'a@example.test' })
  const deps = { language, content, db, limit: 1000, now: () => new Date('2026-12-14T00:00:00Z') }
  await openReview(db, 'u1', language, content, { resuming: false, now: new Date('2026-12-13T23:59:00Z') })
  let noted = 0
  for (const p of Object.values(content.problems)) {
    const keys = p.type === 'review' ? p.review.issues : p.type === 'brief' ? p.brief.conditions : []
    const notes = keys.flatMap((k) => (k.gradingNote ? [k.gradingNote.ko, k.gradingNote.en ?? k.gradingNote.ko] : []))
    if (notes.length === 0) continue
    noted++
    const sent: string[] = []
    const review: ReviewGrader = async (req) => {
      sent.push(...req.issues.map((i) => i.explanation))
      return req.marks.map((m) => ({ id: m.id, verdict: 'wrong', feedback: 'no' }))
    }
    const brief: BriefGrader = async (req) => {
      sent.push(...req.conditions.map((c) => c.explanation))
      return req.conditions.map((_, condition) => ({ condition, verdict: 'missed', line: null, feedback: 'no' }))
    }
    const marks = p.type === 'review' ? p.review.issues.map((i) => ({ file: i.file, line: i.lines[0], reason: 'x' })) : []
    for (const locale of ['ko', 'en'] as const) {
      const toBrowser: unknown[] = [await toProblemView(p, locale)]
      if (p.type === 'review') toBrowser.push(await gradeReviewForUser({ ...deps, grader: review }, 'u1', { problemId: p.id, marks }, locale), await revealReviewForUser(deps, 'u1', p.id, locale))
      else toBrowser.push(await gradeBriefForUser({ ...deps, grader: brief }, 'u1', { problemId: p.id, lines: ['x'] }, locale), await revealBriefForUser(deps, 'u1', p.id, locale))
      const attempts = (await getReviewAttempts(db, 'u1', language)).get(p.id) ?? []
      const saved = await savedAnswer(content, p, attempts, locale)
      expect(saved, p.id).toMatchObject({ key: expect.any(Array) })
      toBrowser.push(attempts, saved)

      const json = JSON.stringify(toBrowser)
      expect(json, p.id).toContain(JSON.stringify(keys[0]!.explanation[locale] ?? keys[0]!.explanation.ko).slice(1, -1)) // 답을 열었으니 해설은 있다
      expect(json).not.toContain('gradingNote')
      for (const line of notes.flatMap((n) => n.split('\n')).filter(Boolean)) expect(json, p.id).not.toContain(JSON.stringify(line).slice(1, -1))
    }
    for (const n of keys.flatMap((k) => (k.gradingNote ? [k.gradingNote.en ?? k.gradingNote.ko] : []))) expect(sent.some((s) => s.endsWith(`\n\n${n}`)), p.id).toBe(true)
  }
  expect(noted).toBeGreaterThan(0)
})

test('only the two grading requests read the note', () => {
  const sources = (readdirSync('src', { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f))
  const having = (word: string) => sources.filter((f) => readFileSync(`src/${f}`, 'utf8').includes(word)).sort()
  expect(having('gradingNote')).toEqual(['content/schema.ts', 'content/text.ts'])
  expect(having('graderExplanation')).toEqual(['brief/service.ts', 'content/schema.ts', 'content/text.ts', 'review/service.ts'])
})
