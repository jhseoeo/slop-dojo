# Slop Dojo

AI 시대의 언어 공부는 쓰기보다 읽기다. Slop Dojo에서는 AI가 짠 코드에서 요청과 어긋난 줄을 찾고 고칠 지시를 AI에게 한 줄로 쓰는 연습을 한다.
지금은 Go, Python, TypeScript를 공부할 수 있다. TypeScript 레슨은 여섯, Python 레슨도 여섯이고 Rust는 준비 중이다.

> 데모: 배포 준비 중

## 왜 만들었나

새 언어를 처음부터 끝까지 손으로 짤 줄 알아야 할까? 코드를 AI가 쓰는 지금은 아니라고 본다. 대신 언어 밑에 깔린 구조는 알아야 한다.
이를테면 slice는 배열의 일부를 가리키는 값이고 인터페이스는 (타입, 값) 쌍이다. 이걸 알면 AI 코드에서 요청과 어긋난 곳이 보인다. "버그 고쳐 줘" 대신 원인이 담긴 지시를 한 줄로 쓸 수 있다.

컴파일러나 `go vet`, eslint, 테스트가 잡는 버그는 다루지 않는다. 에러 메시지를 AI에게 붙여 넣으면 고쳐지기 때문이다. 여기서 다루는 건 테스트는 통과하는데 요청과 다르게 동작하는 코드다.

## 공부하는 순서

1. 기초 단원에서는 설명 카드를 읽고 출력을 예측한 다음 직접 코드를 쓴다. 코드는 브라우저 안에서 실제로 컴파일하고 테스트한다.
2. 리뷰에서는 AI에게 보낸 요청과 AI가 짠 코드를 받는다. 코드가 무슨 일을 하는지 고르고 보이는 테스트가 통과하는 것을 확인한 뒤 요청과 어긋난 줄이나 그 언어의 관례를 벗어난 줄에 AI에게 보낼 지시를 쓴다. 채점은 그 지시를 그대로 보냈을 때 맞는 이유로 고쳐지는지를 본다.
3. 조건 쓰기에서는 일을 AI에게 맡기기 전에 요청에 꼭 넣어야 할 조건을 쓴다.

잡은 밑구조와 관례는 도감에 모인다. 배운 것만 간격을 두고 복습 문제로 다시 나온다.
레슨을 여럿 끝내면 복습에 여러 파일에 걸친 변경도 나온다. 어느 파일을 볼지 스스로 고르고, 파일끼리 비교해야 보이는 어긋난 곳을 짚는다. 고칠 것이 없는 변경도 섞여 있다. 지금은 TypeScript에 세 문제, Go와 Python에 한 문제씩 있다.

## 안쪽은 이렇게 돌아간다

### 브라우저 안의 Go 실행기 (`packages/go-runner`)

Go 1.27.4의 `cmd/compile`과 `cmd/link`를 wasip1/wasm으로 빌드해 브라우저에서 돌린다. 컴파일 서버는 없다. 표준 라이브러리는 미리 컴파일해 정적 파일로 내려 준다.
툴체인은 Web Worker에서 돈다. 받은 파일은 sha256으로 확인한 뒤 Cache Storage에 둔다. 실행할 때마다 워커를 새로 띄워 시간 제한, 출력 상한, 취소를 건다.
`go test`는 학습자 코드와 보이는 테스트를 돌릴 만큼만 흉내 낸다.

### 브라우저 안의 TypeScript 실행기 (`packages/ts-runner`)

TypeScript 6.0.3 컴파일러가 Web Worker에서 타입을 검사하고 JavaScript로 바꾼다. 바꾼 코드는 사이트와 출처가 다른 iframe 안에서 돌아 로그인 정보와 화면에 닿지 못한다.
문제를 검증할 때도 같은 타입 검사와 같은 테스트 실행 코드를 쓴다.

### 브라우저 안의 Python 실행기 (`packages/py-runner`)

CPython 3.14를 wasm으로 만든 Pyodide와 진짜 pytest가 돈다. 격리하는 방식은 TypeScript 실행기와 같고, 문제 검증도 같은 Pyodide로 한다.

### 콘텐츠 파이프라인 (`pipeline/`, Go CLI)

Go 문제는 Claude가 만들고 실제 Go 툴체인이 검증한 다음 사람이 보고 승인한다. TypeScript 문제는 손으로 쓰고 strict `tsc`, eslint, 테스트로 검증한다.
리뷰 문제는 기계로 세 가지를 확인한다. 보이는 테스트는 AI 코드에서 통과해야 한다. 그래야 도구로는 못 찾는 문제가 된다. 숨은 테스트는 심어 둔 어긋남을 하나씩 잡아야 한다. 고친 코드는 두 테스트를 다 통과하고 `go vet`, staticcheck, `-race`에서도 깨끗해야 한다.
어긋나면 `E_NOT_DETECTED`, `E_VISIBLE_FAILS` 같은 코드로 알려 준다.

### AI 채점 (`apps/web/src/review`, `src/brief`, `src/grading`)

정답 키(어긋난 곳, 해설, 지시 요점)는 서버에만 두고 브라우저로 보내지 않는다. 학습자가 쓴 지시는 Claude Haiku가 정답 키와 비교해 판정한다.
API 키가 없거나 호출이 실패하거나 하루 한도를 넘으면 줄 위치로만 채점한다. 이때는 위치가 맞아도 "거의"로 치고 숙련도에는 세지 않는다. AI가 없어도 사이트는 끝까지 돈다.
비용은 사용자별 하루 채점 한도로 묶는다.

### 숙련도와 복습 (`apps/web/src/mastery`)

서로 다른 문제에서 하루 넘게 간격을 두고 세 번 잡으면 익힌 것으로 친다. 회차마다 간격 반복 스케줄러가 복습 문제를 끼워 넣는다.
한 번 푼 문제는 사흘 동안 복습에 다시 내지 않고 그사이에는 같은 밑구조의 다른 문제를 낸다. 어제 본 답을 옮겨 적은 것까지 세지 않기 위해서다.
아직 배우지 않은 항목은 복습에 넣지 않는다. 배운 적 없는 원인을 대야 맞는 문제가 나오면 안 되기 때문이다.

## 구조

```
apps/web/            Next.js 앱: 학습 화면, 로그인, 진도, AI 채점, 도감
packages/go-runner/  브라우저 Go 실행기 (TypeScript, Web Worker)
packages/ts-runner/  브라우저 TypeScript 실행기와 문제 검증 도구
packages/py-runner/  브라우저 Python 실행기와 문제 검증 도구
packages/runner/     실행기들이 같이 쓰는 타입과 내려받기
toolchain/go/        실행기용 Go 툴체인·표준 라이브러리 빌드 스크립트
pipeline/            콘텐츠 생성·검증·승인 CLI (Go)
content/             언어별 학습 콘텐츠(go, typescript): 개념, 밑구조·관례 목록, 커리큘럼, 문제 (형식: content/SCHEMA.md)
docs/superpowers/    설계 문서와 구현 계획
```

## 기술 스택

- 웹: Next.js 16 (App Router), React 19, Tailwind CSS 4, next-intl (한/영)
- 데이터: Drizzle ORM, Postgres (운영), PGlite (개발·테스트), Better Auth (GitHub 로그인)
- AI: Anthropic Claude API (채점은 Haiku, 문제 생성은 파이프라인)
- 실행기: Go 1.27.4 → wasip1/wasm, Web Worker, Cache Storage
- 테스트: Vitest, Playwright (e2e), Go 테스트

## 로컬에서 실행

Node.js, pnpm, Go가 있어야 한다. Go 버전은 `GOTOOLCHAIN=go1.27.4`가 알아서 받는다.

```sh
pnpm install
pnpm toolchain:build   # 브라우저 실행기용 Go 툴체인 빌드 (한 번)
pnpm web:dev           # http://localhost:3000
```

개발 모드는 설정 없이 돈다. DB는 프로세스 안의 PGlite이고 로그인은 "개발용 계정"으로 한다.
AI 채점은 `apps/web/.env.local`에 `ANTHROPIC_API_KEY`를 넣으면 켜진다. 키가 없으면 줄 위치로만 채점한다.
자세한 설정과 환경변수는 [`apps/web/README.md`](apps/web/README.md), 파이프라인은 [`pipeline/README.md`](pipeline/README.md), 배포는 [`docs/DEPLOY.md`](docs/DEPLOY.md)에 있다.

```sh
pnpm test                          # 단위 테스트
pnpm --filter @prolang/web e2e     # e2e
cd pipeline && GOTOOLCHAIN=go1.27.4 go test ./...
```

## 개발 방식

Claude Code와 함께 만들었다. 방향과 설계는 사람이 정했다. 설계 문서를 쓰고 구현 계획을 세운 뒤 작업 단위로 구현하고 리뷰했다.
방향을 바꾼 이유와 결정 기록은 [`docs/superpowers/specs/`](docs/superpowers/specs/)에, 구현 계획은 [`docs/superpowers/plans/`](docs/superpowers/plans/)에 있다.

## 라이선스

[GNU Affero General Public License v3.0](LICENSE)

브라우저의 Python 실행기로 나가는 Pyodide, CPython, pytest는 각자의 라이선스를 따른다. 목록과 원문은 [`packages/py-runner/NOTICE.txt`](packages/py-runner/NOTICE.txt)에 있다.
