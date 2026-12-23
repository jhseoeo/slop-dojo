// 파이프라인 검증기(pipeline/internal/nodetool)가 부르는 명령. 폴더의 .py 파일을 보고 결과를 result.json에 쓴다.
//   node host/cli.ts source|names|check|run|test|strict|lint <폴더>
// 종료 코드는 명령이 돌았는지만 뜻한다. 타입 오류나 실패한 테스트는 result.json에 있다.
// Python은 브라우저와 같은 Pyodide를 Node에서 띄운다. 이 컴퓨터에 깔린 Python은 쓰지 않는다.
import type { Diagnostic, SourceFile, TestCaseResult } from '@prolang/runner'
import { DEFAULT_MAX_OUTPUT_BYTES } from '@prolang/runner'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { isTestFile } from '../src/names.ts'
import type { Python, TestNames } from '../src/python.ts'

const NODE_MAJOR = '24' // apps/web/package.json의 engines와 같다

export type SourceReport = Record<string, { formatted: boolean; error?: string; imports: string[] }>
export type ExecReport = { diagnostics: Diagnostic[]; exitCode: number; stdout: string; stderr: string; truncated: boolean; tests: TestCaseResult[] } & TestNames

const [, , op, dirArg] = process.argv
const dir = resolve(dirArg ?? '')
const files: SourceFile[] = readdirSync(dir)
  .filter((n) => n.endsWith('.py'))
  .sort()
  .map((name) => ({ name, content: readFileSync(join(dir, name), 'utf8') }))
const tests = files.filter((f) => isTestFile(f.name))
const code = files.filter((f) => !isTestFile(f.name))
const finish = (result: unknown): never => {
  writeFileSync(join(dir, 'result.json'), JSON.stringify(result))
  process.exit(0)
}
const python = async (): Promise<Python> => (await import('./pyodide.ts')).startPython()

if (process.versions.node.split('.')[0] !== NODE_MAJOR) throw new Error(`Node ${NODE_MAJOR}.x is required, this is ${process.versions.node}`)

switch (op) {
  case 'source': {
    const { formatted } = await import('./ruff.ts')
    await (await import('./pyodide.ts')).warm()
    const read = (await python()).source(files)
    const report: SourceReport = {}
    for (const f of files) report[f.name] = { ...read[f.name]!, formatted: !read[f.name]!.error && formatted(f.content) }
    finish(report)
    break
  }
  case 'names': {
    const py = await python()
    const diagnostics = py.errors(tests)
    finish(diagnostics.length > 0 ? { names: [], unsupported: diagnostics.map((d) => `${d.file}:${d.line}: ${d.message}`) } : py.testNames(tests))
    break
  }
  case 'check': {
    const { typeCheck } = await import('./pyright.ts')
    finish({ diagnostics: await typeCheck(dir, tests.length > 0) })
    break
  }
  case 'lint': {
    const { lint } = await import('./ruff.ts')
    finish({ messages: files.flatMap(lint) })
    break
  }
  case 'run':
  case 'test':
  case 'strict': {
    const py = await python()
    const report: ExecReport = { names: [], unsupported: [], diagnostics: py.errors(files), exitCode: 0, stdout: '', stderr: '', truncated: false, tests: [] }
    if (report.diagnostics.length > 0) finish(report)
    const hooks = {
      output: (stream: 'stdout' | 'stderr', chunk: string) => {
        report[stream] += chunk
      },
      test: (r: TestCaseResult) => report.tests.push(r),
      truncated: () => finish({ ...report, truncated: true, exitCode: -1 }),
    }
    if (op === 'run') report.exitCode = py.run(code, DEFAULT_MAX_OUTPUT_BYTES, hooks)
    else {
      Object.assign(report, py.testNames(tests))
      report.exitCode = py.test(code, tests, DEFAULT_MAX_OUTPUT_BYTES, hooks, op === 'strict')
    }
    finish(report)
    break
  }
  default:
    throw new Error(`unknown command ${op}`)
}
