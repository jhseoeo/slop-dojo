import { expect, test } from 'vitest'
import { findTestNames, generateTestMain, parseTestOutput, TEST_ARGS } from '../src/testmain'

test('findTestNames finds top-level tests only', () => {
  expect(findTestNames('package main\nimport "testing"\nfunc TestAdd(t *testing.T) {}\nfunc helper(t *testing.T) {}\nfunc Testlower(t *testing.T) {}\nfunc Test_X(tt *testing.T) {}\n'))
    .toEqual(['TestAdd', 'Test_X'])
})
test('parseTestOutput reads -test.v output', () => {
  const out = '=== RUN   TestA\n--- PASS: TestA (0.00s)\n=== RUN   TestB\n    main_test.go:9: got 3, want 4\n--- FAIL: TestB (0.00s)\nFAIL\n'
  expect(parseTestOutput(out, ['TestA', 'TestB'])).toEqual([
    { name: 'TestA', passed: true, output: '' },
    { name: 'TestB', passed: false, output: 'main_test.go:9: got 3, want 4' },
  ])
})
test('parseTestOutput treats a test without a result line as failed', () => {
  expect(parseTestOutput('=== RUN   TestA\nhello\npanic: boom\n', ['TestA'])).toEqual([
    { name: 'TestA', passed: false, output: 'hello\npanic: boom' },
  ])
})
test('parseTestOutput folds subtests into the parent', () => {
  const out = '=== RUN   TestA\n=== RUN   TestA/sub\n    x_test.go:3: bad\n    --- FAIL: TestA/sub (0.00s)\n--- FAIL: TestA (0.00s)\n'
  const r = parseTestOutput(out, ['TestA'])
  expect(r).toHaveLength(1)
  expect(r[0]).toMatchObject({ name: 'TestA', passed: false })
  expect(r[0]!.output).toContain('bad')
})
test('generateTestMain emits testing.Main registration', () => {
  expect(generateTestMain(['TestA', 'TestB'])).toBe(
    'package main\n\nimport "testing"\n\nfunc main() {\n\ttesting.Main(func(pat, str string) (bool, error) { return true, nil },\n\t\t[]testing.InternalTest{{Name: "TestA", F: TestA}, {Name: "TestB", F: TestB}},\n\t\tnil, nil)\n}\n')
  expect(TEST_ARGS).toEqual(['-test.v', '-test.count=1'])
})
test('parseTestOutput with no output fails every expected test', () => {
  expect(parseTestOutput('', ['TestA'])).toEqual([{ name: 'TestA', passed: false, output: '' }])
})
test('parseTestOutput drops unexpected names and keeps expected order', () => {
  const out = '=== RUN   Fake\n--- PASS: Fake (0.00s)\n=== RUN   TestB\n--- PASS: TestB (0.00s)\n'
  expect(parseTestOutput(out, ['TestA', 'TestB']).map((t) => [t.name, t.passed])).toEqual([['TestA', false], ['TestB', true]])
})
test('parseTestOutput keeps panic text after the FAIL line', () => {
  const out = '=== RUN   TestA\n--- FAIL: TestA (0.00s)\npanic: no\n\ngoroutine 1 [running]:\n'
  expect(parseTestOutput(out, ['TestA'])[0]!.output).toContain('panic: no')
})
test('parseTestOutput accepts a result line glued to unterminated output', () => {
  expect(parseTestOutput('=== RUN   TestA\nx--- PASS: TestA (0.00s)\nPASS\n', ['TestA']))
    .toEqual([{ name: 'TestA', passed: true, output: 'x' }])
})
