# @prolang/go-runner

학습자의 Go 코드를 브라우저 안에서 컴파일하고 실행한다. 서버 없음. Go 1.27.4 `cmd/compile`·`cmd/link`(wasip1/wasm)와
미리 컴파일한 표준 라이브러리를 정적 파일로 받아 Cache Storage에 저장하고, Web Worker 안에서 compile → link → 실행한다.

- 툴체인 워커 하나가 오래 살며 빌드한다. 산출물은 워커가 직접 받는다 (메인 스레드는 바이트를 들고 있지 않다).
  빌드가 20000ms를 넘으면 그 워커를 버리고 다음 `prepare()`가 새로 만든다 (`E_BUILD_TIMEOUT`으로 reject).
- 실행 워커는 실행마다 새로 만든다. 시간 제한(기본 5000ms, 모듈 컴파일이 끝난 뒤부터 잰다)을 넘기거나 취소하면 `terminate()`한다.
  시간 초과 결과는 `exitCode: -1, timedOut: true`이고, 그때까지 받은 출력을 그대로 담는다.
- 표준출력+표준에러 합산 상한 기본 65536바이트. 넘으면 `truncated: true, exitCode: -1`.
- `run`/`test` 중에 다시 `run`/`test`를 부르면 앞의 호출은 `{ kind: 'cancelled' }`로 끝난다 (reject하지 않는다).
- 라이브러리는 사람이 읽을 문장을 만들지 않는다. 결과는 `kind`·`code`와 원본 컴파일러 출력이고, 내부 오류는 `E_...` 코드로 reject한다.
  reject되는 `Error`의 `message`는 항상 코드다 (뒤에 파일 이름 같은 값이 붙을 수 있다, 예: `E_FETCH std.tar.gz 503`).
  `code` 속성은 값 없이 코드만 담는다 (`RunnerErrorCode` 타입, 목록은 `RUNNER_ERROR_CODES`). 웹 앱은 `code`로 문장을 고르면 된다.
  브라우저 엔진의 원본 메시지는 `message`에 넣지 않고 디버깅용 `cause`에만 둔다. 코드: `E_PREPARE_FAILED`, `E_FETCH`,
  `E_HASH_MISMATCH`, `E_MISSING_FILE`, `E_TOOLCHAIN_WORKER`, `E_NOT_PREPARED`, `E_BUILD_TIMEOUT`, `E_BUILD_FAILED`,
  `E_TOOLCHAIN_TRAP` (compile/link 자체가 트랩, 예: 메모리 부족), `E_NO_TESTS`, `E_UNSUPPORTED_TEST` (뒤에 함수 이름),
  `E_INVALID_FILE_NAME`, `E_INVALID_OPTION` (뒤에 `timeoutMs` 또는 `maxOutputBytes`), `E_EXEC_WORKER`, `E_EXEC_START_TIMEOUT`,
  `E_EXEC_COMPILE`, `E_EXEC_FAILED`, `E_DISPOSED`, `E_INTERNAL`.
- `timeoutMs`는 0보다 크고 2^31-1 이하인 수, `maxOutputBytes`는 양의 정수여야 한다. 아니면 아무것도 시작하지 않고
  `E_INVALID_OPTION`으로 reject한다.

## 사용 예

```ts
import { GoRunner, type RunnerError } from '@prolang/go-runner'

const runner = new GoRunner({ artifactsBaseUrl: '/artifacts/go1.27.4/' })

// 학습자가 설명을 읽는 동안 미리 받는다. 여러 번 불러도 한 번만 로드한다.
void runner.prepare((p) => console.log(p.phase, p.loadedBytes, p.totalBytes))

const r = await runner.run([{ name: 'main.go', content: 'package main\nimport "fmt"\nfunc main(){ fmt.Println("hi") }\n' }], { timeoutMs: 5000 })
if (r.kind === 'executed') console.log(r.exec.exitCode, r.exec.stdout, r.exec.timedOut, r.exec.truncated)
else if (r.kind === 'compile-error') console.log(r.diagnostics, r.raw)

const t = await runner.test(
  [{ name: 'solution.go', content: 'package main\nfunc Add(a, b int) int { return a + b }\n' }],
  [{ name: 'add_test.go', content: 'package main\nimport "testing"\nfunc TestAdd(t *testing.T){ if Add(1,2)!=3 { t.Fatal("bad") } }\n' }],
)
if (t.kind === 'tested') console.log(t.allPassed, t.tests) // [{ name: 'TestAdd', passed: true, output: '' }] (건너뛴 테스트는 skipped: true)

runner.cancel()   // 진행 중인 run/test를 cancelled로 끝낸다
runner.dispose()  // 워커를 모두 종료한다

// reject는 항상 코드: e.message === 'E_FETCH std.tar.gz 503', e.code === 'E_FETCH', e.cause = 원본 엔진 메시지(있으면)
runner.run(files, { timeoutMs: 0 }).catch((e: RunnerError) => e.code) // 'E_INVALID_OPTION'
```

## 테스트 파일 규칙 (`test()`)

`test(files, testFiles)`는 `go test`처럼 빌드한다: 학습자 파일과 테스트 파일을 한 패키지(import 경로 `learner`,
패키지 절은 그대로 `package main`)로 컴파일하고, 생성한 testmain을 별도의 `main` 패키지로 링크한다. 그래서 학습자 코드에
`func main`과 `func init`이 있어도 되고, `init`은 테스트 전에 돈다 (거기서 panic하면 모든 테스트가 실패다).

테스트 파일은 이 형태만 쓴다:

- `func TestXxx(t *testing.T)`를 한 줄에 쓴다. `testing`은 별칭 없이 `import "testing"`. 이름 규칙은 `go test`와 같다
  (`Test` 뒤 첫 글자가 소문자가 아니면 된다: `TestAdd`, `Test_x`, `TestÄ`, `Test`).
- 테스트 파일도 학습자 파일과 같은 패키지 절(`package main`)을 쓴다. `package main_test` 같은 외부 테스트 패키지는 안 된다.
- `go test`라면 돌렸을 텐데 위 형태가 아닌 함수는 조용히 건너뛰지 않고 `E_UNSUPPORTED_TEST <이름>`으로 reject한다:
  Example(`// Output:`), `TestMain(m *testing.M)`, `FuzzXxx`, 여러 줄 시그니처, 별칭·점 import한 `testing`, 타입 매개변수.
  줄 맨 앞의 `func ExampleXxx(` 같은 글자는 주석 안에 있어도 걸린다.
- `BenchmarkXxx`는 `go test`도 `-bench` 없이는 돌리지 않으므로 무시한다.
- 최상위·하위 `t.Parallel()`은 된다. `t.Skip`한 테스트는 `skipped: true, passed: false`이고 `allPassed`는 false다.
  결과 줄이 없는 테스트(init panic, `os.Exit`, 앞선 테스트의 panic)는 실패다.

## 앱에 붙일 때

- 패키지는 빌드하지 않은 TypeScript(`src/index.ts`)를 그대로 내보낸다. Next.js에서는 `transpilePackages: ['@prolang/runner', '@prolang/go-runner']`가 필요하다.
  결과의 모양과 오류 코드는 두 실행기가 같이 쓰는 `@prolang/runner`에 있다.
- 워커는 `new Worker(new URL('./workers/x.worker.ts', import.meta.url), { type: 'module' })`로 만든다. 이 번들링은
  Vite(데모, e2e)와 Next.js 16.5 Turbopack(`next build`/`next start`, `apps/web/e2e/smoke.spec.ts`, 2026-12-14)에서 확인했다.
- 산출물(`toolchain/go/dist/go1.27.4/`)은 git에 넣지 않는다 (`.gitignore`). 저장소 루트에서 `pnpm toolchain:build`로 만든다
  (원본 약 73MB). `artifactsBaseUrl` 아래에 정적 파일로 올린다.
  - `std.tar.gz`에 `Content-Encoding: gzip`을 붙여 보내면 안 된다 (브라우저가 풀어 버려 sha256이 맞지 않는다 → `E_HASH_MISMATCH`).
    `.wasm`과 `importcfg`는 gzip/brotli 전송 압축을 해도 된다.
  - 다른 출처(origin)에서 내려 주면 CORS(`Access-Control-Allow-Origin`)가 필요하다.
  - `std.tar.gz`는 재현 가능하게 만든다 (다시 빌드해도 sha가 같다). 바뀐 파일만 다시 받고, 이전 빌드의 캐시 항목은 로드가 끝나면 지운다.
    캐시 항목도 sha를 확인하고, 깨졌으면 지우고 다시 받는다.
- `compile-error`의 `diagnostics`는 비어 있을 수 있다 (예: `func main`이 없으면 링커 오류라 `파일:줄:열` 형식이 아니다).
  그때는 `raw`를 보여 준다.
- Cache Storage는 보장되지 않는다. Safari 개인 정보 보호 브라우징이나 ITP(오래 방문하지 않은 사이트의 저장소 삭제)로
  지워질 수 있고, 그러면 다시 받는다.

## 개발

```sh
pnpm --filter @prolang/go-runner test   # Vitest 단위 테스트 (Node)
pnpm --filter @prolang/go-runner e2e    # Playwright: Chromium, Firefox, WebKit (demo/를 Vite dev 서버로 띄운다)
pnpm --filter @prolang/go-runner demo   # http://localhost:5179 데모 페이지, /artifacts/ = toolchain/go/dist/
```

## 측정 (2026-11-30)

Apple M2 Pro, macOS, Playwright 1.65.1 headless (영구 프로필), 로컬 Vite dev 서버. 브라우저마다 3회, 표는 중앙값.
프로그램은 hello world (`fmt.Println("hi")`). "실행"은 `runner.run()` 전체 시간 = 빌드(compile+link) + 실행 워커 생성 + 실행.

| 항목 | Chromium | Firefox | WebKit | 설계 문서 4.2 시험값 (Chrome) |
|---|---|---|---|---|
| 첫 로드 (캐시 비움) `prepare()` | 0.35초 | 0.61초 | 0.25초 | - |
| 두 번째 로드 (새로고침, 캐시) `prepare()` | 0.10초 | 0.41초 | 0.11초 | - |
| 첫 실행 (compile+link+run) | 0.45초 | 0.21초 | 0.24초 | 0.58초 |
| 두 번째 실행 | 0.17초 | 0.18초 | 0.15초 | 0.23초 |
| 새로고침 뒤 첫 실행 | 0.44초 | 0.21초 | 0.24초 | - |
| 두 번째 로드 때 받은 산출물 | manifest.json 2.5KB만 | 같음 | 같음 | - |

3회 원값 (ms) — Chromium 첫 로드 351/329/481, 두 번째 로드 100/98/97, 첫 실행 442/446/453, 두 번째 실행 169/165/166.
Firefox 638/611/582, 413/411/413, 206/204/207, 175/176/173. WebKit 264/254/251, 107/108/103, 243/248/243, 145/146/146.

다운로드 용량:

| 파일 | 원본 | gzip -9 | brotli -q 11 |
|---|---|---|---|
| compile.wasm | 52.5MB | 10.3MB | 6.8MB |
| link.wasm | 12.3MB | 3.2MB | 2.3MB |
| std.tar.gz | 8.1MB | 8.0MB | 8.0MB |
| importcfg | 4.4KB | 0.8KB | 0.7KB |
| **합계** | **72.9MB** | **21.6MB** | **17.1MB** |

설계 문서 시험값은 gzip 약 19MB (compile 9.4 + link 2.9 + 표준 라이브러리 7). 지금은 표준 라이브러리가 조금 늘어
(의존성 포함 92개 패키지) gzip 21.6MB(= 20.6MiB)다.

읽는 법:
- 첫 로드 시간은 로컬 서버라 네트워크 시간이 거의 없다 (dev 서버는 압축 없이 72.9MB를 보낸다). 실제 배포에서는 회선 속도가
  지배한다: 정적 호스팅이 gzip/brotli로 보내면 17–22MB.
- Chromium은 첫 실행이 두 번째보다 0.28초 느리고 새로고침하면 다시 그만큼 느리다. V8이 compile.wasm 함수를 처음 쓸 때
  컴파일(지연 컴파일)하기 때문으로 보인다 (확인하지 않은 추정). Firefox는 반대로 `prepare()`가 길고 첫 실행이 빠르다.
