export type SourceFile = { name: string; content: string }   // name: "main.go" 같은 파일명, 디렉터리 없음

export type Diagnostic = {
  file: string; line: number; column: number; message: string
  code?: 'unavailable-package'
  pkg?: string                                               // code가 unavailable-package일 때
}

export type ExecResult = {
  exitCode: number          // 정상 0, Go panic/교착 2, os.Exit(n)은 n, 잘림/시간초과/취소는 -1
  stdout: string
  stderr: string
  truncated: boolean
  timedOut: boolean
  durationMs: number
}

// skipped: t.Skip로 건너뛴 테스트 (passed는 false). 하나라도 있으면 allPassed는 false다.
export type TestCaseResult = { name: string; passed: boolean; skipped?: boolean; output: string }

export type BuildOutcome =
  | { ok: true; wasm: Uint8Array }
  | { ok: false; diagnostics: Diagnostic[]; raw: string }

export type RunOutcome =
  | { kind: 'compile-error'; diagnostics: Diagnostic[]; raw: string }
  | { kind: 'executed'; exec: ExecResult }
  | { kind: 'cancelled' }

export type TestOutcome =
  | { kind: 'compile-error'; diagnostics: Diagnostic[]; raw: string }
  | { kind: 'tested'; exec: ExecResult; tests: TestCaseResult[]; allPassed: boolean }
  | { kind: 'cancelled' }

export type ToolchainArtifacts = {
  goVersion: string
  compile: WebAssembly.Module
  link: WebAssembly.Module
  std: Map<string, Uint8Array>      // "fmt.a", "encoding/json.a" 같은 상대 경로 → 내용
  importcfg: string
  packages: string[]                // manifest.packages: import 가능한 패키지 전체(의존성 포함)
}

export type PrepareProgress = { loadedBytes: number; totalBytes: number; phase: 'download' | 'compile' | 'ready' }

export type RunOptions = { timeoutMs?: number; maxOutputBytes?: number }

// 설계 문서 4.4 "언어별 실행기". 웹 앱은 이 인터페이스만 의존한다. 첫 구현은 GoRunner (Task 8).
export interface LanguageRunner {
  readonly language: string                     // 'go'
  prepare(onProgress?: (p: PrepareProgress) => void): Promise<void>
  run(files: SourceFile[], opts?: RunOptions): Promise<RunOutcome>
  test(files: SourceFile[], testFiles: SourceFile[], opts?: RunOptions): Promise<TestOutcome>
  cancel(): void
  dispose(): void
}
