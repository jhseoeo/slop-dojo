// Python이 도는 워커. scripts/build.ts가 파일 하나(python.js)로 묶고, 격리된 iframe이 blob으로 띄운다 (sandbox.ts).
//
// 처음 한 번(prepare)은 Python을 띄우고 pytest까지 읽은 뒤 메모리를 통째로 떠 둔다. 실행할 때(start)는 그것을 되살려
// 새 Python으로 시작하므로, 앞서 돌린 코드가 남긴 것이 없고 다시 띄우는 시간도 들지 않는다.
import { errorMessage } from '@prolang/runner'
import { loadPyodide } from 'pyodide'
import createPyodideModule from 'pyodide/pyodide.asm.mjs'
import harness from '../harness.py'
import { isFileName, isTestFile } from '../names.ts'
import type { ExecRequest, ExecResponse, PythonFiles, WorkerRequest, WorkerResponse } from '../protocol.ts'
import { install, placeFiles, Python, PYTHON_ENV, WHEELS, type Pyodide } from '../python.ts'

declare const LOCK_INFO: object // build.ts가 pyodide-lock.json의 info를 넣는다. 꾸러미 목록은 쓰지 않아 뺐다

const scope = self as unknown as { postMessage(m: unknown): void; onmessage: ((e: MessageEvent) => void) | null; fetch: typeof fetch }
const NOWHERE = 'https://pyodide.invalid/' // 네트워크가 막혀 있다. Pyodide가 달라는 파일은 아래에서 메모리에 있는 것을 준다

type SnapshotOptions = { _makeSnapshot?: true; _loadSnapshot?: Uint8Array }

async function boot(module: WebAssembly.Module, files: PythonFiles, snapshot: SnapshotOptions): Promise<Pyodide> {
  const { fetch } = scope
  const { instantiateStreaming } = WebAssembly
  scope.fetch = (url) => Promise.resolve(new Response(String(url).endsWith('.zip') ? (files['python_stdlib.zip'] as BodyInit) : ''))
  WebAssembly.instantiateStreaming = async (_source, imports) => ({ module, instance: await WebAssembly.instantiate(module, imports) })
  try {
    return await loadPyodide({
      indexURL: NOWHERE,
      packageBaseUrl: NOWHERE,
      lockFileContents: { info: LOCK_INFO, packages: {} },
      createPyodideModule,
      env: PYTHON_ENV,
      ...snapshot,
    } as unknown as Parameters<typeof loadPyodide>[0])
  } finally {
    scope.fetch = fetch
    WebAssembly.instantiateStreaming = instantiateStreaming
  }
}

const wheels = (files: PythonFiles) => WHEELS.map((w) => files[w])

async function prepare({ wasm, files }: Extract<WorkerRequest, { type: 'prepare' }>): Promise<WorkerResponse> {
  const module = await WebAssembly.compile(wasm as BufferSource)
  const py = await boot(module, files, { _makeSnapshot: true })
  install(py, wheels(files), harness)
  const snapshot = (py as unknown as { makeMemorySnapshot(): Uint8Array }).makeMemorySnapshot()
  return { type: 'prepared', module, snapshot }
}

function exec(python: Python, { files, testFiles, maxOutputBytes }: ExecRequest, post: (m: ExecResponse) => void): void {
  const all = [...files, ...(testFiles ?? [])]
  const seen = new Set<string>()
  for (const f of all) {
    if (!isFileName(f.name) || seen.has(f.name) || isTestFile(f.name) !== !!testFiles?.includes(f)) return post({ type: 'rejected', error: `E_INVALID_FILE_NAME ${f.name}` })
    seen.add(f.name)
  }
  const diagnostics = python.errors(all)
  if (diagnostics.length > 0) return post({ type: 'syntax-error', diagnostics })
  let testNames: string[] = []
  if (testFiles) {
    const { names, unsupported } = python.testNames(testFiles)
    if (unsupported.length > 0) return post({ type: 'rejected', error: `E_UNSUPPORTED_TEST ${unsupported[0]}` })
    if (names.length === 0) return post({ type: 'rejected', error: 'E_NO_TESTS' })
    testNames = names
  }
  post({ type: 'started', testNames }) // 시간 제한은 여기서부터 잰다
  const hooks = {
    output: (stream: 'stdout' | 'stderr', chunk: string) => post({ type: 'output', stream, chunk }),
    test: (r: { name: string; passed: boolean; skipped?: boolean; output: string }) => post({ type: 'test', ...r }),
    truncated: () => post({ type: 'truncated' }),
  }
  post({ type: 'done', exitCode: testFiles ? python.test(files, testFiles, maxOutputBytes, hooks) : python.run(files, maxOutputBytes, hooks) })
}

scope.onmessage = (first: MessageEvent) => {
  scope.onmessage = null
  const m = first.data as WorkerRequest
  if (m.type === 'prepare') {
    prepare(m).then(
      (r) => scope.postMessage(r),
      (e: unknown) => scope.postMessage({ type: 'failed', detail: errorMessage(e) } satisfies WorkerResponse),
    )
    return
  }
  const port = first.ports[0]!
  const post = (r: ExecResponse) => port.postMessage(r)
  const ready = boot(m.module, m.files, { _loadSnapshot: m.snapshot }).then((py) => {
    placeFiles(py, wheels(m.files), harness)
    return new Python(py)
  })
  port.onmessage = (e: MessageEvent) => {
    ready
      .then((python) => exec(python, e.data as ExecRequest, post))
      .catch((err: unknown) => post({ type: 'error', detail: errorMessage(err) }))
  }
}
