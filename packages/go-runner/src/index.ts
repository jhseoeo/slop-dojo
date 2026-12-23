// @prolang/go-runner 공개 API. 웹 앱은 GoRunner(LanguageRunner)와 타입만 쓴다.
export { GoRunner, BUILD_TIMEOUT_MS } from './runner'
export { DEFAULT_TIMEOUT_MS, RUNNER_ERROR_CODES, type RunnerError, type RunnerErrorCode } from '@prolang/runner'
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
