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

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

const CODE_RE = /^E_[A-Z0-9_]+(?: |$)/

export function isCode(message: string): boolean {
  return CODE_RE.test(message)
}

// 워커 → 메인: 이미 코드면 그대로(cause가 있으면 detail로), 아니면 fallback 코드와 원본 메시지(detail).
export function toWireError(e: unknown, fallback: string): { error: string; detail?: string } {
  const message = errorMessage(e)
  if (!isCode(message)) return { error: fallback, detail: message }
  const cause = e instanceof Error ? e.cause : undefined
  return cause === undefined ? { error: message } : { error: message, detail: errorMessage(cause) }
}

// 메인 쪽에서 쓰는 Error. message는 항상 코드(뒤에 값이 붙을 수 있다), code는 값 없는 코드다.
// 알려지지 않은 코드는 E_INTERNAL로 바꾸고 원래 메시지를 cause에 둔다.
export function codedError(message: string, cause?: unknown): RunnerError {
  const code = message.split(' ', 1)[0]!
  if (!isRunnerErrorCode(code)) return codedError('E_INTERNAL', message)
  const e = (cause === undefined ? new Error(message) : new Error(message, { cause })) as RunnerError
  e.code = code
  return e
}
