import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { assembleArtifacts, type ArtifactDeps, type Manifest } from '../src/artifacts'
import { findTestNames, parseTestOutput, TEST_ARGS } from '../src/testmain'
import type { GoToolchain } from '../src/toolchain'
import type { SourceFile, TestCaseResult, ToolchainArtifacts } from '../src/types'
import { runWasi } from '../src/wasi'

const DIST = fileURLToPath(new URL('../../../toolchain/go/dist/go1.27.4/', import.meta.url))

export async function readDist(name: string): Promise<Uint8Array> {
  return new Uint8Array(await readFile(DIST + name))
}

export async function loadArtifactsFromDisk(): Promise<ToolchainArtifacts> {
  const manifest = JSON.parse(new TextDecoder().decode(await readDist('manifest.json'))) as Manifest
  const bytes = new Map<string, Uint8Array>()
  for (const name of Object.keys(manifest.files)) bytes.set(name, await readDist(name))
  return assembleArtifacts(manifest, bytes)
}

export async function fixture(name: string): Promise<WebAssembly.Module> {
  const bytes = await readFile(fileURLToPath(new URL(`./fixtures/out/${name}.wasm`, import.meta.url)))
  return WebAssembly.compile(new Uint8Array(bytes) as BufferSource)
}

export async function runTests(tc: GoToolchain, files: SourceFile[], testFiles: SourceFile[]): Promise<TestCaseResult[]> {
  const b = await tc.buildTests(files, testFiles)
  if (!b.ok) throw new Error(b.raw)
  const r = await runWasi({ module: await WebAssembly.compile(b.wasm as BufferSource), args: [...TEST_ARGS] })
  return parseTestOutput(r.stdout + r.stderr, testFiles.flatMap((f) => findTestNames(f.content)))
}

export type FakeDeps = ArtifactDeps & { caches: CacheStorage; fetchedUrls: string[]; sha(name: string): string }

export function fakeDeps(opts: { corrupt?: string } = {}): FakeDeps {
  const prefix = 'https://x.test/go1.27.4/'
  const fetchedUrls: string[] = []
  let manifest: { files: Record<string, { sha256: string }> } | undefined
  const sha = (name: string) => manifest!.files[name]!.sha256
  const store = new Map<string, Map<string, Response>>()
  const fakeFetch = async (input: RequestInfo | URL): Promise<Response> => {
    const url = String(input)
    fetchedUrls.push(url)
    if (!url.startsWith(prefix)) return new Response(null, { status: 404 })
    const name = url.slice(prefix.length).split('?')[0]!
    let body: Uint8Array
    try {
      body = await readDist(name)
    } catch {
      return new Response(null, { status: 404 })
    }
    if (name === 'manifest.json') manifest = JSON.parse(new TextDecoder().decode(body))
    if (name === opts.corrupt) {
      body = body.slice()
      body[body.length >> 1] = body[body.length >> 1]! ^ 0xff
    }
    const chunks: Uint8Array[] = []
    for (let i = 0; i < body.length; i += 65536) chunks.push(body.subarray(i, i + 65536))
    return new Response(
      new ReadableStream({
        start(c) {
          for (const ch of chunks) c.enqueue(ch)
          c.close()
        },
      }),
    )
  }
  const keyOf = (k: RequestInfo | URL) => (k instanceof Request ? k.url : String(k))
  const caches = {
    async open(name: string) {
      if (!store.has(name)) store.set(name, new Map())
      const m = store.get(name)!
      return {
        async match(k: RequestInfo | URL) {
          return m.get(keyOf(k))?.clone()
        },
        async put(k: RequestInfo | URL, r: Response) {
          m.set(keyOf(k), r.clone())
        },
        async keys() {
          return [...m.keys()].map((u) => new Request(u))
        },
        async delete(k: RequestInfo | URL) {
          return m.delete(keyOf(k))
        },
      }
    },
    async keys() {
      return [...store.keys()]
    },
    async delete(name: string) {
      return store.delete(name)
    },
    async has(name: string) {
      return store.has(name)
    },
  } as unknown as CacheStorage
  return { fetch: fakeFetch as typeof fetch, caches, fetchedUrls, sha }
}
