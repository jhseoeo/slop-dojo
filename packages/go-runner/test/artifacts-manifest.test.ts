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
