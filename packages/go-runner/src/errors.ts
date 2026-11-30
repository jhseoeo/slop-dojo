// 공개 API가 reject하는 Error의 코드. message는 코드(뒤에 파일 이름 같은 값이 붙을 수 있다),
// code는 값 없이 코드만이다. 웹 앱은 code로 문장(i18n)을 고른다. 원본 엔진 메시지는 cause에만 있다.
export const RUNNER_ERROR_CODES = [
  'E_PREPARE_FAILED',
  'E_FETCH',
  'E_HASH_MISMATCH',
  'E_MISSING_FILE',
  'E_TOOLCHAIN_WORKER',
  'E_NOT_PREPARED',
  'E_BUILD_TIMEOUT',
  'E_BUILD_FAILED',
  'E_TOOLCHAIN_TRAP',
  'E_NO_TESTS',
  'E_UNSUPPORTED_TEST',
  'E_INVALID_FILE_NAME',
  'E_INVALID_OPTION',
  'E_EXEC_WORKER',
  'E_EXEC_START_TIMEOUT',
  'E_EXEC_COMPILE',
  'E_EXEC_FAILED',
  'E_DISPOSED',
  'E_INTERNAL',
] as const

export type RunnerErrorCode = (typeof RUNNER_ERROR_CODES)[number]

export type RunnerError = Error & { code: RunnerErrorCode }

const KNOWN = new Set<string>(RUNNER_ERROR_CODES)

export function isRunnerErrorCode(code: string): code is RunnerErrorCode {
  return KNOWN.has(code)
}
