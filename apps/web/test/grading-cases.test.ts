// 배포되는 문제로 확인한다: 고칠 것이 없는 코드는 채점기를 부르지 않고, 채점 사례와 정답이 가리키는 줄은 실제로 고칠 줄이다.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { buildContentBundle } from '@/content/build'
import { user } from '@/db/auth-schema'
import { gradeReviewForUser } from '@/review/service'
import { testDb } from './helpers/db.ts'
import { MAIN, pythonCases, typescriptCases, type GradingCase } from './helpers/grading-cases.ts'

const bundle = (language: keyof typeof MAIN) => buildContentBundle(`../../content/${language}`, { includeCandidates: true })

test.each([
  {
    language: 'typescript',
    problemId: 'review.erased-types.005',
    marks: [
      [12, 'fee까지 같이 넘어가니까 title이랑 startsAt만 새로 담아서 넘겨 줘'],
      [17, 'as Show[]는 확인을 안 하니까 typeof로 하나씩 검사해 줘'],
    ],
    notes: 3,
  },
  {
    language: 'python',
    problemId: 'review.falsy-values.005',
    marks: [
      [12, '빈 문자열도 거짓이니까 nickname이 None인지 is None으로 확인해 줘'],
      [13, 'stylists가 None일 때만 들어오라고 적어 줘'],
    ],
    notes: 2,
  },
] as const)('$language: asking to change clean code is not graded by the model and opens the notes', async ({ language, problemId, marks, notes }) => {
  const db = await testDb()
  await db.insert(user).values({ id: 'u', name: 'A', email: 'a@example.test' })
  const deps = { language, content: await bundle(language), db, limit: 10, now: () => new Date(), grader: () => Promise.reject(new Error('the grader must not be called')) }
  const r = await gradeReviewForUser(deps, 'u', { problemId, marks: marks.map(([line, reason]) => ({ file: MAIN[language], line, reason })) }, 'ko')
  expect(r.marks.map((m) => m.verdict)).toEqual(['neutral', 'neutral'])
  expect(r.clean).toHaveLength(notes)
})

test.each([
  ['typescript', typescriptCases],
  ['python', pythonCases],
] as [keyof typeof MAIN, GradingCase[]][])('every %s grading case points at a problem and a real line', async (language, cases) => {
  const { problems } = await bundle(language)
  for (const c of cases) {
    expect(problems[c.problem], c.name).toBeDefined()
    if (!('marks' in c)) continue
    for (const m of c.marks) {
      const lines = readFileSync(`../../content/${language}/problems/${c.problem}/code/${m.file ?? MAIN[language]}`, 'utf8').split('\n').length - 1
      expect(m.line, c.name).toBeLessThanOrEqual(lines)
    }
  }
})

// 줄 번호가 하나만 밀려도 정답 화면은 멀쩡한 줄을 가리킨다. 줄을 더하거나 빼지 않고 고친 문제는 정답 줄 가운데 하나가 fixed에서 바뀌어야 한다.
test.each(Object.keys(MAIN) as (keyof typeof MAIN)[])('every %s issue points at a line that the fixed code changes', async (language) => {
  const { problems } = await bundle(language)
  const off: string[] = []
  let compared = 0
  for (const p of Object.values(problems)) {
    if (p.type !== 'review' || p.review.issues.length === 0) continue
    const read = (dir: string, file: string) => readFileSync(`../../content/${language}/problems/${p.id}/${dir}/${file}`, 'utf8').split('\n')
    for (const { file, lines } of p.review.issues) {
      const [code, fixed] = [read('code', file), read('fixed', file)]
      if (code.length !== fixed.length) continue
      compared++
      if (code.slice(lines[0] - 1, lines[1]).every((l, k) => l === fixed[lines[0] - 1 + k])) off.push(`${p.id} ${lines.join('-')}`)
    }
  }
  expect(compared).toBeGreaterThan(1)
  expect(off).toEqual([])
})
