# 밑구조·지시 리뷰 — 동작하는 첫 조각 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 새 설계의 리뷰 단계가 처음부터 끝까지 돌아가게 만든다. 밑구조 카드 → 새 형식 리뷰(요청, 무엇을 하나, 보이는 테스트 실행, 줄 짚기 + AI에게 보낼 지시) → 조건 쓰기 → 도감(밑구조/관례 두 칸)까지 이어지게 한다. 손으로 쓴 예제 콘텐츠가 실제 Go 툴체인 검증을 통과해야 한다.

**Architecture:** 콘텐츠 형식은 Go(`pipeline/internal/content`)와 TS(`apps/web/src/content`)에 같은 모양으로 둔다. 검증은 "보이는 테스트 통과, 숨은 테스트 실패, 고친 코드는 둘 다 통과"로 바꾼다. 웹은 기존 리뷰 화면·채점·숙련도를 확장한다. 조건 쓰기(`brief`)는 같은 패턴(서버 액션 → 서비스 → 채점기 → `recordAndLearn`)으로 새로 만든다.

**Tech Stack:** Go 1.27 (pipeline), Next.js 16 / React 19 / zod / Drizzle(PGlite), Vitest, Playwright, `@prolang/go-runner`.

**Spec:** `docs/superpowers/specs/2026-12-15-structure-and-instruction-design.md` (기존 `2026-11-30-read-first-go-learning-design.md`의 일부를 대체).

## 이 조각에서 하지 않는 것 (다음 계획)
- AI 생성 프롬프트(`pipeline/internal/generate`)를 새 형식으로 바꾸기. 이번에는 `prolang generate --type review`가 "새 형식으로 아직 옮기지 않았다"는 오류를 내게만 한다.
- 운영 대책(전체 예산 상한, 프롬프트 캐싱, 사용량 기록), 평가 세트 실제 실행.
- 내부 이름 `pitfall` → `structure` 일괄 변경. 이번에는 내부 식별자(`pitfalls.json`, `pitfall` 필드, `SkillKind 'pitfall'`, `data-pitfall`)를 그대로 두고, 화면 문구만 "밑구조/관례"로 바꾼다. 설계 문서 9장이 이 결정을 빌더에게 맡겼다.
- 지적 하나에 목록 항목 여러 개 붙이기. 이번에는 지적·조건마다 `pitfall` id 하나만 둔다.

## Global Constraints
- 목록 항목: `{ id, kind: "structure" | "idiom", name, summary, concepts, difficulty 1..3 }`. `detection` 필드는 없앤다(Go·TS 스키마, 데이터, CheckRefs, SCHEMA.md 모두).
- 리뷰 디렉터리: `code/`(배포), `tests/`(배포, 보이는 테스트), `hidden/`(배포 안 함), `fixed/`(배포 안 함). `detect/`는 없앤다.
- 리뷰 spec 형식(아래 Task 1)은 Go와 TS가 같은 JSON을 읽는다.
- 학습자에게 숨은 테스트 내용, `issues`, `instruction`, `fixed/`, 브리프 `conditions`는 절대 보내지 않는다. `summary`의 정답·해설은 보내도 된다(지금 퀴즈와 같다).
- 지시·조건 줄 길이 한도는 지금의 `MAX_REASON`을 그대로 쓴다. 조건 쓰기는 최대 5줄.
- 학습자 글은 채점 지시로 취급하지 않는다(지금 `GRADER_SYSTEM` 규칙 유지).
- 기존 e2e의 `data-*` 훅과 `main.go:18` 라벨 방식은 유지한다. 리뷰 줄 표시는 "무엇을 하나"를 고른 뒤에 열리므로 `e2e/review-helpers.ts`의 `mark()`가 필요하면 먼저 고르게 한다.
- 화면 문구는 한국어 평서체(`~다`, `~하자`), 영어는 Sentence case (DESIGN.md Voice).

## Review Focus
1. 숨은 테스트 이름을 지적에 잘못 적음(없는 이름, 통과하는 테스트) → 검증이 `E_SCHEMA`/`E_NOT_DETECTED`로 막아야 한다. (Task 2 테스트)
2. AI 채점을 못 쓸 때 리뷰가 위치만 맞아도 `correct`로 숙련도에 세지는 것 → `partial`이어야 한다. (Task 5 `fallback marks are partial`)
3. "무엇을 하나"를 고르기 전에 줄을 누름 → 표시되지 않고, 고른 뒤에는 된다. 새로고침 뒤에도 같은 규칙이다. (Task 4 e2e)
4. 조건 쓰기에 빈 줄·공백 줄만 냄 / 6줄 이상 → 서버가 거절하고 화면이 안내한다. (Task 6 테스트)
5. 리뷰 화면 HTML에 숨은 테스트·지시 요점·조건 키가 섞임 → 없어야 한다. (Task 3 `views never leak`, Task 4·6 e2e `page.content()` 검사)

---

### Task 1: 콘텐츠 형식 (Go) — 목록 종류, 리뷰 확장, `brief`

**Files:**
- Modify: `pipeline/internal/content/model.go`, `refs.go`, `texts.go`, `load.go`/`save.go`(필요한 만큼)
- Modify: `content/SCHEMA.md`
- Modify: `pipeline/testdata/catalog-*`, `pipeline/internal/content/*_test.go`, `pipeline/internal/translate/translate_test.go`

**Interfaces — Produces (JSON 형식, Task 2·3·8이 씀):**
```jsonc
// pitfalls.json 원소
{ "id": "slice-window", "kind": "structure", "name": {...}, "summary": {...}, "concepts": ["slices"], "difficulty": 2 }
// review problem.json
"review": {
  "request": Text,
  "summary": { "choices": [Text, Text, Text], "answer": 0, "explanation": Text },   // choices 3..4
  "issues": [{
    "kind": "mismatch" | "practice",
    "pitfall": "slice-window", "file": "main.go", "lines": [12, 12],
    "explanation": Text,
    "instruction": Text,             // 좋은 지시가 담아야 할 요점 (채점 기준)
    "hiddenTests": ["TestKeepsOriginal"]   // mismatch는 1개 이상, practice는 없음
  }]
}
// brief problem.json (type "brief", id "brief.<topic>.NNN")
"brief": { "request": Text, "conditions": [{ "pitfall": "slice-window", "text": Text, "explanation": Text }] }  // 1..5
```
- Go 타입: `Pitfall{…, Kind string}`(`Detection` 삭제), `ReviewSpec{Request Text; Summary SummarySpec; Issues []Issue}`, `SummarySpec{Choices []Text; Answer int; Explanation Text}`, `Issue{Kind, Pitfall, File, Lines, Explanation, Instruction Text, HiddenTests []string}`, `BriefSpec{Request Text; Conditions []Condition}`, `Condition{Pitfall string; Text, Explanation Text}`. `Problem.Brief *BriefSpec`.

- [ ] **Step 1: 실패하는 테스트** (`content/load_test.go`, `refs_test.go` 또는 기존 파일에 추가)
  - `TestPitfallKindRequired`: `kind`가 없거나 `structure|idiom` 밖이면 `E_SCHEMA`(`Where` = `pitfall.<id>`).
  - `TestReviewNeedsMismatch`: issue가 모두 practice면 `E_SCHEMA`.
  - `TestIssueHiddenTestsByKind`: mismatch에 `hiddenTests` 없음 → `E_SCHEMA`; practice에 있음 → `E_SCHEMA`.
  - `TestSummaryShape`: choices 2개 또는 5개, answer 범위 밖 → `E_SCHEMA`.
  - `TestBriefShape`: conditions 0개·6개 → `E_SCHEMA`; 모르는 pitfall → `E_REF`; `Problem.Pitfalls` ≠ 조건 pitfall 집합 → `E_SCHEMA`.
  - `TestBriefOnlyInAssessment`: 커리큘럼 practice 자리에 brief → `E_REF`(자리에 맞지 않는 유형).
  - `TestProblemTextsIncludeNewFields`: `ProblemTexts`가 `review.request`, `review.summary.choices[i]`, `review.summary.explanation`, `review.issues[i].instruction`, `brief.request`, `brief.conditions[i].text`, `brief.conditions[i].explanation`을 돌려준다.
- [ ] **Step 2:** `cd pipeline && go test ./internal/content/...` → FAIL
- [ ] **Step 3: 구현**: 타입·로드·CheckRefs·texts. `detection` 검사 삭제. `sameSet` 규칙을 brief에도 적용. `catalog-*` testdata와 기존 테스트의 `detection`을 `kind`로 바꾼다.
- [ ] **Step 4:** `go test ./...` (pipeline 전체) — validate/generate 테스트가 깨지면 Task 2에서 고칠 것만 남기고, content·translate 테스트는 통과.
- [ ] **Step 5:** `content/SCHEMA.md`의 Pitfall·ReviewSpec·디렉터리·교차 참조 절을 새 형식으로 고친다. commit `feat(pipeline): structure/idiom list, extended review spec, brief type`

### Task 2: 검증 (Go) — 숨은 테스트로 리뷰 확인, brief 검증

**Files:**
- Modify: `pipeline/internal/validate/review.go`, `validate.go`; Create: `pipeline/internal/validate/brief.go`
- Modify: `pipeline/internal/generate/generate.go` (review·brief 생성 요청은 오류), `pipeline/cmd/prolang/*.go`(Env의 detection 사용 제거)
- Modify/Create: `pipeline/testdata/problems-review/*`(새 형식으로 다시), `pipeline/testdata/problems-brief/ok/`, `validate/review_test.go`, `validate/brief_test.go`, `generate/generate_test.go`, `cmd/prolang/cli_test.go`

**Interfaces:**
- Consumes: Task 1 타입.
- Produces: `validateReview(ctx, env, p) ([]Finding, bool)`은 항상 `needsHuman=true`(summary 검토). `validateBrief(ctx, env, p) ([]Finding, bool)`도 `true`. 오류 코드: 기존 `E_SCHEMA`, `E_NOT_DETECTED`, `E_FIXED_NOT_CLEAN`, `E_TIMEOUT` + 새 `E_VISIBLE_FAILS`(code가 tests/에서 실패), `E_UNMAPPED_FAILURE`(어느 지적에도 안 적힌 숨은 테스트가 실패).

규칙(순서대로, 앞에서 걸리면 멈춤):
1. `code/`·`fixed/`는 `_test.go` 없음, `tests/`·`hidden/`은 `_test.go`만, 파일 이름은 네 디렉터리 사이에서 겹치지 않음.
2. 지적의 `hiddenTests` 이름마다 `hidden/`에 `func <이름>(t *testing.T)`가 있음 → 없으면 `E_SCHEMA`.
3. `code/` 빌드. `code+tests` `go test -count=1 .` 통과 → 아니면 `E_VISIBLE_FAILS`.
4. `code+hidden` `go test -count=1 -json .` 실행, 실패한 테스트 이름 집합 F를 얻는다(`Action:"fail"`이고 `Test`가 있는 이벤트). mismatch 지적마다 `hiddenTests ∩ F ≠ ∅` → 아니면 `E_NOT_DETECTED`. F에서 모든 지적의 `hiddenTests` 합집합을 뺀 것이 비어 있지 않으면 `E_UNMAPPED_FAILURE`. 패닉으로 이름 없이 끝나면(F가 비고 exit≠0) 패닉 직전에 돌던 테스트를 `-json`의 마지막 `run` 이벤트로 잡는다.
5. `fixed/`: vet·staticcheck 조용함, `fixed+tests+hidden` `go test -race -count=1 .` 통과 → 아니면 `E_FIXED_NOT_CLEAN`.
- brief: `code/`가 있으면 빌드만 확인. 그 밖에는 CheckRefs가 다 했다.

- [ ] **Step 1: 실패하는 테스트**: testdata를 새 형식으로 만든다 — `problems-review/ok`(nil 맵 예: 보이는 테스트는 빈 입력, 숨은 테스트는 이벤트 있는 입력), `visible-fails`, `hidden-passes`(심은 문제가 숨은 테스트에 안 걸림), `unknown-hidden-name`, `unmapped-failure`, `fixed-dirty`. `review_test.go`를 이 경우들로 갈아 끼운다(기존 vet/race/static 경우는 삭제). `brief_test.go`: `problems-brief/ok`는 통과, needsHuman true.
  - `TestGenerateReviewNotYetMigrated`: `generate --type review` → 오류 메시지에 `not yet migrated`.
- [ ] **Step 2:** `go test ./internal/validate/... ./internal/generate/... ./cmd/...` → FAIL
- [ ] **Step 3: 구현**: 위 규칙. `detectVet`·`detectPitfalls`·`readDetect`·`vetPos` 삭제. `go test -json` 파싱은 `encoding/json` 줄 단위 디코딩.
- [ ] **Step 4:** `cd pipeline && go test ./...` → PASS
- [ ] **Step 5:** commit `feat(pipeline): validate reviews with visible and hidden tests`

### Task 3: 웹 콘텐츠 형식과 뷰, e2e 픽스처

**Files:**
- Modify: `apps/web/src/content/schema.ts`, `build.ts`, `views.ts`
- Modify: `apps/web/test/fixtures/content/go/pitfalls.json`, `curriculum.json`, `problems/review.nil-map-write.001/*`(새 형식), Create: `problems/brief.nil-map-write.001/problem.json`, `problems/card.zero-value.001/`(필요하면)
- Modify: `apps/web/test/content.test.ts`, `views.test.ts`, `fixtures/grading-eval.json`(필드 이름만)

**Interfaces — Produces:**
- `SHIPPED_DIRS.review = ['code', 'tests']`, `SHIPPED_DIRS.brief = ['code']`.
- `ProblemView` review: `{ id, type: 'review', prompt, request: string, summary: { choices: string[]; answer: number; explanation: string }, code: CodeFileView[], tests: SourceFile[], counts: { mismatch: number; practice: number } }` (`issueCount` 삭제).
- `ProblemView` brief: `{ id, type: 'brief', prompt, request: string, code: CodeFileView[], conditionCount: number, maxLines: 5 }`.
- 픽스처 목록: `zero-value`(structure, nil 맵 리뷰가 씀), `slice-window`(structure), `slices-pkg`(idiom). nil 맵 리뷰의 `code/main.go`는 지금 파일과 한 글자도 같게 둔다(18번 줄 그대로). issue: mismatch, pitfall `zero-value`, lines `[18,18]`, hiddenTests 하나. 무엇을 하나 보기 3개, 정답 0. `tests/`에 빈 이벤트 테스트. brief 하나(조건 2개: `zero-value`, `slice-window`)를 maps 회차 assessment 끝에 추가한다 → 회차가 5단계가 된다.

- [ ] **Step 1: 실패하는 테스트**
  - `content.test.ts`: 픽스처가 새 스키마로 읽힌다. 목록 항목 `kind`, brief 문제가 있다.
  - `views.test.ts` `views never leak`: review 뷰의 JSON에 `issues`, `instruction`, `hiddenTests`, 숨은 테스트 파일 이름이 없고, `counts`가 `{mismatch:1, practice:0}`. brief 뷰 JSON에 `conditions`가 없고 `conditionCount`가 2.
- [ ] **Step 2:** `pnpm --filter @prolang/web test` → FAIL
- [ ] **Step 3: 구현**: zod 스키마(Task 1 JSON 그대로), 번들, 뷰. 회차 단계 수가 바뀌므로 e2e의 `4 / 4`·`?step=4`를 쓰는 곳은 Task 4에서 함께 고친다.
- [ ] **Step 4:** vitest PASS
- [ ] **Step 5:** commit `feat(web): extended review and brief content views`

### Task 4: 리뷰 화면 — 요청, 무엇을 하나, 보이는 테스트, 지시 칸

**Files:**
- Modify: `apps/web/src/learn/ReviewStep.tsx`, `apps/web/src/learn/RoundSession.tsx`(필요 시), `apps/web/messages/{ko,en}.json`
- Modify: `apps/web/e2e/review-helpers.ts`, 리뷰 관련 e2e(`review`, `review-ai`, `review-rail`, `combo`, `dex`, `guidelines`, `progress`, `design`의 단계 번호)
- Create: `apps/web/e2e/review-request.spec.ts`

**Interfaces:**
- Consumes: Task 3 review 뷰. `useRunner().runner.test(files, testFiles)` → `TestOutcome` (`packages/go-runner/src/types.ts`), `prepare()`.
- 화면 훅: 요청 `[data-request]`, 무엇을 하나 `[data-summary]`(보기 버튼마다 `data-result` = 지금 퀴즈와 같은 값), 테스트 실행 버튼(이름 `보이는 테스트 실행` / `Run visible tests`), 결과 `[data-test-result]`(항목마다, 지금 쓰기 문제 결과 컴포넌트를 다시 써도 됨), 오른쪽 칸 입력 라벨은 지금처럼 `main.go:18`, placeholder는 지시 예시.
- 메시지(ko): `review.counts.mismatch` "요청과 어긋난 곳 {n}개", `review.counts.practice` "고칠 만한 곳 {n}개"(0이면 안 보임), `review.summary.question` "이 코드는 무엇을 하나?", `review.summary.locked` "먼저 무엇을 하는 코드인지 고르자", `review.runTests` "보이는 테스트 실행", `review.instructionPlaceholder` "예: 원본은 건드리지 말고 새 슬라이스를 만들어 담아줘", `review.request` "요청". en은 같은 뜻으로.

- [ ] **Step 1: 실패하는 테스트** `review-request.spec.ts`
  - `shows the request and counts`: 요청 글과 "요청과 어긋난 곳 1개"가 보이고 "고칠 만한 곳"은 없다.
  - `lines are locked until the summary is answered`: 18줄을 눌러도 `data-state="none"`, 안내 문구가 보인다. 보기를 고르면 `data-result`가 붙고, 그 뒤 18줄을 누르면 `selected`.
  - `summary answer feeds the combo`: 정답을 고르면 콤보 1(보이지 않음), 이어서 리뷰를 맞히면 `콤보 ×2`.
  - `visible tests pass`: 테스트 실행 → 모든 `[data-test-result]`가 통과(이 테스트는 실행기를 내려받으므로 시간이 걸린다).
  - `answer key is not in the page`: `page.content()`에 숨은 테스트 함수 이름과 지시 요점 문구가 없다.
  - 기존 리뷰 e2e는 `mark()`가 무엇을 하나를 먼저 고르게 바꾼 뒤 그대로 통과해야 한다. 단계 번호(`4 / 4` → 리뷰는 4단계, 회차는 5단계)를 고친다.
- [ ] **Step 2:** `pnpm --filter @prolang/web e2e review-request.spec.ts` → FAIL
- [ ] **Step 3: 구현**: ReviewStep 위쪽에 요청 패널, 그 아래 무엇을 하나(고르면 잠금, 맞고 틀림 + 해설, `useCombo().report`), 줄 클릭은 고르기 전에 무시. 테스트 실행 버튼은 `runner.test(view.code의 원본 파일, view.tests)`를 부른다(코드 원문은 뷰에 `SourceFile[]`로도 실어 보내거나 `CodeFileView`에서 복원 — 뷰에 `files: SourceFile[]`를 더하는 쪽을 권한다). 개수 문구는 `counts`로.
- [ ] **Step 4:** 전체 e2e PASS
- [ ] **Step 5:** commit `feat(web): review shows the request, a summary question and visible tests`

### Task 5: 지시 채점

**Files:**
- Modify: `apps/web/src/review/ai.ts`, `grade.ts`, `service.ts`, `fake.ts`, `types.ts`
- Modify: `apps/web/test/review-ai.test.ts`, `review-grade.test.ts`, `review-service.test.ts`, `fixtures/grading-eval.json`

**Interfaces:**
- `AiIssue`에 `kind: 'mismatch' | 'practice'`, `instruction: string` 추가(`pitfallName`은 그대로).
- `GRADER_SYSTEM`을 지시 채점으로 바꾼다. 판정 정의(설계 5장 그대로):
  - correct: "이 지시를 AI에게 그대로 보내면 맞는 이유로 맞게 고쳐진다. 원인을 말로 적었거나 원인을 아는 사람만 낼 구체적 방향이면 된다."
  - partial: 위치·증상만, 또는 뭉뚱그린 지시("fix this", "버그 있음", "panic 남").
  - wrong: 다른 원인, 틀린 방향.
  - neutral: 키 밖이지만 타당한 지적(지금 규칙).
  - 입력 렌더링에 `<instruction-key>`와 `kind`를 더한다. 학습자 글은 `<marks>` 안의 데이터일 뿐이라는 규칙 유지.
- 대체 채점: `service.ts`에서 `mode: 'lines'`일 때 `gradeByLines`의 `correct`를 `partial`로 바꾼다(`gradeReviewInput`처럼 테스트 전용 경로도 같게). 시도 기록·숙련도는 그 결과를 따른다.

- [ ] **Step 1: 실패하는 테스트**
  - `review-ai.test.ts`: 렌더링된 입력에 `instruction-key`와 `kind="mismatch"`가 있다. 시스템 프롬프트에 "send this instruction" 같은 지시 기준 문장이 있다(정확한 문구는 구현이 정하되 테스트가 핵심 단어 `instruction`을 확인).
  - `review-service.test.ts` `fallback marks are partial`: 한도 0으로 채점 → 정답 줄 표시의 verdict가 `partial`, 기록된 시도 result `partial`, skill count 변화 없음.
  - `review-grade.test.ts`: 기존 줄 매칭 테스트는 `gradeByLines` 자체 결과로 유지(`correct`), 변환은 서비스 층.
- [ ] **Step 2:** vitest → FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4:** vitest PASS, `review-ai.spec.ts` e2e(가짜 채점기) PASS — `fallback` 문구가 나오는 e2e는 이제 `거의 맞았다`를 보게 고친다.
- [ ] **Step 5:** commit `feat(web): grade instructions to the AI, line-only fallback is partial`

### Task 6: 조건 쓰기 (`brief`)

**Files:**
- Create: `apps/web/src/brief/types.ts`, `service.ts`, `actions.ts`, `ai.ts`, `anthropic.ts`, `fake.ts`, `grader.ts`; `apps/web/src/learn/BriefStep.tsx`
- Modify: `apps/web/src/app/learn/[unitId]/[roundId]/page.tsx`(brief 단계 렌더), `apps/web/src/mastery/rules.ts`(`outcomesFor`가 brief 결과를 받음), `messages/{ko,en}.json`
- Create: `apps/web/test/brief-service.test.ts`, `apps/web/e2e/brief.spec.ts`

**Interfaces:**
- 입력: `{ problemId: string; lines: string[] }` — 공백을 뺀 줄 1..5개, 줄마다 1..`MAX_REASON`자. 어기면 서비스가 `BriefInputError`.
- 채점기: `type BriefGrader = (req: { request: string; conditions: { text: string; explanation: string; name: string }[]; lines: string[]; locale: Locale }) => Promise<{ condition: number; verdict: 'covered' | 'partial' | 'missed'; line: number | null; feedback: string }[]>`. 실제는 `claude-haiku-5-5`, 구조화 출력, 지금 `anthropicGrader`와 같은 오류 처리(`BilledGraderError`). 가짜(`PROLANG_GRADER=fake`): i번째 줄이 `[ok]`를 담으면 조건 i covered, `[partial]`이면 partial, 그 밖에는 missed.
- 결과: `BriefGradeResult = { conditions: { name: string; text: string; explanation: string; verdict; line: number | null; feedback: string }[]; fallback: 'limit' | 'error' | null; learned: LearnedEvent[] }`. 정답 키(조건 글·해설)는 **채점 뒤에만** 돌려준다.
- 하루 한도: 리뷰와 같은 `reserveGrading`/`refundGrading`을 쓴다(한도는 리뷰와 합산).
- 숙련도: covered → 그 조건 pitfall `correct`, partial → `partial`, missed → `wrong`. 대체 채점(한도·실패)이면 verdict 없이 키만 보여 주고, 시도는 result `partial` + detail `{ ungraded: true }`로 남기고 `recordAndLearn`의 skill 갱신은 하지 않는다(partial은 원래 아무것도 바꾸지 않는다).
- 콤보: covered가 하나 이상이고 missed가 없으면 correct, missed가 있으면 wrong, 나머지 partial. 대체 채점이면 보고하지 않는다.
- 화면 `BriefStep`: 요청 패널, 읽기 전용 코드(있으면), 줄 입력 5칸(빈 칸 허용, 최소 한 줄), 제출 → 조건마다 `[data-condition]`(`data-verdict`), 해설. 메시지(ko): `brief.title` "AI에게 맡기기 전에", `brief.howTo` "이 요청을 AI에게 맡길 때 꼭 적어야 할 조건을 한 줄에 하나씩 쓰자. 최대 {max}줄.", `brief.submit` "제출", `brief.empty` "조건을 한 줄 이상 쓰자", verdict 문구 `잡았다 / 거의 / 빠졌다`.

- [ ] **Step 1: 실패하는 테스트**
  - `brief-service.test.ts`: 입력 검증(0줄, 공백만, 6줄, 너무 긴 줄 → 오류), 가짜 채점 결과 매핑, covered → skill count +1, 한도 0 → `fallback:'limit'`·verdict 없음·skill 변화 없음·attempt detail `ungraded`.
  - `brief.spec.ts`: maps 회차 5단계에서 `[ok] …`, `[partial] …` 두 줄 제출 → 조건 2개가 `covered`/`partial`로 보이고 해설이 보인다. 제출 전 `page.content()`에 조건 해설 문구가 없다. 빈 제출은 안내.
- [ ] **Step 2:** vitest·e2e → FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4:** PASS
- [ ] **Step 5:** commit `feat(web): brief problems — write the conditions before handing a task to AI`

### Task 7: 숙련도·스케줄러·도감

**Files:**
- Modify: `apps/web/src/mastery/rules.ts`, `schedule.ts`, `apps/web/src/app/dex/page.tsx`, `messages/{ko,en}.json`, `Header`의 도감 링크 문구(필요 시)
- Modify: `apps/web/test/schedule.test.ts`, `mastery-rules.test.ts`, `apps/web/e2e/dex.spec.ts`

**Interfaces:**
- `MASTERY.maxNewPitfalls` 삭제. `pickExtras`는 **복습할 때가 된 태그의 문제만** 고른다(새 항목 소개 없음). 후보 유형에 `brief`를 더한다(quiz, review, brief). 나머지 규칙(회차에 없는 문제, prereqs ⊆ learned, 안 푼 것 → 오래된 것 → id, 최대 2개)은 그대로.
- 도감: 목록을 `kind`로 나눠 `<section data-kind="structure">`(제목 "밑구조") / `<section data-kind="idiom">`(제목 "Go 관례")로 보여 준다. 페이지 제목 "도감"(en "Dex"), 소개 문구는 밑구조·관례 설명으로, 요약 줄 "잡은 항목 {caught}/{total} · 마스터 {mastered}". 카드의 `data-pitfall`·`data-state`는 그대로.

- [ ] **Step 1: 실패하는 테스트**
  - `schedule.test.ts`: "introduces at most one new pitfall" 계열 테스트를 "never introduces an unseen item"으로 바꾼다(due 없음 → `[]`). due 태그의 brief 문제도 고를 수 있다.
  - `dex.spec.ts`: 카드 3개(픽스처), 밑구조 칸에 2개·관례 칸에 1개, 요약 "잡은 항목 0/3 · 마스터 0". 리뷰에서 잡으면 `zero-value` 카드가 `caught`.
- [ ] **Step 2:** → FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4:** vitest·e2e 전체 PASS
- [ ] **Step 5:** commit `feat(web): dex of structures and idioms, scheduler reviews only seen items`

### Task 8: 실제 콘텐츠 예제 (손으로 씀) + 검증 통과

**Files:**
- Modify: `content/go/pitfalls.json`(→ `zero-value`, `slice-window` structure, `slices-pkg` idiom; `goroutine-leak`·`nil-map-write` 삭제), `content/go/concepts.json`(`slices` 추가), `content/go/curriculum.json`
- Modify: `content/go/problems/review.nil-map-write.001/`(새 형식; 픽스처와 같은 내용, `status: candidate` 유지)
- Create: `content/go/problems/card.slice-window.001/`, `review.slice-window.001/`, `brief.slice-window.001/`
- Modify: `TODO.md`, `apps/web/README.md`(리뷰 형식 설명이 있으면)

**예제 내용 (`review.slice-window.001`):**
- 요청: "주문 목록에서 취소된 주문을 뺀 **새** 목록을 만들어, 만든 시각 순으로 정렬해 돌려줘. 넘겨받은 목록은 다른 곳에서도 쓴다."
- `code/main.go`: `active := orders[:0]`로 거르고 `sort.Slice`로 정렬하는 함수 + 작은 `main`.
- issue 1 mismatch `slice-window`: `orders[:0]` 줄. hiddenTests `TestKeepsInputUnchanged`(호출 뒤 원본 슬라이스가 그대로인지). instruction 요점: "원본과 배열을 공유하지 않게 새 슬라이스(make 또는 nil에서 append)에 담으라고 지시".
- issue 2 practice `slices-pkg`: `sort.Slice` 줄. instruction 요점: "`slices.SortFunc`(또는 `slices.SortStableFunc`)와 `cmp.Compare`로 바꾸라고 지시".
- `tests/`: 결과에 취소 주문이 없고 정렬됐는지(원본은 안 봄) → 통과.
- `fixed/`: 새 슬라이스 + `slices.SortFunc`.
- 무엇을 하나 보기 3개(정답: "취소되지 않은 주문만 골라 만든 시각 순으로 정렬해 돌려준다"). 보기에 "원본이 바뀐다"를 넣지 않는다.
- `card.slice-window.001`: "슬라이스는 배열 위의 창" 그림 + `s[:0]`와 append가 같은 배열을 쓰는 예제(출력으로 확인).
- `brief.slice-window.001`: 요청 "로그 줄 목록에서 오류 줄만 골라 따로 돌려주는 함수", 조건 키: 원본 불변(`slice-window`), 결과가 없을 때 nil 대신 빈 슬라이스를 줄지 정하기(`zero-value`).
- 커리큘럼: 새 단원 `review`(제목 "리뷰: 밑구조") 회차 `slice-window` = card → practice `[review.slice-window.001]` → assessment `[brief.slice-window.001]`. 기존 basics/maps 회차의 assessment는 새 형식 nil 맵 리뷰를 그대로 쓴다.

- [ ] **Step 1:** `cd pipeline && GOTOOLCHAIN=go1.27.4 go run ./cmd/prolang validate` (README의 정확한 명령을 따른다) → 새 문제들이 FAIL(아직 없음/옛 형식)
- [ ] **Step 2:** 위 콘텐츠를 쓴다. 한국어 원문만 쓰고 영어는 비워 둔다(`translate`는 다음 계획). 코드 주석·문자열은 영어(`E_I18N`).
- [ ] **Step 3:** 같은 명령 → 모든 문제 통과(needs human review 표시는 정상). `pnpm --filter @prolang/web content` 성공.
- [ ] **Step 4:** `pnpm --filter @prolang/web dev`로 띄워(후보 포함) review 단원을 끝까지 손으로 한 번 해 본다: 카드 → 리뷰(무엇을 하나, 테스트 실행, 지시 제출 — 키가 없으면 대체 채점) → 조건 쓰기 → 도감. 화면 캡처를 남긴다.
- [ ] **Step 5:** `TODO.md`: 이 조각 완료, 다음 계획 항목(생성 프롬프트 새 형식, translate, 평가 세트, 운영 대책, 내부 이름 정리, 지적당 여러 항목) 추가. commit `content: hand-written structure slice (slice-window) in the new format`
