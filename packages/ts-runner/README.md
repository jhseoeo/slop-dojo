# @prolang/ts-runner

TypeScript 코드를 타입 검사하고 돌리고 채점한다. 같은 코드를 두 곳에서 쓴다.

- **브라우저**: `TsRunner`. 웹 앱이 `LanguageRunner`(`@prolang/runner`)로 부른다.
- **검증**: `host/cli.ts`. 파이프라인이 Node로 부른다 (`pipeline/internal/nodetool`). eslint와 prettier는 여기서만 쓴다.

타입 검사(`src/compile.ts`)와 실행(`src/exec.ts`)이 하나라서, 검증을 통과한 문제가 브라우저에서 다르게 채점되지 않는다.

## 버전

모두 `package.json`에 고정했다. TypeScript는 6.0.3이다. 7은 컴파일러가 네이티브라 브라우저에서 돌지 않는다. typescript-eslint 8.77.0도 6.1 미만을 요구한다.
올리면 `dist/ts<버전>/` 폴더 이름이 바뀌니 `apps/web/src/runner/factory.ts`의 주소도 바꾼다.

## 돌아가는 방식

```
TsRunner (페이지)
 ├─ check.worker.ts     오래 산다. typescript.js와 lib을 받아 타입 검사하고 JS로 바꾼다
 └─ iframe (실행마다 새로)  sandbox="allow-scripts", CSP default-src 'none'
     └─ sandbox.worker.ts   모듈을 순서대로 읽고 테스트를 돌린다
```

- 학습 코드는 사이트와 출처가 다른 iframe 안의 worker에서 돈다. 쿠키, 저장소, 부모 문서, 네트워크에 닿지 못한다.
  `e2e/runner.spec.ts`의 "the code cannot reach the site it runs on"이 세 브라우저에서 확인한다.
- 시간 제한(기본 5초)과 취소는 iframe을 지워서 한다. 끝없는 반복문도 멈춘다. 그때까지의 출력과 테스트 결과는 남는다.
- 출력은 표준 출력과 표준 오류를 합쳐 64 KiB에서 자른다.
- 테스트 이름은 돌리기 전에 글에서 센다. 결과가 오지 않은 테스트는 실패다. 이름을 만들어 쓰면 `E_UNSUPPORTED_TEST`다.
- 비교는 진짜 `@vitest/expect`가 한다. `test`, `it`, `describe`, `expect`만 있고 나머지는 타입 오류가 된다 (`src/env/vitest.d.ts`).
- 표준 라이브러리 밖의 전역은 `src/env/globals.d.ts`에 적은 것만 쓸 수 있다.
- 오류는 `E_...` 코드로 reject한다. 목록은 `@prolang/runner`의 `RUNNER_ERROR_CODES`, 뜻은 go-runner README와 같다.

알려진 한계: Promise를 `console.log`로 찍으면 끝났어도 `Promise { <pending> }`으로 나온다. JavaScript로는 상태를 볼 수 없다.

## 개발

```sh
pnpm --filter @prolang/ts-runner test    # Node 단위 테스트. 진짜 vitest, 진짜 console.log와 결과를 맞춰 본다
pnpm --filter @prolang/ts-runner build   # dist/ts6.0.3/ (git 제외). 뒤에 폴더를 주면 그곳에도 넣는다
pnpm --filter @prolang/ts-runner e2e     # Chromium, Firefox, WebKit
pnpm --filter @prolang/ts-runner demo    # http://localhost:5180
```

## 측정 (2026-12-23)

`node scripts/build.ts --sizes`:

| 파일 | 원본 | gzip -9 | brotli 11 |
| --- | --- | --- | --- |
| typescript.js | 3575KB | 1026KB | 797KB |
| libs.json | 546KB | 56KB | 37KB |
| sandbox.js | 206KB | 65KB | 57KB |
| **합계** | **4327KB** | **1147KB** | **891KB** |

Go 실행기(gzip 21.6MB)의 20분의 1쯤이다.

속도는 Playwright 1.66.0 headless, 로컬 서버, 다섯 번의 중앙값이다. 네트워크 시간은 거의 들어 있지 않다.

| ms | Chromium | Firefox | WebKit |
| --- | --- | --- | --- |
| `prepare()` | 158 | 240 | 196 |
| 첫 `run()` | 35 | 58 | 48 |
| 두 번째 `run()` | 20 | 36 | 25 |
| `test()` | 30 | 51 | 38 |
| 새로고침 뒤 `prepare()` | 146 | 234 | 187 |
