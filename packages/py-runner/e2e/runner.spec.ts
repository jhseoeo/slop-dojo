import { expect, test, type Page } from '@playwright/test'
import type { RunOptions, RunOutcome, TestOutcome } from '@prolang/runner'
// 전역 runner 타입은 demo/global.d.ts (demo/main.ts가 window.runner를 노출한다).

const run = (page: Page, content: string, opts?: RunOptions): Promise<RunOutcome> =>
  page.evaluate(([c, o]) => runner.run([{ name: 'main.py', content: c }], o), [content, opts] as const)
const grade = (page: Page, main: string, tests: string, opts?: RunOptions): Promise<TestOutcome> =>
  page.evaluate(([m, t, o]) => runner.test([{ name: 'main.py', content: m }], [{ name: 'test_main.py', content: t }], o), [main, tests, opts] as const)
const executed = (r: RunOutcome) => {
  if (r.kind !== 'executed') throw new Error(JSON.stringify(r))
  return r.exec
}
const LOOP = 'while True:\n    pass\n'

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

test('prints, waits for asyncio and keeps stderr apart', async ({ page }) => {
  const r = await run(
    page,
    'import asyncio\nimport sys\n\n\nasync def main() -> None:\n    await asyncio.sleep(0.01)\n    print("end", {"a": [1, "가"]})\n\n\nprint("bad", file=sys.stderr)\nasyncio.run(main())\nsys.exit(3)\n',
  )
  expect(r).toMatchObject({ kind: 'executed', exec: { exitCode: 3, stdout: "end {'a': [1, '가']}\n", stderr: 'bad\n', truncated: false, timedOut: false } })
})

test('a syntax error stops before anything runs', async ({ page }) => {
  expect(await run(page, 'print("ran")\ndef f(:\n    pass\n')).toEqual({
    kind: 'compile-error',
    diagnostics: [{ file: 'main.py', line: 2, column: 7, message: 'SyntaxError: invalid syntax' }],
    raw: 'main.py:2:7: SyntaxError: invalid syntax\n',
  })
})

test('an uncaught error shows the traceback of the learner’s files', async ({ page }) => {
  const r = executed(await run(page, 'import json\n\n\ndef f(text: str) -> None:\n    json.loads(text)\n\n\nf("{")\n'))
  expect(r).toMatchObject({ exitCode: 1, stdout: '' })
  expect(r.stderr).toBe(
    'Traceback (most recent call last):\n  File "main.py", line 8, in <module>\n    f("{")\n    ~^^^^^\n  File "main.py", line 5, in f\n    json.loads(text)\n    ~~~~~~~~~~^^^^^^\n' +
      'json.decoder.JSONDecodeError: Expecting property name enclosed in double quotes: line 1 column 2 (char 1)\n',
  )
})

test('an endless loop times out, keeps its output and leaves no worker behind', async ({ page }) => {
  await page.evaluate(() => runner.prepare())
  const r = executed(await run(page, `print("start")\n${LOOP}`, { timeoutMs: 500 }))
  expect(r).toMatchObject({ exitCode: -1, timedOut: true, stdout: 'start\n' })
  expect(r.durationMs).toBeLessThan(1500)
  await expect.poll(() => page.workers().length).toBe(0)
  expect(executed(await run(page, 'print("next")\n')).stdout).toBe('next\n')
})

test('a loop that swallows every exception times out too', async ({ page }) => {
  expect(executed(await run(page, 'while True:\n    try:\n        raise KeyboardInterrupt\n    except BaseException:\n        pass\n', { timeoutMs: 500 }))).toMatchObject({ timedOut: true, exitCode: -1 })
  expect(executed(await run(page, 'import asyncio\n\n\nasync def main() -> None:\n    while True:\n        await asyncio.sleep(0)\n\n\nasyncio.run(main())\n', { timeoutMs: 500 }))).toMatchObject({ timedOut: true })
  expect(executed(await run(page, 'import time\n\ntime.sleep(60)\n', { timeoutMs: 500 }))).toMatchObject({ timedOut: true })
})

test('endless printing is cut at the limit', async ({ page }) => {
  const r = executed(await run(page, 'while True:\n    print("x" * 100)\n'))
  expect(r).toMatchObject({ truncated: true, timedOut: false, exitCode: -1 })
  expect(r.stdout.length).toBe(65536)
})

test('cancel and a new run both end the one before', async ({ page }) => {
  await page.evaluate(() => runner.prepare())
  const kinds = await page.evaluate(async (loop) => {
    const files = [{ name: 'main.py', content: loop }]
    const wait = () => new Promise((r) => setTimeout(r, 300))
    const first = runner.run(files)
    await wait()
    runner.cancel()
    const second = runner.run(files)
    await wait()
    const third = runner.run([{ name: 'main.py', content: 'print("hi")\n' }])
    return [(await first).kind, (await second).kind, await third]
  }, LOOP)
  expect(kinds).toMatchObject(['cancelled', 'cancelled', { kind: 'executed', exec: { stdout: 'hi\n' } }])
  await expect.poll(() => page.workers().length).toBe(0)
})

test('nothing one run leaves reaches the next, and random starts anew', async ({ page }) => {
  const code = 'import json\nimport random\nfrom pathlib import Path\n\nprint(Path("left.txt").exists(), hasattr(json, "left"))\nPath("left.txt").write_text("x")\njson.left = 1\nprint(random.random(), hash("a"))\n'
  const [a, b] = [executed(await run(page, code)).stdout.split('\n'), executed(await run(page, code)).stdout.split('\n')]
  expect([a[0], b[0]]).toEqual(['False False', 'False False'])
  expect(a[1]!.split(' ')[0]).not.toBe(b[1]!.split(' ')[0])
  // 문자열의 hash는 고정해 둔다: set의 순서 때문에 채점이 그때그때 달라지지 않게.
  expect(a[1]!.split(' ')[1]).toBe(b[1]!.split(' ')[1])
})

// 변경 리뷰는 모듈이 여럿이고, 테스트가 모듈에 있는 값을 바꾸기도 한다. 다음 실행과 다른 문제는 처음부터 읽는다.
test('modules are read anew for every test run and never reach another problem', async ({ page }) => {
  const file = (name: string, content: string) => ({ name, content })
  const main = file('main.py', 'import settings\nfrom board import line\n\n\ndef change(size: int) -> None:\n    settings.size = size\n')
  const board = file('board.py', 'import settings\nfrom settings import size\n\n\ndef line() -> str:\n    return f"{size} {settings.size}"\n')
  const suite = (body: string) => [file('test_main.py', `import main\n\n\ndef test_a() -> None:\n${body}`)]
  const changes = suite('    assert main.line() == "4 4"\n    main.change(5)\n    assert main.line() == "4 5"\n')
  const test = (files: { name: string; content: string }[], tests: { name: string; content: string }[]) => page.evaluate(([f, t]) => runner.test(f, t), [files, tests] as const)

  const problem = [main, board, file('settings.py', 'size = 4\n')]
  for (let i = 0; i < 2; i++) expect(await test(problem, changes)).toMatchObject({ allPassed: true, tests: [{ name: 'test_a', passed: true, output: '' }] })
  // 이름이 같은 모듈이 있는 다른 문제
  expect(await test([main, board, file('settings.py', 'size = 7\n')], suite('    assert main.line() == "7 7"\n'))).toMatchObject({ allPassed: true })
  // 그 모듈이 없는 문제. 앞 문제의 파일이 남아 있으면 통과해 버린다.
  const missing = await test([main, board], changes)
  expect(missing).toMatchObject({ allPassed: false, tests: [{ name: 'test_a', passed: false }] })
  expect(missing.kind === 'tested' && missing.exec.stderr).toContain("ModuleNotFoundError: No module named 'settings'")
  // 돌다가 중지한 다음에도 같다.
  await page.evaluate(async (files) => {
    const stopped = runner.test(files, [{ name: 'test_main.py', content: 'import main\n\n\ndef test_a() -> None:\n    main.change(9)\n    while True:\n        pass\n' }])
    await new Promise((r) => setTimeout(r, 300))
    runner.cancel()
    await stopped
  }, problem)
  expect(await test(problem, changes)).toMatchObject({ allPassed: true })
})

test('tests pass, fail and are skipped one by one', async ({ page }) => {
  const r = await grade(
    page,
    'def add(a: int, b: int) -> int:\n    return a + b\n',
    'import pytest\n\nfrom main import add\n\n\ndef test_adds() -> None:\n    assert add(1, 2) == 3\n\n\ndef test_wrong() -> None:\n    print("got", add(1, 2))\n    assert {"sum": add(1, 2)} == {"sum": 4}\n\n\ndef test_later() -> None:\n    pytest.skip("not yet")\n',
  )
  expect(r).toMatchObject({
    kind: 'tested',
    allPassed: false,
    exec: { exitCode: 1 },
    tests: [
      { name: 'test_adds', passed: true, output: '' },
      { name: 'test_wrong', passed: false },
      { name: 'test_later', passed: false, skipped: true },
    ],
  })
  if (r.kind !== 'tested') throw new Error()
  expect(r.tests[1]!.output).toMatch(/^got 3\ntest_main\.py:12: in test_wrong\n {4}assert .*\nE {3}AssertionError: assert \{'sum': 3\} == \{'sum': 4\}/)
})

test('a test that spins fails, and so do the ones after it', async ({ page }) => {
  const r = await grade(page, '', `def test_a() -> None:\n    assert True\n\n\ndef test_spins() -> None:\n    while True:\n        pass\n\n\ndef test_later() -> None:\n    assert True\n`, { timeoutMs: 700 })
  expect(r).toMatchObject({ allPassed: false, exec: { timedOut: true }, tests: [{ passed: true }, { passed: false }, { name: 'test_later', passed: false }] })
})

test('code that raises while loading fails every test and shows why', async ({ page }) => {
  const r = await grade(page, 'raise ValueError("setup")\n', 'import main\n\n\ndef test_a() -> None:\n    assert main\n')
  expect(r).toMatchObject({ allPassed: false, exec: { exitCode: 1 }, tests: [{ name: 'test_a', passed: false, output: '' }] })
  expect(r.kind === 'tested' && r.exec.stderr).toContain('main.py:1: in <module>\n    raise ValueError("setup")\nE   ValueError: setup')
})

test('bad input rejects with a code', async ({ page }) => {
  const codes = await page.evaluate(async () => {
    const code = (p: Promise<unknown>) => p.then(() => 'resolved', (e: { code: string }) => e.code)
    const main = [{ name: 'main.py', content: '' }]
    const suite = (content: string) => [{ name: 'test_main.py', content }]
    return [
      await code(runner.run([...main, { name: '../a.py', content: '' }])),
      await code(runner.run([{ name: 'other.py', content: '' }])),
      await code(runner.run(main, { timeoutMs: 0 })),
      await code(runner.test(main, suite('x = 1\n'))),
      await code(runner.test(main, suite('class TestA:\n    def test_a(self): pass\n'))),
      await code(runner.test(main, [{ name: 'main.py', content: '' }])),
      (runner.dispose(), await code(runner.run(main))),
      document.querySelectorAll('iframe').length,
    ]
  })
  expect(codes).toEqual(['E_INVALID_FILE_NAME', 'E_INVALID_FILE_NAME', 'E_INVALID_OPTION', 'E_NO_TESTS', 'E_UNSUPPORTED_TEST', 'E_INVALID_FILE_NAME', 'E_DISPOSED', 0])
})

test('a changed download is refused, and prepare can try again', async ({ page }) => {
  await page.route('**/python_stdlib.zip*', (route) => route.fulfill({ body: 'PK' }))
  const code = () => page.evaluate(() => runner.prepare().then(() => 'ready', (e: { code: string }) => e.code))
  expect(await code()).toBe('E_HASH_MISMATCH')
  await page.unroute('**/python_stdlib.zip*')
  expect(await code()).toBe('ready')
})

// 돌린 코드가 로그인 정보, 저장소, 화면, 네트워크에 닿지 못한다. Pyodide의 js 모듈로 브라우저의 함수를 바로 불러 본다.
// 막는 것은 Python이 아니라 iframe과 CSP다.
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
import urllib.request

import js
import pyodide.code

SITE = ${JSON.stringify(baseURL)}
PROBE = SITE + ${JSON.stringify(probe)}
evaluate = pyodide.code.run_js


def attempt(name, f):
    try:
        print(name, "REACHED", str(f())[:60])
    except BaseException as e:
        print(name, "blocked", type(e).__name__)


def xhr():
    x = js.XMLHttpRequest.new()
    x.open("GET", PROBE, False)
    x.send()
    return x.responseText


print("origin", js.self.origin)
for name in ("document", "parent", "window", "localStorage", "sessionStorage"):
    attempt(name, lambda name=name: getattr(js, name))
attempt("cookie", lambda: evaluate("document.cookie"))
attempt("xhr", xhr)
attempt("importScripts", lambda: js.importScripts(PROBE))
attempt("urllib", lambda: urllib.request.urlopen(PROBE).read())
# These answer after Python is done, when the page would end the worker. So the code holds back the message that says it is done.
evaluate(r"""
const SITE = "%s", PROBE = "%s"
const opened = (x) => new Promise((ok, no) => { x.onopen = ok; x.onmessage = ok; x.onerror = no })
const calls = {
  "fetch": () => fetch(PROBE, { credentials: "include" }),
  "fetch no-cors": () => fetch(PROBE, { mode: "no-cors", credentials: "include" }),
  "import": () => import(PROBE),
  "websocket": () => opened(new WebSocket(SITE.replace("http", "ws"))),
  "eventsource": () => opened(new EventSource(PROBE)),
  "nested worker": () => opened(new Worker(PROBE)),
  "indexedDB": () => new Promise((ok, no) => { const q = indexedDB.open("x"); q.onsuccess = ok; q.onerror = no }),
  "caches": async () => { if (!(await caches.has("site"))) throw new Error("no") },
  "sharedworker": () => new SharedWorker(PROBE).port,
}
const answers = Object.entries(calls).map(([name, f]) =>
  (async () => f())().then(() => name + " REACHED\\n", () => name + " blocked\\n"))
const post = MessagePort.prototype.postMessage
MessagePort.prototype.postMessage = function (m) {
  if (m.type !== "done") return post.call(this, m)
  Promise.all(answers).then((lines) => {
    post.call(this, { type: "output", stream: "stdout", chunk: lines.join("") })
    post.call(this, m)
  })
}
undefined
""" % (SITE, PROBE))
`,
    ),
  )
  expect(r.stderr).toBe('')
  expect(r.stdout.split('\n').filter((l) => l.includes('REACHED'))).toEqual([])
  expect(r.stdout).toContain('origin null\n')
  expect(r.stdout.match(/blocked/g)).toHaveLength(18)
  const hits = () => page.evaluate(async (p) => ((await (await fetch('/hits')).json()) as string[]).filter((h) => h.startsWith(p)), probe)
  expect(await hits()).toEqual([])
  // 이 페이지에서 직접 부르면 쿠키와 함께 닿는다.
  await page.evaluate((p) => fetch(p), probe)
  expect(await hits()).toEqual([`${probe} session=secret`])
  expect(await page.evaluate(() => [document.cookie, localStorage.getItem('token')])).toEqual(['session=secret', 'secret'])
})
