import { untarGz } from './tar'
import type { PrepareProgress, ToolchainArtifacts } from './types'

export type ArtifactDeps = { fetch: typeof fetch; caches?: CacheStorage | undefined }

export type Manifest = {
  goVersion: string
  packages: string[]
  files: Record<string, { bytes: number; sha256: string }>
}

const CACHE_PREFIX = 'go-runner-'

// manifest와 파일 바이트로 ToolchainArtifacts를 조립한다 (모듈 컴파일, std 압축 해제).
export async function assembleArtifacts(manifest: Manifest, bytes: Map<string, Uint8Array>): Promise<ToolchainArtifacts> {
  const get = (name: string): Uint8Array => {
    const b = bytes.get(name)
    if (!b) throw new Error(`E_MISSING_FILE ${name}`)
    return b
  }
  const [compile, link, std] = await Promise.all([
    WebAssembly.compile(get('compile.wasm') as BufferSource),
    WebAssembly.compile(get('link.wasm') as BufferSource),
    untarGz(get('std.tar.gz')),
  ])
  return {
    goVersion: manifest.goVersion,
    compile,
    link,
    std,
    importcfg: new TextDecoder().decode(get('importcfg')),
    packages: manifest.packages,
  }
}

async function sha256Hex(data: Uint8Array): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', data as BufferSource))
  return Array.from(d, (b) => b.toString(16).padStart(2, '0')).join('')
}

async function readStream(res: Response, onChunk: (n: number) => void): Promise<Uint8Array> {
  if (!res.body) {
    const b = new Uint8Array(await res.arrayBuffer())
    onChunk(b.length)
    return b
  }
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    total += value.length
    onChunk(value.length)
  }
  const out = new Uint8Array(total)
  let off = 0
  for (const c of chunks) {
    out.set(c, off)
    off += c.length
  }
  return out
}

export async function loadArtifacts(
  baseUrl: string,
  onProgress?: (p: PrepareProgress) => void,
  deps: ArtifactDeps = { fetch: globalThis.fetch.bind(globalThis), caches: (globalThis as { caches?: CacheStorage }).caches },
): Promise<ToolchainArtifacts> {
  const base = baseUrl.endsWith('/') ? baseUrl : baseUrl + '/'

  const mres = await deps.fetch(base + 'manifest.json', { cache: 'no-store' })
  if (!mres.ok) throw new Error(`E_FETCH manifest.json ${mres.status}`)
  const manifest = (await mres.json()) as Manifest

  const cacheName = CACHE_PREFIX + manifest.goVersion
  // Cache Storage is best-effort: any failure falls back to network-only.
  let cache: Cache | undefined
  try {
    if (deps.caches) {
      for (const key of await deps.caches.keys()) {
        if (key.startsWith(CACHE_PREFIX) && key !== cacheName) await deps.caches.delete(key)
      }
      cache = await deps.caches.open(cacheName)
    }
  } catch {
    cache = undefined
  }

  const names = Object.keys(manifest.files)
  const totalBytes = names.reduce((s, n) => s + manifest.files[n]!.bytes, 0)
  let loaded = 0
  const report = (phase: PrepareProgress['phase']) => onProgress?.({ loadedBytes: Math.min(loaded, totalBytes), totalBytes, phase })

  const urls = new Map(names.map((name) => [name, `${base}${name}?sha=${manifest.files[name]!.sha256}`]))
  const bytes = new Map<string, Uint8Array>()
  await Promise.all(
    names.map(async (name) => {
      const { sha256 } = manifest.files[name]!
      const url = urls.get(name)!
      // 캐시 항목도 sha를 확인한다. 읽기 실패나 불일치면 항목을 지우고 네트워크에서 받는다 (캐시가 고쳐진다).
      const cached = cache ? await readCached(cache, url, sha256) : undefined
      if (cached) {
        loaded += cached.length
        report('download')
        bytes.set(name, cached)
        return
      }
      const res = await deps.fetch(url)
      if (!res.ok) throw new Error(`E_FETCH ${name} ${res.status}`)
      const b = await readStream(res, (n) => {
        loaded += n
        report('download')
      })
      if ((await sha256Hex(b)) !== sha256) throw new Error(`E_HASH_MISMATCH ${name}`)
      await cache?.put(url, new Response(b as BufferSource)).catch(() => undefined)
      bytes.set(name, b)
    }),
  )

  loaded = totalBytes
  report('compile')
  const artifacts = await assembleArtifacts(manifest, bytes)
  // 같은 버전 캐시 안에서 이전 빌드(다른 ?sha=)의 항목을 지운다. 실패해도 로드는 성공이다.
  if (cache) await pruneCache(cache, new Set([...urls.values()].map(absolute)))
  report('ready')
  return artifacts
}

async function readCached(cache: Cache, url: string, sha256: string): Promise<Uint8Array | undefined> {
  try {
    const hit = await cache.match(url)
    if (!hit) return undefined
    const b = new Uint8Array(await hit.arrayBuffer())
    if ((await sha256Hex(b)) === sha256) return b
  } catch {
    // 아래에서 지우고 네트워크로 받는다
  }
  await cache.delete(url).catch(() => undefined)
  return undefined
}

// cache.keys()의 Request.url은 절대 URL이므로 비교 전에 맞춘다 (runner는 이미 절대 URL을 넘긴다).
function absolute(url: string): string {
  try {
    return new URL(url, (globalThis as { location?: { href: string } }).location?.href).href
  } catch {
    return url
  }
}

async function pruneCache(cache: Cache, keep: Set<string>): Promise<void> {
  try {
    for (const req of await cache.keys()) {
      if (!keep.has(req.url)) await cache.delete(req)
    }
  } catch {
    // best-effort
  }
}
