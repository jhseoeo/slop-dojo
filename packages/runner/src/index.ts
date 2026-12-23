// 언어별 실행기가 같이 쓰는 모양과 오류 코드. 실행기는 go-runner와 ts-runner에 있고 웹 앱은 여기 타입만 본다.
// Node가 ts-runner의 검증 스크립트를 바로 돌리므로 상대 import에 .ts를 붙인다.
export {
  RUNNER_ERROR_CODES,
  codedError,
  errorMessage,
  isCode,
  isRunnerErrorCode,
  toWireError,
  type RunnerError,
  type RunnerErrorCode,
} from './errors.ts'
export { readStream, sha256Hex } from './download.ts'
export { DEFAULT_MAX_OUTPUT_BYTES, DEFAULT_TIMEOUT_MS, invalidOption } from './options.ts'
export type {
  Diagnostic,
  ExecResult,
  LanguageRunner,
  PrepareProgress,
  RunOptions,
  RunOutcome,
  SourceFile,
  TestCaseResult,
  TestOutcome,
} from './types.ts'
