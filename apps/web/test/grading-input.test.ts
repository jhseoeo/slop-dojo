// 채점기가 받는 글(코드, 정답 키, 해설과 gradingNote, 표시)을 문제마다 해시로 지킨다. 판정을 확인한 뒤로 한 글자도 바뀌면 안 된다.
// 형식을 더하거나 채점 코드를 고칠 때 이미 열린 문제의 입력이 달라지면 여기서 걸린다.
// 새 문제를 쓰거나 문제의 채점 글을 일부러 고쳤으면 채점을 다시 확인하고 UPDATE_GRADING_INPUT=1로 돌려 해시를 다시 적는다.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { renderBriefInput } from '@/brief/ai'
import { buildContentBundle } from '@/content/build'
import { renderGradeInput } from '@/review/ai'
import { caseRunner, MAIN } from './helpers/grading-cases.ts'

const FILE = 'test/fixtures/grading-input-hashes.json'
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')

test('what the grader reads for every problem stays byte for byte the same', async () => {
  const now: Record<string, string> = {}
  for (const language of ['go', 'typescript', 'python'] as const) {
    const run = await caseRunner(language)
    const { problems } = await buildContentBundle(`../../content/${language}`, { includeCandidates: true })
    for (const p of Object.values(problems)) {
      let input = ''
      const graders = {
        review: async (req: Parameters<typeof renderGradeInput>[0]) => {
          input = renderGradeInput(req)
          return req.marks.map((m) => ({ id: m.id, verdict: 'wrong' as const, feedback: '' }))
        },
        brief: async (req: Parameters<typeof renderBriefInput>[0]) => {
          input = renderBriefInput(req)
          return req.conditions.map((_, condition) => ({ condition, verdict: 'missed' as const, line: null, feedback: '' }))
        },
      }
      const name = `${language} ${p.id}`
      if (p.type === 'brief') await run({ name, problem: p.id, lines: ['한 줄', '두 줄'], expect: [] }, graders)
      else if (p.type === 'review' && p.review.issues.length > 0) {
        // 정답 줄마다 하나, 정답 밖에 하나.
        const marks = p.review.issues.map((is) => ({ file: is.file, line: is.lines[0] }))
        if (!marks.some((m) => m.line === 1)) marks.push({ file: marks[0]!.file, line: 1 })
        await run({ name, problem: p.id, marks: marks.map((m) => ({ ...m, reason: '고쳐 줘', expect: 'wrong' as const })) }, graders)
      } else continue
      expect(input, name).toContain(p.type === 'brief' ? '한 줄' : `<code file="${MAIN[language]}">`)
      now[name] = sha256(input)
    }
  }
  if (process.env.UPDATE_GRADING_INPUT) writeFileSync(FILE, JSON.stringify(now, null, 2) + '\n')
  expect(now).toEqual(JSON.parse(readFileSync(FILE, 'utf8')))
}, 60_000)
