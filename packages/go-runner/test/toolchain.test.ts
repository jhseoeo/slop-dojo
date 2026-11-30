import { expect, test } from 'vitest'
import { GoToolchain } from '../src/toolchain'
import { runWasi } from '../src/wasi'
import type { SourceFile } from '../src/types'
import { loadArtifactsFromDisk } from './helpers'

const tc = new GoToolchain(await loadArtifactsFromDisk())
const run = async (files: SourceFile[]) => {
  const b = await tc.build(files); if (!b.ok) throw new Error(b.raw)
  return runWasi({ module: await WebAssembly.compile(b.wasm as BufferSource), args: [] })
}
test('builds and runs hello world', async () => {
  expect((await run([{ name: 'main.go', content: 'package main\nimport "fmt"\nfunc main(){ fmt.Println("hi") }\n' }])).stdout).toBe('hi\n')
})
test('uses Go 1.22+ loop variable semantics and new std APIs', async () => {
  const src = `package main
import ("fmt"; "slices"; "sync")
func main() {
  var fs []func() int
  for i := range 3 { fs = append(fs, func() int { return i }) }
  for _, f := range fs { fmt.Print(f(), " ") }
  xs := []int{3, 1, 2}; slices.Sort(xs); fmt.Println(xs, min(4, 2))
  var wg sync.WaitGroup; n := 0; var mu sync.Mutex
  for i := range 10 { wg.Go(func() { mu.Lock(); n += i; mu.Unlock() }) }
  wg.Wait(); fmt.Println(n)
}`
  expect((await run([{ name: 'main.go', content: src }])).stdout).toBe('0 1 2 [1 2 3] 2\n45\n')
})
test('returns diagnostics on compile error', async () => {
  const b = await tc.build([{ name: 'main.go', content: 'package main\nfunc main() {\n\tx := 1\n\tvar s string = x\n\t_ = s\n}\n' }])
  expect(b.ok).toBe(false)
  if (!b.ok) expect(b.diagnostics[0]).toMatchObject({ file: 'main.go', line: 4 })
})
test('reports unavailable package before compiling', async () => {
  const b = await tc.build([{ name: 'main.go', content: 'package main\n\nimport "net/http"\n\nfunc main() { _ = http.Get }\n' }])
  expect(b).toMatchObject({ ok: false, diagnostics: [{ file: 'main.go', line: 3, code: 'unavailable-package', pkg: 'net/http' }] })
})
test('compiles multiple files and isolates builds', async () => {
  const helper = { name: 'helper.go', content: 'package main\nfunc greet() string { return "yo" }\n' }
  const main = { name: 'main.go', content: 'package main\nimport "fmt"\nfunc main(){ fmt.Println(greet()) }\n' }
  expect((await run([main, helper])).stdout).toBe('yo\n')
  const again = await tc.build([main])          // helper.go가 이전 빌드에서 남아 있으면 안 된다
  expect(again.ok).toBe(false)
})
test('deadlock is reported with exit code 2', async () => {
  const r = await run([{ name: 'main.go', content: 'package main\nfunc main(){ ch := make(chan int); <-ch }\n' }])
  expect(r.exitCode).toBe(2)
  expect(r.stderr).toContain('all goroutines are asleep')
})
test('rejects invalid file names', async () => {
  await expect(tc.build([{ name: '../x.go', content: '' }])).rejects.toThrow(/^E_INVALID_FILE_NAME \.\.\/x\.go$/)
})
test('import "unsafe" is a builtin, not an unavailable package', async () => {
  const r = await run([{ name: 'main.go', content: 'package main\nimport ("fmt"; "unsafe")\nfunc main(){ fmt.Println(unsafe.Sizeof(int64(0))) }\n' }])
  expect(r.stdout).toBe('8\n')
})
