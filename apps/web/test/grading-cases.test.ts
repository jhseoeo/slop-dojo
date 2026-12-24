// 배포되는 문제로 확인한다: 고칠 것이 없는 코드는 채점기를 부르지 않고, 채점 사례와 정답이 가리키는 줄은 실제로 고칠 줄이다.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { buildContentBundle } from '@/content/build'
import { user } from '@/db/auth-schema'
import { gradeReviewForUser } from '@/review/service'
import { summarizeMarks } from '@/review/types'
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

// 고칠 것 없는 변경 리뷰에 낼 만한 답 넷. 무엇을 내든 판정은 neutral이고 해설이 바로 열린다. 해설이 다루는 줄인지만 다르게 알린다.
// 되풀이해도 같아야 한다. 모델을 부르면 여기서 멈춘다.
test.each([
  {
    language: 'typescript',
    problemId: 'review.change.003',
    answers: [
      { name: '고칠 것 없음', marks: [], result: 'correct', noted: [] },
      { name: '001의 정답을 옮긴 해로운 고침', marks: [['main.ts', 16, '수조를 바로 고치지 말고 온도를 바꾼 새 object를 만들어 tanks에 넣어 줘']], result: 'partial', noted: [true] },
      { name: '해롭지 않은 고침', marks: [['handover.ts', 13, '{ ...tank } 말고 structuredClone으로 통째로 복사해 줘']], result: 'partial', noted: [true] },
      { name: '해설에 없는 줄의 취향', marks: [['screen.ts', 5, '삼항 말고 if로 나눠 줘']], result: 'partial', noted: [false] },
    ],
  },
  {
    language: 'python',
    problemId: 'review.change.002',
    answers: [
      { name: '고칠 것 없음', marks: [], result: 'correct', noted: [] },
      { name: '해로운 고침', marks: [['main.py', 16, '받은 사람을 바로 고치지 말고 replace로 note만 바꾼 새 Person을 만들어 people에 넣어 줘']], result: 'partial', noted: [true] },
      { name: '001의 정답을 옮긴 해롭지 않은 고침', marks: [['screen.py', 3, 'from state import away 말고 import state로 바꾸고 state.away를 읽어 줘'], ['person.py', 8, 'note에 field(compare=False)를 붙여서 비교에서 빼 줘']], result: 'partial', noted: [true, true] },
      { name: '해설에 없는 줄의 취향', marks: [['screen.py', 19, 'missed와 reached로 나누지 말고 sorted 한 줄로 써 줘']], result: 'partial', noted: [false] },
    ],
  },
] satisfies { language: keyof typeof MAIN; problemId: string; answers: { name: string; marks: [string, number, string][]; result: string; noted: boolean[] }[] }[])('$language: a clean change answers every kind of answer the same way, five times over', async ({ language, problemId, answers }) => {
  const content = await bundle(language)
  for (const a of answers) {
    for (let i = 0; i < 5; i++) {
      const db = await testDb()
      await db.insert(user).values({ id: 'u', name: 'A', email: 'a@example.test' })
      const deps = { language, content, db, limit: 10, now: () => new Date(), grader: () => Promise.reject(new Error('the grader must not be called')) }
      const r = await gradeReviewForUser(deps, 'u', { problemId, marks: a.marks.map(([file, line, reason]) => ({ file, line, reason })), ...(a.marks.length === 0 && { nothing: true }) }, 'ko')
      expect(r.marks, a.name).toEqual(a.marks.map(() => ({ verdict: 'neutral' })))
      expect(summarizeMarks(r.marks, 0), a.name).toBe(a.result)
      expect(a.marks.map(([file, line]) => r.clean!.some((n) => n.file === file && n.lines[0] <= line && line <= n.lines[1])), a.name).toEqual(a.noted)
      expect(r.learned, a.name).toEqual([])
    }
  }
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
