import { beforeAll, describe, expect, test } from 'vitest'
import { buildContentBundle, type ContentBundle } from '@/content/build'
import { fallbackMarks, gradeByLines, MAX_MARKS, MAX_REASON, prepareReview, reviewKey } from '@/review/grade'
import { foundIssues } from '@/review/types'

let b: ContentBundle
beforeAll(async () => {
  b = await buildContentBundle('test/fixtures/content/go', { includeCandidates: false })
})

const ID = 'review.nil-map-write.001'
const m = (line: number, reason = 'nil inner map') => ({ file: 'main.go', line, reason })

const key = (locale: 'ko' | 'en') => reviewKey(b, prepareReview(b, { problemId: ID, marks: [m(16)] }).problem, locale)

test('line grading: a mark inside the issue range is partial, outside is wrong', () => {
  expect(fallbackMarks(prepareReview(b, { problemId: ID, marks: [m(18), m(16)] }).lineMarks)).toEqual([{ verdict: 'partial', issue: 0 }, { verdict: 'wrong' }])
})

test('answer key follows the learner locale', () => {
  const [en] = key('en')
  expect(en).toMatchObject({ file: 'main.go', lines: [18, 18], pitfallId: 'zero-value', pitfallName: 'Writing to a nil map' })
  expect(en!.explanation).toContain('The outer map is created with `make`')
  expect(en!.instruction).toContain('Create the inner per-user map')
  const [ko] = key('ko')
  expect(ko!.pitfallName).toBe('nil map에 쓰기')
  expect(ko!.instruction).toContain('안쪽 map이 없으면')
})

test('second mark on the same issue is neutral', () => {
  const issues = [{ pitfall: 'p', file: 'main.go', lines: [10, 12] as [number, number], kind: 'mismatch' as const, explanation: { ko: '' }, instruction: { ko: '' }, hiddenTests: [] }]
  expect(gradeByLines(issues, [m(10), m(11), m(13)])).toEqual([
    { verdict: 'correct', issue: 0 },
    { verdict: 'neutral', issue: 0 },
    { verdict: 'wrong' },
  ])
})

test('overlapping ranges credit each issue once, whatever the mark order', () => {
  const issues = [
    { pitfall: 'p', file: 'main.go', lines: [10, 12] as [number, number], kind: 'mismatch' as const, explanation: { ko: '' }, instruction: { ko: '' }, hiddenTests: [] },
    { pitfall: 'q', file: 'main.go', lines: [12, 12] as [number, number], kind: 'mismatch' as const, explanation: { ko: '' }, instruction: { ko: '' }, hiddenTests: [] },
  ]
  expect(gradeByLines(issues, [m(11), m(12)])).toEqual([
    { verdict: 'correct', issue: 0 },
    { verdict: 'correct', issue: 1 },
  ])
  expect(gradeByLines(issues, [m(12), m(11)])).toEqual([
    { verdict: 'correct', issue: 1 },
    { verdict: 'correct', issue: 0 },
  ])
  expect(gradeByLines(issues, [m(12), m(11), m(10)])).toEqual([
    { verdict: 'correct', issue: 1 },
    { verdict: 'correct', issue: 0 },
    { verdict: 'neutral', issue: 0 },
  ])
})

test('a line listed in alsoLines is graded like a line of the issue', () => {
  const issues = [
    { pitfall: 'p', file: 'main.go', lines: [10, 12] as [number, number], alsoLines: [{ line: 20, why: 'x' }], kind: 'mismatch' as const, explanation: { ko: '' }, instruction: { ko: '' }, hiddenTests: [] },
    { pitfall: 'q', file: 'main.go', lines: [15, 15] as [number, number], kind: 'practice' as const, explanation: { ko: '' }, instruction: { ko: '' }, hiddenTests: [] },
  ]
  expect(gradeByLines(issues, [m(20), m(15)])).toEqual([{ verdict: 'correct', issue: 0 }, { verdict: 'correct', issue: 1 }])
  // 같은 정답을 두 줄에 적으면 먼저 적은 쪽이 잡고 다른 쪽은 이미 잡은 곳이다.
  expect(gradeByLines(issues, [m(20), m(11)])).toEqual([{ verdict: 'correct', issue: 0 }, { verdict: 'neutral', issue: 0 }])
  expect(gradeByLines(issues, [m(11), m(20)])).toEqual([{ verdict: 'correct', issue: 0 }, { verdict: 'neutral', issue: 0 }])
  // 바로 옆줄이라도 적혀 있지 않으면 틀림이다.
  expect(gradeByLines(issues, [m(19), m(21), m(13)])).toEqual([{ verdict: 'wrong' }, { verdict: 'wrong' }, { verdict: 'wrong' }])
  expect(gradeByLines(issues, [{ ...m(20), file: 'other.go' }])).toEqual([{ verdict: 'wrong' }])
})

test('an alsoLines entry can be in another file', () => {
  const issues = [
    { pitfall: 'p', file: 'a.ts', lines: [3, 4] as [number, number], alsoLines: [{ file: 'b.ts', line: 7, why: 'x' }, { line: 9, why: 'x' }], kind: 'mismatch' as const, explanation: { ko: '' }, instruction: { ko: '' }, hiddenTests: [] },
  ]
  const at = (file: string, line: number) => gradeByLines(issues, [{ file, line, reason: 'x' }])[0]!.verdict
  expect([at('a.ts', 3), at('b.ts', 7), at('a.ts', 9)]).toEqual(['correct', 'correct', 'correct'])
  // 줄 번호만 같은 다른 파일은 틀림이다.
  expect([at('b.ts', 3), at('a.ts', 7), at('b.ts', 9), at('c.ts', 7)]).toEqual(['wrong', 'wrong', 'wrong', 'wrong'])
})

test('marks match issues by file too', () => {
  const issues = [
    { pitfall: 'p', file: 'a.go', lines: [3, 3] as [number, number], kind: 'mismatch' as const, explanation: { ko: '' }, instruction: { ko: '' }, hiddenTests: [] },
    { pitfall: 'q', file: 'b.go', lines: [3, 3] as [number, number], kind: 'mismatch' as const, explanation: { ko: '' }, instruction: { ko: '' }, hiddenTests: [] },
  ]
  expect(gradeByLines(issues, [{ file: 'b.go', line: 3, reason: 'x' }])).toEqual([{ verdict: 'correct', issue: 1 }])
})

test('reason is trimmed but otherwise accepted at the limit', () => {
  expect(() => prepareReview(b, { problemId: ID, marks: [m(18, `  ${'x'.repeat(MAX_REASON)}  `)] })).not.toThrow()
  expect(MAX_MARKS).toBe(10)
})

test.each([
  ['unknown problem', { problemId: 'review.nope.001', marks: [m(18)] }],
  ['not a review', { problemId: 'quiz.maps.001', marks: [m(1)] }],
  ['no marks', { problemId: ID, marks: [] }],
  ['11 marks', { problemId: ID, marks: Array.from({ length: 11 }, (_, i) => m(i + 1)) }],
  ['line past end', { problemId: ID, marks: [m(999)] }],
  ['line 0', { problemId: ID, marks: [m(0)] }],
  ['fractional line', { problemId: ID, marks: [m(1.5)] }],
  ['unknown file', { problemId: ID, marks: [{ ...m(18), file: 'x.go' }] }],
  ['blank reason', { problemId: ID, marks: [m(18, '   ')] }],
  ['long reason', { problemId: ID, marks: [m(18, 'x'.repeat(MAX_REASON + 1))] }],
  ['duplicate line', { problemId: ID, marks: [m(18), m(18)] }],
  ['prototype key as id', { problemId: '__proto__', marks: [m(18)] }],
  ['not an object', 'hello'],
])('rejects forged input: %s', (_, input) => {
  expect(() => prepareReview(b, input)).toThrow('E_BAD_INPUT')
})

describe('foundIssues', () => {
  test('counts partial and correct marks, not wrong or neutral', async () => {
    
    expect([...foundIssues([{ verdict: 'partial', issue: 0 }])]).toEqual([0])
    expect([...foundIssues([{ verdict: 'correct', issue: 1 }, { verdict: 'partial', issue: 2 }])].sort()).toEqual([1, 2])
    expect(foundIssues([{ verdict: 'wrong' }, { verdict: 'neutral', issue: 3 }]).size).toBe(0)
  })
})
