// pyright strict로 타입을 본다. 컴퓨터의 Python을 찾지 않게 PATH를 비우고, pytest의 타입은 vendor의 휠을 풀어서 준다.
import type { Diagnostic } from '@prolang/runner'
import { execFile } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { wheels } from './pyodide.ts'
import { unzip } from './unzip.ts'

const CONFIG = { typeCheckingMode: 'strict', pythonVersion: '3.14', pythonPlatform: 'Linux', include: ['*.py'], extraPaths: ['site'] }

type Report = { generalDiagnostics: { file: string; severity: string; message: string; rule?: string; range: { start: { line: number; character: number } } }[] }

export async function typeCheck(dir: string, withPytest: boolean): Promise<Diagnostic[]> {
  if (withPytest)
    for (const w of wheels())
      for (const [name, data] of unzip(w)) {
        if (!/\.pyi?$|py\.typed$/.test(name)) continue
        const to = join(dir, 'site', name)
        mkdirSync(dirname(to), { recursive: true })
        writeFileSync(to, data)
      }
  writeFileSync(join(dir, 'pyrightconfig.json'), JSON.stringify(CONFIG))
  const cli = createRequire(import.meta.url).resolve('pyright/index.js')
  const { stdout, stderr } = await new Promise<{ stdout: string; stderr: string }>((done) =>
    execFile(process.execPath, [cli, '--outputjson', '-p', dir], { cwd: dir, env: { ...process.env, PATH: '' }, maxBuffer: 1 << 26 }, (_e, stdout, stderr) => done({ stdout, stderr })),
  )
  let report: Report
  try {
    report = JSON.parse(stdout) as Report
  } catch {
    throw new Error(`pyright: ${stderr || stdout}`)
  }
  return report.generalDiagnostics
    .filter((d) => d.severity === 'error' || d.severity === 'warning')
    .map((d) => ({
      file: d.file.slice(d.file.lastIndexOf('/') + 1),
      line: d.range.start.line + 1,
      column: d.range.start.character + 1,
      message: `${d.message.split('\n')[0]!}${d.rule ? ` (${d.rule})` : ''}`,
    }))
}
