import { beforeAll, expect, test, vi } from 'vitest'
import { buildContentBundle, type ContentBundle } from '@/content/build'
import { toProblemView } from '@/content/views'
import { highlightCode } from '@/code/highlight'

let b: ContentBundle
beforeAll(async () => {
  b = await buildContentBundle('test/fixtures/content/go', { includeCandidates: false })
})

test('highlightCode keeps source line numbers', async () => {
  const src = b.problems['review.nil-map-write.001']!.files.code![0]!.content
  const lines = await highlightCode('main.go', src)
  expect(lines).toHaveLength(src.split('\n').length - 1) // 파일이 \n으로 끝난다
  expect(lines[17]!.tokens.map((t) => t.content).join('')).toContain('counts[e.User][e.Action]++') // 18번째 줄
  expect(lines.some((l) => l.tokens.some((t) => t.style?.color))).toBe(true)
})

test('the grammar follows the file name', async () => {
  const styled = async (name: string) => (await highlightCode(name, 'const n: number = 1'))[0]!.tokens.map((t) => t.content.trim())
  expect(await styled('main.ts')).toContain('number') // 타입 표기를 따로 칠한다
  expect(await styled('main.ts')).not.toEqual(await styled('main.go'))
  const python = await highlightCode('main.py', 'def f() -> None: ...')
  expect(python[0]!.tokens[0]!.content).toBe('def') // Go 문법으로 읽으면 def가 따로 나뉘지 않는다
})

// shiki는 한 줄에 500ms를 넘기면 나머지를 칠하지 않고 돌려준다. 바쁜 서버에서도 색은 같아야 한다.
test('a slow machine gets the same colors', async () => {
  const code = 'const n: number = 1'
  const usual = await highlightCode('main.ts', code)
  let now = 0
  const clock = vi.spyOn(Date, 'now').mockImplementation(() => (now += 1000))
  const slow = await highlightCode('main.ts', code)
  clock.mockRestore()
  expect(slow).toEqual(usual)
})

test('highlightCode keeps blank lines and a missing final newline', async () => {
  const lines = await highlightCode('main.go', 'package main\n\nfunc main() {}')
  expect(lines.map((l) => l.tokens.map((t) => t.content).join(''))).toEqual(['package main', '', 'func main() {}'])
})

test('views never leak the answer key', async () => {
  const v = await toProblemView(b.problems['review.nil-map-write.001']!, 'ko')
  expect(v).toMatchObject({ type: 'review', counts: { mismatch: 1, practice: 0 } })
  if (v.type !== 'review') throw new Error('not review')
  expect(v.summary.choices).toHaveLength(3)
  expect(v.summary.answer).toBe(0)
  expect(v.request).toContain('세어 주는 함수')
  expect(v.tests.map((f) => f.name)).toEqual(['main_test.go'])
  expect(v.testCode.map((f) => f.name)).toEqual(['main_test.go'])
  expect(v.files.map((f) => f.name)).toEqual(['main.go']) // 보이는 테스트를 돌릴 원본 code/
  expect(v.files[0]!.content).toContain('counts[e.User][e.Action]++')
  const json = JSON.stringify(v)
  for (const s of ['issues', 'alsoLines', '받아 주는 줄', 'instruction', 'hiddenTests', 'hidden_test.go', 'TestCountActions"', 'actions, ok := counts[e.User]'])
    expect(json).not.toContain(s)
  expect(json).not.toContain('zero-value') // issue의 함정 id

  const brief = await toProblemView(b.problems['brief.nil-map-write.001']!, 'ko')
  expect(brief).toMatchObject({ type: 'brief', conditionCount: 2, maxLines: 5 })
  const bjson = JSON.stringify(brief)
  expect(bjson).not.toContain('conditions')
  expect(bjson).not.toContain('zero-value')
})

test('a change review shows what changed in each file and still hides the key', async () => {
  const ts = await buildContentBundle('test/fixtures/content/typescript', { includeCandidates: false })
  const v = await toProblemView(ts.problems['review.change.001']!, 'ko')
  if (v.type !== 'review') throw new Error('not review')
  expect(v.code.map((f) => [f.name, f.change!.status, f.change!.added])).toEqual([
    ['load.ts', 'same', []],
    ['main.ts', 'changed', [2, 5, 6]],
    ['order.ts', 'same', []],
    ['sum.ts', 'new', []],
  ])
  const main = v.code[1]!.change!
  expect(main.removed.map((r) => [r.at, r.line.tokens.map((t) => t.content).join('')])).toEqual([[5, '  return `${String(readOrders(text).length)} orders`;']])
  const json = JSON.stringify(v)
  for (const s of ['issues', 'alsoLines', 'instruction', 'hiddenTests', 'erased-types', 'Number(total)', '더하는 줄이다']) expect(json).not.toContain(s)
  // 파일 하나짜리 리뷰에는 바뀐 줄이 없다.
  const one = await toProblemView(ts.problems['review.erased-types.001']!, 'ko')
  expect(one.type === 'review' && one.code.some((f) => 'change' in f)).toBe(false)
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
