// 메인 스레드, 타입 검사 워커, 격리된 실행 워커 사이의 메시지. 오류는 코드(E_...)로만 보낸다 (@prolang/runner의 toWireError).
import type { Diagnostic, PrepareProgress, SourceFile } from '@prolang/runner'
import type { Module } from './compile.ts'
import type { ExecInput, Stream } from './exec.ts'

export type Compiled = { ok: true; modules: Module[]; testNames: string[] } | { ok: false; diagnostics: Diagnostic[] }

export type CheckRequest = { type: 'init'; baseUrl: string } | { type: 'compile'; id: number; files: SourceFile[]; testFiles?: SourceFile[] }
export type CheckResponse =
  | { type: 'progress'; p: PrepareProgress }
  | { type: 'ready'; sandboxCode: string } // 격리된 워커가 돌릴 코드. 메인 스레드가 iframe에 넘긴다
  | { type: 'init-error'; error: string; detail?: string }
  | { type: 'compiled'; id: number; result: Compiled }
  | { type: 'compile-failed'; id: number; error: string; detail?: string }

export type SandboxRequest = ExecInput
export type SandboxResponse =
  | { type: 'started' }
  | { type: 'output'; stream: Stream; chunk: string }
  | { type: 'test'; name: string; passed: boolean; output: string }
  | { type: 'truncated' }
  | { type: 'done'; exitCode: number }
  | { type: 'error'; detail: string }

// lib "DOM"만 켜 두었으므로 워커 전역은 필요한 만큼만 타입을 붙인다.
export type WorkerScope = {
  postMessage(message: unknown): void
  onmessage: ((e: MessageEvent) => void) | null
  addEventListener(type: 'unhandledrejection', f: (e: PromiseRejectionEvent) => void): void
  addEventListener(type: 'error', f: (e: ErrorEvent) => void): void
}
