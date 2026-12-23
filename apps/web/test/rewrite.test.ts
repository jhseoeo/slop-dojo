import { describe, expect, test } from 'vitest'
import { applyConditions, boxVerdict, withOpened as withOpenedBrief } from '@/brief/rewrite'
import { applyGrades, canRewrite, marksToSend, solvedIssues, withOpened, type WorkMark } from '@/review/rewrite'

const mk = (line: number, reason: string, graded?: WorkMark['graded']): WorkMark => ({ file: 'main.go', line, reason, graded })
const g = (verdict: 'correct' | 'partial' | 'wrong' | 'neutral', issue?: number, over = {}) => ({ verdict, issue, reason: 'a', ai: true, ...over })

describe('review', () => {
  test('only new, changed or ungraded instructions are sent again', () => {
    const marks = [
      mk(1, 'a', g('correct', 0)),
      mk(2, 'a', g('partial', 1)), // 그대로
      mk(3, 'b', g('wrong', 2)), // 고침
      mk(4, 'b', g('wrong')), // 줄이 틀림
      mk(5, 'a', g('partial', 3, { ai: false })), // 지시를 채점받지 못함
      mk(6, 'new'),
    ]
    expect(marksToSend(marks)).toEqual([2, 4, 5])
  })

  test('grades land on the sent marks; an issue caught before is neutral', () => {
    const marks = [mk(1, 'a', g('correct', 0)), mk(2, ' b '), mk(3, 'c')]
    const next = applyGrades(marks, [1, 2], { mode: 'ai', marks: [{ verdict: 'correct', issue: 0 }, { verdict: 'correct', issue: 1, feedback: 'f' }] })
    expect(next[0]).toBe(marks[0])
    expect(next[1]!.graded).toEqual({ verdict: 'neutral', issue: 0, reason: 'b', ai: true })
    expect(next[2]!.graded).toEqual({ verdict: 'correct', issue: 1, feedback: 'f', reason: 'c', ai: true })
    expect(solvedIssues(next)).toEqual(new Set([0, 1]))
  })

  test('nothing to rewrite once another mark caught the same issue', () => {
    const open = mk(2, 'a', g('partial', 0))
    expect(canRewrite(open, new Set())).toBe(true)
    expect(canRewrite(open, new Set([0]))).toBe(false)
    expect(canRewrite(mk(2, 'a', g('wrong')), new Set())).toBe(false)
  })
})

test('opening the answer puts the withheld feedback back on the answer it was written for', () => {
  const marks = [mk(1, 'a', g('wrong', 0, { feedback: '' })), mk(2, 'edited after grading', g('partial', 1, { feedback: 'kept' })), mk(3, 'a', g('correct', 2, { feedback: 'yes' }))]
  const w = (line: number, reason: string, feedback: string) => ({ file: 'main.go', line, reason, feedback })
  const open = withOpened(marks, [w(1, 'a', 'old'), w(1, 'a', 'new'), w(1, 'other', 'no'), w(2, 'a', 'whole')])
  expect(open.map((m) => m.graded!.feedback)).toEqual(['new', 'whole', 'yes'])

  const work = applyConditions(null, [{ verdict: 'covered', line: 1, feedback: 'y' }, { verdict: 'missed', line: null, feedback: '' }], [0], ['one'])
  const b = (condition: number, line: string, feedback: string) => ({ condition, lines: [line], feedback })
  expect(withOpenedBrief(work, [b(0, 'one', 'no'), b(1, 'one', 'why'), b(1, 'two', 'no')]).map((x) => x.feedback)).toEqual(['y', 'why'])
})

describe('brief', () => {
  test('covered conditions stay covered; the rest take the new verdict', () => {
    const first = applyConditions(null, [{ verdict: 'covered', line: 1, feedback: 'y' }, { verdict: 'partial', line: 2, feedback: 'p' }], [0, 2], ['one', '', 'two'])
    expect(first).toEqual([
      { verdict: 'covered', box: 0, said: 'one', sent: ['one', 'two'], feedback: 'y' },
      { verdict: 'partial', box: 2, said: 'two', sent: ['one', 'two'], feedback: 'p' },
    ])
    const next = applyConditions(first, [{ verdict: 'missed', line: null, feedback: '' }, { verdict: 'covered', line: 2, feedback: 'y2' }], [0, 2], ['one', '', 'better'])
    expect(next[0]).toBe(first[0])
    expect(next[1]).toEqual({ verdict: 'covered', box: 2, said: 'better', sent: ['one', 'better'], feedback: 'y2' })
  })

  test('a box with any partial condition is still open', () => {
    const w = (verdict: 'covered' | 'partial' | 'missed', box: number | null) => ({ verdict, box, said: '', sent: [], feedback: '' })
    const work = [w('covered', 0), w('partial', 0), w('covered', 1), w('missed', null)]
    expect([0, 1, 2].map((b) => boxVerdict(work, b))).toEqual(['partial', 'covered', 'none'])
  })
})
