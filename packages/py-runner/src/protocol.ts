// 페이지, 격리된 iframe, 그 안의 워커 사이의 메시지.
import type { Diagnostic, SourceFile } from '@prolang/runner'
import type { Artifacts } from './artifacts.ts'
import type { Stream } from './python.ts'

// 페이지 → iframe. start는 port를 하나 함께 보낸다: 페이지와 새 워커가 그것으로 바로 이야기한다.
export type FrameRequest = { type: 'init'; files: Artifacts } | { type: 'start' } | { type: 'stop' }
export type FrameResponse = { type: 'ready' } | { type: 'failed'; detail: string } // failed: 워커가 뜨지 못했다

// iframe → 워커. prepare는 한 번뿐이고, 그 결과로 실행할 워커를 띄운다.
// files: 스냅숏은 메모리만 담는다. Python이 나중에 여는 파일(표준 라이브러리, pytest)은 워커마다 다시 넣어야 한다.
export type Prepared = { module: WebAssembly.Module; snapshot: Uint8Array; files: PythonFiles }
export type PythonFiles = Omit<Artifacts, 'python.js' | 'pyodide.asm.wasm'>
export type WorkerRequest = { type: 'prepare'; wasm: Uint8Array; files: PythonFiles } | ({ type: 'start' } & Prepared)
export type WorkerResponse = ({ type: 'prepared' } & Omit<Prepared, 'files'>) | { type: 'failed'; detail: string }

// 페이지 → 실행하는 워커
export type ExecRequest = { files: SourceFile[]; testFiles?: SourceFile[]; maxOutputBytes: number }
export type ExecResponse =
  | { type: 'syntax-error'; diagnostics: Diagnostic[] }
  | { type: 'rejected'; error: string }
  | { type: 'started'; testNames: string[] }
  | { type: 'output'; stream: Stream; chunk: string }
  | { type: 'test'; name: string; passed: boolean; skipped?: boolean; output: string }
  | { type: 'truncated' }
  | { type: 'done'; exitCode: number }
  | { type: 'error'; detail: string }
