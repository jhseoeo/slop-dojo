// 메인 스레드와 워커 사이 메시지. 오류는 항상 코드(E_...)로 보낸다. 코드가 아닌 원본 메시지(엔진 오류 등)는
// detail에만 담고, 메인 스레드는 그것을 Error.cause로 붙인다 (디버깅용, 화면에 보여 줄 문장이 아니다).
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
