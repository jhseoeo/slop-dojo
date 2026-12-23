// PyRunner: 웹 앱이 쓰는 진입점. Python 파일을 받아 확인하고, 격리된 iframe 안에서 실행마다 새 워커로 돌린다.
import {
  codedError,
  DEFAULT_MAX_OUTPUT_BYTES,
  DEFAULT_TIMEOUT_MS,
  errorMessage,
  invalidOption,
  isRunnerErrorCode,
  type Diagnostic,
  type ExecResult,
  type LanguageRunner,
  type PrepareProgress,
  type RunOptions,
  type RunOutcome,
  type SourceFile,
  type TestCaseResult,
  type TestOutcome,
} from '@prolang/runner'
import { loadArtifacts } from './artifacts.ts'
import type { ExecRequest, ExecResponse } from './protocol.ts'
import { openSandbox, type Sandbox } from './sandbox.ts'

const PREPARE_TIMEOUT_MS = 60_000 // 받은 뒤 Python이 처음 뜰 때까지
const START_TIMEOUT_MS = 20_000 // 실행할 워커가 뜰 때까지. 코드의 시간 제한과 별개다

type Engine = { ready: Promise<void>; sandbox?: Sandbox; fail(e: Error): void; onFail?: ((detail: string) => void) | undefined; progress?: PrepareProgress }
type Executed = { kind: 'compile-error'; diagnostics: Diagnostic[] } | { kind: 'ran'; exec: ExecResult; testNames: string[]; results: Map<string, TestCaseResult> }

export class PyRunner implements LanguageRunner {
  readonly language = 'python'
  private readonly baseUrl: string
  private engine: Engine | undefined
  private readonly listeners = new Set<(p: PrepareProgress) => void>()
  private active: AbortController | undefined
  private disposed = false

  constructor(opts: { artifactsBaseUrl: string }) {
    this.baseUrl = opts.artifactsBaseUrl
  }

  // 여러 번 불러도 한 번만 받는다. 실패하면 다음 호출이 다시 시도한다.
  async prepare(onProgress?: (p: PrepareProgress) => void): Promise<void> {
    if (this.disposed) throw codedError('E_DISPOSED')
    this.engine ??= this.startEngine()
    if (onProgress) {
      if (this.engine.progress?.phase === 'ready') onProgress(this.engine.progress)
      else this.listeners.add(onProgress)
    }
    await this.engine.ready
  }

  run(files: SourceFile[], opts: RunOptions = {}): Promise<RunOutcome> {
    return this.call<RunOutcome>(opts, async (signal) => {
      if (!files.some((f) => f.name === 'main.py')) throw codedError('E_INVALID_FILE_NAME main.py')
      const r = await this.exec(signal, { files }, opts)
      return r.kind === 'ran' ? { kind: 'executed', exec: r.exec } : compileError(r.diagnostics)
    })
  }

  test(files: SourceFile[], testFiles: SourceFile[], opts: RunOptions = {}): Promise<TestOutcome> {
    return this.call<TestOutcome>(opts, async (signal) => {
      const r = await this.exec(signal, { files, testFiles }, opts)
      if (r.kind !== 'ran') return compileError(r.diagnostics)
      // 이름은 돌리기 전에 세어 두었다. 결과가 오지 않은 테스트(중간에 멈춤, 시간 초과)는 실패다.
      const tests = r.testNames.map((name) => r.results.get(name) ?? { name, passed: false, output: '' })
      return { kind: 'tested', exec: r.exec, tests, allPassed: r.exec.exitCode === 0 && tests.every((t) => t.passed) }
    })
  }

  // 진행 중인 run/test를 { kind: 'cancelled' }로 끝낸다. 준비한 Python은 그대로 둔다.
  cancel(): void {
    this.active?.abort()
    this.active = undefined
  }

  dispose(): void {
    this.cancel()
    this.disposed = true
    if (this.engine) this.drop(this.engine, codedError('E_DISPOSED'))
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

  // ---- 준비 ----

  private startEngine(): Engine {
    let fail!: (e: Error) => void
    const failed = new Promise<never>((_, reject) => {
      fail = reject
    })
    const engine: Engine = { fail, ready: Promise.race([failed, this.load(() => engine)]) }
    // prepare()를 기다리지 않아도 unhandled rejection이 되지 않게 여기서도 받는다. 실패하면 버려서 다음에 다시 시도한다.
    engine.ready.catch((e: Error) => this.drop(engine, e))
    return engine
  }

  private async load(self: () => Engine): Promise<void> {
    await Promise.resolve() // self()가 만들어진 뒤에 시작한다
    const engine = self()
    const report = (p: PrepareProgress) => {
      engine.progress = p
      for (const l of this.listeners) l(p)
    }
    const files = await loadArtifacts(new URL(this.baseUrl, location.href).href, report).catch((e: unknown) => {
      throw isRunnerErrorCode(errorMessage(e).split(' ', 1)[0]!) ? codedError(errorMessage(e), (e as Error).cause) : codedError('E_PREPARE_FAILED', errorMessage(e))
    })
    if (this.engine !== engine) return // 받는 동안 dispose됐다
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(codedError('E_PREPARE_FAILED', 'timeout')), PREPARE_TIMEOUT_MS)
      const settle = <A>(f: (a: A) => void) => (a: A) => {
        clearTimeout(timer)
        f(a)
      }
      engine.onFail = settle((detail: string) => reject(codedError('E_PREPARE_FAILED', detail)))
      const ready = settle(() => resolve())
      engine.sandbox = openSandbox((m) => (m.type === 'ready' ? ready(undefined) : engine.onFail?.(m.detail)))
      engine.sandbox.send({ type: 'init', files }, Object.values(files).map((f) => f.buffer as ArrayBuffer))
    })
    engine.onFail = undefined
    const total = engine.progress?.totalBytes ?? 0
    report({ loadedBytes: total, totalBytes: total, phase: 'ready' })
    this.listeners.clear()
  }

  // iframe을 버린다. 다음 prepare()가 새로 만든다.
  private drop(engine: Engine, e: Error): void {
    engine.sandbox?.remove()
    engine.fail(e) // 이미 준비됐으면 무시된다
    if (this.engine !== engine) return
    this.engine = undefined
    this.listeners.clear()
  }

  // ---- 실행 ----

  private async exec(
    signal: AbortSignal,
    code: Pick<ExecRequest, 'files' | 'testFiles'>,
    { timeoutMs = DEFAULT_TIMEOUT_MS, maxOutputBytes = DEFAULT_MAX_OUTPUT_BYTES }: RunOptions,
  ): Promise<Executed> {
    await this.prepare()
    const engine = this.engine
    if (!engine?.sandbox) throw codedError('E_EXEC_WORKER')
    signal.throwIfAborted()
    const sandbox = engine.sandbox
    return new Promise((resolve, reject) => {
      const out = { stdout: '', stderr: '' }
      const results = new Map<string, TestCaseResult>()
      let testNames: string[] = []
      let startedAt = 0
      const { port1: port, port2 } = new MessageChannel()
      let timer = setTimeout(() => stop(() => reject(codedError('E_EXEC_START_TIMEOUT'))), START_TIMEOUT_MS)
      const stop = (then: () => void) => {
        clearTimeout(timer)
        signal.removeEventListener('abort', abort)
        engine.onFail = undefined
        port.close()
        sandbox.send({ type: 'stop' })
        then()
      }
      const abort = () => stop(() => reject(signal.reason as Error))
      const finish = (end: Pick<ExecResult, 'exitCode'> & Partial<ExecResult>) =>
        stop(() => resolve({ kind: 'ran', exec: { ...out, truncated: false, timedOut: false, durationMs: performance.now() - startedAt, ...end }, testNames, results }))
      signal.addEventListener('abort', abort)
      engine.onFail = (detail) => stop(() => reject(codedError('E_EXEC_WORKER', detail)))
      port.onmessage = (e: MessageEvent) => {
        const m = e.data as ExecResponse
        switch (m.type) {
          case 'syntax-error':
            return stop(() => resolve({ kind: 'compile-error', diagnostics: m.diagnostics }))
          case 'rejected':
            return stop(() => reject(codedError(m.error)))
          case 'started':
            clearTimeout(timer)
            testNames = m.testNames
            startedAt = performance.now()
            timer = setTimeout(() => finish({ exitCode: -1, timedOut: true }), timeoutMs)
            return
          case 'output':
            out[m.stream] += m.chunk
            return
          case 'test': {
            const { type: _, ...result } = m
            results.set(m.name, result)
            return
          }
          case 'truncated':
            return finish({ exitCode: -1, truncated: true })
          case 'done':
            return finish({ exitCode: m.exitCode })
          case 'error':
            return stop(() => reject(codedError('E_EXEC_FAILED', m.detail)))
        }
      }
      sandbox.send({ type: 'start' }, [port2])
      port.postMessage({ ...code, maxOutputBytes } satisfies ExecRequest)
    })
  }
}

function compileError(diagnostics: Diagnostic[]) {
  return { kind: 'compile-error' as const, diagnostics, raw: diagnostics.map((d) => `${d.file}:${d.line}:${d.column}: ${d.message}\n`).join('') }
}

function isCoded(e: unknown): boolean {
  const code = (e as { code?: unknown } | null)?.code
  return typeof code === 'string' && isRunnerErrorCode(code)
}
