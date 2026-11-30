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
test('throws when zz_testmain.go is supplied', async () => {
  await expect(tc.buildTests([{ name: 'zz_testmain.go', content: 'package main\n' }], [tests])).rejects.toThrow(/^E_RESERVED_FILE_NAME zz_testmain\.go$/)
  await expect(tc.buildTests([add('return a + b')], [{ ...tests, name: 'zz_testmain.go' }])).rejects.toThrow(/^E_RESERVED_FILE_NAME zz_testmain\.go$/)
})
test('learner main is reported as a compile diagnostic', async () => {
  const b = await tc.buildTests([add('return a + b'), { name: 'main.go', content: 'package main\nfunc main() {}\n' }], [tests])
  expect(b.ok).toBe(false)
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
