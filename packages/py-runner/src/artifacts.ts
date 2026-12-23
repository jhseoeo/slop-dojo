// scripts/build.ts가 만든 파일을 받는다. 주소에 sha를 붙이므로 브라우저의 HTTP 캐시로 충분하다.
import { readStream, sha256Hex, type PrepareProgress } from '@prolang/runner'
import { WHEELS } from './python.ts'

export const FILES = ['python.js', 'pyodide.asm.wasm', 'python_stdlib.zip', ...WHEELS] as const
export type FileName = (typeof FILES)[number]
export type Artifacts = Record<FileName, Uint8Array>
export type Manifest = { python: string; pyodide: string; files: Record<FileName, { bytes: number; sha256: string }> }

export async function loadArtifacts(baseUrl: string, onProgress: (p: PrepareProgress) => void): Promise<Artifacts> {
  const base = baseUrl.endsWith('/') ? baseUrl : baseUrl + '/'
  const get = async (path: string, name: string, init?: RequestInit) => {
    const res = await fetch(base + path, init).catch((e: unknown) => {
      throw new Error(`E_FETCH ${name}`, { cause: e })
    })
    if (!res.ok) throw new Error(`E_FETCH ${name} ${res.status}`)
    return res
  }
  const { files } = (await (await get('manifest.json', 'manifest.json', { cache: 'no-store' })).json()) as Manifest
  const totalBytes = FILES.reduce((sum, name) => sum + files[name].bytes, 0)
  let loadedBytes = 0
  const report = (phase: PrepareProgress['phase']) => onProgress({ loadedBytes: Math.min(loadedBytes, totalBytes), totalBytes, phase })
  const loaded = await Promise.all(
    FILES.map(async (name) => {
      const { sha256 } = files[name]
      const bytes = await readStream(await get(`${name}?sha=${sha256}`, name), (n) => {
        loadedBytes += n
        report('download')
      })
      if ((await sha256Hex(bytes)) !== sha256) throw new Error(`E_HASH_MISMATCH ${name}`)
      return [name, bytes] as const
    }),
  )
  report('compile')
  return Object.fromEntries(loaded) as Artifacts
}
