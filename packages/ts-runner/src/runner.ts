// TsRunner: 웹 앱이 쓰는 진입점. 타입 검사는 오래 사는 워커에서, 실행은 매번 새로 만드는 격리된 iframe에서 한다.
import {
  codedError,
  DEFAULT_MAX_OUTPUT_BYTES,
  DEFAULT_TIMEOUT_MS,
  errorMessage,
  invalidOption,
  isRunnerErrorCode,
  type ExecResult,
  type LanguageRunner,
  type PrepareProgress,
  type RunOptions,
  type RunOutcome,
  type SourceFile,
  type TestCaseResult,
  type TestOutcome,
} from '@prolang/runner'
import type { Module } from './compile.ts'
import type { CheckRequest, CheckResponse, Compiled, SandboxRequest, SandboxResponse } from './protocol.ts'
import { openSandbox } from './sandbox.ts'

const CHECK_TIMEOUT_MS = 20_000
const START_TIMEOUT_MS = 20_000 // 격리된 워커가 뜰 때까지. 코드의 시간 제한과 별개다

type Pending = { resolve(r: Compiled): void; reject(e: Error): void }
type Checker = { worker: Worker; ready: Promise<string>; fail(e: Error): void; pending: Map<number, Pending>; progress: PrepareProgress | undefined }

export class TsRunner implements LanguageRunner {
  readonly language = 'typescript'
  private readonly baseUrl: string
  private checker: Checker | undefined
  private readonly listeners = new Set<(p: PrepareProgress) => void>()
  private active: AbortController | undefined
  private nextId = 1
  private disposed = false

  constructor(opts: { artifactsBaseUrl: string }) {
    this.baseUrl = opts.artifactsBaseUrl
  }

  // 여러 번 불러도 한 번만 받는다. 실패하면 다음 호출이 다시 시도한다.
  async prepare(onProgress?: (p: PrepareProgress) => void): Promise<void> {
    if (this.disposed) throw codedError('E_DISPOSED')
    this.checker ??= this.startChecker()
    if (onProgress) {
      if (this.checker.progress?.phase === 'ready') onProgress(this.checker.progress)
      else this.listeners.add(onProgress)
    }
    await this.checker.ready
  }

  run(files: SourceFile[], opts: RunOptions = {}): Promise<RunOutcome> {
    return this.call<RunOutcome>(opts, async (signal) => {
      if (!files.some((f) => f.name === 'main.ts')) throw codedError('E_INVALID_FILE_NAME main.ts')
      const c = await this.compile(signal, files)
      if (!c.ok) return compileError(c)
      return { kind: 'executed', exec: (await this.exec(signal, c.modules, ['main.ts'], opts)).exec }
    })
  }

  test(files: SourceFile[], testFiles: SourceFile[], opts: RunOptions = {}): Promise<TestOutcome> {
    return this.call<TestOutcome>(opts, async (signal) => {
      const c = await this.compile(signal, files, testFiles)
      if (!c.ok) return compileError(c)
      const { exec, results } = await this.exec(signal, c.modules, testFiles.map((f) => f.name), opts)
      // 이름은 돌리기 전에 세어 두었다. 결과가 오지 않은 테스트(중간에 멈춤, 시간 초과)는 실패다.
      const tests = c.testNames.map((name) => results.get(name) ?? { name, passed: false, output: '' })
      return { kind: 'tested', exec, tests, allPassed: exec.exitCode === 0 && tests.every((t) => t.passed) }
    })
  }

  // 진행 중인 run/test를 { kind: 'cancelled' }로 끝낸다. 타입 검사 워커는 그대로 둔다.
  cancel(): void {
    this.active?.abort()
    this.active = undefined
  }

  dispose(): void {
    this.cancel()
    this.disposed = true
    if (this.checker) this.drop(this.checker, 'E_DISPOSED')
  }

  private async call<T>(opts: RunOptions, body: (signal: AbortSignal) => Promise<T>): Promise<T | { kind: 'cancelled' }> {
    const bad = invalidOption(opts)
    if (bad) throw codedError(`E_INVALID_OPTION ${bad}`)
    this.cancel()
    if (this.disposed) throw codedError('E_DISPOSED')
    const call = (this.active = new AbortController())
    const cancelled = new Promise<{ kind: 'cancelled' }>((resolve) => {
      call.signal.addEventListener('abort', () => resolve({ kind: 'cancelled' }))
    })
    try {
      return await Promise.race([body(call.signal), cancelled])
    } catch (e) {
      throw isCoded(e) ? e : codedError('E_INTERNAL', errorMessage(e))
    } finally {
      if (this.active === call) this.active = undefined
    }
  }

  // ---- 타입 검사 ----

  private startChecker(): Checker {
    let worker: Worker
    try {
      worker = new Worker(new URL('./workers/check.worker.ts', import.meta.url), { type: 'module' })
    } catch (e) {
      throw codedError('E_TOOLCHAIN_WORKER', errorMessage(e))
    }
    let done!: (sandboxCode: string) => void
    let fail!: (e: Error) => void
    const ready = new Promise<string>((resolve, reject) => {
      done = resolve
      fail = reject
    })
    ready.catch(() => undefined) // prepare()를 기다리지 않아도 unhandled rejection이 되지 않게
    const checker: Checker = { worker, ready, fail, pending: new Map(), progress: undefined }
    const report = (p: PrepareProgress) => {
      checker.progress = p
      for (const l of this.listeners) l(p)
    }
    const take = (id: number) => {
      const p = checker.pending.get(id)
      checker.pending.delete(id)
      return p
    }
    worker.onmessage = (e: MessageEvent) => {
      const m = e.data as CheckResponse
      switch (m.type) {
        case 'progress':
          return report(m.p)
        case 'ready':
          report({ loadedBytes: checker.progress?.totalBytes ?? 0, totalBytes: checker.progress?.totalBytes ?? 0, phase: 'ready' })
          this.listeners.clear()
          return done(m.sandboxCode)
        case 'init-error':
          return this.drop(checker, m.error, m.detail)
        case 'compiled':
          return take(m.id)?.resolve(m.result)
        case 'compile-failed':
          return take(m.id)?.reject(codedError(m.error, m.detail))
      }
    }
    worker.onerror = (e: ErrorEvent) => {
      e.preventDefault()
      this.drop(checker, 'E_TOOLCHAIN_WORKER', e.message)
    }
    const baseUrl = new URL(this.baseUrl, location.href).href // 워커가 아니라 페이지 기준으로 푼다
    worker.postMessage({ type: 'init', baseUrl } satisfies CheckRequest)
    return checker
  }

  // 워커를 버린다. 다음 prepare()가 새로 만든다.
  private drop(checker: Checker, code: string, detail?: string): void {
    checker.worker.terminate()
    checker.fail(codedError(code, detail)) // 이미 준비됐으면 무시된다
    for (const p of checker.pending.values()) p.reject(codedError(code, detail))
    checker.pending.clear()
    if (this.checker !== checker) return
    this.checker = undefined
    this.listeners.clear()
  }

  private async compile(signal: AbortSignal, files: SourceFile[], testFiles?: SourceFile[]): Promise<Compiled> {
    await this.prepare()
    const checker = this.checker
    if (!checker) throw codedError('E_TOOLCHAIN_WORKER')
    signal.throwIfAborted()
    const id = this.nextId++
    return new Promise<Compiled>((resolve, reject) => {
      const timer = setTimeout(() => this.drop(checker, 'E_BUILD_TIMEOUT'), CHECK_TIMEOUT_MS)
      const settle = <A>(f: (a: A) => void) => (a: A) => {
        clearTimeout(timer)
        f(a)
      }
      checker.pending.set(id, { resolve: settle(resolve), reject: settle(reject) })
      checker.worker.postMessage({ type: 'compile', id, files, ...(testFiles && { testFiles }) } satisfies CheckRequest)
    })
  }

  // ---- 실행 ----

  private async exec(
    signal: AbortSignal,
    modules: Module[],
    entries: string[],
    { timeoutMs = DEFAULT_TIMEOUT_MS, maxOutputBytes = DEFAULT_MAX_OUTPUT_BYTES }: RunOptions,
  ): Promise<{ exec: ExecResult; results: Map<string, TestCaseResult> }> {
    const code = await this.checker!.ready
    signal.throwIfAborted()
    return new Promise((resolve, reject) => {
      const out = { stdout: '', stderr: '' }
      const results = new Map<string, TestCaseResult>()
      let startedAt = 0
      let timer = setTimeout(() => stop(() => reject(codedError('E_EXEC_START_TIMEOUT'))), START_TIMEOUT_MS)
      const stop = (then: () => void) => {
        clearTimeout(timer)
        signal.removeEventListener('abort', abort)
        sandbox.remove()
        then()
      }
      const abort = () => stop(() => reject(signal.reason as Error))
      const finish = (end: Pick<ExecResult, 'exitCode'> & Partial<ExecResult>) =>
        stop(() => resolve({ exec: { ...out, truncated: false, timedOut: false, durationMs: performance.now() - startedAt, ...end }, results }))
      const sandbox = openSandbox(code, (detail) => stop(() => reject(codedError('E_EXEC_WORKER', detail))))
      signal.addEventListener('abort', abort)
      sandbox.port.onmessage = (e: MessageEvent) => {
        const m = e.data as SandboxResponse
        switch (m.type) {
          case 'started':
            clearTimeout(timer)
            startedAt = performance.now()
            timer = setTimeout(() => finish({ exitCode: -1, timedOut: true }), timeoutMs)
            break
          case 'output':
            out[m.stream] += m.chunk
            break
          case 'test':
            results.set(m.name, { name: m.name, passed: m.passed, output: m.output })
            break
          case 'truncated':
            finish({ exitCode: -1, truncated: true })
            break
          case 'done':
            finish({ exitCode: m.exitCode })
            break
          case 'error':
            stop(() => reject(codedError('E_EXEC_FAILED', m.detail)))
            break
        }
      }
      sandbox.port.postMessage({ modules, entries, maxOutputBytes } satisfies SandboxRequest)
    })
  }
}

function compileError({ diagnostics }: Extract<Compiled, { ok: false }>) {
  return { kind: 'compile-error' as const, diagnostics, raw: diagnostics.map((d) => `${d.file}:${d.line}:${d.column}: ${d.message}\n`).join('') }
}

function isCoded(e: unknown): boolean {
  const code = (e as { code?: unknown } | null)?.code
  return typeof code === 'string' && isRunnerErrorCode(code)
}
