// GoRunner: 웹 앱이 쓰는 유일한 진입점. 빌드는 오래 사는 툴체인 워커에서, 실행은 실행마다 새로 만드는
// 실행 워커에서 한다. 시간 초과·취소는 실행 워커를 terminate()해서 끝낸다.
import { isRunnerErrorCode } from './errors'
import { gradeTests } from './grade'
import { TEST_ARGS } from './testmain'
import type {
  BuildOutcome,
  ExecResult,
  LanguageRunner,
  PrepareProgress,
  RunOptions,
  RunOutcome,
  SourceFile,
  TestOutcome,
} from './types'
import { codedError, errorMessage, isCode, type ExecResponse, type ToolchainRequest, type ToolchainResponse } from './workers/protocol'

export const DEFAULT_TIMEOUT_MS = 5000
export const BUILD_TIMEOUT_MS = 20000
// 실행 워커가 모듈 컴파일을 마치고 'started'를 보내기까지의 상한 (시간 제한과 별개).
const EXEC_START_TIMEOUT_MS = 20000

type Cancelled = { kind: 'cancelled' }
const CANCELLED: Cancelled = Object.freeze({ kind: 'cancelled' })

// 취소된 호출의 내부 Promise를 풀어 주는 표식. 바깥으로는 나가지 않는다.
class CancelSignal extends Error {
  constructor() {
    super('E_CANCELLED')
  }
}

type Call = {
  cancelled: boolean
  cleanups: Set<() => void> // cancel() 때 실행: 실행 워커 종료, 대기 중인 빌드 버리기
  settle: (v: Cancelled) => void
}

type PendingBuild = { resolve: (o: BuildOutcome) => void; reject: (e: Error) => void }

type ToolchainState = {
  worker: Worker
  ready: Promise<void>
  fail: (e: Error) => void
}

export class GoRunner implements LanguageRunner {
  readonly language = 'go'
  private readonly baseUrl: string
  private tc: ToolchainState | undefined
  private readonly progressListeners = new Set<(p: PrepareProgress) => void>()
  private lastProgress: PrepareProgress | undefined
  private readonly pendingBuilds = new Map<number, PendingBuild>()
  private nextId = 1
  private active: Call | undefined
  private disposed = false

  constructor(opts: { artifactsBaseUrl: string }) {
    this.baseUrl = opts.artifactsBaseUrl
  }

  // 여러 번 불러도 한 번만 로드하고 같은 Promise를 돌려준다. 실패하면 다음 호출이 다시 시도한다.
  prepare(onProgress?: (p: PrepareProgress) => void): Promise<void> {
    if (this.disposed) return Promise.reject(codedError('E_DISPOSED'))
    if (!this.tc) {
      try {
        this.tc = this.startToolchain()
      } catch (e) {
        return Promise.reject(codedError('E_TOOLCHAIN_WORKER', errorMessage(e)))
      }
    }
    if (onProgress) {
      if (this.lastProgress?.phase === 'ready') onProgress(this.lastProgress)
      else this.progressListeners.add(onProgress)
    }
    return this.tc.ready
  }

  run(files: SourceFile[], opts: RunOptions = {}): Promise<RunOutcome> {
    const bad = invalidOption(opts)
    if (bad) return Promise.reject(codedError(`E_INVALID_OPTION ${bad}`))
    return this.startCall<RunOutcome>(async (call) => {
      const built = await this.build(call, { type: 'build', files })
      if (!built.ok) return { kind: 'compile-error', diagnostics: built.diagnostics, raw: built.raw }
      return { kind: 'executed', exec: await this.exec(call, built.wasm, [], opts) }
    })
  }

  test(files: SourceFile[], testFiles: SourceFile[], opts: RunOptions = {}): Promise<TestOutcome> {
    const bad = invalidOption(opts)
    if (bad) return Promise.reject(codedError(`E_INVALID_OPTION ${bad}`))
    return this.startCall<TestOutcome>(async (call) => {
      const built = await this.build(call, { type: 'buildTests', files, testFiles })
      if (!built.ok) return { kind: 'compile-error', diagnostics: built.diagnostics, raw: built.raw }
      const exec = await this.exec(call, built.wasm, [...TEST_ARGS], opts)
      return { kind: 'tested', exec, ...gradeTests(exec, testFiles) }
    })
  }

  // 진행 중인 run/test를 { kind: 'cancelled' }로 끝낸다. 툴체인 워커는 그대로 둔다
  // (진행 중이던 빌드 결과는 id가 맞지 않아 버려진다).
  cancel(): void {
    const call = this.active
    if (!call) return
    this.active = undefined
    call.cancelled = true
    call.settle(CANCELLED)
    for (const f of [...call.cleanups]) f()
    call.cleanups.clear()
  }

  dispose(): void {
    this.cancel()
    this.disposed = true
    this.resetToolchain('E_DISPOSED')
    this.progressListeners.clear()
  }

  // ---- 호출 관리 ----

  private startCall<T>(body: (call: Call) => Promise<T>): Promise<T | Cancelled> {
    this.cancel()
    if (this.disposed) return Promise.reject(codedError('E_DISPOSED'))
    return new Promise<T | Cancelled>((resolve, reject) => {
      const call: Call = { cancelled: false, cleanups: new Set(), settle: resolve }
      this.active = call
      body(call).then(
        (v) => {
          if (this.active === call) this.active = undefined
          resolve(v) // 이미 cancelled로 끝났으면 무시된다
        },
        (e: unknown) => {
          if (this.active === call) this.active = undefined
          if (!(e instanceof CancelSignal)) reject(asCoded(e))
        },
      )
    })
  }

  // ---- 툴체인 워커 ----

  private startToolchain(): ToolchainState {
    const worker = new Worker(new URL('./workers/toolchain.worker.ts', import.meta.url), { type: 'module' })
    let fail!: (e: Error) => void
    const ready = new Promise<void>((resolve, reject) => {
      fail = reject
      worker.onmessage = (e: MessageEvent) => {
        if (this.tc?.worker !== worker) return // 이미 버린 워커
        const m = e.data as ToolchainResponse
        switch (m.type) {
          case 'progress':
            this.lastProgress = m.p
            for (const l of this.progressListeners) l(m.p)
            break
          case 'ready':
            this.progressListeners.clear()
            resolve()
            break
          case 'init-error':
            this.resetToolchain(m.error, m.detail)
            break
          case 'built':
            this.takeBuild(m.id)?.resolve(m.outcome)
            break
          case 'build-error':
            this.takeBuild(m.id)?.reject(codedError(m.error, m.detail))
            break
        }
      }
      worker.onerror = (e: ErrorEvent) => {
        e.preventDefault()
        if (this.tc?.worker === worker) this.resetToolchain('E_TOOLCHAIN_WORKER', e.message)
      }
    })
    ready.catch(() => {}) // 호출자가 prepare()를 기다리지 않아도 unhandled rejection이 되지 않게
    this.lastProgress = undefined
    const baseUrl = new URL(this.baseUrl, globalThis.location?.href).href // 워커 기준이 아닌 페이지 기준으로 푼다
    worker.postMessage({ type: 'init', baseUrl } satisfies ToolchainRequest)
    return { worker, ready, fail }
  }

  // 툴체인 워커를 버린다. 다음 prepare()가 새로 만든다 (산출물은 Cache Storage에서 빠르게 읽힌다).
  private resetToolchain(code: string, detail?: string): void {
    const tc = this.tc
    if (!tc) return
    this.tc = undefined
    tc.worker.terminate()
    tc.fail(codedError(code, detail)) // 이미 ready면 무시된다
    this.progressListeners.clear()
    this.lastProgress = undefined
    const pending = [...this.pendingBuilds.values()]
    this.pendingBuilds.clear()
    for (const p of pending) p.reject(codedError(code))
  }

  private takeBuild(id: number): PendingBuild | undefined {
    const p = this.pendingBuilds.get(id)
    this.pendingBuilds.delete(id)
    return p
  }

  private async build(
    call: Call,
    req: { type: 'build'; files: SourceFile[] } | { type: 'buildTests'; files: SourceFile[]; testFiles: SourceFile[] },
  ): Promise<BuildOutcome> {
    await this.prepare()
    if (call.cancelled) throw new CancelSignal()
    const tc = this.tc
    if (!tc) throw codedError('E_TOOLCHAIN_WORKER')
    const id = this.nextId++
    return new Promise<BuildOutcome>((resolve, reject) => {
      const done = () => {
        clearTimeout(timer)
        call.cleanups.delete(abort)
      }
      const abort = () => {
        this.pendingBuilds.delete(id)
        done()
        reject(new CancelSignal())
      }
      const timer = setTimeout(() => {
        // 빌드가 너무 오래 걸리면 툴체인 워커를 버리고 새로 만든다.
        this.pendingBuilds.delete(id)
        done()
        if (this.tc === tc) this.resetToolchain('E_BUILD_TIMEOUT')
        reject(codedError('E_BUILD_TIMEOUT'))
      }, BUILD_TIMEOUT_MS)
      call.cleanups.add(abort)
      this.pendingBuilds.set(id, {
        resolve: (o) => {
          done()
          resolve(o)
        },
        reject: (e) => {
          done()
          reject(e)
        },
      })
      tc.worker.postMessage({ ...req, id } satisfies ToolchainRequest)
    })
  }

  // ---- 실행 워커 ----

  private exec(call: Call, wasm: Uint8Array, args: string[], opts: RunOptions): Promise<ExecResult> {
    if (call.cancelled) return Promise.reject(new CancelSignal())
    const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS
    let worker: Worker
    try {
      worker = new Worker(new URL('./workers/exec.worker.ts', import.meta.url), { type: 'module' })
    } catch (e) {
      return Promise.reject(codedError('E_EXEC_WORKER', errorMessage(e)))
    }
    return new Promise<ExecResult>((resolve, reject) => {
      const out = { stdout: '', stderr: '' }
      let settled = false
      let startedAt = 0
      let runTimer: ReturnType<typeof setTimeout> | undefined
      const finish = (f: () => void) => {
        if (settled) return
        settled = true
        clearTimeout(startTimer)
        clearTimeout(runTimer)
        call.cleanups.delete(abort)
        worker.terminate()
        f()
      }
      const abort = () => finish(() => reject(new CancelSignal()))
      const startTimer = setTimeout(() => finish(() => reject(codedError('E_EXEC_START_TIMEOUT'))), EXEC_START_TIMEOUT_MS)
      call.cleanups.add(abort)

      worker.onmessage = (e: MessageEvent) => {
        if (settled) return
        const m = e.data as ExecResponse
        switch (m.type) {
          case 'started':
            clearTimeout(startTimer)
            startedAt = performance.now()
            runTimer = setTimeout(
              () =>
                finish(() =>
                  resolve({
                    exitCode: -1,
                    stdout: out.stdout, // 시간 초과 전까지 받은 출력은 남긴다
                    stderr: out.stderr,
                    truncated: false,
                    timedOut: true,
                    durationMs: performance.now() - startedAt,
                  }),
                ),
              timeoutMs,
            )
            break
          case 'output':
            out[m.stream] += m.chunk
            break
          case 'done':
            finish(() => resolve(m.result))
            break
          case 'error':
            finish(() => reject(codedError(m.error, m.detail)))
            break
        }
      }
      worker.onerror = (e: ErrorEvent) => {
        e.preventDefault()
        finish(() => reject(codedError('E_EXEC_WORKER', e.message)))
      }
      worker.postMessage({ wasm, args, maxOutputBytes: opts.maxOutputBytes }, [wasm.buffer as ArrayBuffer])
    })
  }
}

// 공개 API로 나가는 오류는 항상 코드다 (code 속성 포함). 예상하지 못한 오류는 E_INTERNAL로 감싸고 원본은 cause에 둔다.
function asCoded(e: unknown): Error {
  if (e instanceof Error && isCode(e.message)) return hasRunnerCode(e) ? e : codedError(e.message, e.cause)
  return codedError('E_INTERNAL', errorMessage(e))
}

function hasRunnerCode(e: Error): boolean {
  const code = (e as { code?: unknown }).code
  return typeof code === 'string' && isRunnerErrorCode(code) && e.message.split(' ', 1)[0] === code
}

const MAX_TIMEOUT_MS = 2 ** 31 - 1 // setTimeout 상한

// 잘못된 옵션 이름. 없으면 undefined.
function invalidOption(opts: RunOptions): 'timeoutMs' | 'maxOutputBytes' | undefined {
  const t = opts.timeoutMs
  if (t !== undefined && !(typeof t === 'number' && Number.isFinite(t) && t > 0 && t <= MAX_TIMEOUT_MS)) return 'timeoutMs'
  const m = opts.maxOutputBytes
  if (m !== undefined && !(Number.isSafeInteger(m) && m > 0)) return 'maxOutputBytes'
  return undefined
}
