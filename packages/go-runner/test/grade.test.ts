import { expect, test } from 'vitest'
import { gradeTests } from '../src/grade'
import { TEST_ARGS } from '../src/testmain'
import { GoToolchain } from '../src/toolchain'
import type { ExecResult, SourceFile } from '../src/types'
import { runWasi } from '../src/wasi'
import { loadArtifactsFromDisk } from './helpers'

const tc = new GoToolchain(await loadArtifactsFromDisk())
const tests: SourceFile = { name: 'add_test.go', content: 'package main\nimport "testing"\nfunc TestAdd(t *testing.T){ if Add(1,2)!=3 { t.Fatal("bad") } }\n' }

async function exec(solution: string, testFiles: SourceFile[] = [tests]): Promise<ExecResult> {
  const b = await tc.buildTests([{ name: 'solution.go', content: solution }], testFiles)
  if (!b.ok) throw new Error(b.raw)
  return runWasi({ module: await WebAssembly.compile(b.wasm as BufferSource), args: [...TEST_ARGS] })
}

test('a correct solution passes', async () => {
  const g = gradeTests(await exec('package main\nfunc Add(a, b int) int { return a + b }\n'), [tests])
  expect(g).toMatchObject({ allPassed: true, tests: [{ name: 'TestAdd', passed: true }] })
})

test('a solution that panics in init() never passes', async () => {
  const r = await exec('package main\nfunc init(){ panic("boom") }\nfunc Add(a, b int) int { return a + b }\n')
  expect(r.exitCode).not.toBe(0)
  const g = gradeTests(r, [tests])
  expect(g).toMatchObject({ allPassed: false, tests: [{ name: 'TestAdd', passed: false }] })
})

test('a solution that exits 0 from init() never passes', async () => {
  const r = await exec('package main\nimport "os"\nfunc init(){ os.Exit(0) }\nfunc Add(a, b int) int { return a + b }\n')
  expect(gradeTests(r, [tests]).allPassed).toBe(false)
})

const passing: ExecResult = {
  exitCode: 0, stdout: '=== RUN   TestAdd\n--- PASS: TestAdd (0.00s)\nPASS\n', stderr: '', truncated: false, timedOut: false, durationMs: 1,
}

test('passing output still fails on non-zero exit, timeout or truncation', () => {
  expect(gradeTests(passing, [tests]).allPassed).toBe(true)
  expect(gradeTests({ ...passing, exitCode: 1 }, [tests]).allPassed).toBe(false)
  expect(gradeTests({ ...passing, exitCode: -1, timedOut: true }, [tests]).allPassed).toBe(false)
  expect(gradeTests({ ...passing, exitCode: -1, truncated: true }, [tests]).allPassed).toBe(false)
})

test('no expected tests never passes', () => {
  expect(gradeTests(passing, [{ name: 'x_test.go', content: 'package main\n' }])).toEqual({ tests: [], allPassed: false })
})

test('panic text on stderr is attributed to the running test', () => {
  const r: ExecResult = { ...passing, exitCode: 2, stdout: '=== RUN   TestAdd\n', stderr: 'panic: boom\n' }
  const g = gradeTests(r, [tests])
  expect(g.allPassed).toBe(false)
  expect(g.tests[0]!.output).toContain('panic: boom')
})

// #2: 최상위 t.Parallel() 테스트는 RUN/PAUSE/CONT/NAME이 섞여 나온다.
const parallel: SourceFile = {
  name: 'par_test.go',
  content: 'package main\nimport "testing"\nfunc TestP1(t *testing.T){ t.Parallel(); t.Log("one"); if Add(1,2)!=3 { t.Fatal("bad1") } }\nfunc TestP2(t *testing.T){ t.Parallel(); t.Log("two"); if Add(2,2)!=4 { t.Fatal("bad2") } }\n',
}
test('parallel top-level tests grade a correct solution as passed', async () => {
  const r = await exec('package main\nfunc Add(a, b int) int { return a + b }\n', [parallel])
  expect(r.stdout).toContain('=== CONT')
  const g = gradeTests(r, [parallel])
  expect(g).toMatchObject({ allPassed: true, tests: [{ name: 'TestP1', passed: true }, { name: 'TestP2', passed: true }] })
  expect(g.tests[0]!.output).toContain('one')
  expect(g.tests[1]!.output).toContain('two')
})
test('parallel top-level tests report the one that fails', async () => {
  const r = await exec('package main\nfunc Add(a, b int) int { if a == 2 { return 0 }; return a + b }\n', [parallel])
  const g = gradeTests(r, [parallel])
  expect(g).toMatchObject({ allPassed: false, tests: [{ name: 'TestP1', passed: true }, { name: 'TestP2', passed: false }] })
  expect(g.tests[1]!.output).toContain('bad2')
  expect(g.tests[0]!.output).not.toContain('bad2')
})

test('a skipped test makes allPassed false', () => {
  const r: ExecResult = { ...passing, stdout: '=== RUN   TestAdd\n--- SKIP: TestAdd (0.00s)\nPASS\n' }
  const g = gradeTests(r, [tests])
  expect(g.allPassed).toBe(false)
  expect(g.tests[0]).toMatchObject({ name: 'TestAdd', skipped: true })
})
test('parallel subtests inside parallel top-level tests are folded into their parent', async () => {
  const sub: SourceFile = {
    name: 'sub_test.go',
    content: 'package main\nimport "testing"\nfunc TestS1(t *testing.T){ t.Parallel(); for _, c := range []int{1, 2} { t.Run("c", func(t *testing.T){ t.Parallel(); if Add(c, 1) != c+1 { t.Fatal("badsub") } }) } }\nfunc TestS2(t *testing.T){ t.Parallel(); if Add(0, 0) != 0 { t.Fatal("bad") } }\n',
  }
  const ok = gradeTests(await exec('package main\nfunc Add(a, b int) int { return a + b }\n', [sub]), [sub])
  expect(ok).toMatchObject({ allPassed: true, tests: [{ name: 'TestS1', passed: true }, { name: 'TestS2', passed: true }] })
  const bad = gradeTests(await exec('package main\nfunc Add(a, b int) int { if a == 2 { return 0 }; return a + b }\n', [sub]), [sub])
  expect(bad).toMatchObject({ allPassed: false, tests: [{ name: 'TestS1', passed: false }, { name: 'TestS2', passed: true }] })
  expect(bad.tests[0]!.output).toContain('badsub')
})
