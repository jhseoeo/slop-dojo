import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, test } from 'vitest'
import { buildContentBundle } from '@/content/build'
import { nextRound } from '@/content/nav'
import { pickText } from '@/content/text'
import type { Curriculum } from '@/content/schema'

const DIR = 'test/fixtures/content/go'

const temps: string[] = []
afterEach(() => {
  for (const d of temps.splice(0)) rmSync(d, { recursive: true, force: true })
})
// fixture를 임시 폴더로 복사하고 edit으로 고친다.
function copyFixture(edit: (dir: string) => void): string {
  const dir = mkdtempSync(join(tmpdir(), 'prolang-content-'))
  temps.push(dir)
  cpSync(DIR, dir, { recursive: true })
  edit(dir)
  return dir
}
function editJson(path: string, f: (v: any) => void) {
  const v = JSON.parse(readFileSync(path, 'utf8'))
  f(v)
  writeFileSync(path, JSON.stringify(v))
}

test('loads approved problems with only shipped code dirs', async () => {
  const b = await buildContentBundle(DIR, { includeCandidates: false })
  const w = b.problems['write.maps.001']!
  expect(Object.keys(w.files).sort()).toEqual(['starter', 'tests'])
  expect(w.files.starter![0]!.name).toBe('main.go')
  expect(w.files.starter![0]!.content).toContain('func GroupByLen')
  expect(Object.keys(b.problems['review.nil-map-write.001']!.files).sort()).toEqual(['code', 'tests'])
  expect(Object.keys(b.problems['brief.nil-map-write.001']!.files)).toEqual(['code'])
  expect(Object.keys(b.problems['card.maps.001']!.files)).toEqual(['example'])
  expect(Object.keys(b.problems['quiz.maps.001']!.files)).toEqual(['code'])
})

test('drops non-approved problems and rounds without a card', async () => {
  const b = await buildContentBundle(DIR, { includeCandidates: false })
  expect(b.problems['quiz.maps.002']).toBeUndefined()
  expect(b.problems['card.maps.002']).toBeUndefined()
  expect(b.curriculum.units[0]!.rounds.map((r) => r.id)).toEqual(['maps'])
  expect(b.curriculum.units[0]!.rounds[0]!.practice).toEqual(['quiz.maps.001', 'write.maps.001'])
  expect(b.curriculum.units[0]!.rounds[0]!.optional).toEqual(['write.maps.002'])
})

test('includeCandidates keeps candidates', async () => {
  const b = await buildContentBundle(DIR, { includeCandidates: true })
  expect(b.problems['quiz.maps.002']).toBeDefined()
  expect(b.curriculum.units[0]!.rounds.map((r) => r.id)).toEqual(['maps', 'maps-draft'])
  expect(b.curriculum.units[0]!.rounds[0]!.practice).toEqual(['quiz.maps.001', 'write.maps.001', 'quiz.maps.002'])
})

test('unit with no remaining rounds is dropped', async () => {
  const dir = copyFixture((d) =>
    editJson(join(d, 'curriculum.json'), (c) => {
      c.units = [{ id: 'draft', title: { ko: '초안' }, rounds: [c.units[0].rounds[1]] }]
    }),
  )
  const b = await buildContentBundle(dir, { includeCandidates: false })
  expect(b.curriculum.units).toEqual([])
})

test('rejects unknown fields with the file path', async () => {
  const dir = copyFixture((d) => editJson(join(d, 'problems/quiz.maps.001/problem.json'), (p) => (p.extra = 1)))
  await expect(buildContentBundle(dir, { includeCandidates: false })).rejects.toThrow(/quiz\.maps\.001\/problem\.json/)
})

test('rejects a spec that does not match type', async () => {
  const dir = copyFixture((d) =>
    editJson(join(d, 'problems/quiz.maps.001/problem.json'), (p) => {
      p.card = { expectedOutput: 'x\n' }
      delete p.quiz
    }),
  )
  await expect(buildContentBundle(dir, { includeCandidates: false })).rejects.toThrow(/problem\.json/)
})

test('a review has either issues or clean notes', async () => {
  const review = (f: (r: { issues: unknown[]; clean?: unknown[] }) => void) =>
    buildContentBundle(copyFixture((d) => editJson(join(d, 'problems/review.nil-map-write.001/problem.json'), (p) => f(p.review as never))), { includeCandidates: false })
  const clean = [{ file: 'main.go', lines: [1, 2], explanation: { ko: '괜찮다' } }]
  await expect(review((r) => (r.issues = []))).rejects.toThrow(/either issues or clean/)
  await expect(review((r) => (r.clean = clean))).rejects.toThrow(/either issues or clean/)
  await expect(review((r) => Object.assign(r, { issues: [], clean }))).resolves.toBeTruthy()
})

test('rejects null arrays', async () => {
  const dir = copyFixture((d) => editJson(join(d, 'problems/quiz.maps.001/problem.json'), (p) => (p.prereqs = null)))
  await expect(buildContentBundle(dir, { includeCandidates: false })).rejects.toThrow(/problem\.json/)
})

test('pickText falls back to ko', () => {
  expect(pickText({ ko: 'map' }, 'en')).toBe('map')
  expect(pickText({ ko: 'map', en: 'Maps' }, 'en')).toBe('Maps')
  expect(pickText({ ko: 'map', en: 'Maps' }, 'ko')).toBe('map')
})

test('nextRound walks rounds then units', () => {
  const round = (id: string) => ({ id, concepts: [], card: 'card.x.001', practice: [], assessment: [] })
  const c: Curriculum = {
    units: [
      { id: 'u1', title: { ko: '1' }, rounds: [round('r1'), round('r2')] },
      { id: 'u2', title: { ko: '2' }, rounds: [round('r3')] },
    ],
  }
  expect(nextRound(c, 'u1', 'r1')).toEqual({ unitId: 'u1', roundId: 'r2' })
  expect(nextRound(c, 'u1', 'r2')).toEqual({ unitId: 'u2', roundId: 'r3' })
  expect(nextRound(c, 'u2', 'r3')).toBeNull()
  expect(nextRound(c, 'u1', 'nope')).toBeNull()
})

test('reads structure and idiom pitfalls and a brief problem', async () => {
  const b = await buildContentBundle(DIR, { includeCandidates: false })
  expect(b.pitfalls.map((p) => [p.id, p.kind])).toEqual([
    ['zero-value', 'structure'],
    ['slice-window', 'structure'],
    ['slices-pkg', 'idiom'],
  ])
  const brief = b.problems['brief.nil-map-write.001']!
  if (brief.type !== 'brief') throw new Error('not brief')
  expect(brief.brief.conditions.map((c) => c.pitfall)).toEqual(['zero-value', 'slice-window'])
  const review = b.problems['review.nil-map-write.001']!
  if (review.type !== 'review') throw new Error('not review')
  expect(review.review.issues[0]).toMatchObject({ kind: 'mismatch', pitfall: 'zero-value', lines: [18, 18], hiddenTests: ['TestCountActions'] })
  // maps 회차 평가는 리뷰 다음에 조건 쓰기다.
  expect(b.curriculum.units[0]!.rounds[0]!.assessment).toEqual(['review.nil-map-write.001', 'brief.nil-map-write.001'])
})

// Go는 hiddenTests를 omitempty로 저장한다: practice issue에는 키가 없다.
test('reads a practice issue saved without hiddenTests', async () => {
  const p = 'problems/review.nil-map-write.001/problem.json'
  const dir = copyFixture((d) =>
    editJson(join(d, p), (v) =>
      v.review.issues.push({ ...v.review.issues[0], kind: 'practice', pitfall: 'slices-pkg', hiddenTests: undefined }),
    ),
  )
  const b = await buildContentBundle(dir, { includeCandidates: false })
  const review = b.problems['review.nil-map-write.001']!
  if (review.type !== 'review') throw new Error('not review')
  expect(review.review.issues[1]).toMatchObject({ kind: 'practice', hiddenTests: [] })
})

test('rejects a pitfall with the old detection field', async () => {
  const dir = copyFixture((d) => editJson(join(d, 'pitfalls.json'), (ps) => (ps[0].detection = 'test')))
  await expect(buildContentBundle(dir, { includeCandidates: false })).rejects.toThrow(/pitfalls\.json/)
})

// 조건 쓰기와 복습 리뷰가 묻는 것은 slice 레슨이 먼저 알려 준다. append가 남기는 빈칸과 slices.Contains는 카드가,
// 제자리 정렬과 nil slice의 JSON은 카드 바로 뒤의 출력 예측이 맡는다.
test('the slice lesson teaches what its brief and later reviews ask', async () => {
  const { problems, curriculum } = await buildContentBundle('../../content/go', { includeCandidates: true })
  const card = problems['card.slice-window.001']!.prompt.ko
  for (const s of ['필요한 칸보다 크게', '`slices.Contains`', '`slices.Clone(s)`', '`scores[:0]`', '`make([]int, 0, len(scores))`']) expect(card).toContain(s)
  const quiz = problems['quiz.slices.001']!
  if (quiz.type !== 'quiz') throw new Error('not quiz')
  for (const s of ['`null`', '`[]`', '`long := []int{}`', '`sort.Ints`', '받은 slice의 순서를 바꾼다']) expect(quiz.quiz.explanation.ko).toContain(s)
  const round = curriculum.units.flatMap((u) => u.rounds).find((r) => r.id === 'slice-window')!
  expect(round.practice[0]).toBe('quiz.slices.001')
})

// 복습에만 두는 조건 쓰기는 그 레슨의 카드가 이미 알려 준 것만 묻는다.
test.each([
  ['brief.value-copy.001', 'card.structs.001', ['`return`으로 돌려줄 때도', '원본을 고치려면 포인터를 넘긴다']],
  ['brief.error-wrap.001', 'card.errors.001', ['`%v`로 넣으면 글자만 들어간다. 출력하면 `%w`를 쓴 것과 똑같이 보이지만']],
  ['brief.defer-timing.001', 'card.defer.001', ['중간에 `return`을 하거나 panic이 나도 실행되기 때문에']],
])('the lesson card teaches what %s asks', async (id, cardId, taught) => {
  const { problems, curriculum } = await buildContentBundle('../../content/go', { includeCandidates: true })
  for (const s of taught) expect(problems[cardId]!.prompt.ko).toContain(s)
  expect(problems[id]!.prereqs).toEqual(expect.arrayContaining(problems[cardId]!.concepts))
  expect(curriculum.units.flatMap((u) => u.rounds.flatMap((r) => r.assessment))).not.toContain(id)
})
