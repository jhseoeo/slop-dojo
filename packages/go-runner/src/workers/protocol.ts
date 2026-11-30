// 메인 스레드와 워커 사이 메시지. 오류는 항상 코드(E_...)로 보낸다. 코드가 아닌 원본 메시지(엔진 오류 등)는
// detail에만 담고, 메인 스레드는 그것을 Error.cause로 붙인다 (디버깅용, 화면에 보여 줄 문장이 아니다).
import { isRunnerErrorCode, type RunnerError } from '../errors'
import type { BuildOutcome, ExecResult, PrepareProgress, SourceFile } from '../types'

export type ToolchainRequest =
  | { type: 'init'; baseUrl: string }
  | { type: 'build'; id: number; files: SourceFile[] }
  | { type: 'buildTests'; id: number; files: SourceFile[]; testFiles: SourceFile[] }

export type ToolchainResponse =
  | { type: 'progress'; p: PrepareProgress }
  | { type: 'ready' }
  | { type: 'init-error'; error: string; detail?: string }
  | { type: 'built'; id: number; outcome: BuildOutcome }
  | { type: 'build-error'; id: number; error: string; detail?: string }

export type ExecRequest = { wasm: Uint8Array; args: string[]; maxOutputBytes?: number | undefined }

export type ExecResponse =
  | { type: 'started' }
  | { type: 'output'; stream: 'stdout' | 'stderr'; chunk: string }
  | { type: 'done'; result: ExecResult }
  | { type: 'error'; error: string; detail?: string }

// lib "DOM"만 켜 두었으므로 워커 전역은 필요한 만큼만 타입을 붙인다.
export type WorkerScope = {
  postMessage(message: unknown, transfer?: Transferable[]): void
  onmessage: ((e: MessageEvent) => void) | null
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

const CODE_RE = /^E_[A-Z0-9_]+(?: |$)/

export function isCode(message: string): boolean {
  return CODE_RE.test(message)
}

// 워커 → 메인: 이미 코드면 그대로(cause가 있으면 detail로), 아니면 fallback 코드와 원본 메시지(detail).
export function toWireError(e: unknown, fallback: string): { error: string; detail?: string } {
  const message = errorMessage(e)
  if (!isCode(message)) return { error: fallback, detail: message }
  const cause = e instanceof Error ? e.cause : undefined
  return cause === undefined ? { error: message } : { error: message, detail: errorMessage(cause) }
}

// 메인 쪽에서 쓰는 Error. message는 항상 코드(뒤에 값이 붙을 수 있다), code는 값 없는 코드다.
// 알려지지 않은 코드는 E_INTERNAL로 바꾸고 원래 메시지를 cause에 둔다.
export function codedError(message: string, cause?: unknown): RunnerError {
  const code = message.split(' ', 1)[0]!
  if (!isRunnerErrorCode(code)) return codedError('E_INTERNAL', message)
  const e = (cause === undefined ? new Error(message) : new Error(message, { cause })) as RunnerError
  e.code = code
  return e
}
