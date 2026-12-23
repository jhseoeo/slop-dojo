// 파이프라인 검증기(pipeline/internal/nodetool)가 부르는 명령. 폴더의 .ts 파일을 보고 결과를 result.json에 쓴다.
//   node host/cli.ts source|names|check|run|test|lint <폴더>
// 종료 코드는 명령이 돌았는지만 뜻한다. 타입 오류나 실패한 테스트는 result.json에 있다.
import type { Diagnostic, SourceFile, TestCaseResult } from '@prolang/runner'
import { DEFAULT_MAX_OUTPUT_BYTES } from '@prolang/runner'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import ts from 'typescript'
import { TEST_SUFFIX, TsCompiler, type TestNames } from '../src/compile.ts'
import { readLibs } from './libs.ts'

const NODE_MAJOR = '24' // apps/web/package.json의 engines와 같다

export type SourceReport = Record<string, { formatted: boolean; error?: string; imports: string[] }>
export type ExecReport = { diagnostics: Diagnostic[]; exitCode: number; stdout: string; stderr: string; truncated: boolean; tests: TestCaseResult[] } & TestNames

const [, , op, dirArg] = process.argv
const dir = resolve(dirArg ?? '')
const files: SourceFile[] = readdirSync(dir)
  .filter((n) => n.endsWith('.ts'))
  .sort()
  .map((name) => ({ name, content: readFileSync(join(dir, name), 'utf8') }))
const isTest = (f: SourceFile) => f.name.endsWith(TEST_SUFFIX)
const finish = (result: unknown): never => {
  writeFileSync(join(dir, 'result.json'), JSON.stringify(result))
  process.exit(0)
}

if (process.versions.node.split('.')[0] !== NODE_MAJOR) throw new Error(`Node ${NODE_MAJOR}.x is required, this is ${process.versions.node}`)
const compiler = new TsCompiler(ts, readLibs())

switch (op) {
  case 'source': {
    const prettier = await import('prettier')
    const report: SourceReport = {}
    for (const f of files) {
      const r = await prettier.check(f.content, { parser: 'typescript' }).then(
        (formatted) => ({ formatted }),
        (e: Error) => ({ formatted: false, error: e.message.split('\n')[0]! }),
      )
      report[f.name] = { ...r, imports: compiler.imports(f) }
    }
    finish(report)
    break
  }
  case 'names':
    finish(compiler.testNames(files.filter(isTest)))
    break
  case 'check':
    finish({ diagnostics: compiler.check(files) })
    break
  case 'lint': {
    const { lint } = await import('./lint.ts')
    finish({ messages: await lint(dir, files.map((f) => f.name)) })
    break
  }
  case 'run':
  case 'test': {
    const names = op === 'test' ? compiler.testNames(files.filter(isTest)) : { names: [], unsupported: [] }
    const report: ExecReport = { ...names, diagnostics: compiler.check(files), exitCode: 0, stdout: '', stderr: '', truncated: false, tests: [] }
    if (report.diagnostics.length > 0) finish(report)
    const { execute } = await import('../src/exec.ts')
    report.exitCode = await execute(
      {
        modules: compiler.emit(files),
        entries: op === 'test' ? files.filter(isTest).map((f) => f.name) : ['main.ts'],
        maxOutputBytes: DEFAULT_MAX_OUTPUT_BYTES,
      },
      {
        output: (stream, chunk) => {
          report[stream] += chunk
        },
        test: (r) => report.tests.push(r),
        truncated: () => finish({ ...report, truncated: true, exitCode: -1 }),
        evaluate: (name, expression) => (0, eval)(`${expression}\n//# sourceURL=${name}`) as unknown,
        onStray: (f) => {
          process.on('unhandledRejection', f)
          process.on('uncaughtException', f)
        },
      },
    )
    finish(report)
    break
  }
  default:
    throw new Error(`unknown command ${op}`)
}
