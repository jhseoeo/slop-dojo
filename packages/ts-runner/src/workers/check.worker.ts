// 타입 검사 워커: 오래 살며 TypeScript 컴파일러를 들고 있는다. 학습 코드를 돌리지는 않는다 (그건 sandbox.worker.ts).
import { toWireError, type SourceFile } from '@prolang/runner'
import { loadArtifacts } from '../artifacts.ts'
import { TEST_SUFFIX, TsCompiler, type Libs, type TypeScript } from '../compile.ts'
import type { CheckRequest, CheckResponse, Compiled, WorkerScope } from '../protocol.ts'

const scope = self as unknown as WorkerScope
const post = (m: CheckResponse) => scope.postMessage(m)
let compiler: TsCompiler | undefined

async function init(baseUrl: string): Promise<void> {
  const progress = (p: Parameters<Parameters<typeof loadArtifacts>[1]>[0]) => post({ type: 'progress', p })
  const files = await loadArtifacts(baseUrl, progress)
  // sha를 확인한 우리 파일이다. typescript.js는 전역 함수 하나의 본문으로 묶여 있다 (scripts/build.ts).
  const ts = new Function(`${files['typescript.js']}\nreturn typescript`)() as TypeScript
  compiler = new TsCompiler(ts, JSON.parse(files['libs.json']) as Libs)
  compiler.check([{ name: 'main.ts', content: 'export {}' }]) // lib을 미리 읽어 첫 실행이 느리지 않게 한다
  post({ type: 'ready', sandboxCode: files['sandbox.js'] })
}

const FILE_NAME = /^[A-Za-z0-9_-]+(?:\.test)?\.ts$/

function compile(files: SourceFile[], testFiles: SourceFile[] | undefined): Compiled {
  if (!compiler) throw new Error('E_NOT_PREPARED')
  const all = [...files, ...(testFiles ?? [])]
  const seen = new Set<string>()
  for (const f of all) {
    const test = f.name.endsWith(TEST_SUFFIX)
    if (!FILE_NAME.test(f.name) || seen.has(f.name) || test !== !!testFiles?.includes(f)) throw new Error(`E_INVALID_FILE_NAME ${f.name}`)
    seen.add(f.name)
  }
  let testNames: string[] = []
  if (testFiles) {
    const { names, unsupported } = compiler.testNames(testFiles)
    if (unsupported.length > 0) throw new Error(`E_UNSUPPORTED_TEST ${unsupported[0]}`)
    if (names.length === 0) throw new Error('E_NO_TESTS')
    testNames = names
  }
  const diagnostics = compiler.check(all)
  return diagnostics.length > 0 ? { ok: false, diagnostics } : { ok: true, modules: compiler.emit(all), testNames }
}

scope.onmessage = (e: MessageEvent) => {
  const m = e.data as CheckRequest
  if (m.type === 'init') {
    init(m.baseUrl).catch((err: unknown) => post({ type: 'init-error', ...toWireError(err, 'E_PREPARE_FAILED') }))
    return
  }
  try {
    post({ type: 'compiled', id: m.id, result: compile(m.files, m.testFiles) })
  } catch (err) {
    post({ type: 'compile-failed', id: m.id, ...toWireError(err, 'E_BUILD_FAILED') })
  }
}
