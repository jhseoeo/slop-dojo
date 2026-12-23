# @prolang/web

학습 화면 웹 앱 (Next.js 16 App Router). 설계 문서는 `docs/superpowers/specs/2026-11-30-read-first-go-learning-design.md`.
언어 고르기 → 단원 목록 → 회차(설명 카드 → 실습 → 평가), 로그인·진도 저장, AI 채점, 숙련도·도감, 한국어/영어, 데스크톱 전용.
리뷰·조건 쓰기는 `docs/superpowers/specs/2026-12-15-structure-and-instruction-design.md`를 따른다.

## 실행

```sh
pnpm toolchain:build   # 저장소 루트에서 한 번: 브라우저 Go 실행기 산출물 (toolchain/go/dist/)
pnpm web:dev           # http://localhost:3000
```

`dev`는 시작 전에 콘텐츠 번들을 만들고(`content`) 실행기 산출물을 `public/artifacts/`로 복사한다(`artifacts`).
`build`는 콘텐츠 번들을 만들고 마이그레이션을 적용한다. 운영에서는 실행기 산출물을 외부 저장소에 두고 `NEXT_PUBLIC_GO_ARTIFACTS_URL`로 가리킨다 (`TODO.md`의 배포).

| 환경변수 | 기본값 | 뜻 |
| --- | --- | --- |
| `PROLANG_CONTENT_DIR` | `../../content` (`apps/web` 기준) | 언어 폴더(`go/` 등)들의 부모 폴더. 언어 폴더를 바로 가리키면 빌드 실패 |
| `PROLANG_INCLUDE_CANDIDATES` | `dev`에서는 `1`, 그 밖에는 없음 | `1`이면 `candidate` 문제도 싣는다. 없으면 `approved`만 |
| `NEXT_PUBLIC_GO_ARTIFACTS_URL` | `/artifacts/go1.27.4/` | 실행기 산출물 주소 (빌드 때 정해진다) |
| `PROLANG_E2E` | 없음 | `1`이면 `/runner-check` 스모크 페이지를 연다 (e2e 전용) |

## 로그인과 DB

- 개발(`pnpm dev`)은 설정 없이 돈다. DB는 PGlite(프로세스 안 Postgres, `.data/pglite`)이고, 로그인 화면의 "개발용 계정으로 로그인"으로 들어간다. 이메일 로그인은 `NODE_ENV=development`나 `PROLANG_E2E=1`일 때만 켜진다.
- 진짜 GitHub 로그인을 쓰려면 GitHub OAuth 앱을 만들고(콜백 `http://localhost:3000/api/auth/callback/github`) `.env.local`에 `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`을 넣는다. 키 목록은 `.env.example`.
- 운영은 `DATABASE_URL`(Postgres)과 `BETTER_AUTH_SECRET`이 필수다. `pnpm build`의 prebuild가 `pnpm db:migrate`로 마이그레이션을 적용한다(`DATABASE_URL`이 없으면 건너뜀).
- 스키마를 바꾸면 `pnpm db:generate`로 `drizzle/`에 마이그레이션을 만들어 커밋한다. 인증 테이블(`src/db/auth-schema.ts`)은 Better Auth CLI가 만든 것이다.

## 테스트

```sh
pnpm --filter @prolang/web test   # Vitest: 콘텐츠 번들, 화면 언어, 하이라이트, 리뷰 채점
pnpm --filter @prolang/web e2e    # Playwright(Chromium): next build && next start, test/fixtures/content 사용
```

e2e는 `PROLANG_CONTENT_DIR=test/fixtures/content`로 그 안의 `go/`(승인된 문제 5개 + 영어 번역, 일부러 넣은 candidate 2개)로 빌드한다.
실행기를 쓰는 테스트는 컨텍스트마다 산출물(~73MB)을 새로 받는다.

## 구조와 규칙

- **언어** (`src/languages.ts`): 언어 목록 한 곳. 큰 그림은 여러 언어, 첫 출시는 Go만 연다(`open`). 나머지(`soon`)는 고르는 화면에만 보인다.
  주소는 `src/paths.ts`로 만든다.

  | 주소 | 화면 |
  | --- | --- |
  | `/` | 언어 고르기 + 언어와 상관없이 마지막 회차 "이어서 하기" |
  | `/learn/[lang]` | 그 언어의 단원 목록 |
  | `/learn/[lang]/[unitId]/[roundId]` | 회차 |
  | `/dex/[lang]` | 그 언어의 도감. `/dex`는 마지막으로 공부한 언어(없으면 Go)로 보낸다 |
  | `/learn/[unitId]/[roundId]` | 언어가 없던 옛 주소. `next.config.ts`가 `/learn/go/...`로 308 (첫 칸이 언어 id면 건드리지 않는다) |

  모르는 언어·준비 중인 언어는 404 (`src/language-param.ts`). 진도·시도·숙련도·복습 DB 행은 언어마다 따로다(`language` 열). 하루 채점 한도는 언어와 상관없다.
- **콘텐츠 번들** (`src/content/build.ts`, `scripts/build-content.ts`): `content/<언어>/`를 zod로 엄격하게 읽어
  언어마다 `src/generated/content-<언어>.json`(git 제외) 하나로 만든다. 언어 목록은 `src/languages.ts`이고, 열린 언어의 폴더가 없으면 빌드 실패다. 모르는 필드, `null` 배열, `type`과 맞지 않는 spec은 빌드 실패다.
  - 싣는 코드 디렉터리는 `example/`, `code/`, `starter/`, `tests/`뿐이다. `solution/`, `wrong/`, `hidden/`, `fixed/`는 싣지 않는다.
  - 리뷰 문제는 요청, "무엇을 하나" 객관식, `code/`(AI가 짠 코드), `tests/`(학습자가 돌려 보는 보이는 테스트)를 보여 준다.
    조건 쓰기(`brief`)는 요청만 보여 준다. 형식은 `content/SCHEMA.md`.
  - 승인되지 않은 문제가 빠지면 커리큘럼에서도 그 자리가 빠지고, 카드가 빠진 회차와 회차가 없는 단원은 목록에서 사라진다.
- **서버 전용**: 번들은 `src/content/server.ts`(`server-only`, `getContent(lang)`)로만 읽는다. 페이지가 문제를 `ProblemView`(`src/content/views.ts`)로
  바꿔 클라이언트에 넘긴다. 리뷰 정답 키(`review.issues`)는 넘기지 않고, 제출하면 서버 액션 `gradeReview`가 판정과 함께 처음 돌려준다.
- **리뷰 채점** (`src/review/`): 줄 위치로 겨냥한 issue를 정하고(`grade.ts`), AI에게 보낼 지시를 issue의 해설·지시 요점과 함께
  AI가 판정한다(`service.ts`). AI 채점을 못 쓰면(키 없음, 실패, 하루 한도) 줄 위치로만 채점하고 맞힌 줄은 `partial`이다.
  조건 쓰기(`src/brief/`)는 AI가 조건마다 판정하고, 못 쓰면 채점하지 않고 정답 키와 해설만 보여 준다.
  입력(문제 id, 파일, 줄, 지시 1~200자, 표시 1~10개, 중복 없음)이 어긋나면 `E_BAD_INPUT`.
- **실행기**: `src/runner/RunnerProvider.tsx`가 탭마다 그 언어의 실행기 하나를 들고 있다 (`src/runner/factory.ts`, 지금은 `GoRunner`뿐. `/learn/[lang]` 레이아웃). 쓰기 문제가 있는 회차를 열면
  바로 받기 시작한다. 실행 제한은 실행기 기본값(5초, 출력 64 KiB).
- **숙련도·복습** (`src/mastery/`): 시도마다 개념·함정별로 센다(`rules.ts`). 숫자(마스터 3번, 최소 간격 20시간, 복습 간격, 푼 문제를 쉬게 하는 날,
  덧붙일 복습 문제 수)는 `MASTERY` 한 곳에 있다. 회차를 새로 열 때(`?step` 없음) `schedule.ts`가 복습 문제를 골라 `round_extras`에
  저장하고, 이어서 할 때는 저장한 것을 쓴다. 도감은 `/dex/[lang]`, 콤보는 `src/learn/combo.tsx`(탭 안 `sessionStorage`).
- **화면 언어**: URL이 아니라 쿠키 `prolang-locale` → `Accept-Language` → `en` (next-intl, i18n 라우팅 없음).
  학습자용 문구는 `messages/ko.json`·`en.json`에만 두고 두 파일의 키는 같아야 한다 (테스트가 확인한다).
  콘텐츠 텍스트는 화면 언어 값이 없으면 한국어 원문을 보여 준다.
- **데스크톱 전용**: 창 너비 1024px 미만이면 안내만 보인다 (CSS만으로).
