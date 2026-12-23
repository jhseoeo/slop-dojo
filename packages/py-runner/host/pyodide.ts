// 브라우저와 같은 Pyodide를 Node에서 띄운다. 띄우는 데 1.5초쯤 걸려서, 처음 한 번 뜬 메모리를 캐시에 두고 되살린다.
// 캐시는 node_modules/.cache에 있고 이름이 내용의 해시라 하네스나 버전이 바뀌면 저절로 새로 만든다.
import { createHash, randomUUID } from 'node:crypto'
import { constants, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { loadPyodide, version } from 'pyodide'
import { install, placeFiles, Python, PYTHON_ENV, WHEELS } from '../src/python.ts'

const root = new URL('..', import.meta.url)
const cache = new URL('node_modules/.cache/', root)
// Pyodide는 Buffer를 받지 않는다.
export const wheels = (): Uint8Array[] => WHEELS.map((w) => new Uint8Array(readFileSync(new URL(`vendor/${w}`, root))))
const harness = (): string => readFileSync(new URL('src/harness.py', root), 'utf8')

// 코드를 돌리는 명령은 권한을 막은 Node에서 돈다 (--permission). Pyodide는 뜰 때 막힌 process.binding에서 파일 상수만 읽으니 그것만 대신 준다.
if ('permission' in process && process.permission) Object.assign(process, { binding: () => ({ fs: constants }) })

type Options = Parameters<typeof loadPyodide>[0]
const load = (snapshot: object) =>
  loadPyodide({ indexURL: fileURLToPath(new URL('.', import.meta.resolve('pyodide'))), env: PYTHON_ENV, ...snapshot } as Options)

function snapshotFile(): URL {
  const hash = createHash('sha256').update(`${version} ${process.versions.node} ${WHEELS.join()} ${JSON.stringify(PYTHON_ENV)} ${harness()}`)
  return new URL(`python-${hash.digest('hex').slice(0, 16)}.snapshot`, cache)
}

// 캐시를 만든다. 학습 코드를 돌리는 명령은 쓸 권한이 없어서(nodetool) 그 전에 부르는 명령이 만들어 둔다.
export async function warm(): Promise<void> {
  const file = snapshotFile()
  if (existsSync(file)) return
  const py = await load({ _makeSnapshot: true })
  install(py, wheels(), harness())
  mkdirSync(cache, { recursive: true })
  const part = new URL(`${randomUUID()}.part`, cache) // 여럿이 함께 만들어도 반쪽짜리를 읽지 않게 이름을 나중에 바꾼다
  try {
    writeFileSync(part, (py as unknown as { makeMemorySnapshot(): Uint8Array }).makeMemorySnapshot())
    renameSync(part, file)
    for (const old of readdirSync(cache)) if (old.endsWith('.snapshot') && !file.pathname.endsWith(`/${old}`)) rmSync(new URL(old, cache))
  } finally {
    rmSync(part, { force: true })
  }
}

export async function startPython(): Promise<Python> {
  const file = snapshotFile()
  if (existsSync(file)) {
    const py = await load({ _loadSnapshot: new Uint8Array(readFileSync(file)) })
    placeFiles(py, wheels(), harness())
    return new Python(py)
  }
  const py = await load({})
  install(py, wheels(), harness())
  return new Python(py)
}
