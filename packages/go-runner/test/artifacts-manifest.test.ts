import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { readFileSync, existsSync } from 'node:fs'
const dist = new URL('../../../toolchain/go/dist/go1.27.4/', import.meta.url)
test('manifest describes go1.27.4 artifacts', () => {
  const m = JSON.parse(readFileSync(new URL('manifest.json', dist), 'utf8'))
  expect(m.goVersion).toBe('go1.27.4')
  for (const p of ['fmt', 'testing', 'encoding/json', 'math/rand/v2', 'iter']) expect(m.packages).toContain(p)
  expect(m.packages).not.toContain('net/http')
  for (const f of ['compile.wasm', 'link.wasm', 'std.tar.gz', 'importcfg']) {
    expect(existsSync(new URL(f, dist))).toBe(true)
    expect(m.files[f].bytes).toBeGreaterThan(0)
  }
})
test('importcfg lists every manifest package under /pkg', () => {
  const cfg = readFileSync(new URL('importcfg', dist), 'utf8').trim().split('\n')
  const m = JSON.parse(readFileSync(new URL('manifest.json', dist), 'utf8'))
  expect(cfg).toHaveLength(m.packages.length)
  expect(cfg).toContain('packagefile fmt=/pkg/fmt.a')
})

test('manifest bytes and sha256 match the files on disk', () => {
  const m = JSON.parse(readFileSync(new URL('manifest.json', dist), 'utf8'))
  for (const f of ['compile.wasm', 'link.wasm', 'std.tar.gz', 'importcfg']) {
    const buf = readFileSync(new URL(f, dist))
    expect(buf.length, f).toBe(m.files[f].bytes)
    expect(createHash('sha256').update(buf).digest('hex'), f).toBe(m.files[f].sha256)
  }
})
test('every importcfg archive exists in std.tar.gz', () => {
  const cfg = readFileSync(new URL('importcfg', dist), 'utf8').trim().split('\n')
  const entries = new Set(
    execFileSync('tar', ['-tzf', fileURLToPath(new URL('std.tar.gz', dist))], { encoding: 'utf8' })
      .split('\n').filter(Boolean),
  )
  for (const line of cfg) {
    const m = /^packagefile (.+)=\/pkg\/(.+\.a)$/.exec(line)
    expect(m, line).not.toBeNull()
    expect(m![1] + '.a', line).toBe(m![2])
    expect(entries.has('./' + m![2]), line).toBe(true)
  }
})

// #4: std.tar.gz는 재현 가능해야 한다 (다시 빌드해도 sha가 같아야 캐시가 쓸데없이 무효화되지 않는다).
// 같은 입력이면 같은 바이트가 나오도록: gzip 헤더에 시각·이름 없음, tar 항목은 이름순, 시각·소유자 고정.
test('std.tar.gz is built reproducibly (no timestamps, sorted entries, fixed owner)', async () => {
  const { gunzipSync } = await import('node:zlib')
  const gz = readFileSync(new URL('std.tar.gz', dist))
  expect(gz.readUInt32LE(4), 'gzip MTIME').toBe(0)
  expect(gz[3]! & 0x08, 'gzip FNAME flag').toBe(0)
  const tar = gunzipSync(gz)
  const str = (b: Buffer, s: number, n: number) => b.subarray(s, s + n).toString('latin1').replace(/\0.*$/s, '')
  const names: string[] = []
  const mtimes = new Set<string>()
  for (let off = 0; off + 512 <= tar.length; ) {
    const h = tar.subarray(off, off + 512)
    if (h.every((x) => x === 0)) break
    const name = (str(h, 345, 155) ? str(h, 345, 155) + '/' : '') + str(h, 0, 100)
    const size = parseInt(str(h, 124, 12).trim() || '0', 8)
    expect(String.fromCharCode(h[156]!), name).toBe('0') // 일반 파일만 (pax/디렉터리 항목 없음)
    expect(parseInt(str(h, 108, 8).trim() || '0', 8), name + ' uid').toBe(0)
    expect(parseInt(str(h, 116, 8).trim() || '0', 8), name + ' gid').toBe(0)
    expect(parseInt(str(h, 100, 8).trim(), 8), name + ' mode').toBe(0o644)
    mtimes.add(str(h, 136, 12).trim())
    names.push(name)
    off += 512 + Math.ceil(size / 512) * 512
  }
  expect(names.length).toBeGreaterThan(50)
  expect(names).toEqual([...names].sort())
  expect([...mtimes]).toHaveLength(1)
})
