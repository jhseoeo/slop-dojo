import { Directory, File } from '@bjorn3/browser_wasi_shim'
import { buildTree, untarGz } from '../src/tar'
import { loadArtifactsFromDisk, readDist } from './helpers'

test('untarGz extracts std archives without ./ prefix', async () => {
  const files = await untarGz(await readDist('std.tar.gz'))
  expect(files.has('fmt.a')).toBe(true)
  expect(files.has('encoding/json.a')).toBe(true)
  expect([...files.keys()].some(k => k.startsWith('./'))).toBe(false)
  expect(new TextDecoder().decode(files.get('fmt.a')!.subarray(0, 8))).toBe('!<arch>\n')
})

function entry(name: string, type: string, data: Uint8Array = new Uint8Array(0), prefix = ''): Uint8Array {
  const enc = new TextEncoder()
  const header = new Uint8Array(512)
  header.set(enc.encode(name), 0)
  header.set(enc.encode(data.length.toString(8).padStart(11, '0')), 124)
  header.set(enc.encode(type), 156)
  header.set(enc.encode('ustar'), 257)
  header.set(enc.encode(prefix), 345)
  header.set(enc.encode('        '), 148)
  const sum = header.reduce((a, b) => a + b, 0)
  header.set(enc.encode(sum.toString(8).padStart(6, '0') + '\0 '), 148)
  const body = new Uint8Array(Math.ceil(data.length / 512) * 512)
  body.set(data)
  const out = new Uint8Array(512 + body.length)
  out.set(header)
  out.set(body, 512)
  return out
}

test('untarGz handles prefix, padding, and skips non-file entries', async () => {
  const fileA = Uint8Array.from({ length: 700 }, (_, i) => i % 251)
  const top = Uint8Array.from([9, 8, 7])
  const parts = [
    entry('somedir/', '5'),
    entry('file.a', '0', fileA, 'deep/nested/dir'),
    entry('./top.a', '0', top),
    entry('link.a', '2'),
    new Uint8Array(1024),
  ]
  const tar = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let off = 0
  for (const p of parts) { tar.set(p, off); off += p.length }
  const gz = new Uint8Array(await new Response(new Blob([tar]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer())
  const files = await untarGz(gz)
  expect([...files.keys()].sort()).toEqual(['deep/nested/dir/file.a', 'top.a'])
  expect(files.get('deep/nested/dir/file.a')).toEqual(fileA)
  expect(files.get('top.a')).toEqual(top)
})

test('buildTree nests directories', () => {
  const tree = buildTree(new Map([['a/b/c.a', new Uint8Array([1])], ['d.a', new Uint8Array([2])]]))
  expect(tree.get('a')).toBeInstanceOf(Directory)
  expect((tree.get('a') as Directory).contents.get('b')).toBeInstanceOf(Directory)
  expect(tree.get('d.a')).toBeInstanceOf(File)
})

test('loadArtifactsFromDisk loads the toolchain', async () => {
  const a = await loadArtifactsFromDisk()
  expect(a.goVersion).toBe('go1.27.4')
  expect(a.std.has('fmt.a')).toBe(true)
  expect(a.packages).toContain('testing')
  expect(a.compile).toBeInstanceOf(WebAssembly.Module)
  expect(a.importcfg.length).toBeGreaterThan(0)
})
