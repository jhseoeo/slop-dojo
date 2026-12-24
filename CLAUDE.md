# CLAUDE.md

Slop Dojo(저장소 이름 proLangEdu, 패키지 `@prolang/*`). 사용자에게 하는 답과 보고는 한국어로 한다.

## 확인 명령 (저장소 루트에서)

- 단위 테스트 전부: `pnpm test`
- 웹 테스트 파일 하나: `pnpm --filter @prolang/web exec vitest run test/auth.test.ts`
- 타입체크: `pnpm --filter @prolang/web content && pnpm --filter @prolang/web exec tsc --noEmit` (스크립트 없음. `src/generated/` 번들이 있어야 통과한다)
- 린트: 설정이 없다. 타입체크와 테스트로 본다.
- e2e: `pnpm --filter @prolang/web e2e`, 파일 하나는 `pnpm --filter @prolang/web e2e e2e/auth.spec.ts`
  - 돌 때마다 `next build`를 새로 한다. 내용은 `test/fixtures/content`, DB는 메모리라 `content/go`와 다르다.
  - `toolchain/go/dist/`가 있어야 뜬다. 새 워크트리에는 없으니 `pnpm toolchain:build`를 하거나 다른 체크아웃의 `toolchain/go/dist/`를 복사한다.
  - 복습처럼 하루 뒤에 열리는 화면은 `e2e/today-review.spec.ts`의 `passDays`로 연다. 서버에 붙인 `e2e/time-server.ts`가 그 사용자의 기록을 며칠 앞으로 옮긴다. 앱 코드와 배포에는 없다.
  - `webkit-lessons`가 건너뛰어지면 이 Mac의 WebKit이 빈 화면도 10초쯤에 닫는 상태다(Safari도 같다). macOS 오디오 서비스가 느려진 탓이라 Mac을 다시 켜면 낫는다. 우리 화면이 멈춘다고 보기 전에 이것부터 본다.
- TypeScript 실행기: `pnpm --filter @prolang/ts-runner test`
- Python 실행기: `pnpm --filter @prolang/py-runner test` (컴퓨터의 Python은 쓰지 않는다)
- 파이프라인: `cd pipeline && GOTOOLCHAIN=go1.27.4 go test ./...`
  - TypeScript 문제 검증은 `packages/ts-runner`를 Node 24로 부른다. 사이트에 나가는 문제는 `content/typescript`, 확인용 문제는 `apps/web/test/fixtures/content/typescript`에 있다.
  - Python도 같다(`packages/py-runner`, 사이트에 나가는 문제는 `content/python`, 확인용 문제는 `fixtures/content/python`).

## dev 서버

`pnpm web:dev`는 predev에서 실행기 산출물을 복사하다 `toolchain/go/dist/`가 없으면 멈춘다. 툴체인 빌드 없이 화면만 볼 때:

```sh
PROLANG_INCLUDE_CANDIDATES=1 pnpm --filter @prolang/web content   # predev와 같은 번들 (candidate 문제 포함)
pnpm --filter @prolang/web exec next dev                           # http://localhost:3000
```

이렇게 띄우면 쓰기 문제의 Go 실행만 안 된다. DB는 `apps/web/.data/pglite`이고 설정 없이 돈다.

TypeScript 실행기 파일은 `pnpm --filter @prolang/web artifacts:ts`로, Python은 `artifacts:py`로 만든다. 채점 지시문은 `src/grading/language.ts`에 언어별 낱말이 있고, 언어를 넣은 글은 `test/grading-language.test.ts`가 해시로 지킨다.

새 리뷰나 조건 쓰기를 쓰면 어긋난 곳마다 반쪽 고침을 둘 이상 `test/fixtures/grading-cases*.json`에 `"half": true`로 넣는다(`test/half-fixes.test.ts`가 본다). 기대값은 그대로 고친 코드로 숨은 테스트를 돌려 정하고, Haiku가 맞음을 주면 왜 모자란지 `gradingNote`에 적는다. `gradingNote`는 채점기에만 가고 화면에는 나오지 않는다. 해설(`explanation`)은 배우는 사람이 읽는 글이라, 고쳐지지 않는 방법은 배울 것이 있는 하나 정도만 둔다.

## 로그인 뒤 화면 보기

앱은 로그인 필수다(`apps/web/src/proxy.ts`). 로그인 없이 열리는 화면은 `/login`뿐이다.
dev 서버를 띄운 뒤 개발용 계정(`dev@prolang.local`) 로그인 상태를 저장한다:

```sh
cd apps/web
PROLANG_E2E_BASE_URL=http://localhost:3000 pnpm e2e --project=setup   # → playwright/.auth/dev.json (git 제외)
```

Playwright에서는 `browser.newContext({ storageState: 'playwright/.auth/dev.json' })`로 쓴다.
세션이 끝났거나 `.data/pglite`를 지웠으면 같은 명령을 다시 돌린다.

## UI 규칙

- 화면을 만들거나 바꿀 때는 `DESIGN.md`를 따른다.
- 완료라고 보고하기 전에 impeccable 검사를 돌리고 결과를 보고에 적는다.
  - 소스: `npx impeccable detect apps/web/src` (정규식만 돌아 덜 잡는다. 화면 검사가 본 검사다)
  - 로그인 화면: `npx impeccable detect http://localhost:3000/login`
  - 로그인 뒤 화면: URL 검사는 쿠키를 못 받는다. 저장한 로그인 상태로 브라우저를 띄우고 DevTools 포트로 검사한다.
    `cd apps/web && node scripts/authed-browser.ts http://localhost:3000/learn/go` 를 띄워 둔 채로
    `npx impeccable detect --cdp 9333 --target /learn/go`
  - `docs/impeccable-baseline.json`은 2026-12-14 기준이라 12-19 디자인 개편 전 결과다.
- 한국어 문구(화면, 랜딩, README)는 필요하면 `/korean-polish:slop-check`로 AI 티를 확인한다. 오너가 가장 자주 되풀이한 요구가 "슬롭 티 내지 말라"다.
- 학습자에게 보이는 문구는 `apps/web/messages/ko.json`·`en.json`에만 둔다.
- 영어 화면은 영어 콘텐츠가 생길 때까지 닫혀 있다. 되돌리려면 `apps/web/src/i18n/locale.ts`의 `OPEN_LOCALES`에 `'en'`을 더하고, 닫힌 상태를 지키는 `test/locale.test.ts`와 `e2e/layout.spec.ts`의 기대를 바꾼다. 닫혀 있어도 문구는 `ko.json`과 `en.json`에 함께 넣는다.
- Go 용어는 원어로 쓴다(map, slice, nil, zero value, struct, capacity). 음차는 굳은 말만(포인터, 메서드, 인터페이스, 고루틴, 채널). 맵·슬라이스·영값·구조체·용량 같은 한글 표기는 쓰지 않는다. 표는 `DESIGN.md` "용어 표기", 검사는 `apps/web/test/terms.test.ts`. TypeScript 용어도 같다(undefined, object, Promise, spread, union). Python도 같다(None, list, dict, generator, coroutine).

## 헷갈리기 쉬운 것

- Next.js 16이라 학습 데이터와 API가 다르다. `apps/web/AGENTS.md`대로 `node_modules/next/dist/docs/`를 먼저 읽는다.
- 코드의 `pitfall`(파일·타입·필드·`data-pitfall`)은 지금 기획의 "밑구조·관례"를 가리키는 옛 이름이다. 바꾸는 일은 `TODO.md`에 남아 있다.
- 랜딩·소개 문구는 핵심 메시지로 시작한다: 쓰기보다 읽기, 새 언어를 100% 배울 필요 없음, 밑구조를 알면 AI 코드의 어긋난 곳을 짚고 고칠 지시를 한 줄로 내린다.
- 예시와 문제에 컴파일러·`go vet`·테스트가 잡는 버그(무시한 에러, nil map 등)를 쓰지 않는다. 오너가 "함정 찾기" 방향을 2026-12-15에 버렸다.
- 다음 할 일을 제안할 때는 끝까지 돌아가는 기능을 먼저 두고, 비용·운영 대책은 요청이 있을 때까지 미룬다.
