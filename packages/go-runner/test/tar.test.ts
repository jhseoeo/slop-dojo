import { Directory, File } from '@bjorn3/browser_wasi_shim'
import { buildTree, untarGz } from '../src/tar'
import { loadArtifactsFromDisk, readDist } from './helpers'

test('untarGz extracts std archives without ./ prefix', async () => {
  const files = await untarGz(await readDist('std.tar.gz'))
  expect(files.has('fmt.a')).toBe(true)
  expect(files.has('encoding/json.a')).toBe(true)
  expect([...files.keys()].some(k => k.startsWith('./'))).toBe(false)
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
