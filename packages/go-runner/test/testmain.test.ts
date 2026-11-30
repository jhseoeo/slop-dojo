import { expect, test } from 'vitest'
import { findTestNames, findUnsupportedTests, generateTestMain, parseTestOutput, TEST_ARGS } from '../src/testmain'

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
test('generateTestMain registers the learner package tests from a separate main package', () => {
  expect(generateTestMain(['TestA', 'TestB'])).toBe(
    'package main\n\nimport (\n\t"testing"\n\n\t_test "learner"\n)\n\nfunc main() {\n\ttesting.Main(func(pat, str string) (bool, error) { return true, nil },\n\t\t[]testing.InternalTest{{Name: "TestA", F: _test.TestA}, {Name: "TestB", F: _test.TestB}},\n\t\tnil, nil)\n}\n')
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

// ---- #1: go test가 돌릴 형태를 모두 돌리거나, 못 돌리면 이름을 알려 거부한다 ----

test('findTestNames accepts what go test runs: unicode names, bare Test, spacing, unnamed parameter', () => {
  const src = 'package main\nimport "testing"\nfunc TestÄpfel(t *testing.T) {}\nfunc Test(t *testing.T) {}\nfunc  TestSpaced ( t  * testing.T ) {}\nfunc TestUnnamed(*testing.T) {}\nfunc TestMain(t *testing.T) {}\n'
  expect(findTestNames(src)).toEqual(['TestÄpfel', 'Test', 'TestSpaced', 'TestUnnamed', 'TestMain'])
  expect(findUnsupportedTests(src)).toEqual([])
})
test('findTestNames ignores names go test ignores (lowercase after the prefix)', () => {
  const src = 'package main\nimport "testing"\nfunc Testlower(t *testing.T) {}\nfunc Testé(t *testing.T) {}\nfunc Examplefoo() {}\n'
  expect(findTestNames(src)).toEqual([])
  expect(findUnsupportedTests(src)).toEqual([])
})
test('findUnsupportedTests names every test form go test would run that we cannot', () => {
  const cases: [string, string[]][] = [
    ['import "fmt"\nfunc ExampleAdd() {\n\tfmt.Println(3)\n\t// Output: 3\n}\n', ['ExampleAdd']],
    ['func Example() {}\n', ['Example']],
    ['import "testing"\nfunc TestMain(m *testing.M) { m.Run() }\n', ['TestMain']],
    ['import "testing"\nfunc TestMulti(\n\tt *testing.T,\n) {}\n', ['TestMulti']],
    ['import tt "testing"\nfunc TestAliased(t *tt.T) {}\n', ['TestAliased']],
    ['import . "testing"\nfunc TestDot(t *T) {}\n', ['TestDot']],
    ['import "testing"\nfunc FuzzAdd(f *testing.F) {}\n', ['FuzzAdd']],
    ['import "testing"\nfunc TestGeneric[T any](t *testing.T) {}\n', ['TestGeneric']],
    ['import "testing"\nfunc TestTwo(t *testing.T, x int) {}\n', ['TestTwo']],
  ]
  for (const [body, want] of cases) {
    const src = 'package main\n' + body
    expect(findUnsupportedTests(src), body).toEqual(want)
    expect(findTestNames(src), body).toEqual([])
  }
})
test('findUnsupportedTests ignores benchmarks (go test does not run them without -bench)', () => {
  expect(findUnsupportedTests('package main\nimport "testing"\nfunc BenchmarkAdd(b *testing.B) {}\n')).toEqual([])
})

// ---- #2: 최상위 t.Parallel() (go1.27.4 -test.v 실제 출력 형태) ----

test('parseTestOutput follows CONT/NAME switches of parallel top-level tests', () => {
  const out = [
    '=== RUN   TestA', '=== PAUSE TestA', '=== RUN   TestB', '=== PAUSE TestB',
    '=== CONT  TestA', '=== CONT  TestB', '    b_test.go:5: from b',
    '--- PASS: TestB (0.00s)', '=== NAME  TestA', '    a_test.go:3: from a',
    '--- PASS: TestA (0.00s)', 'PASS', '',
  ].join('\n')
  expect(parseTestOutput(out, ['TestA', 'TestB'])).toEqual([
    { name: 'TestA', passed: true, output: 'a_test.go:3: from a' },
    { name: 'TestB', passed: true, output: 'b_test.go:5: from b' },
  ])
})
test('parseTestOutput attributes a parallel failure to the named test', () => {
  const out = [
    '=== RUN   TestA', '=== PAUSE TestA', '=== RUN   TestB', '=== PAUSE TestB',
    '=== CONT  TestB', '    b_test.go:5: bad', '--- FAIL: TestB (0.00s)',
    '=== CONT  TestA', '--- PASS: TestA (0.00s)', 'FAIL', '',
  ].join('\n')
  expect(parseTestOutput(out, ['TestA', 'TestB']).map((t) => [t.name, t.passed, t.output])).toEqual([
    ['TestA', true, ''], ['TestB', false, 'b_test.go:5: bad'],
  ])
})
test('parseTestOutput ignores CONT/NAME and result lines for names it does not expect', () => {
  const out = '=== RUN   TestA\n=== NAME  Other\nstill a\n--- PASS: Other (0.00s)\n--- FAIL: TestA (0.00s)\n'
  expect(parseTestOutput(out, ['TestA'])).toEqual([{ name: 'TestA', passed: false, output: 'still a\n--- PASS: Other (0.00s)' }])
})

// ---- #6: SKIP은 통과가 아니다 ----

test('parseTestOutput marks a skipped test as skipped and not passed', () => {
  const out = '=== RUN   TestA\n    a_test.go:3: later\n--- SKIP: TestA (0.00s)\n=== RUN   TestB\n--- PASS: TestB (0.00s)\nPASS\n'
  expect(parseTestOutput(out, ['TestA', 'TestB'])).toEqual([
    { name: 'TestA', passed: false, skipped: true, output: 'a_test.go:3: later' },
    { name: 'TestB', passed: true, output: '' },
  ])
})
