// @prolang/go-runner 공개 API. 웹 앱은 GoRunner(LanguageRunner)와 타입만 쓴다.
export { GoRunner, DEFAULT_TIMEOUT_MS, BUILD_TIMEOUT_MS } from './runner'
export { RUNNER_ERROR_CODES, type RunnerError, type RunnerErrorCode } from './errors'
export type {
  BuildOutcome,
  Diagnostic,
  ExecResult,
  LanguageRunner,
  PrepareProgress,
  RunOptions,
  RunOutcome,
  SourceFile,
  TestCaseResult,
  TestOutcome,
} from './types'
