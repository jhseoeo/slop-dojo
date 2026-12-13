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
  expect(Object.keys(b.problems['review.nil-map-write.001']!.files)).toEqual(['code'])
  expect(Object.keys(b.problems['card.maps.001']!.files)).toEqual(['example'])
  expect(Object.keys(b.problems['quiz.maps.001']!.files)).toEqual(['code'])
})

test('drops non-approved problems and rounds without a card', async () => {
  const b = await buildContentBundle(DIR, { includeCandidates: false })
  expect(b.problems['quiz.maps.002']).toBeUndefined()
  expect(b.problems['card.maps.002']).toBeUndefined()
  expect(b.curriculum.units[0]!.rounds.map((r) => r.id)).toEqual(['maps'])
  expect(b.curriculum.units[0]!.rounds[0]!.practice).toEqual(['quiz.maps.001', 'write.maps.001'])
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

test('rejects null arrays', async () => {
  const dir = copyFixture((d) => editJson(join(d, 'problems/quiz.maps.001/problem.json'), (p) => (p.prereqs = null)))
  await expect(buildContentBundle(dir, { includeCandidates: false })).rejects.toThrow(/problem\.json/)
})

test('pickText falls back to ko', () => {
  expect(pickText({ ko: '맵' }, 'en')).toBe('맵')
  expect(pickText({ ko: '맵', en: 'Maps' }, 'en')).toBe('Maps')
  expect(pickText({ ko: '맵', en: 'Maps' }, 'ko')).toBe('맵')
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
