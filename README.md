# Slop Dojo

AI가 짠 Go 코드를 읽고, 판단하고, AI에게 정확히 고치라고 시키는 법을 익히는 학습 사이트.

> 데모: 배포 준비 중

## 왜 만들었나

AI가 코드를 써 주는 시대에 새 언어를 배우는 개발자는 "이 언어를 처음부터 끝까지 손으로 짤 수 있어야 하나?"를 고민한다.
이 프로젝트의 답은 **"아니다. 대신 언어의 밑구조를 알고, AI가 짠 코드를 판단할 수 있어야 한다"** 이다.

- slice는 배열 위의 창이다. 인터페이스는 (타입, 값) 쌍이다. 대입은 값 복사다.
  이런 그림을 알면 AI 코드에서 요청과 어긋난 곳이 보이고, "버그 고쳐줘" 대신 원인을 짚는 지시 한 줄을 쓸 수 있다.
- 컴파일러·`go vet`·테스트가 이미 잡는 버그는 다루지 않는다. 에러를 AI에게 붙여 넣으면 고쳐지기 때문이다.
  도구가 못 잡는 것, 즉 **테스트는 통과하지만 요청과 다르게 동작하는 코드**를 다룬다.

## 학습 흐름

1. **기초**: 설명 카드 → 출력 예측 퀴즈 → 직접 쓰기 (브라우저에서 실제로 컴파일·테스트)
2. **리뷰**: AI에게 보낸 요청과 AI가 짠 코드를 받는다.
   - 이 코드가 무엇을 하는지 고른다.
   - 보이는 테스트를 돌려 본다. 테스트는 통과한다.
   - 요청과 어긋난 줄, Go 관례를 벗어난 줄을 짚고, AI에게 보낼 지시를 한 줄 쓴다.
   - "이 지시를 그대로 보내면 맞는 이유로 고쳐지는가"를 기준으로 AI가 채점한다.
3. **조건 쓰기**: 일을 AI에게 맡기기 전에 꼭 적어야 할 조건을 최대 5줄 쓴다.

마스터한 밑구조·관례는 도감에 모이고, 간격 반복 스케줄러가 배운 항목만 복습시킨다.

## 기술적으로 흥미로운 부분

### 브라우저 안에서 Go 컴파일·실행 (`packages/go-runner`)
- 서버 없이 Go 1.27.4의 `cmd/compile`·`cmd/link`를 wasip1/wasm으로 빌드해 브라우저에서 돌린다.
  표준 라이브러리는 미리 컴파일해 정적 파일로 내려 준다.
- 툴체인은 Web Worker에서 돌고, 받은 파일은 sha256으로 검증한 뒤 Cache Storage에 둔다.
  실행은 실행마다 새 워커를 만들어 시간 제한·출력 상한·취소를 지킨다.
- `go test` 일부를 브라우저에서 흉내 낸다. 학습자 코드와 보이는 테스트를 브라우저에서 실행한다.

### 콘텐츠 생성·검증 파이프라인 (`pipeline/`, Go CLI)
- 문제를 Claude로 만들고, **실제 Go 툴체인으로 검증한 뒤**, 사람이 검토해 승인한다.
- 리뷰 문제 하나마다 기계적으로 확인한다.
  - 학습자에게 보이는 테스트는 AI 코드에서 **통과**한다 (그래서 도구로는 못 찾는다).
  - 숨은 테스트는 심어 둔 어긋남을 **하나하나 잡아낸다**.
  - 고친 코드는 두 테스트를 모두 통과하고 `go vet`·staticcheck·`-race`에서 깨끗하다.
- 실패는 `E_NOT_DETECTED`, `E_VISIBLE_FAILS` 같은 코드로 보고한다.

### AI 채점과 대체 흐름 (`apps/web/src/review`, `src/brief`, `src/grading`)
- 정답 키(어긋난 곳, 해설, 지시 요점)는 서버에만 있고 브라우저에는 보내지 않는다.
- 학습자의 지시를 Claude Haiku가 정답 키와 비교해 판정한다.
- 키가 없거나, 실패하거나, 하루 한도를 넘으면 줄 위치로만 채점한다.
  이때는 "거의 맞음"으로 처리하고 숙련도에는 세지 않는다. 사이트는 AI 없이도 끝까지 동작한다.
- 사용자별 하루 채점 한도로 비용을 묶는다.

### 학습 엔진 (`apps/web/src/mastery`)
- 서로 다른 문제에서 세 번 맞히면 마스터. 최소 간격과 복습 간격을 둔 간격 반복 스케줄러가 회차마다 복습 문제를 끼워 넣는다.
- 아직 배우지 않은 항목은 복습에 나오지 않는다. 배운 적 없는 원인을 대야 맞는 상황을 막기 위해서다.

## 구조

```
apps/web/            Next.js 앱: 학습 화면, 로그인, 진도, AI 채점, 도감
packages/go-runner/  브라우저 Go 실행기 (TypeScript, Web Worker)
toolchain/go/        실행기용 Go 툴체인·표준 라이브러리 빌드 스크립트
pipeline/            콘텐츠 생성·검증·승인 CLI (Go)
content/go/          학습 콘텐츠: 개념, 밑구조·관례 목록, 커리큘럼, 문제 (형식: content/SCHEMA.md)
docs/superpowers/    설계 문서와 구현 계획
```

## 기술 스택

- **웹**: Next.js 16 (App Router), React 19, Tailwind CSS 4, next-intl (한/영)
- **데이터**: Drizzle ORM, Postgres (운영) / PGlite (개발·테스트), Better Auth (GitHub 로그인)
- **AI**: Anthropic Claude API (채점: Haiku, 문제 생성: 파이프라인)
- **실행기**: Go 1.27.4 → wasip1/wasm, Web Worker, Cache Storage
- **테스트**: Vitest, Playwright (e2e), Go 테스트

## 로컬에서 실행

필요한 것: Node.js, pnpm, Go (`GOTOOLCHAIN=go1.27.4`가 알아서 맞는 버전을 받는다).

```sh
pnpm install
pnpm toolchain:build   # 브라우저 실행기용 Go 툴체인 빌드 (한 번)
pnpm web:dev           # http://localhost:3000
```

개발 모드는 설정 없이 돈다: DB는 프로세스 안 PGlite, 로그인은 "개발용 계정"으로 한다.
AI 채점은 `apps/web/.env.local`에 `ANTHROPIC_API_KEY`를 넣으면 켜지고, 없으면 줄 위치 채점으로 동작한다.
자세한 설정과 환경변수는 [`apps/web/README.md`](apps/web/README.md), 파이프라인은 [`pipeline/README.md`](pipeline/README.md), 배포는 [`docs/DEPLOY.md`](docs/DEPLOY.md)에 있다.

```sh
pnpm test                          # 단위 테스트
pnpm --filter @prolang/web e2e     # e2e
cd pipeline && GOTOOLCHAIN=go1.27.4 go test ./...
```

## 개발 방식

Claude Code와 함께 만들었다. 방향과 설계 판단은 사람이 내리고, 설계 문서 → 구현 계획 → 작업 단위 구현 → 리뷰 순서로 진행했다.
방향을 바꾼 이유와 결정 기록은 [`docs/superpowers/specs/`](docs/superpowers/specs/)에, 구현 계획은 [`docs/superpowers/plans/`](docs/superpowers/plans/)에 있다.

## 라이선스

[GNU Affero General Public License v3.0](LICENSE)
