import { expect, test } from 'vitest'
import { GoToolchain } from '../src/toolchain'
import { loadArtifactsFromDisk, runTests } from './helpers'

const tc = new GoToolchain(await loadArtifactsFromDisk())
const add = (body: string) => ({ name: 'solution.go', content: `package main\nfunc Add(a, b int) int { ${body} }\n` })
const tests = { name: 'add_test.go', content: 'package main\nimport "testing"\nfunc TestPositive(t *testing.T){ if Add(1,2)!=3 { t.Fatalf("got %d", Add(1,2)) } }\nfunc TestNegative(t *testing.T){ if Add(-1,-2)!=-3 { t.Fatalf("got %d", Add(-1,-2)) } }\n' }

test('all tests pass for a correct solution', async () => {
  const r = await runTests(tc, [add('return a + b')], [tests])
  expect(r.map(t => [t.name, t.passed])).toEqual([['TestPositive', true], ['TestNegative', true]])
})
test('reports which tests fail', async () => {
  const r = await runTests(tc, [add('if a < 0 { return 0 }; return a + b')], [tests])
  expect(r.map(t => [t.name, t.passed])).toEqual([['TestPositive', true], ['TestNegative', false]])
  expect(r[1]!.output).toContain('got 0')
})
test('panicking solution fails the running test', async () => {
  const r = await runTests(tc, [add('panic("no")')], [tests])
  expect(r[0]!.passed).toBe(false)
})
test('throws when there are no tests', async () => {
  await expect(tc.buildTests([add('return a + b')], [{ name: 'x_test.go', content: 'package main\n' }])).rejects.toThrow(/^E_NO_TESTS$/)
})
test('any file name may be used, including the old zz_testmain.go', async () => {
  const r = await runTests(tc, [{ ...add('return a + b'), name: 'zz_testmain.go' }], [tests])
  expect(r.map(t => [t.name, t.passed])).toEqual([['TestPositive', true], ['TestNegative', true]])
})
test('learner code with func main and func init is tested like go test does', async () => {
  const main = { name: 'main.go', content: 'package main\nimport "fmt"\nvar ready bool\nfunc init() { ready = true }\nfunc main() { fmt.Println(Add(1, 2)) }\nfunc Add(a, b int) int { if !ready { return 0 }; return a + b }\n' }
  const r = await runTests(tc, [main], [tests])
  expect(r.map(t => [t.name, t.passed])).toEqual([['TestPositive', true], ['TestNegative', true]])
})
test('a learner main that panics in init still fails every test', async () => {
  const main = { name: 'main.go', content: 'package main\nfunc init() { panic("boom") }\nfunc main() {}\nfunc Add(a, b int) int { return a + b }\n' }
  const r = await runTests(tc, [main], [tests])
  expect(r.map(t => [t.name, t.passed])).toEqual([['TestPositive', false], ['TestNegative', false]])
})
test('a test go test would run but we cannot is rejected by name', async () => {
  const example = { name: 'ex_test.go', content: 'package main\nimport "fmt"\nfunc ExampleAdd() {\n\tfmt.Println(Add(1, 2))\n\t// Output: 4\n}\n' }
  await expect(tc.buildTests([add('return a + b')], [tests, example])).rejects.toThrow(/^E_UNSUPPORTED_TEST ExampleAdd$/)
  const multi = { name: 'm_test.go', content: 'package main\nimport "testing"\nfunc TestMulti(\n\tt *testing.T,\n) { t.Fatal("never run") }\n' }
  await expect(tc.buildTests([add('return a + b')], [multi])).rejects.toThrow(/^E_UNSUPPORTED_TEST TestMulti$/)
})
test('a unicode test name runs', async () => {
  const uni = { name: 'u_test.go', content: 'package main\nimport "testing"\nfunc TestÄ(t *testing.T){ if Add(1,2)!=4 { t.Fatal("bad") } }\n' }
  const r = await runTests(tc, [add('return a + b')], [uni])
  expect(r.map(t => [t.name, t.passed])).toEqual([['TestÄ', false]])
})
test('init panic / os.Exit / earlier panic never pass vacuously', async () => {
  const cases = [
    'package main\nvar x = func() int { panic("init") }()\nfunc Add(a, b int) int { return a + b }\n',
    'package main\nimport "os"\nfunc init() { os.Exit(0) }\nfunc Add(a, b int) int { return a + b }\n',
  ]
  for (const content of cases) {
    const r = await runTests(tc, [{ name: 'solution.go', content }], [tests])
    expect(r.map(t => [t.name, t.passed])).toEqual([['TestPositive', false], ['TestNegative', false]])
  }
})
test('panic in the first test fails both and keeps the panic text', async () => {
  const r = await runTests(tc, [add('panic("no")')], [tests])
  expect(r.map(t => [t.name, t.passed])).toEqual([['TestPositive', false], ['TestNegative', false]])
  expect(r[0]!.output).toContain('panic: no')
})
