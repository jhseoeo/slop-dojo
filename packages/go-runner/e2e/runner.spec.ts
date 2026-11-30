import { expect, test, webkit, type Page } from '@playwright/test'
import type { SourceFile } from '../src/index'
// 전역 runner 타입은 demo/global.d.ts (demo/main.ts가 window.runner를 노출한다).

const HELLO = [{ name: 'main.go', content: 'package main\nimport "fmt"\nfunc main(){ fmt.Println("hi") }\n' }]

test('prepare reports progress up to ready', async ({ page }) => {
  await page.goto('/')
  const phases = await page.evaluate(async () => { const ps: string[] = []; await runner.prepare(p => ps.push(p.phase)); return ps })
  expect(phases.at(-1)).toBe('ready')
})

test('runs hello world', async ({ page }) => {
  await page.goto('/')
  const r = await page.evaluate(h => runner.run(h), HELLO)
  expect(r).toMatchObject({ kind: 'executed', exec: { exitCode: 0, stdout: 'hi\n' } })
})

test('infinite loop times out and runner recovers', async ({ page }) => {
  await page.goto('/')
  const loop = [{ name: 'main.go', content: 'package main\nimport "fmt"\nfunc main(){ fmt.Println("start"); for {} }\n' }]
  const r = await page.evaluate(f => runner.run(f, { timeoutMs: 2000 }), loop)
  expect(r).toMatchObject({ kind: 'executed', exec: { timedOut: true, exitCode: -1, stdout: 'start\n' } })
  expect(await page.evaluate(h => runner.run(h), HELLO)).toMatchObject({ exec: { stdout: 'hi\n' } })
})

test('endless printing is truncated', async ({ page }) => {
  await page.goto('/')
  const spam = [{ name: 'main.go', content: 'package main\nimport "fmt"\nfunc main(){ for { fmt.Println("xxxxxxxxxx") } }\n' }]
  const r = await page.evaluate(f => runner.run(f), spam)
  expect(r).toMatchObject({ kind: 'executed', exec: { truncated: true, timedOut: false } })
})

test('rerun cancels previous run', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => runner.prepare()) // 취소가 다운로드 중이 아니라 실행 중에 일어나도록
  const busy = [{ name: 'main.go', content: 'package main\nimport "fmt"\nfunc main(){ fmt.Println("old"); for {} }\n' }]
  const [first, second] = await page.evaluate(async ([s, h]) => {
    const p1 = runner.run(s); await new Promise(r => setTimeout(r, 1000)); const p2 = runner.run(h)
    return [await p1, await p2]
  }, [busy, HELLO] as [SourceFile[], SourceFile[]])
  expect(first).toEqual({ kind: 'cancelled' })
  expect(second).toMatchObject({ exec: { stdout: 'hi\n' } })
})

test('test() grades a solution', async ({ page }) => {
  await page.goto('/')
  const r = await page.evaluate(() => runner.test(
    [{ name: 'solution.go', content: 'package main\nfunc Add(a, b int) int { return a + b }\n' }],
    [{ name: 'add_test.go', content: 'package main\nimport "testing"\nfunc TestAdd(t *testing.T){ if Add(1,2)!=3 { t.Fatal("bad") } }\n' }]))
  expect(r).toMatchObject({ kind: 'tested', allPassed: true, tests: [{ name: 'TestAdd', passed: true }] })
})

// Playwright WebKit의 기본(임시) 컨텍스트는 새로고침하면 Cache Storage 항목을 비운다
// (창에서 직접 put한 항목도 마찬가지; 영구 프로필에서는 남는다). 실제 Safari처럼 영구 프로필에서 재도록
// WebKit에서만 page를 영구 컨텍스트의 page로 바꾼다. 테스트 본문과 기대값은 그대로다.
const cacheTest = test.extend<{ page: Page }>({
  page: async ({ browserName, page, baseURL, viewport, userAgent }, use, info) => {
    if (browserName !== 'webkit') return use(page)
    const ctx = await webkit.launchPersistentContext(info.outputPath('profile'), { baseURL, viewport, userAgent })
    await use(ctx.pages()[0] ?? (await ctx.newPage()))
    await ctx.close()
  },
})

cacheTest('second load is served from cache', async ({ page }) => {
  await page.goto('/'); await page.evaluate(() => runner.prepare())
  await page.reload()
  const requested: string[] = []; page.on('request', r => requested.push(new URL(r.url()).pathname))
  await page.evaluate(() => runner.prepare())
  expect(requested.filter(p => p.startsWith('/artifacts/'))).toEqual(['/artifacts/go1.27.4/manifest.json'])
})

// 추가 (브리프 밖): 오답이 통과로 채점되면 안 된다. init()에서 panic하면 테스트가 돌지 않는다.
test('test() does not pass a solution that panics in init', async ({ page }) => {
  await page.goto('/')
  const r = await page.evaluate(() => runner.test(
    [{ name: 'solution.go', content: 'package main\nfunc init(){ panic("boom") }\nfunc Add(a, b int) int { return a + b }\n' }],
    [{ name: 'add_test.go', content: 'package main\nimport "testing"\nfunc TestAdd(t *testing.T){ if Add(1,2)!=3 { t.Fatal("bad") } }\n' }]))
  expect(r).toMatchObject({ kind: 'tested', allPassed: false, tests: [{ name: 'TestAdd', passed: false }], exec: { exitCode: 2 } })
  expect(r.kind === 'tested' && r.exec.stderr).toContain('boom')
})

// 학습자 코드에 func main이 있어도 go test처럼 테스트한다 (패키지 분리).
test('test() grades code that has its own func main', async ({ page }) => {
  await page.goto('/')
  const r = await page.evaluate(() => runner.test(
    [{ name: 'main.go', content: 'package main\nimport "fmt"\nfunc main(){ fmt.Println(Add(1, 2)) }\nfunc Add(a, b int) int { return a + b }\n' }],
    [{ name: 'add_test.go', content: 'package main\nimport "testing"\nfunc TestAdd(t *testing.T){ if Add(1,2)!=3 { t.Fatal("bad") } }\n' }]))
  expect(r).toMatchObject({ kind: 'tested', allPassed: true, tests: [{ name: 'TestAdd', passed: true }] })
})
