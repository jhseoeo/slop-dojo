import { loadArtifacts } from '../src/artifacts'
import type { PrepareProgress } from '../src/types'
import { fakeDeps } from './helpers'

const BASE = 'https://x.test/go1.27.4/'

test('downloads, verifies and caches artifacts', async () => {
  const deps = fakeDeps()
  const progress: PrepareProgress[] = []
  const a = await loadArtifacts(BASE, (p) => progress.push(p), deps)
  expect(a.goVersion).toBe('go1.27.4')
  expect(a.std.has('fmt.a')).toBe(true)
  expect(progress.at(-1)).toMatchObject({ phase: 'ready' })
  expect(progress.at(-1)!.loadedBytes).toBe(progress.at(-1)!.totalBytes)
})
test('progress is monotonic, bounded, and phases are ordered', async () => {
  const deps = fakeDeps()
  const progress: PrepareProgress[] = []
  await loadArtifacts(BASE, (p) => progress.push(p), deps)
  const total = progress[0]!.totalBytes
  expect(total).toBeGreaterThan(0)
  for (let i = 0; i < progress.length; i++) {
    expect(progress[i]!.totalBytes).toBe(total)
    expect(progress[i]!.loadedBytes).toBeLessThanOrEqual(total)
    if (i > 0) expect(progress[i]!.loadedBytes).toBeGreaterThanOrEqual(progress[i - 1]!.loadedBytes)
  }
  const phases = progress.map((p) => p.phase)
  expect(phases.filter((p) => p === 'download').length).toBeGreaterThan(1)
  expect(phases.filter((p) => p === 'compile')).toHaveLength(1)
  expect(phases.filter((p) => p === 'ready')).toHaveLength(1)
  expect(phases.indexOf('compile')).toBeGreaterThan(phases.lastIndexOf('download'))
  expect(phases.at(-1)).toBe('ready')
})
test('cache hits count toward loadedBytes immediately', async () => {
  const deps = fakeDeps()
  await loadArtifacts(BASE, undefined, deps)
  const progress: PrepareProgress[] = []
  await loadArtifacts(BASE, (p) => progress.push(p), deps)
  expect(progress[0]!.loadedBytes).toBeGreaterThan(0)
  expect(progress.at(-1)!.loadedBytes).toBe(progress.at(-1)!.totalBytes)
})
test('second load uses the cache except for manifest', async () => {
  const deps = fakeDeps()
  await loadArtifacts(BASE, undefined, deps)
  deps.fetchedUrls.length = 0
  await loadArtifacts(BASE, undefined, deps)
  expect(deps.fetchedUrls).toEqual([BASE + 'manifest.json'])
})
test('removes caches of other Go versions', async () => {
  const deps = fakeDeps()
  await deps.caches.open('go-runner-go1.26.0')
  await deps.caches.open('unrelated')
  await loadArtifacts(BASE, undefined, deps)
  expect((await deps.caches.keys()).sort()).toEqual(['go-runner-go1.27.4', 'unrelated'])
})
test('rejects a file whose hash does not match', async () => {
  const deps = fakeDeps({ corrupt: 'link.wasm' })
  await expect(loadArtifacts(BASE, undefined, deps)).rejects.toThrow(/link\.wasm/)
  expect(await (await deps.caches.open('go-runner-go1.27.4')).match(BASE + 'link.wasm?sha=' + deps.sha('link.wasm'))).toBeUndefined()
})
test('rejects a non-2xx response with file name and status', async () => {
  const deps = fakeDeps()
  const real = deps.fetch
  deps.fetch = (async (u: RequestInfo | URL, init?: RequestInit) =>
    String(u).includes('std.tar.gz') ? new Response(null, { status: 503 }) : real(u, init)) as typeof fetch
  await expect(loadArtifacts(BASE, undefined, deps)).rejects.toThrow(/std\.tar\.gz.*503/)
})
test('a failing cache.put does not fail loading', async () => {
  const deps = fakeDeps()
  const realOpen = deps.caches.open.bind(deps.caches)
  deps.caches.open = async (n: string) => {
    const c = await realOpen(n)
    c.put = async () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
    return c
  }
  const a = await loadArtifacts(BASE, undefined, deps)
  expect(a.std.has('fmt.a')).toBe(true)
})
test('works without Cache Storage, fetching every file', async () => {
  const deps = fakeDeps()
  const noCache = { fetch: deps.fetch, caches: undefined }
  const a = await loadArtifacts(BASE, undefined, noCache)
  expect(a.std.has('fmt.a')).toBe(true)
  expect(deps.fetchedUrls).toHaveLength(5)
})
test('a throwing caches.open falls back to network', async () => {
  const deps = fakeDeps()
  deps.caches.open = async () => {
    throw new Error('denied')
  }
  expect((await loadArtifacts(BASE, undefined, deps)).goVersion).toBe('go1.27.4')
})

// ---- #4: 캐시가 낡거나 망가져도 스스로 고친다 ----

const cachedUrls = async (deps: ReturnType<typeof fakeDeps>) =>
  (await (await deps.caches.open('go-runner-go1.27.4')).keys()).map((r) => r.url).sort()

test('entries of superseded builds in the same cache are pruned after a successful load', async () => {
  const deps = fakeDeps()
  const c = await deps.caches.open('go-runner-go1.27.4')
  await c.put(BASE + 'std.tar.gz?sha=0000', new Response('old'))
  await c.put(BASE + 'compile.wasm?sha=1111', new Response('old'))
  await loadArtifacts(BASE, undefined, deps)
  const want = ['compile.wasm', 'link.wasm', 'std.tar.gz', 'importcfg'].map((n) => `${BASE}${n}?sha=${deps.sha(n)}`).sort()
  expect(await cachedUrls(deps)).toEqual(want)
})
test('a corrupted cached entry is re-fetched and the cache is repaired', async () => {
  const deps = fakeDeps()
  await loadArtifacts(BASE, undefined, deps)
  const key = `${BASE}std.tar.gz?sha=${deps.sha('std.tar.gz')}`
  const c = await deps.caches.open('go-runner-go1.27.4')
  await c.put(key, new Response(new Uint8Array([1, 2, 3])))
  deps.fetchedUrls.length = 0
  const a = await loadArtifacts(BASE, undefined, deps)
  expect(a.std.has('fmt.a')).toBe(true)
  expect(deps.fetchedUrls).toEqual([BASE + 'manifest.json', key])
  const repaired = new Uint8Array(await (await c.match(key))!.arrayBuffer())
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', repaired)), (b) => b.toString(16).padStart(2, '0')).join('')
  expect(digest).toBe(deps.sha('std.tar.gz'))
})
test('a cached entry whose body cannot be read falls back to the network', async () => {
  const deps = fakeDeps()
  await loadArtifacts(BASE, undefined, deps)
  const realOpen = deps.caches.open.bind(deps.caches)
  deps.caches.open = async (n: string) => {
    const c = await realOpen(n)
    const realMatch = c.match.bind(c)
    c.match = async (k: RequestInfo | URL) => {
      if (!String(k instanceof Request ? k.url : k).includes('link.wasm')) return realMatch(k)
      return new Response(new ReadableStream({ start(ctl) { ctl.error(new TypeError('body read failed')) } }))
    }
    return c
  }
  deps.fetchedUrls.length = 0
  const a = await loadArtifacts(BASE, undefined, deps)
  expect(a.link).toBeInstanceOf(WebAssembly.Module)
  expect(deps.fetchedUrls).toEqual([BASE + 'manifest.json', `${BASE}link.wasm?sha=${deps.sha('link.wasm')}`])
})
