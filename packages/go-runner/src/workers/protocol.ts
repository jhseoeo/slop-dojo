// 메인 스레드와 워커 사이 메시지. 오류는 사람이 읽을 문장 대신 코드(E_...)나 원본 메시지로 보낸다.
import type { BuildOutcome, ExecResult, PrepareProgress, SourceFile } from '../types'

export type ToolchainRequest =
  | { type: 'init'; baseUrl: string }
  | { type: 'build'; id: number; files: SourceFile[] }
  | { type: 'buildTests'; id: number; files: SourceFile[]; testFiles: SourceFile[] }

export type ToolchainResponse =
  | { type: 'progress'; p: PrepareProgress }
  | { type: 'ready' }
  | { type: 'init-error'; error: string }
  | { type: 'built'; id: number; outcome: BuildOutcome }
  | { type: 'build-error'; id: number; error: string }

export type ExecRequest = { wasm: Uint8Array; args: string[]; maxOutputBytes?: number | undefined }

export type ExecResponse =
  | { type: 'started' }
  | { type: 'output'; stream: 'stdout' | 'stderr'; chunk: string }
  | { type: 'done'; result: ExecResult }
  | { type: 'error'; error: string }

// lib "DOM"만 켜 두었으므로 워커 전역은 필요한 만큼만 타입을 붙인다.
export type WorkerScope = {
  postMessage(message: unknown, transfer?: Transferable[]): void
  onmessage: ((e: MessageEvent) => void) | null
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}
