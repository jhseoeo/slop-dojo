import { host } from './host.ts'

const run = (main: string) => host('run', { 'main.ts': main })
const tests = (body: string, main = 'export {}') => host('test', { 'main.ts': main, 'a.test.ts': `import { describe, expect, test } from "vitest";\n${body}` })

describe('run', () => {
  test.concurrent('keeps stdout and stderr apart and waits for timers', async () => {
    const r = await run('console.log("a"); console.error("b"); const id = setInterval(() => { console.log("tick"); clearInterval(id); setTimeout(() => console.log("c"), 1); }, 1);')
    // 두 타이머를 나란히 걸지 않는다. 거는 사이에 컴퓨터가 멈추면 늦게 건 1ms가 먼저 건 5ms보다 늦게 울린다.
    expect(r).toMatchObject({ exitCode: 0, stdout: 'a\ntick\nc\n', stderr: 'b\n' })
  })

  test.concurrent('top level await and imports run in order', async () => {
    const r = await host('run', {
      'main.ts': 'import { price } from "./price";\nconsole.log(price);\nawait Promise.resolve();\nconsole.log("end");',
      'price.ts': 'await new Promise((resolve) => setTimeout(resolve, 5));\nconsole.log("loading");\nexport const price = 3;',
    })
    expect(r).toMatchObject({ exitCode: 0, stdout: 'loading\n3\nend\n' })
  })

  test.concurrent('an uncaught error exits with 1 and points at the TypeScript line', async () => {
    const r = await run('interface A {\n  x: number;\n}\n\nfunction f(a: A): void {\n  throw new TypeError(`bad ${a.x}`, { cause: new Error("first") });\n}\n\nf({ x: 1 });')
    expect(r).toMatchObject({ exitCode: 1, stderr: 'Uncaught TypeError: bad 1\n  [cause]: Error: first\n    at main.ts:6\n    at main.ts:9\n' })
  })

  test.concurrent('a reject nobody catches exits with 1', async () => {
    expect(await run('void Promise.reject(new Error("lost"));')).toMatchObject({ exitCode: 1, stderr: 'Uncaught Error: lost\n    at main.ts:1\n' })
  })

  test.concurrent('an error in a timer exits with 1 without waiting for the rest', async () => {
    const r = await run('setInterval(() => undefined, 5); setTimeout(() => { throw new Error("late"); }, 1);')
    expect(r.exitCode).toBe(1)
    expect(r.stderr).toContain('Uncaught Error: late')
  })

  test.concurrent('stops at the output limit', async () => {
    const r = await run('for (;;) console.log("가".repeat(100));')
    expect(r.truncated).toBe(true)
    expect(new TextEncoder().encode(r.stdout).length).toBeLessThanOrEqual(65536)
    expect(r.stdout).not.toContain('\uFFFD')
  })

  test.concurrent('type errors come before anything runs', async () => {
    const r = await run('console.log("ran");\nconst n: number = "1";')
    expect(r.stdout).toBe('')
    expect(r.diagnostics).toEqual([{ file: 'main.ts', line: 2, column: 7, message: "error TS2322: Type 'string' is not assignable to type 'number'." }])
  })

  test.concurrent('the DOM, fetch and process are not declared', async () => {
    const r = await run('document.cookie; fetch("/"); process.env; localStorage;')
    expect(r.diagnostics.map((d) => /Cannot find name '(\w+)'/.exec(d.message)?.[1])).toEqual(['document', 'fetch', 'process', 'localStorage'])
  })
})

describe('test', () => {
  test.concurrent('a test that waits for nothing fails instead of hanging', async () => {
    const r = await tests('test("stuck", async () => { await new Promise<void>(() => undefined); });\ntest("next", () => { expect(1).toBe(1); });')
    expect(r.tests.map((t) => t.passed)).toEqual([false, true])
    expect(r.tests[0]!.output).toContain('never finished')
  })

  test.concurrent('a reject left behind fails the test that made it', async () => {
    const r = await tests('test("left", () => { void Promise.reject(new Error("lost")); });\ntest("next", () => { expect(1).toBe(1); });')
    expect(r.tests).toEqual([{ name: 'left', passed: false, output: 'Error: lost\n    at a.test.ts:2' }, { name: 'next', passed: true, output: '' }])
    expect(r.exitCode).toBe(1)
  })

  test.concurrent('what a test prints is in its own output', async () => {
    const r = await tests('test("a", () => { console.log("from a"); });\ntest("b", () => { console.log("from b"); expect(1).toBe(2); });')
    expect(r.tests.map((t) => t.output)).toEqual(['from a', 'from b\nAssertionError: expected 1 to be 2 // Object.is equality\n    at a.test.ts:3'])
  })

  test.concurrent('a file that breaks before its tests still tells which tests it had', async () => {
    const r = await tests('test("a", () => undefined);\nif (Date.now() > 0) throw new Error("setup");\ntest("b", () => undefined);')
    expect(r).toMatchObject({ names: ['a', 'b'], tests: [], exitCode: 1 })
    expect(r.stderr).toContain('setup')
  })
})
