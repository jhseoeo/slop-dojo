// 실행기 reject를 화면 문구 종류로 묶는다. 라이브러리는 문장을 만들지 않고 code만 준다 (go-runner README).
export type RunnerErrorKind = 'download' | 'buildTimeout' | 'outOfMemory' | 'internal'

const KINDS: Record<string, RunnerErrorKind> = {
  E_FETCH: 'download',
  E_HASH_MISMATCH: 'download',
  E_MISSING_FILE: 'download',
  E_PREPARE_FAILED: 'download',
  E_BUILD_TIMEOUT: 'buildTimeout',
  E_TOOLCHAIN_TRAP: 'outOfMemory',
}

export function runnerErrorCode(e: unknown): string | undefined {
  const code = e instanceof Error ? (e as Error & { code?: unknown }).code : undefined
  return typeof code === 'string' ? code : undefined
}

export function runnerErrorKind(e: unknown): RunnerErrorKind {
  const code = runnerErrorCode(e)
  return (code && KINDS[code]) || 'internal'
}

// PrepareState.error처럼 code만 있을 때.
export function kindOfCode(code: string): RunnerErrorKind {
  return KINDS[code] ?? 'internal'
}
