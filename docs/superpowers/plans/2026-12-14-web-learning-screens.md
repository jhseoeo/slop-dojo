# 웹 앱 1: 학습 화면 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Next.js 앱(`apps/web`)에서 학습자가 단원 목록을 보고 회차를 열어 설명 카드 → 실습(퀴즈·쓰기) → 평가(리뷰)를 한국어/영어로 끝까지 풀 수 있게 한다. 쓰기 문제는 브라우저 Go 실행기로 채점하고, 리뷰 문제는 서버에서 줄 위치로 채점한다.

**Architecture:** 콘텐츠(`content/go/`)는 빌드 전에 스크립트가 zod로 엄격하게 읽어 JSON 번들 하나(`src/generated/content-go.json`)로 만들고, 서버 코드만 이 번들을 import한다. 페이지(서버 컴포넌트)가 문제를 화면용 데이터(`ProblemView`, Markdown·하이라이트 포함, 리뷰 정답 키 제외)로 바꿔 클라이언트 컴포넌트에 넘긴다. `GoRunner` 하나를 `RunnerProvider`(클라이언트 컨텍스트)가 들고 있고, 리뷰 채점은 서버 액션이 한다. 화면 언어는 URL이 아니라 쿠키로 정한다(next-intl, i18n 라우팅 없음).

**Tech Stack:** Next.js 16.5.1 (App Router, Turbopack), React 19.3.1, TypeScript 6.0.3, next-intl 4.17.2, Tailwind CSS 4.3.5, zod 4.6.7, shiki 4.6.1, CodeMirror 6 (`@uiw/react-codemirror` 4.25.14 + `@codemirror/lang-go` 6.0.1), react-markdown 10.1.0 + remark-gfm 4.0.1, Vitest 5.1.2, Playwright 1.66.0, `@prolang/go-runner`(workspace).

**Spec:** `docs/superpowers/specs/2026-11-30-read-first-go-learning-design.md` — 작업 순서 3번(학습 화면)을 구현한다: 3.3(학습 사이클), 3.4(문제 유형), 3.6(진행 순서 중 "정해진 순서"와 "자유 이동"), 3.7(리뷰 답하기 규칙 중 화면 부분), 4.3(실행기 요구사항), 7(시스템 구조), 7.5(다국어). 콘텐츠 형식은 `content/SCHEMA.md`, 실행기 API는 `packages/go-runner/README.md`가 기준이다.

**이 계획에 없는 것 (다음 계획):**
- 웹 앱 2 (작업 순서 4): GitHub 로그인, Postgres 진도 저장, 리뷰 AI 채점(`claude-haiku-5-5`, 3.7의 partial·중립 처리), 하루 채점 한도. 이 계획의 줄 위치 채점은 AI 채점이 실패하거나 한도를 넘었을 때의 대체 채점으로 남는다.
- 웹 앱 3 (작업 순서 5): 숙달·간격 반복 스케줄러(`prereqs`), 도감, 콤보와 손맛, "먼저 배우면 좋은 것" 안내.
- 배포와 실행기 파일 호스팅 (작업 순서 7).

## Global Constraints

- 위치: `apps/web`, 패키지 이름 `@prolang/web`. `pnpm-workspace.yaml`에 `apps/*`를 더한다. Node 24, pnpm 10.
- 의존성 버전은 Tech Stack에 적은 그대로 고정한다(캐럿 없이). TypeScript는 이 앱만 6.0.3이다 — `next build`의 타입 검사가 TS JS API를 쓰기 때문이다(`packages/go-runner`는 7을 그대로 둔다).
- 데스크톱 전용: 창 너비 1024px 미만이면 앱 대신 "데스크톱에서 이용해 주세요" 안내만 보인다 (설계 4.3).
- 로그인·DB·진도 저장 없음. 새로고침하면 회차 진행 상태는 처음부터다.
- 웹 앱은 `status == "approved"` 문제만 쓴다. 단, `PROLANG_INCLUDE_CANDIDATES=1`이면 `candidate`도 넣는다(개발용; 지금 `content/go`의 문제는 모두 candidate다). 콘텐츠 폴더는 `PROLANG_CONTENT_DIR`(기본 저장소의 `content/go`)로 바꿀 수 있다.
- 번들에 넣는 코드 디렉터리는 `example/`, `code/`, `starter/`, `tests/`뿐이다. `solution/`, `wrong/`, `fixed/`, `detect/`는 넣지 않는다 (SCHEMA.md 유형별 파일 배치).
- 리뷰 정답 키(`review.issues`의 줄·함정·해설)는 학습자가 답을 제출하기 전에는 클라이언트로 보내지 않는다. 채점 결과와 함께 처음 보낸다.
- 모든 사용자용 텍스트는 `{ ko, en }`이다. 화면 언어 값이 없으면 `ko`로 보여 준다(candidate는 영어가 없을 수 있다).
- 학습자용 문구는 `apps/web/messages/ko.json`·`en.json`에만 둔다. 컴포넌트에 화면 문구를 쓰지 않는다(`runner-check` 개발 페이지만 예외). 두 파일의 키 집합은 같아야 한다. 한국어 문구는 콘텐츠와 같은 평서체(`~다`), 버튼은 짧은 명사·동사.
- 화면 언어: 쿠키 `prolang-locale`(`ko`|`en`, 1년) → `Accept-Language`에서 처음 맞는 것(`ko-KR`도 `ko`) → `en`.
- 실행기: 탭마다 `GoRunner` 하나. `artifactsBaseUrl`은 `process.env.NEXT_PUBLIC_GO_ARTIFACTS_URL ?? '/artifacts/go1.27.4/'`. 실행 시간 제한은 실행기 기본값(5000ms), 출력 상한도 기본값(64 KiB).
- 로컬 개발·e2e에서는 `toolchain/go/dist/go1.27.4/`를 `apps/web/public/artifacts/go1.27.4/`로 복사해 서빙한다(git에 넣지 않음). `pnpm toolchain:build`가 먼저 돼 있어야 한다. 배포 때 어디서 서빙할지는 작업 순서 7에서 정한다.
- 코드와 퀴즈 보기는 `white-space: pre`로 그린다 (SCHEMA.md QuizSpec).
- 커밋 메시지 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. 실행기 파일을 못 받음(네트워크 끊김, 서버 503) — 쓰기 문제에 "받지 못했다 + 다시 시도"가 뜨고, 다시 시도하면 회복한다. → Task 5 `prepare failure shows retry and recovers`
2. 학습자 코드가 무한루프나 끝없는 출력 — 5초 뒤 멈췄다고 알려 주고, 같은 화면에서 다시 실행된다. → Task 5 `infinite loop times out and can rerun`
3. 리뷰 채점 서버 액션에 조작된 입력(없는 문제 id, 리뷰가 아닌 문제, 파일 밖 줄, 빈 이유·긴 이유, 표시 11개, 같은 줄 두 번) — 거절하고 정답 키를 내주지 않는다. → Task 6 `rejects forged input`
4. `next start`가 `std.tar.gz`에 `Content-Encoding`을 붙여 실행기가 `E_HASH_MISMATCH`로 죽음 — 프로덕션 서버에서 실제로 실행되는지 본다. → Task 1 `std.tar.gz is served without content-encoding`
5. 커리큘럼이 아직 승인되지 않은 문제를 가리킴 — 프로덕션 번들에서 그 자리만 빠지고, 카드가 빠진 회차는 목록에 나오지 않아 404 링크가 없다. → Task 2 `drops non-approved problems and rounds without a card`

---

## File Structure

```
pnpm-workspace.yaml                  + apps/*
package.json                         + "web:dev", "test"는 pnpm -r test
.gitignore                           + apps/web/src/generated/, apps/web/public/artifacts/, apps/web/.next/, apps/web/test-results/
apps/web/
  package.json  next.config.ts  tsconfig.json  postcss.config.mjs  vitest.config.ts  playwright.config.ts
  scripts/build-content.ts           콘텐츠 → src/generated/content-go.json (predev, prebuild)
  scripts/copy-artifacts.sh          toolchain/go/dist/go1.27.4 → public/artifacts/go1.27.4
  messages/ko.json  messages/en.json
  src/app/
    layout.tsx  globals.css          루트 레이아웃: 헤더, 데스크톱 전용 안내
    page.tsx                         단원 목록
    learn/layout.tsx                 RunnerProvider
    learn/[unitId]/[roundId]/page.tsx  회차 화면
    runner-check/page.tsx            실행기 스모크용 (PROLANG_E2E=1일 때만, 아니면 404)
  src/content/                       콘텐츠 번들 (서버)
    schema.ts  build.ts  server.ts  nav.ts  text.ts  views.ts
  src/i18n/  locale.ts  request.ts  actions.ts
  src/runner/  RunnerProvider.tsx  PrepareStatus.tsx  errors.ts
  src/code/  highlight.ts  CodeView.tsx
  src/markdown/Markdown.tsx
  src/learn/  RoundSession.tsx  CardStep.tsx  QuizStep.tsx  WriteStep.tsx  ReviewStep.tsx
  src/review/  grade.ts  actions.ts
  src/components/  Header.tsx  LocaleSwitcher.tsx
  test/                              Vitest (Node 환경, UI는 e2e가 맡는다)
    fixtures/content/go/             e2e와 단위 테스트가 같이 쓰는 콘텐츠
  e2e/                               Playwright (Chromium, `next build && next start`)
```

## 공용 타입 — 모든 Task가 이 이름을 쓴다

```ts
// src/i18n/locale.ts
export const LOCALES = ['ko', 'en'] as const
export type Locale = (typeof LOCALES)[number]

// src/content/schema.ts — zod 스키마에서 z.infer로 만든다. 필드는 SCHEMA.md와 1:1.
type Text = { ko: string; en?: string }
type Concept, Pitfall, Issue, Curriculum, Unit, Round, Problem   // Problem은 type으로 구별되는 union (card|quiz|write|review spec이 정확히 하나)

// src/content/build.ts
type CodeDir = 'example' | 'code' | 'starter' | 'tests'
type BundledProblem = Problem & { files: Partial<Record<CodeDir, SourceFile[]>> }   // SourceFile은 @prolang/go-runner
type ContentBundle = { concepts: Concept[]; pitfalls: Pitfall[]; curriculum: Curriculum; problems: Record<string, BundledProblem> }

// src/code/highlight.ts
type Token = { content: string; style?: Record<string, string> }   // shiki 듀얼 테마 CSS 변수
type HighlightedLine = { tokens: Token[] }
type CodeFileView = { name: string; lines: HighlightedLine[] }

// src/content/views.ts — 클라이언트로 넘기는 화면용 데이터. 텍스트는 이미 화면 언어로 고른 문자열(Markdown 원문).
type ProblemView =
  | { id: string; type: 'card'; prompt: string; example: CodeFileView[]; expectedOutput: string }
  | { id: string; type: 'quiz'; prompt: string; code: CodeFileView[]; choices: string[]; answer: number; explanation: string }
  | { id: string; type: 'write'; prompt: string; mode: 'blank' | 'function'; starter: SourceFile[]; tests: SourceFile[]; explanation: string }
  | { id: string; type: 'review'; prompt: string; code: CodeFileView[]; issueCount: number }

// src/review/grade.ts
type ReviewMark = { file: string; line: number; reason: string }
type Verdict = 'correct' | 'partial' | 'wrong' | 'neutral'   // 이 계획의 줄 채점은 correct·wrong·neutral만 낸다. partial은 웹 앱 2
type ReviewGradeResult = {
  marks: { verdict: Verdict; issue?: number; feedback?: string }[]   // marks[i]는 입력 marks[i]의 판정. issue는 맞힌 issue 인덱스
  issues: { file: string; lines: [number, number]; pitfallId: string; pitfallName: string; explanation: string }[]
}
```

---

### Task 1: 앱 뼈대 + 실행기 스모크

가장 큰 위험(Next.js 번들러가 실행기의 워커를 묶을 수 있는가, `next start`가 산출물을 그대로 보내는가)을 먼저 확인한다.

**Files:**
- Modify: `pnpm-workspace.yaml`, `package.json`, `.gitignore`
- Create: `apps/web/{package.json,next.config.ts,tsconfig.json,postcss.config.mjs,playwright.config.ts}`, `apps/web/scripts/copy-artifacts.sh`, `apps/web/src/app/{layout.tsx,globals.css,page.tsx}`, `apps/web/src/app/runner-check/page.tsx`, `apps/web/src/runner/RunnerProvider.tsx`
- Test: `apps/web/e2e/smoke.spec.ts`

**Interfaces:**
- Produces: `RunnerProvider`(`'use client'`, children만 받음), `useRunner(): { runner: LanguageRunner; prepareState: PrepareState; prepare(): void }`, `type PrepareState = { status: 'idle' } | { status: 'loading'; loadedBytes: number; totalBytes: number } | { status: 'ready' } | { status: 'error'; code: string }`. `prepare()`는 여러 번 불러도 되고, `error` 상태에서 부르면 다시 시도한다. `GoRunner`는 처음 `useRunner()`를 쓸 때 만들고 Provider가 unmount되면 `dispose()`한다.
- Produces: `apps/web` 스크립트 `dev`, `build`, `start`, `test`(vitest run), `e2e`(playwright test), `artifacts`(copy-artifacts.sh).

- [ ] **Step 1: 워크스페이스와 Next.js 앱을 만든다**

`create-next-app`을 쓰지 말고 파일을 직접 만든다(버전 고정). `next.config.ts`: `transpilePackages: ['@prolang/go-runner']`. `tsconfig.json`: Next 기본값 + `strict`, `noUncheckedIndexedAccess`, `allowImportingTsExtensions`(Task 2의 스크립트가 Node로 `.ts`를 바로 import한다), 경로 별칭 `@/* → src/*`. Tailwind 4는 `globals.css`의 `@import "tailwindcss";` + `@tailwindcss/postcss`. `layout.tsx`·`page.tsx`는 빈 껍데기(`<main/>`)로 시작한다. 루트 `package.json`: `"web:dev": "pnpm --filter @prolang/web dev"`, `"test": "pnpm -r test"`.

`copy-artifacts.sh`: `toolchain/go/dist/go1.27.4/manifest.json`이 없으면 `pnpm toolchain:build`를 안내하고 1로 끝난다. 있으면 `public/artifacts/go1.27.4/`로 `rsync -a --delete`(심볼릭 링크 대신 복사 — 정적 서빙이 링크를 따라가는지에 기대지 않는다). `predev`가 이 스크립트를 부른다.

- [ ] **Step 2: `RunnerProvider`와 `runner-check` 페이지를 만든다**

`runner-check/page.tsx`(서버 컴포넌트)는 `process.env.PROLANG_E2E !== '1'`이면 `notFound()`. 아니면 클라이언트 컴포넌트를 `RunnerProvider`로 감싸 그린다. 이 컴포넌트는 버튼 `#run`(hello world를 `runner.run`), `#test`(README의 `Add` 예제를 `runner.test`)과 결과 JSON을 담는 `<pre data-testid="result">`, `prepareState.status`를 담는 `data-testid="prepare"`만 있다. 화면 문구 규칙의 예외다(개발용).

- [ ] **Step 3: e2e 스모크를 쓴다**

`playwright.config.ts`: Chromium만, 포트 3100, `timeout: 180_000`, `webServer.command`: `bash scripts/copy-artifacts.sh && PROLANG_E2E=1 PROLANG_CONTENT_DIR=test/fixtures/content/go pnpm build && pnpm start -p 3100`(콘텐츠 변수는 Task 2부터 쓰인다), `timeout: 300_000`, `reuseExistingServer: false`.

```ts
test('runs hello world on next start', async ({ page }) => {
  await page.goto('/runner-check'); await page.click('#run')
  await expect(page.getByTestId('result')).toContainText('"stdout": "hi\\n"')
})
test('test() grades with hidden tests', ...)            // #test → "allPassed": true
test('std.tar.gz is served without content-encoding', async ({ request }) => {
  const r = await request.get('/artifacts/go1.27.4/std.tar.gz', { headers: { 'accept-encoding': 'gzip, br' } })
  expect(r.ok()).toBe(true); expect(r.headers()['content-encoding']).toBeUndefined()
})
```

- [ ] **Step 4: 돌려서 통과를 확인한다**

Run: `pnpm install && pnpm --filter @prolang/web e2e`
Expected: 3 passed.
막히면: 워커 번들링이 Turbopack에서 실패하면 `dev`/`build` 스크립트에 `--webpack`을 붙이고 이유를 `next.config.ts` 주석에 남긴다. `content-encoding`이 붙으면 `next.config.ts`에 `compress: false`. 어느 쪽이든 `packages/go-runner/README.md`의 "앱에 붙일 때"에 확인 결과(어떤 번들러로 되는지)를 한 줄 적는다.

- [ ] **Step 5: 커밋**

```bash
git add pnpm-workspace.yaml package.json pnpm-lock.yaml .gitignore apps/web packages/go-runner/README.md
git commit -m "feat(web): Next.js app skeleton with go-runner smoke test"
```

---

### Task 2: 콘텐츠 번들

**Files:**
- Create: `apps/web/src/content/{schema.ts,build.ts,server.ts,nav.ts,text.ts}`, `apps/web/scripts/build-content.ts`, `apps/web/vitest.config.ts`
- Create: `apps/web/test/fixtures/content/go/**` (아래)
- Test: `apps/web/test/content.test.ts`

**Interfaces:**
- Produces: `buildContentBundle(dir: string, opts: { includeCandidates: boolean }): Promise<ContentBundle>` — JSON 파싱 실패·스키마 위반이면 파일 경로를 메시지에 담아 throw.
- Produces (`server.ts`, `import 'server-only'`): `getContent(): ContentBundle`, `getProblem(id: string): BundledProblem | undefined`, `findRound(unitId: string, roundId: string): { unit: Unit; round: Round } | undefined`.
- Produces (`nav.ts`, 순수 함수): `nextRound(c: Curriculum, unitId: string, roundId: string): { unitId: string; roundId: string } | null` — 같은 단원의 다음 회차, 없으면 다음 단원의 첫 회차, 없으면 `null`.
- Produces (`text.ts`): `pickText(t: Text, locale: Locale): string` — `t[locale] ?? t.ko`. (`Locale` 타입은 이 Task에서 `src/i18n/locale.ts`에 `LOCALES`와 함께 만든다. 나머지 i18n은 Task 3.)

- [ ] **Step 1: 테스트 콘텐츠를 만든다**

`test/fixtures/content/go/`에 지금 `content/go`의 `concepts.json`, `pitfalls.json`, 문제 4개(`card.maps.001`, `quiz.maps.001`, `write.maps.001`, `review.nil-map-write.001`, `solution/`·`wrong/`·`fixed/`·`detect/` 포함)를 복사하고, 4개를 `approved`로 바꾸고 모든 텍스트에 `en`을 채운다(자연스러운 영어면 된다. 테스트가 기대는 값은 함정 `nil-map-write`의 `name.en` = `"Writing to a nil map"` 하나뿐이다). 여기에 두 가지를 더한다:
- `quiz.maps.002`: `candidate`, `ko`만, `code/main.go`는 `fmt.Println(len(map[string]int{"a": 1}))`, 보기 `["0", "1"]`, 정답 1.
- 커리큘럼: 회차 `maps`의 `practice` 끝에 `quiz.maps.002`를 넣고, 두 번째 회차 `maps-draft`(`card`: `card.maps.002`, `candidate`, `ko`만, `example/`은 `fmt.Println("draft")`, `expectedOutput` `"draft\n"`)를 더한다. 단원 제목에도 `en`을 채운다.

- [ ] **Step 2: 실패하는 테스트를 쓴다**

```ts
const DIR = 'test/fixtures/content/go'
test('loads approved problems with only shipped code dirs', async () => {
  const b = await buildContentBundle(DIR, { includeCandidates: false })
  const w = b.problems['write.maps.001']!
  expect(Object.keys(w.files).sort()).toEqual(['starter', 'tests'])
  expect(w.files.starter![0]!.name).toBe('main.go')
  expect(Object.keys(b.problems['review.nil-map-write.001']!.files)).toEqual(['code'])
})
test('drops non-approved problems and rounds without a card', async () => {
  const b = await buildContentBundle(DIR, { includeCandidates: false })
  expect(b.problems['quiz.maps.002']).toBeUndefined()
  expect(b.curriculum.units[0]!.rounds.map(r => r.id)).toEqual(['maps'])
  expect(b.curriculum.units[0]!.rounds[0]!.practice).toEqual(['quiz.maps.001', 'write.maps.001'])
})
test('includeCandidates keeps candidates', ...)          // rounds ['maps','maps-draft'], quiz.maps.002 있음
test('unit with no remaining rounds is dropped', ...)    // 임시 폴더에 카드가 candidate뿐인 단원 → units 빈 배열
test('rejects unknown fields with the file path', ...)   // 임시 폴더 복사본 problem.json에 "extra":1 → rejects.toThrow(/problem\.json/)
test('rejects a spec that does not match type', ...)     // type "quiz"인데 card spec → throw
test('pickText falls back to ko', () => { expect(pickText({ ko: '맵' }, 'en')).toBe('맵') })
test('nextRound walks rounds then units', ...)           // 손으로 만든 커리큘럼 {u1: r1, r2}, {u2: r3}: r1→r2, r2→u2/r3, r3→null, 없는 id→null
```

- [ ] **Step 3: 실패를 확인한다**

Run: `pnpm --filter @prolang/web test`
Expected: FAIL (모듈 없음)

- [ ] **Step 4: 구현한다**

`schema.ts`: 모든 객체를 `z.strictObject`로(SCHEMA.md "모르는 필드가 있으면 로드 실패"). `Problem`은 `type` 판별 union이고 각 가지에 그 유형의 spec 키만 있다. `concepts`/`pitfalls`/`prereqs`는 `null`이 아닌 배열. `build.ts`는 `problems/` 아래 디렉터리마다 `problem.json`과 유형별 코드 디렉터리(card→`example`, quiz→`code`, write→`starter`·`tests`, review→`code`)의 `.go` 파일을 이름순으로 읽는다. 걸러 내기: 문제는 `approved`이거나 `includeCandidates`일 때 남는다. 회차는 카드가 남을 때만 남고 `practice`/`assessment`는 남은 문제만. 회차가 없는 단원은 뺀다. 커리큘럼에 없는 문제도 번들에 남긴다(웹 앱 3의 복습 풀). `src/content/*.ts`끼리의 상대 import는 `.ts` 확장자를 붙인다(스크립트가 Node 타입 제거로 바로 돈다).

`scripts/build-content.ts`: `PROLANG_CONTENT_DIR`(기본 `../../content/go`, `apps/web` 기준), `PROLANG_INCLUDE_CANDIDATES === '1'`을 읽어 `src/generated/content-go.json`에 쓴다. `package.json`: `"content": "node scripts/build-content.ts"`, `predev`는 `content` + `artifacts`, `prebuild`는 `content`. `predev`에서는 `PROLANG_INCLUDE_CANDIDATES` 기본을 `1`로 둔다(`dev` 스크립트에서 `PROLANG_INCLUDE_CANDIDATES=${PROLANG_INCLUDE_CANDIDATES-1}`).

- [ ] **Step 5: 통과를 확인한다**

Run: `pnpm --filter @prolang/web test && PROLANG_INCLUDE_CANDIDATES=1 pnpm --filter @prolang/web content && jq '.problems | keys' apps/web/src/generated/content-go.json`
Expected: 테스트 PASS, 실제 `content/go`의 문제 4개 id 출력 (지금은 모두 candidate라 변수 없이 돌리면 `[]`이 정상이다).

- [ ] **Step 6: 커밋**

```bash
git add apps/web
git commit -m "feat(web): build-time content bundle with approved-only filtering"
```

---

### Task 3: 다국어와 공통 레이아웃

**Files:**
- Create: `apps/web/src/i18n/{request.ts,actions.ts}`, `apps/web/messages/{ko,en}.json`, `apps/web/src/components/{Header.tsx,LocaleSwitcher.tsx}`
- Modify: `apps/web/src/i18n/locale.ts`, `apps/web/next.config.ts`(next-intl 플러그인), `apps/web/src/app/{layout.tsx,globals.css}`
- Test: `apps/web/test/locale.test.ts`, `apps/web/e2e/layout.spec.ts`

**Interfaces:**
- Consumes: `LOCALES`, `Locale` (Task 2).
- Produces: `resolveLocale(cookie: string | undefined, acceptLanguage: string | null): Locale`, `LOCALE_COOKIE = 'prolang-locale'`, 서버 액션 `setLocale(locale: Locale): Promise<void>`(값이 `LOCALES`에 없으면 무시). 서버 컴포넌트는 `getTranslations`/`getLocale`, 클라이언트는 `useTranslations`/`useLocale`(next-intl)을 쓴다.
- Produces: 메시지 이름공간 `common`(appName, next, prev, …), `desktopOnly`. 뒤 Task가 `home`, `round`, `card`, `quiz`, `write`, `runner`, `review`를 더한다.

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```ts
test.each([
  ['en', 'ko-KR,ko;q=0.9', 'en'],          // 쿠키가 이긴다
  [undefined, 'ko-KR,ko;q=0.9,en;q=0.8', 'ko'],
  [undefined, 'fr-FR,en;q=0.5,ko;q=0.9', 'ko'],   // q 순서
  [undefined, 'fr', 'en'], [undefined, null, 'en'], ['xx', null, 'en'],
])('resolveLocale(%s, %s) = %s', (c, a, want) => expect(resolveLocale(c, a)).toBe(want))
test('ko and en messages have the same keys', ...)   // 두 JSON을 평탄화한 키 목록이 같다
```

e2e (`layout.spec.ts`):
```ts
test('English browser gets English UI and can switch to Korean', ...)  // locale: 'en-US' 컨텍스트 → 헤더 앱 이름 영어, 스위처로 한국어 → 새로고침해도 한국어
test('narrow window shows the desktop-only notice', ...)               // viewport 390x844 → desktopOnly 문구 보임, <main> 안 보임
```

- [ ] **Step 2: 실패를 확인한다** — Run: `pnpm --filter @prolang/web test` / Expected: FAIL

- [ ] **Step 3: 구현한다**

next-intl은 i18n 라우팅 없이 쓴다: `request.ts`의 `getRequestConfig`가 `cookies()`·`headers()`로 `resolveLocale`을 불러 locale과 `messages/<locale>.json`을 돌려준다. `layout.tsx`: `<html lang={locale}>`, `NextIntlClientProvider`, `Header`(앱 이름 → `/` 링크, `LocaleSwitcher`), 데스크톱 전용 안내는 CSS만으로(1024px 미만에서 안내 보이고 `<main>` 숨김). `LocaleSwitcher`는 `setLocale` 후 `router.refresh()`. 색은 `prefers-color-scheme`를 따른다.

- [ ] **Step 4: 통과를 확인한다** — Run: `pnpm --filter @prolang/web test && pnpm --filter @prolang/web e2e` / Expected: 모두 PASS

- [ ] **Step 5: 커밋** — `git commit -m "feat(web): cookie-based ko/en UI and desktop-only layout"`

---

### Task 4: 코드 표시, 단원 목록, 회차 진행, 설명 카드

**Files:**
- Create: `apps/web/src/code/{highlight.ts,CodeView.tsx}`, `apps/web/src/markdown/Markdown.tsx`, `apps/web/src/content/views.ts`, `apps/web/src/learn/{RoundSession.tsx,CardStep.tsx}`, `apps/web/src/app/learn/layout.tsx`, `apps/web/src/app/learn/[unitId]/[roundId]/page.tsx`
- Modify: `apps/web/src/app/page.tsx`, `apps/web/messages/{ko,en}.json`
- Test: `apps/web/test/views.test.ts`, `apps/web/e2e/learn.spec.ts`

**Interfaces:**
- Consumes: `getContent`, `getProblem`, `findRound`, `nextRound`, `pickText` (Task 2), `RunnerProvider`, `useRunner` (Task 1).
- Produces: `highlightGo(code: string): Promise<HighlightedLine[]>` — 줄 수는 소스 줄 수와 같다(끝 줄바꿈 뒤에 빈 줄을 만들지 않는다).
- Produces: `toProblemView(p: BundledProblem, locale: Locale): Promise<ProblemView>`.
- Produces: `<CodeView file={CodeFileView} lineState?={(line: number) => 'none' | 'selected' | 'correct' | 'wrong' | 'neutral' | 'answer'} onLineClick?={(line: number) => void} />` — 줄 번호 표시, `white-space: pre`, `onLineClick`이 있으면 줄마다 버튼 역할(`role="button"`, `aria-pressed`, `data-line={n}`).
- Produces: `<Markdown source={string} />` — react-markdown + remark-gfm, 서버·클라이언트 양쪽에서 쓸 수 있다(`'use client'` 없음, 훅 없음). 원시 HTML은 렌더하지 않는다(react-markdown 기본).
- Produces: `<RoundSession steps={{ id: string; type: ProblemView['type']; node: ReactNode }[]} next={string | null} />` — 클라이언트. 모든 단계를 마운트해 두고 현재 것만 보인다(뒤로 가도 쓰기 문제 편집 내용이 남는다). 이전/다음 버튼과 `3 / 5` 표시. 마지막 단계 뒤 완료 화면: `next`가 있으면 다음 회차 링크, 없으면 단원 목록 링크. 단계 중 `write`가 있으면 마운트할 때 `prepare()`를 부른다(설계 4.3: 읽는 동안 받는다).

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```ts
const b = await buildContentBundle('test/fixtures/content/go', { includeCandidates: false })
test('highlightGo keeps source line numbers', async () => {
  const src = b.problems['review.nil-map-write.001']!.files.code![0]!.content
  const lines = await highlightGo(src)
  expect(lines).toHaveLength(src.split('\n').length - 1)          // 파일이 \n으로 끝난다
  expect(lines[17]!.tokens.map(t => t.content).join('')).toContain('counts[e.User][e.Action]++')  // 18번째 줄
})
test('review view hides the answer key', async () => {
  const v = await toProblemView(b.problems['review.nil-map-write.001']!, 'ko')
  expect(v).toMatchObject({ type: 'review', issueCount: 1 })
  const json = JSON.stringify(v)
  expect(json).not.toContain('issues'); expect(json).not.toContain('actions, ok := counts[e.User]')  // 해설 속 코드
})
test('view text follows locale', ...)     // card view의 prompt가 'en'이면 영어 원문, 'ko'면 한국어
```

e2e (`learn.spec.ts`, 한국어 컨텍스트):
```ts
test('home lists rounds in order and opens a round', ...)  // 단원 "기초", 회차 이름은 개념 이름("맵") → 클릭 → /learn/basics/maps, "1 / 4"
test('card shows example code and its output', ...)        // 카드 프롬프트 문단, 예제 코드, expectedOutput 블록 "pear: true"
test('stepper walks to the end and back', ...)             // 다음 ×4 → 완료 화면, 단원 목록 링크(다음 회차 없음); 이전으로 돌아가면 3 / 4
test('unknown round is 404', ...)                          // /learn/basics/nope → 404
```

- [ ] **Step 2: 실패를 확인한다** — Run: `pnpm --filter @prolang/web test` / Expected: FAIL

- [ ] **Step 3: 구현한다**

`highlight.ts`는 서버 전용: shiki `createHighlighterCore`(go 언어, `github-light`·`github-dark` 테마, JS 정규식 엔진) 싱글턴, `codeToTokens(..., { themes: { light, dark } })`의 `htmlStyle`을 `Token.style`로. `views.ts`는 텍스트를 `pickText`로 고르고 코드 파일마다 `highlightGo`를 부른다. 리뷰는 `issues.length`만 넘긴다.

단원 목록(`app/page.tsx`): 단원 제목, 회차마다 번호와 이름(회차 `concepts`의 개념 이름을 `, `로 이음), 링크 `/learn/<unit>/<round>`. 모든 회차는 순서와 상관없이 열 수 있다(설계 3.6 자유 이동). 회차 페이지: Next 16에서 `params`는 Promise다. `findRound`가 없으면 `notFound()`. 단계는 `card` → `practice` → `assessment` 순서. 이 Task에서는 `card`만 `CardStep`(프롬프트 Markdown, 예제 `CodeView`, 출력 블록)으로 그리고, 나머지 유형은 문제 id만 보이는 임시 자리표시를 둔다(Task 5·6이 바꾼다). `app/learn/layout.tsx`가 `RunnerProvider`로 감싼다.

- [ ] **Step 4: 통과를 확인한다** — Run: `pnpm --filter @prolang/web test && pnpm --filter @prolang/web e2e` / Expected: 모두 PASS

- [ ] **Step 5: 커밋** — `git commit -m "feat(web): unit list, round stepper, highlighted code and card step"`

---

### Task 5: 출력 예측 퀴즈와 쓰기 문제

**Files:**
- Create: `apps/web/src/learn/{QuizStep.tsx,WriteStep.tsx}`, `apps/web/src/runner/{PrepareStatus.tsx,errors.ts}`
- Modify: 회차 페이지(퀴즈·쓰기 자리표시 교체), `apps/web/messages/{ko,en}.json`
- Test: `apps/web/test/runner-errors.test.ts`, `apps/web/e2e/quiz.spec.ts`, `apps/web/e2e/write.spec.ts`

**Interfaces:**
- Consumes: `useRunner` (Task 1), `CodeView`, `Markdown`, `ProblemView` (Task 4).
- Produces: `runnerErrorKind(e: unknown): 'download' | 'buildTimeout' | 'outOfMemory' | 'internal'` — `RunnerError.code` 기준: `E_FETCH`·`E_HASH_MISMATCH`·`E_MISSING_FILE`·`E_PREPARE_FAILED` → `download`, `E_BUILD_TIMEOUT` → `buildTimeout`, `E_TOOLCHAIN_TRAP` → `outOfMemory`, 나머지와 코드 없는 값 → `internal`. 화면은 `runner.errors.<kind>` 문구와 함께 코드를 작게 보여 준다.
- Produces: `<PrepareStatus />` — `prepareState`를 보여 준다: `loading`이면 받은 비율, `error`면 문구 + "다시 시도"(`prepare()`), `ready`·`idle`이면 아무것도 없음.

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```ts
test.each([['E_FETCH', 'download'], ['E_HASH_MISMATCH', 'download'], ['E_BUILD_TIMEOUT', 'buildTimeout'],
  ['E_TOOLCHAIN_TRAP', 'outOfMemory'], ['E_EXEC_FAILED', 'internal']])('%s → %s', (code, kind) =>
  expect(runnerErrorKind(Object.assign(new Error(code), { code }))).toBe(kind))
test('non-runner error is internal', () => expect(runnerErrorKind(new TypeError('x'))).toBe('internal'))
```

e2e:
```ts
// quiz.spec.ts — 보기는 white-space: pre, 한 번 고르면 잠긴다
test('wrong choice is marked and explanation shown', ...)   // "2 0 false 0 false" → 오답 표시 + 정답 보기 표시 + 해설 문단
test('right choice is marked correct', ...)                // "3 0 true 0 false" → 정답 표시
// write.spec.ts — 솔루션은 fixture의 solution/main.go를 fs로 읽어 편집기에 넣는다
test('starter fails the hidden tests', ...)                // 채점 → TestGroupByLen 등 3개 실패 표시
test('solution passes and reveals the explanation', ...)   // 편집기 내용 교체 → 채점 → 3개 통과, 해설 보임
test('run shows program output', ...)                      // 실행 → 표준 출력 패널에 "map[]" 
test('compile error shows file:line', ...)                 // `return nil` → `return 1` → "main.go:" 진단
test('infinite loop times out and can rerun', ...)         // main에 `for {}` → 실행 → 시간 초과 문구(5초) → 고치고 다시 실행 → 출력
test('prepare failure shows retry and recovers', async ({ page }) => {
  await page.route('**/std.tar.gz', r => r.abort())
  // 쓰기 문제 단계로 이동 → PrepareStatus에 download 문구
  await page.unroute('**/std.tar.gz')
  // 다시 시도 → 채점 버튼으로 채점 결과까지 나온다
})
test('reset restores the starter', ...)                    // 편집 → 처음 코드로 → starter와 같음
```

- [ ] **Step 2: 실패를 확인한다** — Run: `pnpm --filter @prolang/web test` / Expected: FAIL

- [ ] **Step 3: 구현한다**

`QuizStep`: 프롬프트, 코드, 보기 버튼(`white-space: pre`). 고르면 잠그고 정답·오답을 표시하고 해설을 연다. 한 번만 고른다.

`WriteStep`: 파일이 여럿이면 탭. 편집기는 `@uiw/react-codemirror` + `go()`, `basicSetup`의 `closeBrackets`·`autocompletion`은 끈다(학습자 입력과 e2e 입력이 바뀌지 않게). 버튼: 실행(`runner.run(files)`), 채점(`runner.test(files, tests)`), 중지(`runner.cancel()`), 처음 코드로, 해설 보기. 실행 중에는 실행·채점을 막는다. 결과 패널:
- `compile-error`: `diagnostics`를 `파일:줄:열 메시지`로, `code === 'unavailable-package'`면 `write.unavailablePackage`(패키지 이름 포함). 비어 있으면 `raw`.
- `executed`/`tested`: 표준 출력, 표준 오류(있을 때), `timedOut`이면 `write.timedOut`, `truncated`면 `write.truncated`, 0이 아닌 종료 코드.
- `tested`: 테스트마다 통과·실패·건너뜀, 실패한 테스트의 `output`. `allPassed`면 해설을 연다.
- `cancelled`: 아무것도 바꾸지 않는다. reject: `runnerErrorKind` 문구 + 코드.
언마운트 때 진행 중이면 `cancel()`. 쓰기 단계 위에 `PrepareStatus`.

- [ ] **Step 4: 통과를 확인한다** — Run: `pnpm --filter @prolang/web test && pnpm --filter @prolang/web e2e` / Expected: 모두 PASS

- [ ] **Step 5: 커밋** — `git commit -m "feat(web): output-prediction quiz and browser-graded write step"`

---

### Task 6: 리뷰 문제와 줄 위치 채점, 문서

**Files:**
- Create: `apps/web/src/review/{grade.ts,actions.ts}`, `apps/web/src/learn/ReviewStep.tsx`, `apps/web/README.md`
- Modify: 회차 페이지(리뷰 자리표시 교체), `apps/web/messages/{ko,en}.json`, `TODO.md`
- Test: `apps/web/test/review-grade.test.ts`, `apps/web/e2e/review.spec.ts`

**Interfaces:**
- Consumes: `ContentBundle`, `getContent` (Task 2), `pickText`, `CodeView`, `Markdown`.
- Produces: `gradeByLines(issues: Issue[], marks: ReviewMark[]): ReviewGradeResult['marks']` — 표시가 issue의 `file`이 같고 `lines[0] ≤ line ≤ lines[1]`이면 그 issue를 맞힌 것. issue마다 처음 맞힌 표시만 `correct`, 같은 issue를 또 맞힌 표시는 `neutral`(이미 잡은 문제), 어느 issue에도 안 맞으면 `wrong`. (웹 앱 2의 AI 채점이 범위 밖 표시를 다시 판정한다.)
- Produces: `MAX_MARKS = 10`, `MAX_REASON = 200`, `gradeReviewInput(content: ContentBundle, input: unknown, locale: Locale): ReviewGradeResult` — 입력 검증 실패면 `Error('E_BAD_INPUT')`를 throw하고 정답 키를 담지 않는다. 검증: `{ problemId: string, marks: ReviewMark[] }`, 문제가 있고 `review`, 표시 1..`MAX_MARKS`개, `file`이 `code/`에 있음, `line`이 1..그 파일 줄 수인 정수, 같은 `(file, line)` 중복 없음, `reason`은 앞뒤 공백을 뗀 뒤 1..`MAX_REASON`자.
- Produces: 서버 액션 `gradeReview(input: unknown): Promise<ReviewGradeResult>` (`'use server'`) = `gradeReviewInput(getContent(), input, await getLocale())`.

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```ts
const b = await buildContentBundle('test/fixtures/content/go', { includeCandidates: false })
const ID = 'review.nil-map-write.001'
const m = (line: number, reason = 'nil inner map') => ({ file: 'main.go', line, reason })
test('mark inside the issue range is correct and reveals the key', () => {
  const r = gradeReviewInput(b, { problemId: ID, marks: [m(18), m(16)] }, 'en')
  expect(r.marks).toEqual([{ verdict: 'correct', issue: 0 }, { verdict: 'wrong' }])
  expect(r.issues).toEqual([expect.objectContaining({ file: 'main.go', lines: [18, 18], pitfallId: 'nil-map-write' })])
  expect(r.issues[0]!.pitfallName).toBe('Writing to a nil map')
})
test('second mark on the same issue is neutral', ...)     // gradeByLines([{lines:[10,12]...}], [10, 11]) → correct, neutral
test.each([
  ['unknown problem', { problemId: 'review.nope.001', marks: [m(18)] }],
  ['not a review', { problemId: 'quiz.maps.001', marks: [m(1)] }],
  ['no marks', { problemId: ID, marks: [] }],
  ['11 marks', { problemId: ID, marks: Array.from({ length: 11 }, (_, i) => m(i + 1)) }],
  ['line past end', { problemId: ID, marks: [m(999)] }],
  ['line 0', { problemId: ID, marks: [m(0)] }],
  ['unknown file', { problemId: ID, marks: [{ ...m(18), file: 'x.go' }] }],
  ['blank reason', { problemId: ID, marks: [m(18, '   ')] }],
  ['long reason', { problemId: ID, marks: [m(18, 'x'.repeat(201))] }],
  ['duplicate line', { problemId: ID, marks: [m(18), m(18)] }],
  ['not an object', 'hello'],
])('rejects forged input: %s', (_, input) => expect(() => gradeReviewInput(b, input, 'ko')).toThrow('E_BAD_INPUT'))
```

e2e (`review.spec.ts`):
```ts
test('shows issue count and grades a correct mark', ...)  // "문제가 1개" 문구 → 18번 줄 클릭 → 이유 입력 → 제출 → 18번 줄 correct 표시, 해설 보임, 함정 이름 보임
test('wrong mark is marked and answer lines are revealed', ...)  // 5번 줄만 표시 → 제출 → 5번 wrong, 18번 answer 표시
test('submit needs a reason for every mark', ...)         // 줄 두 개 표시, 이유 하나 비움 → 제출 버튼 비활성
test('clicking a marked line removes the mark', ...)
test('answer key is not in the page before submit', ...)  // 제출 전 page.content()에 해설 속 "actions, ok := counts[e.User]" 없음 (카드 본문에도 있는 make(...)로 검사하지 않는다)
```

- [ ] **Step 2: 실패를 확인한다** — Run: `pnpm --filter @prolang/web test` / Expected: FAIL

- [ ] **Step 3: 구현한다**

`ReviewStep`: 프롬프트, "이 코드에는 문제가 N개 있다"(`review.issueCount`, 복수형은 ICU), 파일별 `CodeView`(`onLineClick`으로 표시 토글, 표시는 최대 `MAX_MARKS`). 코드 아래에 표시 목록: `파일:줄` + 한 줄 이유 입력(`maxLength={MAX_REASON}`) + 지우기. 모든 이유가 차야 제출. 제출하면 `gradeReview`를 부르고 잠근다: 표시 줄은 판정 색, 맞히지 못한 issue 줄은 `answer`, 아래에 issue마다 함정 이름·위치·해설 Markdown. 서버 액션이 throw하면 `review.error` 문구와 다시 제출.

`apps/web/README.md`: 실행 방법(`pnpm toolchain:build` → `pnpm web:dev`), 환경변수 3개(`PROLANG_CONTENT_DIR`, `PROLANG_INCLUDE_CANDIDATES`, `NEXT_PUBLIC_GO_ARTIFACTS_URL`), 테스트(`test`, `e2e`), 번들에 넣는 디렉터리와 정답 키를 숨기는 규칙. `TODO.md`: 3~5 목록에서 이 계획으로 끝난 줄(뼈대, approved 읽기, go-runner 연동, 학습 화면)을 체크하고, 남은 것을 "웹 앱 2"(로그인·진도·AI 채점)와 "웹 앱 3"(스케줄러·도감·콤보)로 나눠 적는다.

- [ ] **Step 4: 전체를 확인한다**

Run: `pnpm --filter @prolang/web test && pnpm --filter @prolang/web e2e && pnpm --filter @prolang/web build`
Expected: 모두 PASS, 빌드 성공 (타입 오류 없음)

- [ ] **Step 5: 커밋** — `git commit -m "feat(web): review step with server-side line grading; docs"`
