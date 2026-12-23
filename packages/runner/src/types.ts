export type SourceFile = { name: string; content: string }   // name: "main.go" 같은 파일명, 디렉터리 없음

export type Diagnostic = {
  file: string; line: number; column: number; message: string
  code?: 'unavailable-package'
  pkg?: string                                               // code가 unavailable-package일 때
}

export type ExecResult = {
  exitCode: number          // 정상 0, 프로그램이 스스로 실패하면 양수(Go panic은 2, 잡히지 않은 JS 에러는 1), 잘림/시간초과/취소는 -1
  stdout: string
  stderr: string
  truncated: boolean
  timedOut: boolean
  durationMs: number
}

// skipped: Go의 t.Skip로 건너뛴 테스트 (passed는 false). 하나라도 있으면 allPassed는 false다.
export type TestCaseResult = { name: string; passed: boolean; skipped?: boolean; output: string }

export type RunOutcome =
  | { kind: 'compile-error'; diagnostics: Diagnostic[]; raw: string }
  | { kind: 'executed'; exec: ExecResult }
  | { kind: 'cancelled' }

export type TestOutcome =
  | { kind: 'compile-error'; diagnostics: Diagnostic[]; raw: string }
  | { kind: 'tested'; exec: ExecResult; tests: TestCaseResult[]; allPassed: boolean }
  | { kind: 'cancelled' }

export type PrepareProgress = { loadedBytes: number; totalBytes: number; phase: 'download' | 'compile' | 'ready' }

export type RunOptions = { timeoutMs?: number; maxOutputBytes?: number }

// 설계 문서 4.4 "언어별 실행기". 웹 앱은 이 인터페이스만 의존한다. 구현은 GoRunner와 TsRunner.
export interface LanguageRunner {
  readonly language: string                     // 'go', 'typescript' (apps/web/src/languages.ts의 id)
  prepare(onProgress?: (p: PrepareProgress) => void): Promise<void>
  run(files: SourceFile[], opts?: RunOptions): Promise<RunOutcome>
  test(files: SourceFile[], testFiles: SourceFile[], opts?: RunOptions): Promise<TestOutcome>
  cancel(): void
  dispose(): void
}
