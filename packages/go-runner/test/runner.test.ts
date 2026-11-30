// GoRunner의 메인 스레드 로직(취소, 오래된 메시지 무시, 시간 초과, 툴체인 워커 재생성)을 가짜 Worker로 검사한다.
// 실제 브라우저 동작은 e2e/runner.spec.ts가 검사한다.
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { BUILD_TIMEOUT_MS, GoRunner } from '../src/runner'
import type { ExecResult } from '../src/types'
import { fileURLToPath } from 'node:url'
import { fakeDeps } from './helpers'

class FakeWorker {
  static all: FakeWorker[] = []
  readonly kind: 'toolchain' | 'exec'
  readonly posted: unknown[] = []
  terminated = false
  onmessage: ((e: { data: unknown }) => void) | null = null
  onerror: ((e: unknown) => void) | null = null
  constructor(url: URL, opts: { type: string }) {
    expect(opts.type).toBe('module')
    this.kind = url.pathname.endsWith('/toolchain.worker.ts') ? 'toolchain' : 'exec'
    FakeWorker.all.push(this)
  }
  postMessage(m: unknown) {
    this.posted.push(m)
  }
  terminate() {
    this.terminated = true
  }
  emit(data: unknown) {
    this.onmessage?.({ data })
  }
}

const toolchains = () => FakeWorker.all.filter((w) => w.kind === 'toolchain')
const execs = () => FakeWorker.all.filter((w) => w.kind === 'exec')
const flush = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve()
}
const HELLO = [{ name: 'main.go', content: 'package main\nfunc main(){}\n' }]
const result = (over: Partial<ExecResult> = {}): ExecResult => ({
  exitCode: 0, stdout: 'hi\n', stderr: '', truncated: false, timedOut: false, durationMs: 1, ...over,
})
const lastBuildId = (w: FakeWorker) => (w.posted.at(-1) as { id: number }).id

let runner: GoRunner

beforeEach(() => {
  FakeWorker.all = []
  vi.stubGlobal('Worker', FakeWorker)
  runner = new GoRunner({ artifactsBaseUrl: 'https://x.test/artifacts/go1.27.4/' })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function ready(): Promise<FakeWorker> {
  const p = runner.prepare()
  const tc = toolchains().at(-1)!
  tc.emit({ type: 'ready' })
  await p
  return tc
}

test('prepare loads once, returns the same promise and forwards progress', async () => {
  const phases: string[] = []
  const p1 = runner.prepare((p) => phases.push(p.phase))
  const p2 = runner.prepare()
  expect(p1).toBe(p2)
  expect(toolchains()).toHaveLength(1)
  expect(toolchains()[0]!.posted).toEqual([{ type: 'init', baseUrl: 'https://x.test/artifacts/go1.27.4/' }])
  const tc = toolchains()[0]!
  tc.emit({ type: 'progress', p: { loadedBytes: 1, totalBytes: 2, phase: 'download' } })
  tc.emit({ type: 'progress', p: { loadedBytes: 2, totalBytes: 2, phase: 'ready' } })
  tc.emit({ type: 'ready' })
  await p1
  expect(phases).toEqual(['download', 'ready'])
  const late: string[] = []
  expect(runner.prepare((p) => late.push(p.phase))).toBe(p1)
  expect(late).toEqual(['ready'])
})

test('a failed prepare rejects with the worker code and the next prepare retries', async () => {
  const p = runner.prepare()
  toolchains()[0]!.emit({ type: 'init-error', error: 'E_FETCH manifest.json 404' })
  await expect(p).rejects.toThrow('E_FETCH manifest.json 404')
  expect(toolchains()[0]!.terminated).toBe(true)
  const p2 = runner.prepare()
  expect(p2).not.toBe(p)
  expect(toolchains()).toHaveLength(2)
})

test('run waits for prepare, builds, then executes in a fresh worker', async () => {
  const r = runner.run(HELLO)
  await flush()
  const tc = toolchains()[0]!
  expect(tc.posted).toHaveLength(1) // init만, 아직 준비 중
  tc.emit({ type: 'ready' })
  await flush()
  expect(tc.posted[1]).toMatchObject({ type: 'build', files: HELLO })
  tc.emit({ type: 'built', id: lastBuildId(tc), outcome: { ok: true, wasm: new Uint8Array([0, 97, 115, 109]) } })
  await flush()
  const ex = execs()[0]!
  expect(ex.posted[0]).toMatchObject({ args: [], wasm: new Uint8Array([0, 97, 115, 109]) })
  ex.emit({ type: 'started' })
  ex.emit({ type: 'output', stream: 'stdout', chunk: 'hi\n' })
  ex.emit({ type: 'done', result: result() })
  await expect(r).resolves.toEqual({ kind: 'executed', exec: result() })
  expect(ex.terminated).toBe(true)
})

test('compile errors are returned without starting an exec worker', async () => {
  const tc = await ready()
  const r = runner.run(HELLO)
  await flush()
  tc.emit({ type: 'built', id: lastBuildId(tc), outcome: { ok: false, diagnostics: [], raw: 'x' } })
  await expect(r).resolves.toEqual({ kind: 'compile-error', diagnostics: [], raw: 'x' })
  expect(execs()).toHaveLength(0)
})

test('timeout terminates the exec worker and keeps the partial output', async () => {
  vi.useFakeTimers()
  const tc = await ready()
  const r = runner.run(HELLO, { timeoutMs: 2000 })
  await flush()
  tc.emit({ type: 'built', id: lastBuildId(tc), outcome: { ok: true, wasm: new Uint8Array(4) } })
  await flush()
  const ex = execs()[0]!
  ex.emit({ type: 'started' })
  ex.emit({ type: 'output', stream: 'stdout', chunk: 'start\n' })
  ex.emit({ type: 'output', stream: 'stderr', chunk: 'warn\n' })
  await vi.advanceTimersByTimeAsync(1999)
  expect(ex.terminated).toBe(false)
  await vi.advanceTimersByTimeAsync(1)
  expect(ex.terminated).toBe(true)
  await expect(r).resolves.toMatchObject({
    kind: 'executed',
    exec: { exitCode: -1, timedOut: true, truncated: false, stdout: 'start\n', stderr: 'warn\n' },
  })
  ex.emit({ type: 'done', result: result() }) // 늦게 온 메시지는 무시
})

test('the default timeout is 5000 ms and counts from start of execution', async () => {
  vi.useFakeTimers()
  const tc = await ready()
  const r = runner.run(HELLO)
  await flush()
  tc.emit({ type: 'built', id: lastBuildId(tc), outcome: { ok: true, wasm: new Uint8Array(4) } })
  await flush()
  const ex = execs()[0]!
  await vi.advanceTimersByTimeAsync(6000) // 모듈 컴파일 중: 아직 시간 제한 밖
  expect(ex.terminated).toBe(false)
  ex.emit({ type: 'started' })
  await vi.advanceTimersByTimeAsync(4999)
  expect(ex.terminated).toBe(false)
  await vi.advanceTimersByTimeAsync(1)
  await expect(r).resolves.toMatchObject({ exec: { timedOut: true, exitCode: -1 } })
})

test('a new run cancels a build in progress and ignores its stale result', async () => {
  const tc = await ready()
  const first = runner.run(HELLO)
  await flush()
  const oldId = lastBuildId(tc)
  const second = runner.run(HELLO)
  await expect(first).resolves.toEqual({ kind: 'cancelled' })
  await flush()
  const newId = lastBuildId(tc)
  expect(newId).not.toBe(oldId)
  tc.emit({ type: 'built', id: oldId, outcome: { ok: true, wasm: new Uint8Array(4) } })
  await flush()
  expect(execs()).toHaveLength(0) // 오래된 빌드 결과로 실행하지 않는다
  tc.emit({ type: 'built', id: newId, outcome: { ok: false, diagnostics: [], raw: 'new' } })
  await expect(second).resolves.toMatchObject({ kind: 'compile-error', raw: 'new' })
  expect(tc.terminated).toBe(false) // 툴체인 워커는 유지
})

test('cancel() terminates the exec worker and ignores its late messages', async () => {
  const tc = await ready()
  const r = runner.run(HELLO)
  await flush()
  tc.emit({ type: 'built', id: lastBuildId(tc), outcome: { ok: true, wasm: new Uint8Array(4) } })
  await flush()
  const ex = execs()[0]!
  ex.emit({ type: 'started' })
  runner.cancel()
  expect(ex.terminated).toBe(true)
  ex.emit({ type: 'done', result: result({ stdout: 'old\n' }) })
  await expect(r).resolves.toEqual({ kind: 'cancelled' })
  runner.cancel() // 진행 중인 것이 없으면 아무 일도 없다
})

test('cancel() while waiting for prepare resolves cancelled and never builds', async () => {
  const r = runner.run(HELLO)
  await flush()
  runner.cancel()
  await expect(r).resolves.toEqual({ kind: 'cancelled' })
  toolchains()[0]!.emit({ type: 'ready' })
  await flush()
  expect(toolchains()[0]!.posted).toHaveLength(1)
})

test('a build over 20000 ms rejects and recreates the toolchain worker', async () => {
  vi.useFakeTimers()
  const tc = await ready()
  const r = runner.run(HELLO)
  const caught = r.catch((e: Error) => e.message)
  await flush()
  await vi.advanceTimersByTimeAsync(BUILD_TIMEOUT_MS)
  expect(await caught).toBe('E_BUILD_TIMEOUT')
  expect(tc.terminated).toBe(true)
  tc.emit({ type: 'built', id: lastBuildId(tc), outcome: { ok: true, wasm: new Uint8Array(4) } }) // 버린 워커: 무시
  const r2 = runner.run(HELLO)
  await flush()
  expect(toolchains()).toHaveLength(2)
  const tc2 = toolchains()[1]!
  expect(tc2.posted[0]).toMatchObject({ type: 'init' })
  tc2.emit({ type: 'ready' })
  await flush()
  tc2.emit({ type: 'built', id: lastBuildId(tc2), outcome: { ok: false, diagnostics: [], raw: 'ok' } })
  await expect(r2).resolves.toMatchObject({ kind: 'compile-error', raw: 'ok' })
})

test('worker errors reject with their code; the raw engine message is only the cause', async () => {
  const tc = await ready()
  const r = runner.run(HELLO)
  await flush()
  tc.emit({ type: 'build-error', id: lastBuildId(tc), error: 'E_BUILD_FAILED', detail: 'RangeError: out of memory' })
  const e = await r.catch((x: Error) => x)
  expect(e).toBeInstanceOf(Error)
  expect((e as Error).message).toBe('E_BUILD_FAILED')
  expect((e as Error).cause).toBe('RangeError: out of memory')

  const r2 = runner.run(HELLO)
  await flush()
  tc.emit({ type: 'built', id: lastBuildId(tc), outcome: { ok: true, wasm: new Uint8Array(4) } })
  await flush()
  execs()[0]!.emit({ type: 'error', error: 'E_EXEC_COMPILE', detail: 'CompileError: bad magic' })
  const e2 = (await r2.catch((x: Error) => x)) as Error
  expect([e2.message, e2.cause]).toEqual(['E_EXEC_COMPILE', 'CompileError: bad magic'])
})

test('init errors reject prepare() with their code and cause', async () => {
  const p = runner.prepare()
  toolchains()[0]!.emit({ type: 'init-error', error: 'E_PREPARE_FAILED', detail: 'TypeError: Failed to fetch' })
  const e = (await p.catch((x: Error) => x)) as Error
  expect([e.message, e.cause]).toEqual(['E_PREPARE_FAILED', 'TypeError: Failed to fetch'])
})

test('a Worker constructor that throws becomes a coded rejection', async () => {
  vi.stubGlobal('Worker', class { constructor() { throw new TypeError('Worker is not supported') } })
  const e = (await runner.prepare().catch((x: Error) => x)) as Error
  expect(e.message).toBe('E_TOOLCHAIN_WORKER')
  await expect(runner.run(HELLO)).rejects.toThrow(/^E_TOOLCHAIN_WORKER$/)
})

test('test() runs with TEST_ARGS and grades stdout+stderr', async () => {
  const tc = await ready()
  const testFiles = [{ name: 'a_test.go', content: 'package main\nimport "testing"\nfunc TestA(t *testing.T){}\n' }]
  const r = runner.test(HELLO, testFiles)
  await flush()
  expect(tc.posted.at(-1)).toMatchObject({ type: 'buildTests', files: HELLO, testFiles })
  tc.emit({ type: 'built', id: lastBuildId(tc), outcome: { ok: true, wasm: new Uint8Array(4) } })
  await flush()
  const ex = execs()[0]!
  expect(ex.posted[0]).toMatchObject({ args: ['-test.v', '-test.count=1'] })
  ex.emit({ type: 'started' })
  ex.emit({ type: 'done', result: result({ exitCode: 2, stdout: '=== RUN   TestA\n', stderr: 'panic: x\n' }) })
  await expect(r).resolves.toMatchObject({
    kind: 'tested',
    allPassed: false,
    tests: [{ name: 'TestA', passed: false, output: 'panic: x' }],
  })
})

test('dispose() terminates every worker and rejects later calls', async () => {
  const tc = await ready()
  const r = runner.run(HELLO)
  await flush()
  tc.emit({ type: 'built', id: lastBuildId(tc), outcome: { ok: true, wasm: new Uint8Array(4) } })
  await flush()
  runner.dispose()
  await expect(r).resolves.toEqual({ kind: 'cancelled' })
  expect(FakeWorker.all.every((w) => w.terminated)).toBe(true)
  await expect(runner.run(HELLO)).rejects.toThrow('E_DISPOSED')
  await expect(runner.prepare()).rejects.toThrow('E_DISPOSED')
})

// ---- 실제 워커 모듈을 같은 프로세스에서 돌려 보는 테스트 (워커가 보내는 오류 코드 확인) ----

// 워커 모듈은 import될 때 self.onmessage를 건다. 워커마다 모듈을 새로 평가해 자기 scope를 갖게 한다.
class InProcessWorker {
  onmessage: ((e: { data: unknown }) => void) | null = null
  onerror: ((e: unknown) => void) | null = null
  private readonly loaded: Promise<{ onmessage: ((e: { data: unknown }) => void) | null }>
  constructor(url: URL) {
    const scope = {
      onmessage: null as ((e: { data: unknown }) => void) | null,
      postMessage: (m: unknown) => queueMicrotask(() => this.onmessage?.({ data: m })),
    }
    this.loaded = (async () => {
      vi.stubGlobal('self', scope)
      vi.resetModules()
      await import(/* @vite-ignore */ fileURLToPath(url))
      return scope
    })()
  }
  postMessage(m: unknown) {
    void this.loaded.then((s) => s.onmessage?.({ data: m }))
  }
  terminate() {}
}

test('test() with no Test functions rejects with E_NO_TESTS (real toolchain worker)', async () => {
  const deps = fakeDeps()
  vi.stubGlobal('fetch', deps.fetch)
  vi.stubGlobal('caches', deps.caches)
  vi.stubGlobal('Worker', InProcessWorker)
  const real = new GoRunner({ artifactsBaseUrl: 'https://x.test/go1.27.4/' })
  await expect(real.test(HELLO, [{ name: 'x_test.go', content: 'package main\n' }])).rejects.toThrow(/^E_NO_TESTS$/)
  real.dispose()
}, 60000)

test('the toolchain worker codes a network failure as E_PREPARE_FAILED', async () => {
  vi.stubGlobal('fetch', async () => { throw new TypeError('Failed to fetch') })
  vi.stubGlobal('Worker', InProcessWorker)
  const real = new GoRunner({ artifactsBaseUrl: 'https://x.test/go1.27.4/' })
  const e = (await real.prepare().catch((x: Error) => x)) as Error
  expect([e.message, e.cause]).toEqual(['E_PREPARE_FAILED', 'Failed to fetch'])
})

test('the exec worker codes an invalid module as E_EXEC_COMPILE', async () => {
  const w = new InProcessWorker(new URL('../src/workers/exec.worker.ts', import.meta.url))
  const got = new Promise<unknown>((r) => { w.onmessage = (e) => r(e.data) })
  w.postMessage({ wasm: new Uint8Array([1, 2, 3, 4]), args: [] })
  const m = (await got) as { type: string; error: string; detail?: string }
  expect(m.type).toBe('error')
  expect(m.error).toBe('E_EXEC_COMPILE')
  expect(m.detail).toBeTruthy()
})

test('a coded worker error keeps its cause as detail on the wire', async () => {
  const { codedError, toWireError } = await import('../src/workers/protocol')
  expect(toWireError(codedError('E_TOOLCHAIN_TRAP', 'RuntimeError: unreachable'), 'E_BUILD_FAILED'))
    .toEqual({ error: 'E_TOOLCHAIN_TRAP', detail: 'RuntimeError: unreachable' })
  expect(toWireError(new Error('E_NO_TESTS'), 'E_BUILD_FAILED')).toEqual({ error: 'E_NO_TESTS' })
})

// ---- #7: 옵션 검사 ----

test('invalid timeoutMs / maxOutputBytes reject with E_INVALID_OPTION and start nothing', async () => {
  const bad: [string, object][] = [
    ...[0, -1, NaN, Infinity, 2 ** 31, '100' as unknown as number].map((timeoutMs): [string, object] => ['timeoutMs', { timeoutMs }]),
    ...[0, -5, 1.5, NaN, Infinity].map((maxOutputBytes): [string, object] => ['maxOutputBytes', { maxOutputBytes }]),
  ]
  for (const [name, opts] of bad) {
    for (const call of [() => runner.run(HELLO, opts), () => runner.test(HELLO, HELLO, opts)]) {
      const e = (await call().catch((x: Error) => x)) as Error
      expect(e, JSON.stringify(opts)).toBeInstanceOf(Error)
      expect(e.message, JSON.stringify(opts)).toBe(`E_INVALID_OPTION ${name}`)
    }
  }
  expect(FakeWorker.all).toHaveLength(0)
})
test('the largest valid timeout is accepted', async () => {
  const r = runner.run(HELLO, { timeoutMs: 2 ** 31 - 1, maxOutputBytes: 1 })
  await flush()
  expect(toolchains()).toHaveLength(1)
  runner.cancel()
  await expect(r).resolves.toEqual({ kind: 'cancelled' })
})

// ---- #10: 오류의 code 속성 (메시지 뒤의 값 없이 코드만) ----

test('every rejection carries a bare code property', async () => {
  const p = runner.prepare()
  toolchains()[0]!.emit({ type: 'init-error', error: 'E_FETCH manifest.json 404' })
  const e1 = (await p.catch((x: Error) => x)) as Error & { code?: string }
  expect([e1.message, e1.code]).toEqual(['E_FETCH manifest.json 404', 'E_FETCH'])

  const tc = await ready()
  const r = runner.test(HELLO, HELLO)
  await flush()
  tc.emit({ type: 'build-error', id: lastBuildId(tc), error: 'E_UNSUPPORTED_TEST ExampleAdd' })
  const e2 = (await r.catch((x: Error) => x)) as Error & { code?: string }
  expect([e2.message, e2.code]).toEqual(['E_UNSUPPORTED_TEST ExampleAdd', 'E_UNSUPPORTED_TEST'])

  const e3 = (await runner.run(HELLO, { timeoutMs: -1 }).catch((x: Error) => x)) as Error & { code?: string }
  expect(e3.code).toBe('E_INVALID_OPTION')

  const r4 = runner.run(HELLO)
  await flush()
  tc.emit({ type: 'build-error', id: lastBuildId(tc), error: 'E_SOMETHING_NEW' }) // 모르는 코드는 E_INTERNAL
  const e4 = (await r4.catch((x: Error) => x)) as Error & { code?: string }
  expect([e4.message, e4.code, e4.cause]).toEqual(['E_INTERNAL', 'E_INTERNAL', 'E_SOMETHING_NEW'])

  runner.dispose()
  const e5 = (await runner.run(HELLO).catch((x: Error) => x)) as Error & { code?: string }
  expect([e5.message, e5.code]).toEqual(['E_DISPOSED', 'E_DISPOSED'])
})
test('a build timeout rejection has code E_BUILD_TIMEOUT', async () => {
  vi.useFakeTimers()
  await ready()
  const caught = runner.run(HELLO).catch((e: Error & { code?: string }) => e.code)
  await flush()
  await vi.advanceTimersByTimeAsync(BUILD_TIMEOUT_MS)
  expect(await caught).toBe('E_BUILD_TIMEOUT')
})
test('README lists exactly the exported error codes', async () => {
  const { RUNNER_ERROR_CODES } = await import('../src/index')
  const { readFileSync } = await import('node:fs')
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
  const listed = new Set([...readme.matchAll(/`(E_[A-Z0-9_]+)`/g)].map((m) => m[1]))
  expect([...listed].sort()).toEqual([...RUNNER_ERROR_CODES].sort())
})
