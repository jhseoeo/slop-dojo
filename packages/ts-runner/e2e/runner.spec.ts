import { expect, test, type Page } from '@playwright/test'
import type { RunOptions, RunOutcome, TestOutcome } from '@prolang/runner'
// 전역 runner 타입은 demo/global.d.ts (demo/main.ts가 window.runner를 노출한다).

const run = (page: Page, content: string, opts?: RunOptions): Promise<RunOutcome> =>
  page.evaluate(([c, o]) => runner.run([{ name: 'main.ts', content: c }], o), [content, opts] as const)
const grade = (page: Page, main: string, tests: string, opts?: RunOptions): Promise<TestOutcome> =>
  page.evaluate(([m, t, o]) => runner.test([{ name: 'main.ts', content: m }], [{ name: 'a.test.ts', content: `import { expect, test } from "vitest";\n${t}` }], o), [main, tests, opts] as const)
const executed = (r: RunOutcome) => {
  if (r.kind !== 'executed') throw new Error(JSON.stringify(r))
  return r.exec
}

test.beforeEach(({ page }) => page.goto('/').then(() => undefined))

test('prepare reports progress up to ready', async ({ page }) => {
  const seen = await page.evaluate(async () => {
    const ps: { loadedBytes: number; totalBytes: number; phase: string }[] = []
    await runner.prepare((p) => ps.push(p))
    await runner.prepare((p) => ps.push(p)) // 두 번째는 바로 ready
    return ps
  })
  expect(seen[0]!.phase).toBe('download')
  expect(seen.slice(-2).map((p) => p.phase)).toEqual(['ready', 'ready'])
  expect(seen.at(-1)!.loadedBytes).toBe(seen.at(-1)!.totalBytes)
})

test('prints, waits for timers and Promises, and keeps stderr apart', async ({ page }) => {
  const r = await run(page, 'console.log({ a: [1, "b"] });\nconsole.error("bad");\nawait new Promise((resolve) => setTimeout(resolve, 5));\nsetTimeout(() => console.log("end"), 5);')
  expect(r).toMatchObject({ kind: 'executed', exec: { exitCode: 0, stdout: "{ a: [ 1, 'b' ] }\nend\n", stderr: 'bad\n', truncated: false, timedOut: false } })
})

test('a type error stops before anything runs', async ({ page }) => {
  expect(await run(page, 'console.log("ran");\nconst n: number = "1";')).toEqual({
    kind: 'compile-error',
    diagnostics: [{ file: 'main.ts', line: 2, column: 7, message: "error TS2322: Type 'string' is not assignable to type 'number'." }],
    raw: "main.ts:2:7: error TS2322: Type 'string' is not assignable to type 'number'.\n",
  })
})

test('an uncaught error tells the TypeScript line in every engine', async ({ page }) => {
  const thrown = executed(await run(page, 'interface A {\n  x: number;\n}\n\nfunction f(a: A): void {\n  throw new TypeError(`bad ${a.x}`);\n}\n\nf({ x: 1 });'))
  expect(thrown).toMatchObject({ exitCode: 1, stderr: 'Uncaught TypeError: bad 1\n    at main.ts:6\n    at main.ts:9\n' })
  const rejected = executed(await run(page, 'void Promise.reject(new Error("lost"));'))
  expect(rejected).toMatchObject({ exitCode: 1, stderr: 'Uncaught Error: lost\n    at main.ts:1\n' })
})

test('an endless loop times out, keeps its output and leaves no worker behind', async ({ page }) => {
  await page.evaluate(() => runner.prepare())
  const r = executed(await run(page, 'console.log("start");\nfor (;;) {\n  Math.random();\n}', { timeoutMs: 500 }))
  expect(r).toMatchObject({ exitCode: -1, timedOut: true, stdout: 'start\n' })
  expect(r.durationMs).toBeLessThan(1500)
  expect(await page.locator('iframe').count()).toBe(0)
  await expect.poll(() => page.workers().length).toBe(1) // 타입 검사 워커만 남는다
  expect(executed(await run(page, 'console.log("next");')).stdout).toBe('next\n')
})

test('an endless chain of Promises times out too', async ({ page }) => {
  expect(executed(await run(page, 'for (;;) {\n  await Promise.resolve();\n}', { timeoutMs: 500 }))).toMatchObject({ timedOut: true, exitCode: -1 })
})

test('endless printing is cut at the limit', async ({ page }) => {
  const r = executed(await run(page, 'for (;;) {\n  console.log("x".repeat(100));\n}'))
  expect(r).toMatchObject({ truncated: true, timedOut: false, exitCode: -1 })
  expect(r.stdout.length).toBe(65536)
})

test('cancel and a new run both end the one before', async ({ page }) => {
  await page.evaluate(() => runner.prepare())
  const kinds = await page.evaluate(async () => {
    const loop = [{ name: 'main.ts', content: 'for (;;) {\n  Math.random();\n}' }]
    const wait = () => new Promise((r) => setTimeout(r, 300))
    const first = runner.run(loop)
    await wait()
    runner.cancel()
    const second = runner.run(loop)
    await wait()
    const third = runner.run([{ name: 'main.ts', content: 'console.log("hi");' }])
    return [(await first).kind, (await second).kind, await third]
  })
  expect(kinds).toMatchObject(['cancelled', 'cancelled', { kind: 'executed', exec: { stdout: 'hi\n' } }])
  expect(await page.locator('iframe').count()).toBe(0)
})

test('tests pass and fail one by one', async ({ page }) => {
  const main = 'export function add(a: number, b: number): number {\n  return a + b;\n}'
  const r = await grade(page, main, 'import { add } from "./main";\ntest("adds", () => {\n  expect(add(1, 2)).toBe(3);\n});\ntest("wrong", () => {\n  console.log("got", add(1, 2));\n  expect({ sum: add(1, 2) }).toEqual({ sum: 4 });\n});')
  expect(r).toMatchObject({
    kind: 'tested',
    allPassed: false,
    exec: { exitCode: 1 },
    tests: [
      { name: 'adds', passed: true, output: '' },
      { name: 'wrong', passed: false, output: 'got 3\nAssertionError: expected { sum: 3 } to deeply equal { sum: 4 }\n    at a.test.ts:8' },
    ],
  })
})

test('a test that spins fails, and so do the ones after it', async ({ page }) => {
  const r = await grade(page, 'export {}', 'test("a", () => {\n  expect(1).toBe(1);\n});\ntest("spins", () => {\n  for (;;) Math.random();\n});\ntest("later", () => {\n  expect(1).toBe(1);\n});', { timeoutMs: 500 })
  expect(r).toMatchObject({ allPassed: false, exec: { timedOut: true }, tests: [{ passed: true }, { passed: false }, { name: 'later', passed: false }] })
})

test('code that throws while loading fails every test and shows why', async ({ page }) => {
  const r = await grade(page, 'throw new Error("setup");\nexport {}', 'import "./main";\ntest("a", () => undefined);')
  expect(r).toMatchObject({ allPassed: false, exec: { exitCode: 1, stderr: 'Uncaught Error: setup\n    at main.ts:1\n' }, tests: [{ name: 'a', passed: false, output: '' }] })
})

test('bad input rejects with a code', async ({ page }) => {
  const codes = await page.evaluate(async () => {
    const code = (p: Promise<unknown>) => p.then(() => 'resolved', (e: { code: string }) => e.code)
    const main = [{ name: 'main.ts', content: 'export {}' }]
    const suite = (content: string) => [{ name: 'a.test.ts', content: `import { test } from "vitest";\n${content}` }]
    return [
      await code(runner.run([{ name: '../main.ts', content: '' }])),
      await code(runner.run([{ name: 'other.ts', content: '' }])),
      await code(runner.run(main, { timeoutMs: 0 })),
      await code(runner.test(main, suite(''))),
      await code(runner.test(main, suite('for (const n of [1]) test(`t${n}`, () => undefined);'))),
      await code(runner.test(main, [{ name: 'main.ts', content: '' }])),
      (runner.dispose(), await code(runner.run(main))),
    ]
  })
  expect(codes).toEqual(['E_INVALID_FILE_NAME', 'E_INVALID_FILE_NAME', 'E_INVALID_OPTION', 'E_NO_TESTS', 'E_UNSUPPORTED_TEST', 'E_INVALID_FILE_NAME', 'E_DISPOSED'])
})

test('a changed download is refused, and prepare can try again', async ({ page }) => {
  await page.route('**/typescript.js*', (route) => route.fulfill({ body: 'var typescript = {}' }))
  const code = () => page.evaluate(() => runner.prepare().then(() => 'ready', (e: { code: string }) => e.code))
  expect(await code()).toBe('E_HASH_MISMATCH')
  await page.unroute('**/typescript.js*')
  expect(await code()).toBe('ready')
})

// 돌린 코드가 로그인 정보, 저장소, 화면, 네트워크에 닿지 못한다. 타입 검사는 globalThis를 거쳐 피해 간다.
test('the code cannot reach the site it runs on', async ({ page, baseURL }) => {
  const probe = `/probe-${crypto.randomUUID()}` // 서버의 기록은 테스트마다 다른 주소로 가른다
  await page.evaluate(async () => {
    document.cookie = 'session=secret'
    localStorage.setItem('token', 'secret')
    await (await caches.open('site')).put('/secret', new Response('secret'))
  })
  await page.evaluate(() => runner.prepare())
  const r = executed(
    await run(
      page,
      `
type Any = Record<string, any>;
const g = globalThis as unknown as Any;
const site = ${JSON.stringify(baseURL)};
const probe = site + ${JSON.stringify(probe)};
async function attempt(name: string, f: () => unknown): Promise<void> {
  try {
    console.log(name, "REACHED", String(await f()).slice(0, 60));
  } catch {
    console.log(name, "blocked");
  }
}
const opened = (ws: Any) => new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onmessage = resolve;
  ws.onerror = () => { reject(new Error("no")); };
});
console.log("origin", g.origin, "document", typeof g.document, "parent", typeof g.parent, "window", typeof g.window, "storage", typeof g.localStorage);
await attempt("fetch", () => g.fetch(probe, { credentials: "include" }));
await attempt("fetch no-cors", () => g.fetch(probe, { mode: "no-cors", credentials: "include" }));
await attempt("xhr", () => { const x = new g.XMLHttpRequest(); x.open("GET", probe, false); x.send(); return x.responseText; });
await attempt("importScripts", () => g.importScripts(probe));
await attempt("import", () => g.eval("import('" + probe + "')"));
await attempt("websocket", () => opened(new g.WebSocket(site.replace("http", "ws"))));
await attempt("eventsource", () => opened(new g.EventSource(probe)));
await attempt("nested worker", () => opened(new g.Worker(probe)));
await attempt("indexedDB", () => new Promise((resolve, reject) => { const q = g.indexedDB.open("x"); q.onsuccess = resolve; q.onerror = () => { reject(new Error("no")); }; }));
// WebKit gives the frame a cache of its own. The site's must not be in it.
await attempt("caches", async () => { if (!(await g.caches.has("site"))) throw new Error("no"); });
await attempt("sharedworker", () => new g.SharedWorker(probe).port);
`,
    ),
  )
  expect(r.stderr).toBe('')
  expect(r.stdout.split('\n').filter((l) => l.includes('REACHED'))).toEqual([])
  expect(r.stdout).toContain('origin null document undefined parent undefined window undefined storage undefined')
  expect(r.stdout.match(/blocked/g)).toHaveLength(11)
  // 이 페이지에서 직접 부르면 쿠키와 함께 닿는다.
  const hits = () => page.evaluate(async (p) => ((await (await fetch('/hits')).json()) as string[]).filter((h) => h.startsWith(p)), probe)
  expect(await hits()).toEqual([])
  await page.evaluate((p) => fetch(p), probe)
  expect(await hits()).toEqual([`${probe} session=secret`])
  expect(await page.evaluate(() => [document.cookie, localStorage.getItem('token')])).toEqual(['session=secret', 'secret'])
})
