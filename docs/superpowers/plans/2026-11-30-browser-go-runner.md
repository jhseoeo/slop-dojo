# 브라우저 Go 실행기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 학습자가 쓴 Go 코드를 서버 없이 브라우저 안에서 컴파일·실행·테스트하는 TypeScript 라이브러리 `@prolang/go-runner`와, 그 라이브러리가 쓰는 Go 툴체인 wasm 산출물을 만든다.

**Architecture:** Go 공식 `wasip1/wasm` 타깃으로 `cmd/compile`, `cmd/link`를 wasm으로 빌드하고, 표준 라이브러리 일부를 미리 컴파일해 정적 파일로 배포한다. 브라우저에서는 `@bjorn3/browser_wasi_shim` 위에서 compile → link → 실행한다. 컴파일은 오래 사는 "툴체인 워커", 학습자 프로그램 실행은 실행마다 새로 띄우고 시간 초과 시 죽이는 "실행 워커"에서 한다.

**Tech Stack:** Go 1.27.4 (툴체인 빌드용), TypeScript, pnpm workspace, Vitest (Node에서 단위·통합 테스트), Vite (데모 페이지), Playwright (브라우저 e2e), `@bjorn3/browser_wasi_shim@0.4.2`.

**Spec:** `docs/superpowers/specs/2026-11-30-read-first-go-learning-design.md` — 4장(Go 실행 환경)과 부록 A를 구현한다. 이 계획은 설계 문서 7장 작업 순서의 1번이다. 생성·검증 파이프라인, 웹 앱은 별도 계획으로 이어진다.

## Global Constraints

- Go 툴체인 버전: `go1.27.4` 고정. 빌드는 `GOTOOLCHAIN=go1.27.4`로 실행해 로컬 Go 버전과 무관하게 만든다. (설계 문서의 "Go 1.26"은 시험 당시 버전이고, 2026-11-30 기준 최신 안정판이 1.27.4다. 방식은 같다.)
- 포함 표준 라이브러리 (이 목록 + 의존성만): `fmt strings strconv sort slices maps errors sync sync/atomic time context os bufio io bytes math math/rand math/rand/v2 unicode unicode/utf8 container/heap container/list encoding/json regexp iter cmp log testing`
- WASI 구현: `@bjorn3/browser_wasi_shim` 정확히 `0.4.2`.
- 기본값: 실행 시간 제한 `5000`ms, 빌드 시간 제한 `20000`ms, 표준출력+표준에러 합산 상한 `65536` 바이트.
- 서버 없음. 산출물은 정적 파일이고, 브라우저에서는 Cache Storage에 저장한다.
- `SharedArrayBuffer`, COOP/COEP 헤더에 의존하지 않는다.
- 라이브러리는 사람이 읽을 문장을 만들지 않는다. 결과는 코드(`kind`, `code`)와 원본 컴파일러 출력으로 돌려주고, 문구와 번역은 웹 앱이 한다 (설계 문서 7.5 다국어).
- 데스크톱 브라우저(Chrome, Firefox, Safari 최신)만 대상.

## Review Focus

1. 무한루프 (`for {}`) — 5초 뒤 `timedOut: true`로 끝나고, 바로 다음 실행이 정상 동작해야 한다. → Task 8 e2e `infinite loop times out and runner recovers`
2. 끝없이 출력 (`for { fmt.Println("x") }`) — 64KiB에서 잘리고 `truncated: true`, 탭이 멈추지 않아야 한다. → Task 3 `stops program when output cap is exceeded`, Task 8 e2e `endless printing is truncated`
3. 없는 패키지 import (`net/http`) — 알 수 없는 컴파일러 에러가 아니라 `code: 'unavailable-package'` 진단으로 나와야 한다. → Task 5 `reports unavailable package before compiling`
4. panic, 교착(`all goroutines are asleep`), `os.Exit(3)` — 성공으로 취급되지 않고 종료 코드와 stderr가 보여야 한다. → Task 3 `surfaces non-zero exit codes`, Task 5 `deadlock is reported with exit code 2`
5. 실행 버튼 연타 — 이전 실행은 `cancelled`로 끝나고, 늦게 도착한 이전 출력이 새 결과에 섞이지 않아야 한다. → Task 8 e2e `rerun cancels previous run`

(표준입력을 읽는 프로그램은 즉시 EOF를 받는다 → Task 3 `stdin reads EOF`.)

---

## File Structure

```
package.json                     루트, pnpm workspace 스크립트
pnpm-workspace.yaml
.gitignore                       toolchain/go/dist/, node_modules/, test-results/
toolchain/go/
  build.sh                       Go 툴체인 wasm 산출물 빌드
  packages.txt                   포함할 표준 라이브러리 목록 (Global Constraints 그대로)
  dist/go1.27.4/                 산출물 (git 제외)
    compile.wasm link.wasm std.tar.gz importcfg manifest.json
packages/go-runner/
  package.json  tsconfig.json  vitest.config.ts  playwright.config.ts  vite.config.ts
  src/
    types.ts                     공개 타입
    tar.ts                       tar.gz 풀기, WASI 디렉터리 트리 만들기
    wasi.ts                      wasm 모듈 하나를 WASI로 실행 (출력 상한 포함)
    imports.ts                   Go 소스의 import 목록 추출
    diagnostics.ts               컴파일러 출력 → Diagnostic[]
    testmain.ts                  테스트 이름 찾기, 테스트 main 생성, -test.v 출력 파싱
    toolchain.ts                 GoToolchain: compile+link (Node/워커 공용, DOM 없음)
    artifacts.ts                 산출물 다운로드 + Cache Storage + 진행률
    workers/toolchain.worker.ts  GoToolchain을 들고 빌드 요청 처리
    workers/exec.worker.ts       main.wasm 한 번 실행, 출력 스트리밍
    runner.ts                    GoRunner: 메인 스레드 공개 API
    index.ts                     공개 export
  test/
    fixtures/build-fixtures.sh   호스트 Go로 테스트용 wasm 프로그램 빌드
    fixtures/*.go                fixture 소스
    helpers.ts                   산출물 로드 헬퍼 (Node)
    *.test.ts
  demo/index.html  demo/main.ts  e2e 테스트용 페이지
  e2e/runner.spec.ts
```

## 공개 타입 (`src/types.ts`) — 모든 Task가 이 이름을 쓴다

```ts
export type SourceFile = { name: string; content: string }   // name: "main.go" 같은 파일명, 디렉터리 없음

export type Diagnostic = {
  file: string; line: number; column: number; message: string
  code?: 'unavailable-package'
  pkg?: string                                               // code가 unavailable-package일 때
}

export type ExecResult = {
  exitCode: number          // 정상 0, Go panic/교착 2, os.Exit(n)은 n, 잘림/시간초과/취소는 -1
  stdout: string
  stderr: string
  truncated: boolean
  timedOut: boolean
  durationMs: number
}

export type TestCaseResult = { name: string; passed: boolean; output: string }

export type BuildOutcome =
  | { ok: true; wasm: Uint8Array }
  | { ok: false; diagnostics: Diagnostic[]; raw: string }

export type RunOutcome =
  | { kind: 'compile-error'; diagnostics: Diagnostic[]; raw: string }
  | { kind: 'executed'; exec: ExecResult }
  | { kind: 'cancelled' }

export type TestOutcome =
  | { kind: 'compile-error'; diagnostics: Diagnostic[]; raw: string }
  | { kind: 'tested'; exec: ExecResult; tests: TestCaseResult[]; allPassed: boolean }
  | { kind: 'cancelled' }

export type ToolchainArtifacts = {
  goVersion: string
  compile: WebAssembly.Module
  link: WebAssembly.Module
  std: Map<string, Uint8Array>      // "fmt.a", "encoding/json.a" 같은 상대 경로 → 내용
  importcfg: string
  packages: string[]                // manifest.packages: import 가능한 패키지 전체(의존성 포함)
}

export type PrepareProgress = { loadedBytes: number; totalBytes: number; phase: 'download' | 'compile' | 'ready' }

export type RunOptions = { timeoutMs?: number; maxOutputBytes?: number }

// 설계 문서 4.4 "언어별 실행기". 웹 앱은 이 인터페이스만 의존한다. 첫 구현은 GoRunner (Task 8).
export interface LanguageRunner {
  readonly language: string                     // 'go'
  prepare(onProgress?: (p: PrepareProgress) => void): Promise<void>
  run(files: SourceFile[], opts?: RunOptions): Promise<RunOutcome>
  test(files: SourceFile[], testFiles: SourceFile[], opts?: RunOptions): Promise<TestOutcome>
  cancel(): void
  dispose(): void
}
```

---

### Task 1: 저장소 골격과 Go 툴체인 산출물 빌드

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml`, `.gitignore`
- Create: `toolchain/go/build.sh`, `toolchain/go/packages.txt`
- Create: `packages/go-runner/package.json`, `tsconfig.json`, `vitest.config.ts`
- Test: `packages/go-runner/test/artifacts-manifest.test.ts`

**Interfaces:**
- Produces: `toolchain/go/dist/go1.27.4/{compile.wasm, link.wasm, std.tar.gz, importcfg, manifest.json}`.
  - `std.tar.gz`: 루트에 `<import path>.a` 파일들 (예: `fmt.a`, `encoding/json.a`).
  - `importcfg`: 줄마다 `packagefile <import path>=/pkg/<import path>.a`.
  - `manifest.json`: `{ "goVersion": "go1.27.4", "packages": string[], "files": { "<파일명>": { "bytes": number, "sha256": string } } }`. `packages`는 의존성 포함 전체 목록, 정렬.
- Produces: 루트 스크립트 `pnpm toolchain:build` (= `bash toolchain/go/build.sh go1.27.4`), `pnpm test` (= go-runner vitest).

- [ ] **Step 1: 실패하는 테스트 작성** — `artifacts-manifest.test.ts`

```ts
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
```

- [ ] **Step 2: 실패 확인** — Run: `pnpm test -- artifacts-manifest` / Expected: FAIL (`manifest.json` 없음)

- [ ] **Step 3: `toolchain/go/build.sh <goVersion>` 구현**
  - `export GOTOOLCHAIN=$1`, `GOOS=wasip1 GOARCH=wasm go build -trimpath -ldflags=-s -o compile.wasm cmd/compile` (link도 동일).
  - 표준 라이브러리: `GOOS=wasip1 GOARCH=wasm go list -export -deps -f '{{if .Export}}{{.ImportPath}}={{.Export}}{{end}}' $(cat packages.txt)` 결과의 각 export 파일을 임시 디렉터리 `pkg/<path>.a`로 복사하고 importcfg를 쓴 뒤 `tar -C pkg -czf std.tar.gz .` (tar 항목 이름은 `./fmt.a` 형태가 된다 — Task 2가 `./`를 벗긴다).
  - `manifest.json`은 같은 스크립트 끝에서 `go version`, 패키지 목록, 각 파일의 크기와 `shasum -a 256`으로 만든다.
  - zsh/bash 모두에서 돌도록 `#!/usr/bin/env bash`, `set -euo pipefail`.

- [ ] **Step 4: 빌드 후 테스트 통과 확인** — Run: `pnpm toolchain:build && pnpm test -- artifacts-manifest` / Expected: PASS. `ls -la toolchain/go/dist/go1.27.4`에서 compile.wasm이 수십 MB, std.tar.gz가 수 MB.

- [ ] **Step 5: 커밋** — `git add package.json pnpm-workspace.yaml .gitignore toolchain/go/build.sh toolchain/go/packages.txt packages/go-runner` / `git commit -m "feat(go-runner): build Go 1.27.4 wasip1 toolchain artifacts"`

---

### Task 2: tar.gz 풀기와 WASI 디렉터리 트리

**Files:**
- Create: `packages/go-runner/src/types.ts` (위 공개 타입 전체), `src/tar.ts`
- Create: `packages/go-runner/test/helpers.ts`
- Test: `packages/go-runner/test/tar.test.ts`

**Interfaces:**
- Produces: `untarGz(gz: Uint8Array): Promise<Map<string, Uint8Array>>` — 일반 파일만, 이름 앞 `./` 제거, ustar `prefix` 필드 지원. `DecompressionStream('gzip')` 사용 (Node 24와 브라우저 모두 있음).
- Produces: `buildTree(files: Map<string, Uint8Array>): Map<string, Inode>` — `browser_wasi_shim`의 `File`/`Directory`로 중첩 트리. `PreopenDirectory`에 그대로 넘길 수 있다.
- Produces (test helper): `loadArtifactsFromDisk(): Promise<ToolchainArtifacts>` — `toolchain/go/dist/go1.27.4`에서 읽어 `WebAssembly.compile`.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
test('untarGz extracts std archives without ./ prefix', async () => {
  const files = await untarGz(readDist('std.tar.gz'))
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
```

- [ ] **Step 2: 실패 확인** — Run: `pnpm test -- tar` / Expected: FAIL (`untarGz` 없음)
- [ ] **Step 3: `tar.ts` 구현** — 512바이트 헤더 파싱: 이름 0..100, 크기 124..136(8진수), 타입 156 (`'0'` 또는 `\0`만 파일), prefix 345..500.
- [ ] **Step 4: 통과 확인** — Run: `pnpm test -- tar` / Expected: PASS
- [ ] **Step 5: 커밋** — `git commit -m "feat(go-runner): untar std library into WASI tree"`

---

### Task 3: WASI로 wasm 프로그램 실행 (출력 상한 포함)

**Files:**
- Create: `packages/go-runner/src/wasi.ts`
- Create: `packages/go-runner/test/fixtures/build-fixtures.sh`, `test/fixtures/{hello,exit3,panic,printforever,stdin,args}.go`
- Test: `packages/go-runner/test/wasi.test.ts`

**Interfaces:**
- Produces:
```ts
type WasiRunInput = {
  module: WebAssembly.Module
  args: string[]                         // argv[0] 제외
  env?: string[]                         // "K=V"
  dirs?: Record<string, Map<string, Inode>>   // 마운트 경로 → 트리 (예: { '/work': tree })
  maxOutputBytes?: number                // 기본 65536
  onOutput?: (stream: 'stdout' | 'stderr', chunk: string) => void
}
runWasi(input: WasiRunInput): Promise<ExecResult>   // timedOut은 항상 false (시간 제한은 Task 8 워커 몫)
```
- stdin은 빈 파일 (즉시 EOF).
- stdout+stderr 합이 `maxOutputBytes`를 넘으면: 넘는 순간까지의 출력을 남기고 fd_write에서 sentinel 예외를 던져 실행을 멈춘다. 결과 `truncated: true`, `exitCode: -1`.
- `proc_exit(n)` → `exitCode: n`. 그 외 예외(trap) → `exitCode: -1`, 예외 메시지를 stderr 끝에 덧붙인다.
- fixture는 호스트 Go로 빌드: `GOTOOLCHAIN=go1.27.4 GOOS=wasip1 GOARCH=wasm go build -o test/fixtures/out/<name>.wasm test/fixtures/<name>.go`. `pnpm test`의 pretest 스크립트에서 실행. `out/`은 git 제외.

- [ ] **Step 1: fixture 소스와 실패하는 테스트 작성**

fixture: `hello.go`는 `fmt.Println("hello")`, `exit3.go`는 `fmt.Fprintln(os.Stderr, "bye"); os.Exit(3)`, `panic.go`는 `panic("boom")`, `printforever.go`는 `for { fmt.Println("xxxxxxxxxx") }`, `stdin.go`는 `n, err := io.ReadAll(os.Stdin); fmt.Println(len(n), err)`, `args.go`는 `fmt.Println(os.Args[1:])`.

```ts
test('runs hello', async () => {
  const r = await runWasi({ module: await fixture('hello'), args: [] })
  expect(r).toMatchObject({ exitCode: 0, stdout: 'hello\n', stderr: '', truncated: false, timedOut: false })
})
test('surfaces non-zero exit codes', async () => {
  expect(await runWasi({ module: await fixture('exit3'), args: [] })).toMatchObject({ exitCode: 3, stderr: 'bye\n' })
  const p = await runWasi({ module: await fixture('panic'), args: [] })
  expect(p.exitCode).toBe(2)
  expect(p.stderr).toContain('panic: boom')
})
test('stops program when output cap is exceeded', async () => {
  const r = await runWasi({ module: await fixture('printforever'), args: [], maxOutputBytes: 1000 })
  expect(r.truncated).toBe(true)
  expect(r.exitCode).toBe(-1)
  expect(r.stdout.length).toBeLessThanOrEqual(1000)
  expect(r.stdout.length).toBeGreaterThan(900)
})
test('stdin reads EOF', async () => {
  expect((await runWasi({ module: await fixture('stdin'), args: [] })).stdout).toBe('0 <nil>\n')
})
test('passes args and streams output', async () => {
  const chunks: string[] = []
  const r = await runWasi({ module: await fixture('args'), args: ['-x', 'y'], onOutput: (_, c) => chunks.push(c) })
  expect(r.stdout).toBe('[-x y]\n')
  expect(chunks.join('')).toBe('[-x y]\n')
})
```

- [ ] **Step 2: 실패 확인** — Run: `pnpm test -- wasi` / Expected: FAIL (`runWasi` 없음)
- [ ] **Step 3: `wasi.ts` 구현** — `new WASI(['prog', ...args], env, fds)`, fds = `[OpenFile(빈 File), 출력 fd, 출력 fd, ...PreopenDirectory]`. 출력 fd는 `ConsoleStdout`(줄 버퍼 아님, 원본 바이트를 `TextDecoder`로 stream 디코딩) 대신 직접 `Fd`를 상속해 `fd_write`에서 바이트 수를 세는 게 상한 처리에 쉽다.
- [ ] **Step 4: 통과 확인** — Run: `pnpm test -- wasi` / Expected: PASS (5개)
- [ ] **Step 5: 커밋** — `git commit -m "feat(go-runner): run wasip1 programs with output cap"`

---

### Task 4: import 추출과 컴파일러 진단 파싱

**Files:**
- Create: `packages/go-runner/src/imports.ts`, `src/diagnostics.ts`
- Test: `packages/go-runner/test/imports.test.ts`, `test/diagnostics.test.ts`

**Interfaces:**
- Produces: `findImports(source: string): string[]` — 단일 import, 괄호 묶음, 별칭(`r "math/rand"`, `_`, `.`), 줄/블록 주석, 같은 줄에 여러 개(`import ("a"; "b")`)를 처리. 순서 유지, 중복 제거. `import` 선언이 끝난 뒤의 문자열 리터럴은 무시.
- Produces: `parseDiagnostics(raw: string): Diagnostic[]` — `/work/<file>:<line>:<col>: <message>` 줄을 파싱하고 경로 앞 `/work/`를 벗긴다. 이어지는 탭 들여쓰기 줄은 직전 진단의 message에 `\n`으로 붙인다. 형식이 안 맞는 줄은 무시. `too many errors` 줄은 무시.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
test('findImports handles grouped, aliased and commented imports', () => {
  const src = `package main
// import "fake/one"
import "fmt"
import (
  r "math/rand"
  _ "embed" /* "fake/two" */
  . "strings"
  "net/http"; "os"
)
func main() { _ = "not/an/import" }`
  expect(findImports(src)).toEqual(['fmt', 'math/rand', 'embed', 'strings', 'net/http', 'os'])
})
test('parseDiagnostics strips /work/ and joins continuation lines', () => {
  const raw = `/work/main.go:7:17: cannot use x (variable of type int) as string value in variable declaration
/work/util.go:3:2: declared and not used: y
/work/main.go:9:5: too many arguments in call to f
\thave (number, number)
\twant (int)
`
  expect(parseDiagnostics(raw)).toEqual([
    { file: 'main.go', line: 7, column: 17, message: 'cannot use x (variable of type int) as string value in variable declaration' },
    { file: 'util.go', line: 3, column: 2, message: 'declared and not used: y' },
    { file: 'main.go', line: 9, column: 5, message: 'too many arguments in call to f\nhave (number, number)\nwant (int)' },
  ])
})
```

- [ ] **Step 2: 실패 확인** — Run: `pnpm test -- imports diagnostics` / Expected: FAIL
- [ ] **Step 3: 구현** — `findImports`는 주석을 먼저 공백으로 치환(문자열 리터럴 안의 `//`는 보존)한 뒤, `package` 다음부터 첫 `func|type|var|const` 최상위 선언 전까지만 스캔.
- [ ] **Step 4: 통과 확인** — Run: `pnpm test -- imports diagnostics` / Expected: PASS
- [ ] **Step 5: 커밋** — `git commit -m "feat(go-runner): parse imports and compiler diagnostics"`

---

### Task 5: GoToolchain — compile + link

**Files:**
- Create: `packages/go-runner/src/toolchain.ts`
- Test: `packages/go-runner/test/toolchain.test.ts`

**Interfaces:**
- Consumes: `buildTree` (Task 2), `runWasi` (Task 3), `findImports`, `parseDiagnostics` (Task 4), `loadArtifactsFromDisk` (Task 2 helper).
- Produces:
```ts
class GoToolchain {
  constructor(artifacts: ToolchainArtifacts)
  build(files: SourceFile[]): Promise<BuildOutcome>
}
```
  - 매 `build` 호출마다 **새** `/work` 트리를 만든다: `files` + `importcfg`. `/pkg`는 표준 라이브러리 트리를 공유 (읽기 전용으로 취급).
  - env: `GOROOT=/goroot`, `HOME=/work`.
  - 순서: (1) 모든 파일의 `findImports` 합집합 중 `artifacts.packages`에 없는 것이 있으면 컴파일 없이 `{ ok: false, diagnostics: [{ file, line: <import 줄>, column: 1, message: pkg, code: 'unavailable-package', pkg }], raw: '' }`. `findImports`가 줄 번호를 안 주므로 import 문자열의 첫 등장 줄을 소스에서 찾는다. (2) `compile -p main -complete -importcfg /work/importcfg -o /work/main.a /work/<각 파일>` (파일 이름 정렬). (3) `link -importcfg /work/importcfg -buildmode=exe -o /work/main.wasm /work/main.a`. (4) `/work/main.wasm` 바이트 반환.
  - compile/link의 exitCode가 0이 아니면 `{ ok: false, diagnostics: parseDiagnostics(stderr + stdout), raw: stderr + stdout }`.
  - 파일 이름 검증: `/^[A-Za-z0-9_]+\.go$/`가 아니면 `Error` throw (호출자 버그).

- [ ] **Step 1: 실패하는 테스트 작성** — 실행은 `runWasi`로 결과 wasm을 돌려 확인.

```ts
const tc = new GoToolchain(await loadArtifactsFromDisk())
const run = async (files: SourceFile[]) => {
  const b = await tc.build(files); if (!b.ok) throw new Error(b.raw)
  return runWasi({ module: await WebAssembly.compile(b.wasm), args: [] })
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
```

- [ ] **Step 2: 실패 확인** — Run: `pnpm test -- toolchain` / Expected: FAIL (`GoToolchain` 없음)
- [ ] **Step 3: `toolchain.ts` 구현**
- [ ] **Step 4: 통과 확인** — Run: `pnpm test -- toolchain` / Expected: PASS (6개). 각 테스트가 5초 안에 끝나야 한다 (vitest `testTimeout: 30000`은 첫 wasm 컴파일 여유).
- [ ] **Step 5: 커밋** — `git commit -m "feat(go-runner): compile and link Go in WASI"`

---

### Task 6: 테스트 실행 (쓰기 문제 채점용)

**Files:**
- Create: `packages/go-runner/src/testmain.ts`
- Modify: `packages/go-runner/src/toolchain.ts` — `buildTests` 추가
- Test: `packages/go-runner/test/testmain.test.ts`, `test/toolchain-tests.test.ts`

**Interfaces:**
- Produces:
```ts
findTestNames(source: string): string[]          // ^func (Test[A-Z0-9_]\w*)\(\w+ \*testing\.T\) — 최상위만, 등장 순서
generateTestMain(names: string[]): string        // 아래 형태의 Go 소스, 파일명 zz_testmain.go
parseTestOutput(stdout: string): TestCaseResult[] // -test.v 출력 파싱, 최상위 테스트만 ('/' 포함 이름은 부모에 합침)
GoToolchain.buildTests(files: SourceFile[], testFiles: SourceFile[]): Promise<BuildOutcome>
TEST_ARGS: readonly string[]                      // ['-test.v', '-test.count=1'] — 실행 시 args로 넘김
```
- `generateTestMain` 결과 (공개 API `testing.Main` 사용):
```go
package main

import "testing"

func main() {
	testing.Main(func(pat, str string) (bool, error) { return true, nil },
		[]testing.InternalTest{{Name: "TestA", F: TestA}},
		nil, nil)
}
```
- `buildTests`: 학습자 파일 + 테스트 파일 + `zz_testmain.go`를 한 패키지(`main`)로 빌드. 테스트 이름은 `testFiles`에서만 찾는다. 테스트가 0개면 `Error` throw (문제 데이터 버그). 학습자가 `func main`을 쓰면 컴파일러의 중복 선언 에러가 그대로 진단으로 나간다.
- `parseTestOutput`: `=== RUN   X` 부터 `--- PASS: X (…)` / `--- FAIL: X (…)` 사이의 줄(들여쓰기 4칸 제거)을 output으로. 결과 줄이 없는 테스트(도중 panic)는 `passed: false`, 그때까지의 출력.
- **위험 대비**: Go 1.27.4에서 `testing.Main`이 없거나 동작이 다르면, `testing.MainStart`에 같은 메서드 집합을 가진 로컬 `testDeps` 구현을 넘기는 방식으로 바꾸고 이 계획의 해당 줄을 고친다. Step 2에서 바로 드러난다.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
test('findTestNames finds top-level tests only', () => {
  expect(findTestNames('package main\nimport "testing"\nfunc TestAdd(t *testing.T) {}\nfunc helper(t *testing.T) {}\nfunc Testlower(t *testing.T) {}\nfunc Test_X(tt *testing.T) {}\n'))
    .toEqual(['TestAdd', 'Test_X'])
})
test('parseTestOutput reads -test.v output', () => {
  const out = '=== RUN   TestA\n--- PASS: TestA (0.00s)\n=== RUN   TestB\n    main_test.go:9: got 3, want 4\n--- FAIL: TestB (0.00s)\nFAIL\n'
  expect(parseTestOutput(out)).toEqual([
    { name: 'TestA', passed: true, output: '' },
    { name: 'TestB', passed: false, output: 'main_test.go:9: got 3, want 4' },
  ])
})
// toolchain-tests.test.ts
const add = (body: string) => ({ name: 'solution.go', content: `package main\nfunc Add(a, b int) int { ${body} }\n` })
const tests = { name: 'add_test.go', content: 'package main\nimport "testing"\nfunc TestPositive(t *testing.T){ if Add(1,2)!=3 { t.Fatalf("got %d", Add(1,2)) } }\nfunc TestNegative(t *testing.T){ if Add(-1,-2)!=-3 { t.Fatalf("got %d", Add(-1,-2)) } }\n' }
test('all tests pass for a correct solution', async () => {
  const r = await runTests([add('return a + b')], [tests])
  expect(r.map(t => [t.name, t.passed])).toEqual([['TestPositive', true], ['TestNegative', true]])
})
test('reports which tests fail', async () => {
  const r = await runTests([add('if a < 0 { return 0 }; return a + b')], [tests])
  expect(r.map(t => [t.name, t.passed])).toEqual([['TestPositive', true], ['TestNegative', false]])
  expect(r[1].output).toContain('got 0')
})
test('panicking solution fails the running test', async () => {
  const r = await runTests([add('panic("no")')], [tests])
  expect(r[0].passed).toBe(false)
})
```
(`runTests`는 `buildTests` → `runWasi(..., args: [...TEST_ARGS])` → `parseTestOutput` 하는 테스트 헬퍼.)

- [ ] **Step 2: 실패 확인** — Run: `pnpm test -- testmain toolchain-tests` / Expected: FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** — Run: `pnpm test -- testmain toolchain-tests` / Expected: PASS
- [ ] **Step 5: 커밋** — `git commit -m "feat(go-runner): run Go tests via generated testing.Main"`

---

### Task 7: 산출물 다운로드와 Cache Storage

**Files:**
- Create: `packages/go-runner/src/artifacts.ts`
- Test: `packages/go-runner/test/artifacts.test.ts`

**Interfaces:**
- Consumes: `untarGz` (Task 2).
- Produces:
```ts
type ArtifactDeps = { fetch: typeof fetch; caches: CacheStorage }   // 테스트에서 가짜 주입
loadArtifacts(baseUrl: string, onProgress?: (p: PrepareProgress) => void, deps?: ArtifactDeps): Promise<ToolchainArtifacts>
```
  - `baseUrl`은 `.../go1.27.4/` 같은 디렉터리 URL. 먼저 `manifest.json`(캐시 안 함, 항상 네트워크)을 읽는다.
  - 캐시 이름: `go-runner-${manifest.goVersion}`. 각 파일 URL에 `?sha=<sha256>`를 붙여 캐시 키로 쓴다. 캐시에 있으면 네트워크 없이 쓴다.
  - 진행률: `totalBytes`는 manifest의 `bytes` 합. 캐시 적중분은 즉시 loaded에 더한다. 다운로드 중에는 `ReadableStream` 청크마다 `phase: 'download'` 보고, 끝나면 `phase: 'compile'`, 모듈 컴파일 끝나면 `phase: 'ready'`.
  - 이전 버전 캐시(`go-runner-` 접두사인데 이름이 다른 것)는 삭제한다.
  - 파일의 sha256이 manifest와 다르면 캐시에 넣지 않고 `Error` throw.

- [ ] **Step 1: 실패하는 테스트 작성** — `fakeFetch`는 dist 디렉터리 파일을 응답하고 호출 URL을 기록, `fakeCaches`는 `Map` 기반 `CacheStorage` 최소 구현 (`open`, `keys`, `delete`, `Cache.match/put`).

```ts
test('downloads, verifies and caches artifacts', async () => {
  const deps = fakeDeps()
  const progress: PrepareProgress[] = []
  const a = await loadArtifacts('https://x.test/go1.27.4/', p => progress.push(p), deps)
  expect(a.goVersion).toBe('go1.27.4')
  expect(a.std.has('fmt.a')).toBe(true)
  expect(progress.at(-1)).toMatchObject({ phase: 'ready' })
  expect(progress.at(-1)!.loadedBytes).toBe(progress.at(-1)!.totalBytes)
})
test('second load uses the cache except for manifest', async () => {
  const deps = fakeDeps()
  await loadArtifacts('https://x.test/go1.27.4/', undefined, deps)
  deps.fetchedUrls.length = 0
  await loadArtifacts('https://x.test/go1.27.4/', undefined, deps)
  expect(deps.fetchedUrls).toEqual(['https://x.test/go1.27.4/manifest.json'])
})
test('removes caches of other Go versions', async () => {
  const deps = fakeDeps(); await deps.caches.open('go-runner-go1.26.0')
  await loadArtifacts('https://x.test/go1.27.4/', undefined, deps)
  expect(await deps.caches.keys()).toEqual(['go-runner-go1.27.4'])
})
test('rejects a file whose hash does not match', async () => {
  const deps = fakeDeps({ corrupt: 'link.wasm' })
  await expect(loadArtifacts('https://x.test/go1.27.4/', undefined, deps)).rejects.toThrow(/link\.wasm/)
  expect(await (await deps.caches.open('go-runner-go1.27.4')).match('https://x.test/go1.27.4/link.wasm?sha=' + deps.sha('link.wasm'))).toBeUndefined()
})
```

- [ ] **Step 2: 실패 확인** — Run: `pnpm test -- artifacts.test` / Expected: FAIL
- [ ] **Step 3: 구현** — sha256은 `crypto.subtle.digest`.
- [ ] **Step 4: 통과 확인** — Run: `pnpm test -- artifacts.test` / Expected: PASS
- [ ] **Step 5: 커밋** — `git commit -m "feat(go-runner): download and cache toolchain artifacts"`

---

### Task 8: 워커, GoRunner 공개 API, 데모 페이지, 브라우저 e2e

**Files:**
- Create: `packages/go-runner/src/workers/toolchain.worker.ts`, `src/workers/exec.worker.ts`, `src/runner.ts`, `src/index.ts`
- Create: `packages/go-runner/vite.config.ts`, `playwright.config.ts`, `demo/index.html`, `demo/main.ts`
- Test: `packages/go-runner/e2e/runner.spec.ts`

**Interfaces:**
- Consumes: `loadArtifacts` (Task 7), `GoToolchain.build/buildTests` (Task 5, 6), `runWasi` (Task 3), `parseTestOutput`, `TEST_ARGS` (Task 6).
- Produces (공개 API, 웹 앱이 쓰는 유일한 진입점):
```ts
class GoRunner implements LanguageRunner {
  readonly language = 'go'
  constructor(opts: { artifactsBaseUrl: string })
  prepare(onProgress?: (p: PrepareProgress) => void): Promise<void>   // 여러 번 불러도 한 번만 로드, 같은 Promise 반환
  run(files: SourceFile[], opts?: RunOptions): Promise<RunOutcome>
  test(files: SourceFile[], testFiles: SourceFile[], opts?: RunOptions): Promise<TestOutcome>
  cancel(): void                                                       // 진행 중인 run/test를 cancelled로 끝냄
  dispose(): void                                                      // 워커 모두 종료
}
```
  - 워커 생성은 `new Worker(new URL('./workers/x.worker.ts', import.meta.url), { type: 'module' })` — Vite와 Next.js 모두 이 형태를 번들한다.
  - **툴체인 워커**: 하나, 오래 산다. 시작 시 `loadArtifacts`로 Cache Storage에서 직접 읽는다 (메인 스레드가 산출물을 들고 있지 않는다). 메시지: `{ type: 'build' | 'buildTests', id, files, testFiles? }` → `{ id, outcome: BuildOutcome }`; 진행률 `{ type: 'progress', p }`. 빌드가 `20000`ms를 넘으면 메인 스레드가 이 워커를 종료하고 새로 만든다 (다음 `prepare`는 캐시에서 빠르게 끝난다).
  - **실행 워커**: 실행마다 새로 만든다. `{ wasm, args, maxOutputBytes }`를 받아 `runWasi` 실행, 출력 청크를 `{ type: 'output', stream, chunk }`로 보내고 끝나면 `{ type: 'done', result }`. 메인 스레드는 `timeoutMs`(기본 5000)가 지나면 `terminate()`하고, 받은 청크로 `ExecResult { exitCode: -1, timedOut: true, ... }`를 만든다.
  - `run`/`test` 호출 시 진행 중인 것이 있으면 먼저 `cancel()` — 이전 Promise는 `{ kind: 'cancelled' }`로 끝나고, 이전 실행 워커는 종료, 이전 빌드 결과는 id가 안 맞아 버린다.
  - `prepare()` 전에 `run`을 부르면 내부에서 `prepare()`를 기다린다.
- 데모 페이지: `demo/main.ts`가 `window.runner = new GoRunner({ artifactsBaseUrl: '/artifacts/go1.27.4/' })`를 노출한다. Vite dev 서버가 `toolchain/go/dist`를 `/artifacts/`로 서빙 (`vite.config.ts`의 `publicDir` 또는 미들웨어). Playwright는 `window.runner`를 `page.evaluate`로 호출.

- [ ] **Step 1: 실패하는 e2e 테스트 작성** — `runner.spec.ts`

```ts
const HELLO = [{ name: 'main.go', content: 'package main\nimport "fmt"\nfunc main(){ fmt.Println("hi") }\n' }]
test('prepare reports progress up to ready', async ({ page }) => {
  await page.goto('/')
  const phases = await page.evaluate(async () => { const ps: string[] = []; await runner.prepare(p => ps.push(p.phase)); return ps })
  expect(phases.at(-1)).toBe('ready')
})
test('runs hello world', async ({ page }) => {
  await page.goto('/')
  const r = await page.evaluate(h => runner.run(h), HELLO)
  expect(r).toMatchObject({ kind: 'executed', exec: { exitCode: 0, stdout: 'hi\n' } })
})
test('infinite loop times out and runner recovers', async ({ page }) => {
  await page.goto('/')
  const loop = [{ name: 'main.go', content: 'package main\nimport "fmt"\nfunc main(){ fmt.Println("start"); for {} }\n' }]
  const r = await page.evaluate(f => runner.run(f, { timeoutMs: 2000 }), loop)
  expect(r).toMatchObject({ kind: 'executed', exec: { timedOut: true, exitCode: -1, stdout: 'start\n' } })
  expect(await page.evaluate(h => runner.run(h), HELLO)).toMatchObject({ exec: { stdout: 'hi\n' } })
})
test('endless printing is truncated', async ({ page }) => {
  await page.goto('/')
  const spam = [{ name: 'main.go', content: 'package main\nimport "fmt"\nfunc main(){ for { fmt.Println("xxxxxxxxxx") } }\n' }]
  const r = await page.evaluate(f => runner.run(f), spam)
  expect(r).toMatchObject({ kind: 'executed', exec: { truncated: true, timedOut: false } })
})
test('rerun cancels previous run', async ({ page }) => {
  await page.goto('/')
  const slow = [{ name: 'main.go', content: 'package main\nimport ("fmt";"time")\nfunc main(){ time.Sleep(3*time.Second); fmt.Println("old") }\n' }]
  const [first, second] = await page.evaluate(async ([s, h]) => {
    const p1 = runner.run(s); await new Promise(r => setTimeout(r, 300)); const p2 = runner.run(h)
    return [await p1, await p2]
  }, [slow, HELLO])
  expect(first).toEqual({ kind: 'cancelled' })
  expect(second).toMatchObject({ exec: { stdout: 'hi\n' } })
})
test('test() grades a solution', async ({ page }) => {
  await page.goto('/')
  const r = await page.evaluate(() => runner.test(
    [{ name: 'solution.go', content: 'package main\nfunc Add(a, b int) int { return a + b }\n' }],
    [{ name: 'add_test.go', content: 'package main\nimport "testing"\nfunc TestAdd(t *testing.T){ if Add(1,2)!=3 { t.Fatal("bad") } }\n' }]))
  expect(r).toMatchObject({ kind: 'tested', allPassed: true, tests: [{ name: 'TestAdd', passed: true }] })
})
test('second load is served from cache', async ({ page }) => {
  await page.goto('/'); await page.evaluate(() => runner.prepare())
  await page.reload()
  const requested: string[] = []; page.on('request', r => requested.push(new URL(r.url()).pathname))
  await page.evaluate(() => runner.prepare())
  expect(requested.filter(p => p.startsWith('/artifacts/'))).toEqual(['/artifacts/go1.27.4/manifest.json'])
})
```

- [ ] **Step 2: 실패 확인** — Run: `pnpm --filter @prolang/go-runner e2e` / Expected: FAIL (`runner` 없음)
- [ ] **Step 3: 워커와 `runner.ts` 구현, 데모 페이지 작성**
- [ ] **Step 4: 통과 확인** — Run: `pnpm --filter @prolang/go-runner e2e` (Chromium, Firefox, WebKit 세 브라우저) / Expected: PASS 7개 × 3. 단위 테스트도 다시: `pnpm test` / Expected: 전부 PASS.
- [ ] **Step 5: 수동 확인 기록** — 데모 페이지에서 첫 로드(캐시 비움)와 두 번째 로드 시간, 첫 실행과 두 번째 실행 시간을 재서 `packages/go-runner/README.md`에 표로 남긴다 (설계 문서 4.2 시험값: 첫 실행 0.58초, 이후 0.23초, 다운로드 약 19MB와 비교). README에는 공개 API 사용 예 하나도 넣는다.
- [ ] **Step 6: 커밋** — `git commit -m "feat(go-runner): worker-based GoRunner with timeout, cancel and e2e tests"`
