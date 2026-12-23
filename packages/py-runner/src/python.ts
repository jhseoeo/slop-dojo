// Pyodide 안에 하네스(harness.py)를 올리고 부른다. 브라우저의 격리된 워커와 파이프라인 검증(host/cli.ts)이 같은 코드를 쓴다.
import type { Diagnostic, SourceFile, TestCaseResult } from '@prolang/runner'
import type { loadPyodide } from 'pyodide'

export type Pyodide = Awaited<ReturnType<typeof loadPyodide>>
export type Stream = 'stdout' | 'stderr'
export type ExecHooks = {
  output(stream: Stream, chunk: string): void
  test(result: TestCaseResult): void
  truncated(): void // 출력이 상한을 넘었다. 밖에서 멈춘다
}
export type TestNames = { names: string[]; unsupported: string[] }

// 문자열의 hash를 고정한다. 그러지 않으면 set의 순서가 실행마다 달라 같은 코드가 채점 때마다 다르게 끝날 수 있다.
export const PYTHON_ENV = { HOME: '/work', PYTHONHASHSEED: '0' }

// pytest가 쓰는 휠. 저장소의 vendor/에 PyPI에서 받은 그대로 있다. pygments와 packaging은 여기서 쓰는 길에 닿지 않아 뺐다.
export const WHEELS = ['iniconfig-2.3.1-py3-none-any.whl', 'pluggy-1.7.0-py3-none-any.whl', 'pytest-9.2.0-py3-none-any.whl'] as const

type Harness = {
  errors(files: string): string
  source(files: string): string
  names(files: string): string
  run(files: string, limit: number, output: ExecHooks['output'], truncated: () => void): number
  test(
    files: string,
    tests: string,
    limit: number,
    strict: boolean,
    output: ExecHooks['output'],
    truncated: () => void,
    result: (name: string, passed: boolean, skipped: boolean, output: string) => void,
  ): number
}

const SITE = '/lib/python3.14/site-packages'

// 휠은 풀지 않고 둔다. Python은 zip에서 바로 import한다.
export function placeFiles(py: Pyodide, wheels: Uint8Array[], harness: string): void {
  WHEELS.forEach((name, i) => py.FS.writeFile(`${SITE}/${name}`, wheels[i]!))
  py.FS.writeFile(`${SITE}/dojo_harness.py`, harness)
}

export function install(py: Pyodide, wheels: Uint8Array[], harness: string): void {
  placeFiles(py, wheels, harness)
  py.runPython(`import sys\nsys.path += ${JSON.stringify(WHEELS.map((name) => `${SITE}/${name}`))}\nimport dojo_harness`)
}

const json = (files: SourceFile[]) => JSON.stringify(Object.fromEntries(files.map((f) => [f.name, f.content])))

// install()을 마친 Pyodide(또는 그 스냅숏에서 뜬 것)를 부르는 자리.
export class Python {
  private readonly harness: Harness

  constructor(py: Pyodide) {
    this.harness = py.pyimport('dojo_harness') as unknown as Harness
  }

  // 읽을 수 없는 파일. 문법만 본다. Python은 타입이 틀려도 돌기 때문에 타입은 검증기만 본다.
  errors(files: SourceFile[]): Diagnostic[] {
    return JSON.parse(this.harness.errors(json(files))) as Diagnostic[]
  }

  source(files: SourceFile[]): Record<string, { imports: string[]; error?: string }> {
    return JSON.parse(this.harness.source(json(files))) as Record<string, { imports: string[]; error?: string }>
  }

  testNames(files: SourceFile[]): TestNames {
    return JSON.parse(this.harness.names(json(files))) as TestNames
  }

  // main.py를 돌리고 종료 코드를 준다. 한 Pyodide에서 한 번만 부른다. test()도 같다.
  run(files: SourceFile[], maxOutputBytes: number, hooks: ExecHooks): number {
    return this.harness.run(json(files), maxOutputBytes, hooks.output, hooks.truncated)
  }

  // strict: 아무도 await하지 않은 coroutine이 있으면 그 테스트를 실패로 본다 (검증기만 쓴다).
  test(files: SourceFile[], testFiles: SourceFile[], maxOutputBytes: number, hooks: ExecHooks, strict = false): number {
    return this.harness.test(json(files), json(testFiles), maxOutputBytes, strict, hooks.output, hooks.truncated, (name, passed, skipped, output) =>
      hooks.test({ name, passed, ...(skipped && { skipped }), output }),
    )
  }
}
