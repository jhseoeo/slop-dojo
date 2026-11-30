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
