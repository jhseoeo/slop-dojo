import { beforeAll, expect, test } from 'vitest'
import { buildContentBundle, type ContentBundle } from '@/content/build'
import { toProblemView } from '@/content/views'
import { highlightGo } from '@/code/highlight'

let b: ContentBundle
beforeAll(async () => {
  b = await buildContentBundle('test/fixtures/content/go', { includeCandidates: false })
})

test('highlightGo keeps source line numbers', async () => {
  const src = b.problems['review.nil-map-write.001']!.files.code![0]!.content
  const lines = await highlightGo(src)
  expect(lines).toHaveLength(src.split('\n').length - 1) // 파일이 \n으로 끝난다
  expect(lines[17]!.tokens.map((t) => t.content).join('')).toContain('counts[e.User][e.Action]++') // 18번째 줄
  expect(lines.some((l) => l.tokens.some((t) => t.style?.color))).toBe(true)
})

test('highlightGo keeps blank lines and a missing final newline', async () => {
  const lines = await highlightGo('package main\n\nfunc main() {}')
  expect(lines.map((l) => l.tokens.map((t) => t.content).join(''))).toEqual(['package main', '', 'func main() {}'])
})

test('review view hides the answer key', async () => {
  const v = await toProblemView(b.problems['review.nil-map-write.001']!, 'ko')
  expect(v).toMatchObject({ type: 'review', issueCount: 1 })
  const json = JSON.stringify(v)
  expect(json).not.toContain('issues')
  expect(json).not.toContain('actions, ok := counts[e.User]') // 해설 속 코드
})

test('view text follows locale', async () => {
  const card = b.problems['card.maps.001']!
  const en = await toProblemView(card, 'en')
  const ko = await toProblemView(card, 'ko')
  expect(en.prompt).toContain("Go's hash table")
  expect(ko.prompt).toContain('해시 테이블')
  expect(en).toMatchObject({ type: 'card', expectedOutput: card.type === 'card' ? card.card.expectedOutput : '' })
})

test('write view carries starter and hidden tests', async () => {
  const v = await toProblemView(b.problems['write.maps.001']!, 'en')
  expect(v).toMatchObject({ type: 'write', mode: 'function' })
  if (v.type !== 'write') throw new Error('not write')
  expect(v.starter.map((f) => f.name)).toEqual(['main.go'])
  expect(v.tests.map((f) => f.name)).toEqual(['main_test.go'])
})
