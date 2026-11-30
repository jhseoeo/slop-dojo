import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { untarGz } from '../src/tar'
import type { ToolchainArtifacts } from '../src/types'

const DIST = fileURLToPath(new URL('../../../toolchain/go/dist/go1.27.4/', import.meta.url))

export async function readDist(name: string): Promise<Uint8Array> {
  return new Uint8Array(await readFile(DIST + name))
}

export async function loadArtifactsFromDisk(): Promise<ToolchainArtifacts> {
  const manifest = JSON.parse(new TextDecoder().decode(await readDist('manifest.json'))) as {
    goVersion: string
    packages: string[]
  }
  const [compile, link, std] = await Promise.all([
    WebAssembly.compile((await readDist('compile.wasm')) as BufferSource),
    WebAssembly.compile((await readDist('link.wasm')) as BufferSource),
    untarGz(await readDist('std.tar.gz')),
  ])
  return {
    goVersion: manifest.goVersion,
    compile,
    link,
    std,
    importcfg: new TextDecoder().decode(await readDist('importcfg')),
    packages: manifest.packages,
  }
}

export async function fixture(name: string): Promise<WebAssembly.Module> {
  const bytes = await readFile(fileURLToPath(new URL(`./fixtures/out/${name}.wasm`, import.meta.url)))
  return WebAssembly.compile(new Uint8Array(bytes) as BufferSource)
}
