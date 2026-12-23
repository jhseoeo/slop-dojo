// scripts/build.ts가 만든 파일을 받는다. 주소에 sha를 붙이므로 브라우저의 HTTP 캐시로 충분하다.
import { readStream, sha256Hex, type PrepareProgress } from '@prolang/runner'

export const FILES = ['typescript.js', 'libs.json', 'sandbox.js'] as const
export type FileName = (typeof FILES)[number]
export type Manifest = { typescript: string; files: Record<FileName, { bytes: number; sha256: string }> }

export async function loadArtifacts(baseUrl: string, onProgress: (p: PrepareProgress) => void): Promise<Record<FileName, string>> {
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
  const texts = await Promise.all(
    FILES.map(async (name) => {
      const { sha256 } = files[name]
      const bytes = await readStream(await get(`${name}?sha=${sha256}`, name), (n) => {
        loadedBytes += n
        report('download')
      })
      if ((await sha256Hex(bytes)) !== sha256) throw new Error(`E_HASH_MISMATCH ${name}`)
      return [name, new TextDecoder().decode(bytes)] as const
    }),
  )
  report('compile')
  return Object.fromEntries(texts) as Record<FileName, string>
}
