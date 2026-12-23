import type { RunOptions } from './types.ts'

export const DEFAULT_TIMEOUT_MS = 5000
export const DEFAULT_MAX_OUTPUT_BYTES = 64 * 1024 // 표준 출력과 표준 오류를 합친 양

const MAX_TIMEOUT_MS = 2 ** 31 - 1 // setTimeout 상한

// 잘못된 옵션 이름. 없으면 undefined.
export function invalidOption(opts: RunOptions): 'timeoutMs' | 'maxOutputBytes' | undefined {
  const t = opts.timeoutMs
  if (t !== undefined && !(typeof t === 'number' && Number.isFinite(t) && t > 0 && t <= MAX_TIMEOUT_MS)) return 'timeoutMs'
  const m = opts.maxOutputBytes
  if (m !== undefined && !(Number.isSafeInteger(m) && m > 0)) return 'maxOutputBytes'
  return undefined
}
