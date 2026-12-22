import { describe, expect, test } from 'vitest'
import { applyConditions, boxVerdict } from '@/brief/rewrite'
import { applyGrades, canRewrite, marksToSend, solvedIssues, type WorkMark } from '@/review/rewrite'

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

describe('brief', () => {
  test('covered conditions stay covered; the rest take the new verdict', () => {
    const first = applyConditions(null, [{ verdict: 'covered', line: 1, feedback: 'y' }, { verdict: 'partial', line: 2, feedback: 'p' }], [0, 2], ['one', '', 'two'])
    expect(first).toEqual([
      { verdict: 'covered', box: 0, said: 'one', feedback: 'y' },
      { verdict: 'partial', box: 2, said: 'two', feedback: 'p' },
    ])
    const next = applyConditions(first, [{ verdict: 'missed', line: null, feedback: '' }, { verdict: 'covered', line: 2, feedback: 'y2' }], [0, 2], ['one', '', 'better'])
    expect(next[0]).toBe(first[0])
    expect(next[1]).toEqual({ verdict: 'covered', box: 2, said: 'better', feedback: 'y2' })
  })

  test('a box with any partial condition is still open', () => {
    const w = (verdict: 'covered' | 'partial' | 'missed', box: number | null) => ({ verdict, box, said: '', feedback: '' })
    const work = [w('covered', 0), w('partial', 0), w('covered', 1), w('missed', null)]
    expect([0, 1, 2].map((b) => boxVerdict(work, b))).toEqual(['partial', 'covered', 'none'])
  })
})
