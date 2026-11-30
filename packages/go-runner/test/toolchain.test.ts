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

// #5: 도구(compile/link)가 트랩으로 끝나면(메모리 부족 등) 컴파일 오류가 아니라 코드로 reject한다.
// memory와 _start만 내보내고 _start가 곧바로 unreachable을 실행하는 최소 모듈.
const TRAP_WASM = new Uint8Array([
  0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00,
  0x01, 0x04, 0x01, 0x60, 0x00, 0x00, // type: () -> ()
  0x03, 0x02, 0x01, 0x00, // func 0: type 0
  0x05, 0x03, 0x01, 0x00, 0x01, // memory min 1
  0x07, 0x13, 0x02, 0x06, 0x6d, 0x65, 0x6d, 0x6f, 0x72, 0x79, 0x02, 0x00, 0x06, 0x5f, 0x73, 0x74, 0x61, 0x72, 0x74, 0x00, 0x00,
  0x0a, 0x05, 0x01, 0x03, 0x00, 0x00, 0x0b, // body: unreachable
])
test('a trapping compiler or linker rejects E_TOOLCHAIN_TRAP, engine text only in cause', async () => {
  const trap = await WebAssembly.compile(TRAP_WASM)
  const base = await loadArtifactsFromDisk()
  const hello = [{ name: 'main.go', content: 'package main\nfunc main(){}\n' }]
  for (const broken of [new GoToolchain({ ...base, compile: trap }), new GoToolchain({ ...base, link: trap })]) {
    const e = (await broken.build(hello).catch((x: Error) => x)) as Error
    expect(e).toBeInstanceOf(Error)
    expect(e.message).toBe('E_TOOLCHAIN_TRAP')
    expect(String(e.cause)).toMatch(/unreachable/i)
  }
})
