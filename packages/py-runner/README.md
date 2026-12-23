# @prolang/py-runner

Python 코드를 돌리고 채점한다. 같은 Python을 두 곳에서 쓴다.

- **브라우저**: `PyRunner`. 웹 앱이 `LanguageRunner`(`@prolang/runner`)로 부른다.
- **검증**: `host/cli.ts`. 파이프라인이 Node로 부른다 (`pipeline/internal/nodetool`). pyright와 ruff는 여기서만 쓴다.

둘 다 Pyodide의 같은 wasm 파일과 `src/harness.py`를 쓴다. 검증을 통과한 문제가 브라우저에서 다르게 채점되지 않고, 이 컴퓨터에 깔린 Python은 쓰지도 바꾸지도 않는다.

## 버전

모두 `package.json`에 고정했다.

| 도구 | 버전 | 쓰는 곳 | 라이선스 |
| --- | --- | --- | --- |
| Pyodide (CPython 3.14.2) | 314.0.8 | 브라우저, 검증 | MPL-2.0, PSF-2.0 |
| pytest, pluggy, iniconfig | 9.2.0, 1.7.0, 2.3.1 | 브라우저, 검증 | MIT |
| pyright (strict) | 1.1.414 | 검증 | MIT |
| ruff (wasm) | 0.17.8 | 검증 | MIT |

`vendor/`의 휠은 PyPI에서 받은 그대로다. 사이트에 나가는 파일의 라이선스와 소스 주소는 `NOTICE.txt`에 모으고 실행기 파일과 같은 폴더에 함께 올린다.
Pyodide를 올리면 `dist/py<버전>/` 폴더 이름이 바뀌니 `apps/web/src/runner/factory.ts`의 주소도 바꾼다.

## 돌아가는 방식

```
PyRunner (페이지)      파일을 받고 sha256을 확인한다
 └─ iframe            sandbox="allow-scripts", CSP default-src 'none'
     └─ python.worker.ts   실행마다 새로 뜬다. 준비가 끝난 메모리를 복사해 시작한다
```

- 학습 코드는 사이트와 출처가 다른 iframe 안의 worker에서 돈다. 쿠키, 저장소, 부모 문서, 네트워크에 닿지 못한다.
  `e2e/runner.spec.ts`의 "the code cannot reach the site it runs on"이 세 브라우저에서 확인한다.
- `prepare()`가 Python을 한 번 띄우고 pytest까지 읽은 다음 메모리를 떠 둔다. 실행마다 그 메모리로 새 worker를 만들어서 앞 실행이 남긴 것이 없다.
- 시간 제한(기본 5초)과 취소는 worker를 없애서 한다. 모든 예외를 삼키는 끝없는 반복문도 멈춘다. 그때까지의 출력과 테스트 결과는 남는다.
- 출력은 표준 출력과 표준 오류를 합쳐 64 KiB에서 자른다.
- 테스트는 진짜 pytest가 돌린다. 이름은 돌리기 전에 글에서 센다. 결과가 오지 않은 테스트는 실패다.
- `asyncio.run`은 `src/harness.py`의 작은 이벤트 루프에서 돈다. 스레드와 소켓은 없다. 기다릴 것이 없는데 끝나지 않으면 에러로 끝난다.
- 오류는 `E_...` 코드로 reject한다. 목록은 `@prolang/runner`의 `RUNNER_ERROR_CODES`에 있다.
- 타입 검사는 브라우저에서 하지 않는다. Python은 타입이 틀려도 도는 언어고, pyright까지 받게 하면 받을 파일이 더 는다.

컴퓨터에 깐 Python과 다른 곳:

- `PYTHONHASHSEED`를 0으로 고정했다. 문자열이 든 set의 순서가 실행마다 같다. 진짜 Python은 실행할 때마다 바뀐다.
- 스레드, 프로세스, 소켓이 없다.
- 검증기가 허용하는 import는 `pipeline/internal/validate/lang_node.go`의 `pyModules`에 있다.

## 개발

```sh
pnpm --filter @prolang/py-runner test    # Node 단위 테스트
pnpm --filter @prolang/py-runner build   # dist/py314.0.8/ (git 제외). 뒤에 폴더를 주면 그곳에도 넣는다
pnpm --filter @prolang/py-runner e2e     # Chromium, Firefox, WebKit
pnpm --filter @prolang/py-runner demo    # http://localhost:5181
```

검증 명령은 떠 둔 메모리를 `node_modules/.cache/`에 두고 다시 쓴다. 처음 한 번은 1.5초쯤, 다음부터는 0.2~0.5초다.

## 측정 (2026-12-24)

`node scripts/build.ts --sizes`:

| 파일 | 원본 | gzip -9 | brotli 11 |
| --- | --- | --- | --- |
| pyodide.asm.wasm | 9598KB | 3593KB | 2739KB |
| python_stdlib.zip | 2546KB | 2504KB | 2487KB |
| python.js | 1083KB | 255KB | 190KB |
| 휠 셋 | 447KB | 439KB | 436KB |
| **합계** | **13.7MB** | **6.8MB** | **5.9MB** |

Go 실행기(gzip 21.6MB)의 3분의 1, TypeScript 실행기(gzip 1.1MB)의 여섯 배다.

속도는 Playwright 1.66.0 headless, 로컬 서버, 다섯 번의 중앙값이다. 네트워크 시간은 거의 들어 있지 않다.

| ms | Chromium | Firefox | WebKit |
| --- | --- | --- | --- |
| `prepare()` | 1549 | 1812 | 1636 |
| 첫 `run()` | 92 | 92 | 102 |
| 두 번째 `run()` | 91 | 89 | 97 |
| `test()` | 289 | 331 | 316 |
| 새로고침 뒤 `prepare()` | 1424 | 1804 | 1619 |
