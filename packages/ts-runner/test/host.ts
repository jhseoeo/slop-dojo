// host/cli.ts를 검증기처럼 따로 띄운 Node에서 부른다. 실행기는 전역 console과 타이머를 바꾸므로 이 프로세스에서 돌리지 않는다.
import { execFile } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import type { ExecReport } from '../host/cli.ts'

export async function host<T = ExecReport>(op: string, files: Record<string, string>): Promise<T> {
  const dir = mkdtempSync(join(tmpdir(), 'ts-host-'))
  try {
    for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content)
    await promisify(execFile)(process.execPath, [fileURLToPath(new URL('../host/cli.ts', import.meta.url)), op, dir], { timeout: 20_000 })
    return JSON.parse(readFileSync(join(dir, 'result.json'), 'utf8')) as T
  } finally {
    rmSync(dir, { recursive: true })
  }
}
