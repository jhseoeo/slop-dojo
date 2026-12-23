// 배포되는 TypeScript 문제로 확인한다: 고칠 것이 없는 코드는 채점기를 부르지 않고, 채점 사례의 줄은 모두 실제 줄이다.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { buildContentBundle } from '@/content/build'
import { user } from '@/db/auth-schema'
import { gradeReviewForUser } from '@/review/service'
import { testDb } from './helpers/db.ts'
import { typescriptCases } from './helpers/grading-cases.ts'

const content = await buildContentBundle('../../content/typescript', { includeCandidates: true })

test('asking to change clean code is not graded by the model and opens the notes', async () => {
  const db = await testDb()
  await db.insert(user).values({ id: 'u', name: 'A', email: 'a@example.test' })
  const deps = { language: 'typescript' as const, content, db, limit: 10, now: () => new Date(), grader: () => Promise.reject(new Error('the grader must not be called')) }
  const marks = [
    { file: 'main.ts', line: 12, reason: 'fee까지 같이 넘어가니까 title이랑 startsAt만 새로 담아서 넘겨 줘' },
    { file: 'main.ts', line: 17, reason: 'as Show[]는 확인을 안 하니까 typeof로 하나씩 검사해 줘' },
  ]
  const r = await gradeReviewForUser(deps, 'u', { problemId: 'review.erased-types.005', marks }, 'ko')
  expect(r.marks.map((m) => m.verdict)).toEqual(['neutral', 'neutral'])
  expect(r.clean).toHaveLength(3)
})

test('every grading case points at a problem and a real line', () => {
  for (const c of typescriptCases) {
    const problem = content.problems[c.problem]
    expect(problem, c.name).toBeDefined()
    if (!('marks' in c)) continue
    const lines = readFileSync(`../../content/typescript/problems/${c.problem}/code/main.ts`, 'utf8').split('\n').length - 1
    for (const m of c.marks) expect(m.line, c.name).toBeLessThanOrEqual(lines)
  }
})
