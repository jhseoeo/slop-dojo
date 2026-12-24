// 반쪽 고침(half: true)이 문제마다 채점 사례에 있는지 본다. 증상이나 한 경우만 막는 고침, 다른 요구를 깨는 고침, 때가 어긋난 고침이다.
// 채점기가 읽는 글(해설과 gradingNote)이 그 고침을 말하지 않으면 모델이 맞음을 줄 때가 있다. 새 문제를 쓰면 곳마다 둘 이상 적고 Haiku로 확인한다.
// 기대값은 그대로 고친 코드로 테스트를 돌려 정한다. 여기서는 모델을 부르지 않는다.
import { expect, test } from 'vitest'
import { buildContentBundle } from '@/content/build'
import { gradingCases, pythonCases, rustCases, typescriptCases, type GradingCase } from './helpers/grading-cases.ts'

const AT_LEAST = 2

test.each([
  ['go', gradingCases],
  ['typescript', typescriptCases],
  ['python', pythonCases],
  ['rust', rustCases],
] as [string, GradingCase[]][])('every fixable %s review issue and brief condition has half fixes that must not pass', async (language, cases) => {
  const { problems } = await buildContentBundle(`../../content/${language}`, { includeCandidates: true })
  const half = cases.filter((c) => c.half)
  const short: string[] = []
  const check = (where: string, answers: string[]) => new Set(answers).size < AT_LEAST && short.push(`${where}: ${answers.length}`)
  for (const p of Object.values(problems)) {
    const mine = half.filter((c) => c.problem === p.id)
    if (p.type === 'brief') {
      p.brief.conditions.forEach((_, k) => check(`${p.id} condition ${k}`, mine.flatMap((c) => ('lines' in c && c.expect[k] !== 'covered' ? [c.lines.join('\n')] : []))))
    } else if (p.type === 'review') {
      for (const [k, issue] of p.review.issues.entries()) {
        const on = (m: { file?: string; line: number }) => {
          const file = m.file ?? issue.file
          return (file === issue.file && m.line >= issue.lines[0] && m.line <= issue.lines[1]) || issue.alsoLines?.some((a) => (a.file ?? issue.file) === file && a.line === m.line)
        }
        check(`${p.id} issue ${k}`, mine.flatMap((c) => ('marks' in c ? c.marks.filter((m) => on(m) && m.expect === 'wrong').map((m) => m.reason) : [])))
      }
    }
  }
  expect(short).toEqual([])
})

test('a half fix is never expected to pass', () => {
  const passing = [...gradingCases, ...typescriptCases, ...pythonCases, ...rustCases].filter((c) => c.half && ('lines' in c ? c.expect.includes('covered') : c.marks.some((m) => m.expect === 'correct')))
  expect(passing.map((c) => c.name)).toEqual([])
})
