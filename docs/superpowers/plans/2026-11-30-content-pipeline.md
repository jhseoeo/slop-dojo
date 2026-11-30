# 문제 생성·검증 파이프라인 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 함정 목록과 커리큘럼을 입력으로 AI가 학습 문제(설명 카드, 출력 예측 퀴즈, 쓰기 문제, 리뷰 문제)를 만들고, 실제 Go 툴체인으로 자동 검증하고, 저장소 파일로 남기는 Go CLI `prolang`을 만든다.

**Architecture:** 콘텐츠는 `content/go/` 아래 JSON + `.go` 파일이다. Go 구조체가 콘텐츠 형식의 기준이고 `content/SCHEMA.md`로 문서화한다(웹 앱 계획이 이 형식을 읽는다). 검증기는 문제마다 임시 작업 공간을 만들어 `go run / go test / go vet / staticcheck / -race`를 시간 제한을 걸고 돌린다. 생성기는 `Model` 인터페이스 뒤에서 Claude API를 부르고, 결과를 검증기에 통과시켜 통과한 것만 `status: "candidate"`로 쓴다. 사람이 git diff로 검토한 뒤 `prolang approve`로 승인한다.

**Tech Stack:** Go 1.27.4, `github.com/anthropics/anthropic-sdk-go/v2`, `honnef.co/go/tools/cmd/staticcheck` (go.mod `tool` 지시어로 고정), 표준 `testing`.

**Spec:** `docs/superpowers/specs/2026-11-30-read-first-go-learning-design.md` — 6장(파이프라인), 3.2(함정 목록), 3.4(문제 유형), 3.7(리뷰 답 규칙), 5.1(오프라인 생성), 7.5(다국어)를 구현한다. 설계 문서 작업 순서의 2번이다. 브라우저 실행기(`packages/go-runner`, 완료)의 테스트 파일 규칙을 콘텐츠가 지켜야 한다.

## Global Constraints

- Go 툴체인: 파이프라인 자체와 검증에 쓰는 모든 `go` 명령은 `GOTOOLCHAIN=go1.27.4`로 실행한다. `pipeline/go.mod`는 `go 1.27` + `toolchain go1.27.4`.
- 브라우저 실행기 계약 (학습자가 보거나 브라우저에서 돌아가는 파일 전부: `example/`, `code/`, `starter/`, `solution/`, `tests/`, `wrong/*/`):
  - 모든 `.go` 파일은 `gofmt -l` 결과가 비어 있어야 한다.
  - import는 `toolchain/go/dist/go1.27.4/manifest.json`의 `packages` + `unsafe`만 허용. manifest가 없으면 검증은 `E_NO_MANIFEST`로 실패하고 `pnpm toolchain:build`를 안내한다.
  - 패키지 이름은 `package main`.
  - 테스트 파일(`tests/`)은 `func TestXxx(t *testing.T)` 형태만, `testing`은 별칭 없이 import, Example/TestMain/Fuzz/Benchmark 금지. 줄 맨 앞(들여쓰기 없음)에 `func` 선언. `go test -list .` 결과와 엄격 정규식 `^func (Test[A-Z0-9_]\w*)\(\w+ \*testing\.T\)`로 찾은 이름 집합이 같아야 한다.
- 검증 중 실행하는 `go` 명령은 각각 시간 제한 `60s`, 매번 새 임시 디렉터리(`go.mod`: `module play` / `go 1.27`), 환경: `GOWORK=off`, `GOFLAGS=-mod=mod`, `CGO_ENABLED=1`(race용). 프로그램 실행(`go run`, 퀴즈·카드 출력 확인)은 `10s`.
- 텍스트는 `{ "ko": ..., "en": ... }`. 원문은 한국어. 생성은 한국어만 쓰고 영어는 `translate`가 채운다. `approved` 상태 문제는 모든 텍스트에 `en`이 있어야 한다.
- 문제 ID: `<type>.<topic>.<nnn>` (예: `review.goroutine-leak.001`). `type` ∈ `card|quiz|write|review`, `topic`은 함정 id 또는 개념 id, `nnn`은 3자리. 디렉터리 이름 = ID.
- 상태: `candidate` → (사람 검토) → `approved`. 웹 앱은 `approved`만 쓴다.
- Claude API: 모델 `claude-opus-5-5`, `effort: "high"`, thinking 파라미터는 보내지 않음(이 모델은 항상 adaptive). 응답 형식은 구조화 출력(`output_config.format` JSON 스키마). 거절 대비로 서버 측 fallback(`server-side-fallback-2026-07-01` 베타, `fallbacks: "default"`)을 켠다. `stop_reason == "refusal"`은 에러로 처리. 인증은 SDK 기본 순서(`ANTHROPIC_API_KEY` → `ant auth login` 프로필).
- 자동 테스트는 실제 API를 부르지 않는다. 실제 호출 테스트는 `PROLANG_LIVE=1`일 때만.
- CLI 출력과 에러는 개발자용이라 영어로 써도 된다 (이건 학습자용 문구가 아니다).

## Review Focus

1. AI가 만든 코드가 무한루프 — 검증이 멈추지 않고 시간 제한으로 실패 처리된다. → Task 2 `TestRunTimesOut`
2. AI 응답의 파일 경로가 `../`나 절대 경로 — 문제 디렉터리 밖에 아무것도 쓰지 않고 그 후보만 버린다. → Task 8 `TestGenerateRejectsEscapingPaths`
3. 리뷰 문제의 정답 줄 범위가 파일 길이를 넘거나, 함정 id가 목록에 없음 — 검증 실패. → Task 1 `TestLoadRejectsUnknownRefs`, Task 5 `TestReviewLinesOutOfRange`
4. `go vet`가 경고를 내긴 하는데 표시한 줄 범위 밖에서 냄(엉뚱한 곳의 버그) — 실패. → Task 5 `TestReviewVetOutsideRange`
5. 생성 중 모델이 거절, API 에러, 스키마 안 맞는 JSON — 그 항목만 실패로 보고하고 나머지는 계속, 반쯤 쓰인 파일이 남지 않는다. → Task 8 `TestGenerateContinuesAfterModelError`

---

## File Structure

```
pipeline/
  go.mod  go.sum
  cmd/prolang/main.go            CLI 진입점 (서브커맨드 분기만)
  internal/content/              콘텐츠 형식 (구조체, 로드, 교차 참조 검사, 저장)
    model.go  load.go  load_test.go  save.go
  internal/gotool/               임시 작업 공간 + go 명령 실행 + 계약 검사
    workspace.go  run.go  contract.go  *_test.go
  internal/validate/             문제 유형별 검증
    card.go  quiz.go  write.go  review.go  i18n.go  validate.go  *_test.go
  internal/llm/                  Model 인터페이스, Anthropic 구현, 가짜 구현
    model.go  anthropic.go  fake.go  anthropic_live_test.go
  internal/generate/             프롬프트 조립, 스키마, 재시도, 파일 쓰기
    generate.go  schema.go  prompts/{card,quiz,write,review}.md  *_test.go
  internal/translate/            ko → en 채우기
    translate.go  translate_test.go
  testdata/                      검증기 테스트용 콘텐츠 (정상/고장 사례)
content/
  SCHEMA.md                      콘텐츠 형식 문서 (웹 앱 계획의 입력)
  go/
    concepts.json  pitfalls.json  curriculum.json
    problems/<id>/problem.json + 하위 디렉터리의 .go 파일
pipeline/README.md               작업 흐름: generate → validate → git diff 검토 → translate → approve
```

## 콘텐츠 형식 (`internal/content/model.go`) — 모든 Task가 이 이름을 쓴다

```go
type Text struct {
    Ko string `json:"ko"`
    En string `json:"en,omitempty"`
}

type Concept struct {
    ID   string `json:"id"`
    Name Text   `json:"name"`
}

type Pitfall struct {
    ID         string   `json:"id"`         // kebab-case, 예: "goroutine-leak"
    Name       Text     `json:"name"`
    Summary    Text     `json:"summary"`
    Concepts   []string `json:"concepts"`   // 관련 개념 id
    Difficulty int      `json:"difficulty"` // 1..3
    Detection  string   `json:"detection"`  // "vet" | "race" | "test" | "static"
}

type Round struct {
    ID         string   `json:"id"`
    Concepts   []string `json:"concepts"`
    Card       string   `json:"card"`       // card 문제 id
    Practice   []string `json:"practice"`   // quiz/write 문제 id
    Assessment []string `json:"assessment"` // quiz/write/review 문제 id
}

type Unit struct {
    ID     string  `json:"id"`
    Title  Text    `json:"title"`
    Rounds []Round `json:"rounds"`
}

type Curriculum struct {
    Units []Unit `json:"units"`
}

type Provenance struct {
    Model string `json:"model"`
    At    string `json:"at"` // RFC 3339
}

type Problem struct {
    ID         string      `json:"id"`
    Type       string      `json:"type"`     // "card" | "quiz" | "write" | "review"
    Status     string      `json:"status"`   // "candidate" | "approved"
    Concepts   []string    `json:"concepts"`
    Pitfalls   []string    `json:"pitfalls"` // review는 issues의 함정 집합과 같아야 함
    Prereqs    []string    `json:"prereqs"`  // 선행 개념 id
    Prompt     Text        `json:"prompt"`   // 지문 또는 카드 본문 (Markdown)
    Generated  *Provenance `json:"generated,omitempty"`
    Card       *CardSpec   `json:"card,omitempty"`
    Quiz       *QuizSpec   `json:"quiz,omitempty"`
    Write      *WriteSpec  `json:"write,omitempty"`
    Review     *ReviewSpec `json:"review,omitempty"`
    Dir        string      `json:"-"` // 로드 시 채움
}

// card: example/main.go 를 실행한 출력이 ExpectedOutput 과 같아야 한다.
type CardSpec struct {
    ExpectedOutput string `json:"expectedOutput"`
}

// quiz: code/main.go 를 실행한 출력이 Choices[Answer] 와 같아야 한다.
type QuizSpec struct {
    Choices     []string `json:"choices"` // 2..6개, 서로 다름
    Answer      int      `json:"answer"`
    Explanation Text     `json:"explanation"`
}

// write: starter/ (학습자가 받는 코드), solution/, tests/ (숨긴 테스트), wrong/<n>/ (흔한 오답, 1개 이상)
type WriteSpec struct {
    Mode        string `json:"mode"` // "blank" | "function"
    Explanation Text   `json:"explanation"`
}

// review: code/ (함정을 심은 코드), fixed/ (고친 코드), detect/ (detection이 test/race일 때 버그를 드러내는 테스트, 호스트 전용)
type ReviewSpec struct {
    Issues []Issue `json:"issues"` // 1개 이상. 학습자에게 개수를 알려 준다 (설계 3.7)
}

type Issue struct {
    Pitfall     string `json:"pitfall"`
    File        string `json:"file"`  // code/ 안의 파일 이름
    Lines       [2]int `json:"lines"` // [start, end], 1부터, 포함
    Explanation Text   `json:"explanation"`
}
```

검증 결과 타입 (`internal/validate/validate.go`):

```go
type Finding struct {
    ProblemID string
    Code      string // "E_..." 예: E_GOFMT, E_IMPORT, E_TEST_CONTRACT, E_OUTPUT_MISMATCH, E_SOLUTION_FAILS, E_WRONG_PASSES, E_STARTER_PASSES, E_STARTER_BROKEN, E_NOT_DETECTED, E_DETECTED_OUTSIDE, E_FIXED_NOT_CLEAN, E_LINES_RANGE, E_REF, E_I18N, E_TIMEOUT, E_SCHEMA
    Message   string // 개발자용 자세한 설명 (go 명령 출력 포함 가능)
}

type Result struct {
    ProblemID        string
    Findings         []Finding // 비어 있으면 통과
    NeedsHumanReview bool      // detection == "static"
}
```

---

### Task 1: Go 모듈, 콘텐츠 형식, 로드와 교차 참조 검사

**Files:**
- Create: `pipeline/go.mod`, `pipeline/cmd/prolang/main.go` (서브커맨드 이름만 인식, 아직 `E_NOT_IMPLEMENTED`), `pipeline/internal/content/{model.go,load.go,save.go}`
- Create: `content/SCHEMA.md`, `pipeline/testdata/catalog-ok/`, `pipeline/testdata/catalog-bad-refs/`
- Test: `pipeline/internal/content/load_test.go`

**Interfaces:**
- Produces: 위 "콘텐츠 형식"의 구조체 전부.
- Produces: `type Catalog struct { Concepts []Concept; Pitfalls []Pitfall; Curriculum Curriculum; Problems []*Problem }`
- Produces: `Load(root string) (*Catalog, error)` — `root`는 `content/go` 같은 언어 디렉터리. JSON은 `DisallowUnknownFields`로 엄격하게 읽는다. 문제는 `problems/*/problem.json`에서 읽고 `Dir`를 채운다.
- Produces: `CheckRefs(c *Catalog) []RefError` — `type RefError struct { Where string; Code string; Detail string }`. 검사: id 중복, 문제의 concepts/pitfalls/prereqs가 목록에 있음, 커리큘럼의 문제 id가 존재하고 유형이 자리에 맞음(card 자리엔 card), 함정의 concepts 존재, `Problem.Type`과 채워진 spec이 정확히 하나 일치, 디렉터리 이름 = ID, ID 형식, review의 `Pitfalls` = issues 함정 집합, `Difficulty` 1..3, `Detection` 허용값. Code는 `E_REF` 또는 `E_SCHEMA`.
- Produces: `SaveProblem(p *Problem) error` — `problem.json`을 2칸 들여쓰기 + 끝 줄바꿈으로 쓴다 (git diff가 깔끔하게).

- [ ] **Step 1: 실패하는 테스트 작성**

```go
func TestLoadOK(t *testing.T) {
    c, err := content.Load("../../testdata/catalog-ok")
    if err != nil { t.Fatal(err) }
    if len(c.Pitfalls) != 2 || len(c.Problems) != 4 { t.Fatalf("got %d pitfalls, %d problems", len(c.Pitfalls), len(c.Problems)) }
    if errs := content.CheckRefs(c); len(errs) != 0 { t.Fatalf("unexpected: %v", errs) }
}
func TestLoadRejectsUnknownFields(t *testing.T) { /* catalog-bad-refs/problems/x/problem.json에 "extra": 1 → Load가 에러 */ }
func TestLoadRejectsUnknownRefs(t *testing.T) {
    c, err := content.Load("../../testdata/catalog-bad-refs")
    if err != nil { t.Fatal(err) }
    codes := map[string]bool{}
    for _, e := range content.CheckRefs(c) { codes[e.Where+" "+e.Code] = true }
    for _, want := range []string{
        "review.nil-map-write.001 E_REF",      // issues에 목록에 없는 함정
        "curriculum.basics.r1 E_REF",          // card 자리에 review 문제
        "card.slices.001 E_SCHEMA",            // type=card인데 quiz spec
    } { if !codes[want] { t.Errorf("missing %q in %v", want, codes) } }
}
func TestSaveProblemRoundTrip(t *testing.T) { /* Load → SaveProblem → 바이트가 원본과 같음 */ }
```

`catalog-ok`는 함정 2개(`nil-map-write` detection `test` — 런타임 panic이라 테스트로 드러남, `goroutine-leak` detection `test`), 개념 3개, 단원 1개, 문제 4개(각 유형 하나, 파일 내용은 Task 3-5가 검증할 실제 코드). `catalog-bad-refs`는 위 세 오류를 하나씩 심은 사본.

- [ ] **Step 2: 실패 확인** — Run: `cd pipeline && GOTOOLCHAIN=go1.27.4 go test ./internal/content/` / Expected: FAIL (패키지 없음)
- [ ] **Step 3: 구현** — 그리고 `content/SCHEMA.md`에 위 구조체의 각 필드 의미, 디렉터리 규칙, ID·상태 규칙, 브라우저 실행기 계약(Global Constraints)을 한국어로 정리.
- [ ] **Step 4: 통과 확인** — 같은 명령 / Expected: PASS
- [ ] **Step 5: 커밋** — `git commit -m "feat(pipeline): content model, loader and reference checks"`

---

### Task 2: 임시 작업 공간과 go 명령 실행, 브라우저 계약 검사

**Files:**
- Create: `pipeline/internal/gotool/{workspace.go,run.go,contract.go}`
- Test: `pipeline/internal/gotool/{run_test.go,contract_test.go}`

**Interfaces:**
- Produces:
```go
type Workspace struct { Dir string }
NewWorkspace(files map[string][]byte) (*Workspace, error) // 임시 디렉터리 + go.mod(module play, go 1.27) + files
(w *Workspace) Close() error
type CmdResult struct { ExitCode int; Stdout, Stderr string; TimedOut bool }
(w *Workspace) Go(ctx context.Context, timeout time.Duration, args ...string) CmdResult // GOTOOLCHAIN/GOWORK/GOFLAGS/CGO_ENABLED 고정, 시간 초과 시 프로세스 그룹 전체 종료
(w *Workspace) Staticcheck(ctx context.Context, timeout time.Duration) CmdResult // go tool staticcheck ./...
ReadDir(dir string) (map[string][]byte, error) // 한 디렉터리의 .go 파일만 (하위 디렉터리 제외)
LoadAllowedPackages(manifestPath string) (map[string]bool, error) // manifest.packages + "unsafe"; 파일 없으면 ErrNoManifest
CheckGofmt(files map[string][]byte) []string                  // gofmt 안 된 파일 이름 (go/format 사용)
CheckImports(files map[string][]byte, allowed map[string]bool) []string // 허용 안 된 import 경로
CheckTestContract(ctx context.Context, w *Workspace, testFiles map[string][]byte) error // Global Constraints의 테스트 규칙
```
- `go.mod`에 `tool honnef.co/go/tools/cmd/staticcheck`를 추가하고 Go 1.27을 지원하는 최신 staticcheck 버전으로 고정한다. `Staticcheck`는 파이프라인 모듈 디렉터리에서 빌드한 바이너리를 작업 공간에 대해 실행한다(작업 공간의 go.mod에는 의존성을 넣지 않는다).
- `CheckTestContract`: (1) 느슨한 정규식 `(?m)^\s*func\s+(Test|Example|Fuzz|Benchmark)\w*` 로 찾은 것 중 엄격 정규식에 안 맞는 것이 있으면 에러, (2) `testing` import가 별칭이면 에러, (3) 작업 공간에서 `go test -list .` 결과(마지막 `ok` 줄 제외)와 엄격 정규식 이름 집합이 다르면 에러.

- [ ] **Step 1: 실패하는 테스트 작성**

```go
func TestRunHello(t *testing.T) {
    w := mustWS(t, map[string][]byte{"main.go": []byte("package main\n\nimport \"fmt\"\n\nfunc main() { fmt.Println(\"hi\") }\n")})
    r := w.Go(context.Background(), 60*time.Second, "run", ".")
    if r.ExitCode != 0 || r.Stdout != "hi\n" { t.Fatalf("%+v", r) }
}
func TestRunTimesOut(t *testing.T) {
    w := mustWS(t, map[string][]byte{"main.go": []byte("package main\n\nfunc main() { for {} }\n")})
    start := time.Now()
    r := w.Go(context.Background(), 3*time.Second, "run", ".")
    if !r.TimedOut || time.Since(start) > 10*time.Second { t.Fatalf("%+v after %v", r, time.Since(start)) }
}
func TestCheckGofmt(t *testing.T)   { /* "package main\nfunc main(){}\n" → ["main.go"], 정상 파일 → [] */ }
func TestCheckImports(t *testing.T) { /* allowed={fmt:true,unsafe:true}: import "net/http" → ["net/http"]; "unsafe" 허용 */ }
func TestCheckTestContract(t *testing.T) {
    // 통과: func TestAdd(t *testing.T)
    // 실패: func ExampleAdd(), func TestMain(m *testing.M), 들여쓴 "\tfunc TestX(t *testing.T)", import tst "testing"
}
func TestStaticcheckFindsIssue(t *testing.T) { /* "if x == x" 같은 SA4000 코드 → ExitCode != 0, Stdout에 SA4000 */ }
```

- [ ] **Step 2: 실패 확인** — Run: `GOTOOLCHAIN=go1.27.4 go test ./internal/gotool/` / Expected: FAIL
- [ ] **Step 3: 구현** — 시간 초과 시 `cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}` + 그룹 kill (`go run`이 띄운 자식 프로세스까지 죽이기 위해). macOS와 Linux만 대상.
- [ ] **Step 4: 통과 확인** — Expected: PASS
- [ ] **Step 5: 커밋** — `git commit -m "feat(pipeline): sandboxed go workspace and runner contract checks"`

---

### Task 3: card, quiz 검증

**Files:**
- Create: `pipeline/internal/validate/{validate.go,card.go,quiz.go}`
- Test: `pipeline/internal/validate/card_quiz_test.go`, `pipeline/testdata/problems-cardquiz/` (정상 1 + 고장 사례)

**Interfaces:**
- Consumes: `content.Problem`, `gotool.*` (Task 1, 2).
- Produces: `Finding`, `Result` (위 정의), `type Env struct { Allowed map[string]bool; Timeout, RunTimeout time.Duration }`, `ValidateProblem(ctx context.Context, env Env, p *content.Problem) Result` — 유형별 함수로 분기 (`validateCard`, `validateQuiz`는 비공개).
- 공통 검사(모든 유형, 이 Task에서 구현해 이후 유형도 사용): 학습자용 디렉터리의 gofmt(`E_GOFMT`), import 허용(`E_IMPORT`), `package main`(`E_SCHEMA`).
- card: `example/main.go` 실행 → stdout이 `ExpectedOutput`과 정확히 같음 (`E_OUTPUT_MISMATCH`, 메시지에 실제 출력).
- quiz: `code/main.go` 실행 → stdout == `Choices[Answer]`; 보기 2..6개, 중복 없음, Answer 범위 (`E_SCHEMA`); 오답 보기 중 실제 출력과 같은 게 있으면 `E_OUTPUT_MISMATCH`.
- 실행 시간 초과 → `E_TIMEOUT`.

- [ ] **Step 1: 실패하는 테스트 작성** — 테스트 이름: `TestCardOK`, `TestCardOutputMismatch`, `TestQuizOK`, `TestQuizAnswerWrong`, `TestQuizDuplicateChoices`, `TestNotGofmt`, `TestDisallowedImport`, `TestRunTimeout`. 각 테스트는 해당 testdata 문제를 로드해 `ValidateProblem`을 부르고 `Findings`의 Code 목록을 정확히 비교한다 (정상은 빈 목록).
- [ ] **Step 2: 실패 확인** — Run: `GOTOOLCHAIN=go1.27.4 go test ./internal/validate/ -run 'Card|Quiz|Gofmt|Import|RunTimeout'` / Expected: FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** — Expected: PASS
- [ ] **Step 5: 커밋** — `git commit -m "feat(pipeline): validate card and quiz problems"`

---

### Task 4: write 검증

**Files:**
- Create: `pipeline/internal/validate/write.go`
- Test: `pipeline/internal/validate/write_test.go`, `pipeline/testdata/problems-write/`

**Interfaces:**
- Consumes: Task 3의 `ValidateProblem` 분기와 공통 검사.
- 규칙:
  - `tests/`가 브라우저 계약을 지킴 → `gotool.CheckTestContract` 실패 시 `E_TEST_CONTRACT`.
  - `solution/` + `tests/` → `go test -count=1 .` 통과 (`E_SOLUTION_FAILS`).
  - `wrong/<n>/` 각각 + `tests/` → 실패해야 함 (`E_WRONG_PASSES`, 어느 n인지). `wrong/`가 하나도 없으면 `E_SCHEMA`.
  - `starter/` + `tests/` → 컴파일은 되고(`go vet`로 확인, 실패 시 `E_STARTER_BROKEN`) 테스트는 실패해야 함 (`E_STARTER_PASSES`).
  - 학습자 파일에 `func main`이 있어도 된다 (브라우저 실행기가 지원).
  - `Mode` ∈ `blank|function` (`E_SCHEMA`).

- [ ] **Step 1: 실패하는 테스트 작성** — `TestWriteOK`, `TestWriteSolutionFails`, `TestWriteWrongPasses`, `TestWriteStarterPasses`, `TestWriteStarterBroken`, `TestWriteTestContract`(tests/에 ExampleXxx), `TestWriteWithMain`(starter와 solution에 `func main`이 있는 정상 문제). 정확한 Code 목록 비교.
- [ ] **Step 2: 실패 확인** — Run: `... go test ./internal/validate/ -run Write` / Expected: FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** — Expected: PASS
- [ ] **Step 5: 커밋** — `git commit -m "feat(pipeline): validate write problems"`

---

### Task 5: review 검증

**Files:**
- Create: `pipeline/internal/validate/review.go`
- Test: `pipeline/internal/validate/review_test.go`, `pipeline/testdata/problems-review/`

**Interfaces:**
- Consumes: Task 3의 분기와 공통 검사(`code/`에 적용; `fixed/`, `detect/`는 호스트 전용이라 import 허용 검사 제외, gofmt는 적용).
- 공통: `code/`는 컴파일됨(`go vet`가 컴파일 에러로 실패하면 `E_SCHEMA`); 각 Issue의 `File`이 `code/`에 있고 `Lines`가 1 ≤ start ≤ end ≤ 줄 수 (`E_LINES_RANGE`); Issue의 함정이 Problem.Pitfalls에 있음.
- 함정의 `Detection`별 (문제의 모든 Issue에 대해, 함정 목록에서 조회):
  - `vet`: `code/`에 `go vet .` → 출력의 `file:line`이 하나 이상 해당 Issue 범위 안 (`E_NOT_DETECTED`); 범위 밖에서만 나오면 `E_DETECTED_OUTSIDE`.
  - `race`: `code/` + `detect/` → `go test -race -count=1 .` 실패하고 stderr에 `WARNING: DATA RACE` (`E_NOT_DETECTED`).
  - `test`: `code/` + `detect/` → `go test -count=1 .` 실패 (`E_NOT_DETECTED`).
  - `static`: 자동 감지 없음 → `NeedsHumanReview = true`.
  - `race`/`test`인데 `detect/`가 없으면 `E_SCHEMA`.
- 고친 버전 깨끗함 (설계 6장 "의도하지 않은 문제 없음"): `fixed/`에 `go vet .` 출력 없음, `Staticcheck` 출력 없음, `detect/`가 있으면 `fixed/` + `detect/` → `go test -race -count=1 .` 통과. 하나라도 어기면 `E_FIXED_NOT_CLEAN` (메시지에 도구 출력).

- [ ] **Step 1: 실패하는 테스트 작성** — `TestReviewVetOK`, `TestReviewTestOK`(nil map 쓰기 panic을 detect 테스트가 드러냄), `TestReviewRaceOK`(카운터 경쟁), `TestReviewStaticNeedsHuman`, `TestReviewNotDetected`, `TestReviewVetOutsideRange`, `TestReviewLinesOutOfRange`, `TestReviewFixedNotClean`(fixed에 staticcheck 경고), `TestReviewMissingDetect`. 정확한 Code 목록 비교, static은 `NeedsHumanReview`도 확인.
- [ ] **Step 2: 실패 확인** — Run: `... go test ./internal/validate/ -run Review` / Expected: FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** — Expected: PASS (race 테스트는 cgo가 필요하다; 실패하면 `go env CGO_ENABLED`와 C 컴파일러를 보고서에 남기고 멈춘다)
- [ ] **Step 5: 커밋** — `git commit -m "feat(pipeline): validate review problems"`

---

### Task 6: `validate`, `approve` 명령과 다국어 검사

**Files:**
- Create: `pipeline/internal/validate/i18n.go`, `pipeline/cmd/prolang/{validate.go,approve.go}`
- Modify: `pipeline/cmd/prolang/main.go`
- Test: `pipeline/internal/validate/i18n_test.go`, `pipeline/cmd/prolang/cli_test.go`

**Interfaces:**
- Consumes: `content.Load`, `content.CheckRefs`, `content.SaveProblem`, `validate.ValidateProblem`, `gotool.LoadAllowedPackages`.
- Produces: `CheckI18n(p *content.Problem, requireEn bool) []Finding` — 모든 `Text` 필드(Prompt, Explanation들, Issue Explanation)를 돈다. `Ko` 비면 `E_I18N`. `requireEn`이면 `En`도 필수. `En`이 있으면 백틱 코드 조각(`` `...` ``) 집합이 ko와 같아야 함 (`E_I18N`, 다른 조각 표시).
- CLI (`main.go`는 분기만, 각 명령은 자기 파일):
  - `prolang validate [--root content/go] [--manifest toolchain/go/dist/go1.27.4/manifest.json] [--json] [id...]` — id 없으면 전체. CheckRefs + 각 문제 ValidateProblem + CheckI18n(requireEn = status==approved). 사람용 출력: 문제마다 `PASS|FAIL|HUMAN id`와 Finding 줄. `--json`: `[]Result` + ref 에러. 실패가 하나라도 있으면 종료 코드 1, 사람 검토만 남았으면 0.
  - `prolang approve [--root ...] id...` — 해당 문제를 검증(requireEn=true)하고 통과하면 `status: "approved"`로 저장. 실패하면 저장하지 않고 종료 코드 1.
  - 기본 `--root`, `--manifest`는 저장소 루트 기준 경로. 저장소 루트는 현재 디렉터리에서 위로 `.git`을 찾아 정한다.

- [ ] **Step 1: 실패하는 테스트 작성** — `TestCheckI18n`(ko 없음, en 필요한데 없음, 코드 조각 불일치, 정상), `TestCLIValidateExitCodes`(testdata 정상 → 0, 고장 → 1, 출력에 `FAIL review...`), `TestCLIApprove`(통과 문제는 status가 바뀌어 저장, en 없는 문제는 거부되고 파일 그대로). CLI 테스트는 `run(args []string, stdout, stderr io.Writer) int` 함수를 직접 부른다 (`main`은 이걸 감싸기만).
- [ ] **Step 2: 실패 확인** — Run: `... go test ./internal/validate/ ./cmd/prolang/` / Expected: FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** — Expected: PASS
- [ ] **Step 5: 커밋** — `git commit -m "feat(pipeline): validate and approve commands with i18n checks"`

---

### Task 7: Model 인터페이스와 Anthropic 구현

**Files:**
- Create: `pipeline/internal/llm/{model.go,anthropic.go,fake.go,anthropic_live_test.go}`
- Test: `pipeline/internal/llm/fake_test.go`

**Interfaces:**
- Produces:
```go
type Request struct {
    System string
    User   string
    Schema map[string]any // JSON Schema (object). 응답은 이 스키마를 따르는 JSON 하나.
}
type Model interface {
    Complete(ctx context.Context, req Request) (json.RawMessage, error)
    Name() string // provenance 기록용, 예: "claude-opus-5-5"
}
var ErrRefused = errors.New("model refused")
NewAnthropic() Model // SDK 기본 인증
NewFake(responses ...json.RawMessage) *Fake // 순서대로 반환, 다 쓰면 에러; Requests() []Request로 받은 요청 확인
NewFakeErr(err error) *Fake
```
- Anthropic 구현 규칙 (Global Constraints의 Claude API 항목 전부): 모델 `claude-opus-5-5`, `MaxTokens` 16000, 비스트리밍, `effort: "high"`, 구조화 출력 JSON 스키마, 서버 측 fallback `"default"` (베타 엔드포인트 `client.Beta.Messages.New` + `server-side-fallback-2026-07-01`), thinking 미지정, `StopReason`이 refusal이면 `ErrRefused`, 텍스트 블록을 이어 붙여 JSON으로 파싱 실패 시 에러.
- **SDK 바인딩을 추측하지 말 것.** 구조화 출력(`output_config.format`)과 `effort`, fallback의 Go 필드 이름은 `go doc github.com/anthropics/anthropic-sdk-go/v2 BetaMessageNewParams`, `go doc ... BetaOutputConfigParam` 등으로 확인하고, 막히면 컴파일 에러를 따라 고친다. 참고 문서: Claude API 스킬의 `go/claude-api/README.md`.
- 실제 호출 테스트 `TestAnthropicLive`는 `PROLANG_LIVE=1`이 아니면 `t.Skip`. 작은 스키마(`{"answer": string}`)로 한 번 불러 파싱되는지만 본다.

- [ ] **Step 1: 실패하는 테스트 작성** — `TestFakeReturnsInOrder`, `TestFakeRecordsRequests`, `TestFakeErr`; `TestAnthropicLive`(스킵 조건 포함).
- [ ] **Step 2: 실패 확인** — Run: `... go test ./internal/llm/` / Expected: FAIL
- [ ] **Step 3: 구현** — `anthropic.go`는 `go vet`과 컴파일이 통과해야 한다 (실제 호출 없이도).
- [ ] **Step 4: 통과 확인** — `... go test ./internal/llm/` PASS (live 스킵). 가능하면 `PROLANG_LIVE=1`로 한 번 돌려 결과를 보고서에 남긴다 (인증이 없으면 "미실행"으로 기록하고 넘어간다).
- [ ] **Step 5: 커밋** — `git commit -m "feat(pipeline): model interface with Anthropic and fake implementations"`

---

### Task 8: `generate` 명령

**Files:**
- Create: `pipeline/internal/generate/{generate.go,schema.go}`, `pipeline/internal/generate/prompts/{card,quiz,write,review}.md`, `pipeline/cmd/prolang/generate.go`
- Test: `pipeline/internal/generate/generate_test.go`

**Interfaces:**
- Consumes: `llm.Model` (Task 7), `content.*` (Task 1), `validate.ValidateProblem`, `validate.CheckI18n(requireEn=false)` (Task 3-6), `gotool.LoadAllowedPackages`.
- Produces:
```go
type Options struct {
    Type     string // card|quiz|write|review
    Topic    string // review면 함정 id, 그 외는 개념 id(또는 함정 id)
    Count    int
    Attempts int    // 후보 하나당 최대 시도, 기본 3
}
type Outcome struct { Written []string; Failed []FailedItem }
type FailedItem struct { Attempt int; Reason string }
Generate(ctx context.Context, m llm.Model, c *content.Catalog, env validate.Env, root string, opt Options) (Outcome, error)
ResponseSchema(problemType string) map[string]any // 유형별 응답 JSON 스키마
```
- 응답 스키마 (유형별 공통 골격): `{ "prompt": string(ko), "files": [{ "path": string, "content": string }], ...유형별 필드(ko 텍스트만) }`. 파일 경로는 그 유형의 허용 디렉터리(card: `example/`; quiz: `code/`; write: `starter/ solution/ tests/ wrong/<n>/`; review: `code/ fixed/ detect/`) 아래 `*.go` 한 단계만 허용.
- 프롬프트 (`prompts/*.md`, `embed`로 포함): 한국어 지시문. 입력으로 함정/개념 정보, 허용 패키지 목록, 브라우저 테스트 규칙, 유형별 검증 규칙(검증기가 실제로 검사하는 내용 그대로), 기존 같은 topic 문제의 코드 요약(중복 회피), gofmt된 코드 요구를 넣는다.
- 흐름: 후보마다 Model 호출 → 응답 검사(스키마, 경로) → 임시 디렉터리에 문제 조립(`status: "candidate"`, `generated: {model, at}`, ID는 `<type>.<topic>.<다음 번호>`) → `ValidateProblem` + `CheckI18n` → 통과하면 `root/problems/<id>/`로 옮김. 실패하면 Finding들을 다음 요청의 사용자 메시지 끝에 붙여 재시도(최대 `Attempts`). 다 실패하면 `Failed`에 남기고 다음 후보로.
- 거절(`llm.ErrRefused`), API 에러, JSON 파싱 실패도 그 시도의 실패로 취급하고 계속한다. 문제 디렉터리에는 검증을 통과한 완성본만 원자적으로(임시 → rename) 생긴다.
- CLI: `prolang generate --type review --topic goroutine-leak --count 3 [--attempts 3] [--root ...] [--manifest ...]`. 끝에 쓰인 ID 목록과 실패 요약 출력. 하나도 못 쓰면 종료 코드 1.

- [ ] **Step 1: 실패하는 테스트 작성** — 모두 `llm.NewFake` 사용, 응답은 testdata의 정상 문제를 응답 형식으로 만든 JSON.

```go
func TestGenerateWritesValidCandidate(t *testing.T)        // 응답 1개 → problems/review.goroutine-leak.001/ 생성, status candidate, generated.model == fake 이름
func TestGenerateRetriesWithFindings(t *testing.T)         // 1차 응답은 fixed/가 staticcheck 경고 → 2차 정상; Requests()[1].User에 "E_FIXED_NOT_CLEAN" 포함; 결과 1개
func TestGenerateRejectsEscapingPaths(t *testing.T)        // files[].path "../evil.go" → 그 후보 실패, root 밖에 파일 없음, problems/에도 없음
func TestGenerateContinuesAfterModelError(t *testing.T)    // Count 2, 첫 후보는 NewFakeErr(ErrRefused)…(시도 소진), 둘째는 정상 → Written 1, Failed 1, 반쯤 쓰인 디렉터리 없음
func TestGenerateNumbersIDs(t *testing.T)                  // 기존 .001이 있으면 .002로
func TestResponseSchemaPerType(t *testing.T)               // 네 유형 스키마가 json.Marshal 가능하고 required 필드 포함
```

- [ ] **Step 2: 실패 확인** — Run: `... go test ./internal/generate/` / Expected: FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** — Expected: PASS
- [ ] **Step 5: 커밋** — `git commit -m "feat(pipeline): generate candidates with validation feedback loop"`

---

### Task 9: `translate` 명령

**Files:**
- Create: `pipeline/internal/translate/translate.go`, `pipeline/cmd/prolang/translate.go`
- Test: `pipeline/internal/translate/translate_test.go`

**Interfaces:**
- Consumes: `llm.Model`, `content.*`, `validate.CheckI18n`.
- Produces: `Translate(ctx context.Context, m llm.Model, p *content.Problem) error` — `En`이 빈 모든 Text 필드를 모아 한 번의 요청으로 번역. 요청 스키마: `{ "items": [{ "key": string, "en": string }] }`, key는 필드 경로(예: `prompt`, `review.issues[0].explanation`). 응답의 key 집합이 요청과 정확히 같아야 하고, 채운 뒤 `CheckI18n(p, true)`가 통과해야 저장한다. 실패하면 문제를 바꾸지 않고 에러.
- 함정 목록·개념·커리큘럼 텍스트도 같은 방식: `TranslateCatalogTexts(ctx, m, root) error` (concepts.json, pitfalls.json, curriculum.json).
- 프롬프트: 한국어→영어, 백틱 코드 조각과 Go 식별자, 줄 번호, 함정 이름은 그대로 유지, 학습자 대상 간결한 개발자 영어.
- CLI: `prolang translate [--root ...] [--catalog] [id...]` — id 없으면 `En`이 빠진 모든 문제.

- [ ] **Step 1: 실패하는 테스트 작성** — `TestTranslateFillsAll`(가짜 응답으로 모든 en 채워짐, 저장됨), `TestTranslateRejectsMissingKey`(응답에 key 하나 빠짐 → 에러, 파일 그대로), `TestTranslateRejectsCodeSpanChange`(en에서 백틱 조각이 바뀜 → 에러, 파일 그대로), `TestTranslateCatalog`.
- [ ] **Step 2: 실패 확인** — Run: `... go test ./internal/translate/` / Expected: FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** — Expected: PASS
- [ ] **Step 5: 커밋** — `git commit -m "feat(pipeline): translate Korean content to English"`

---

### Task 10: 첫 콘텐츠 씨앗과 작업 흐름 문서

**Files:**
- Create: `content/go/concepts.json`, `content/go/pitfalls.json`, `content/go/curriculum.json`, `content/go/problems/<4개>/...`
- Create: `pipeline/README.md`
- Test: `pipeline/cmd/prolang/content_test.go`

**Interfaces:**
- Consumes: 모든 이전 Task.
- 씨앗 내용 (설계 문서 작업 순서 2번 "함정 몇 개로 끝까지 한 바퀴"):
  - 개념: `maps`, `goroutines`, `errors` 3개.
  - 함정 2개: `nil-map-write`(detection `test`), `goroutine-leak`(detection `test`). 한국어 이름·요약.
  - 커리큘럼: 단원 1개, 바퀴 1개 (card 1, practice에 quiz 1·write 1, assessment에 review 1).
  - 문제 4개: `card.maps.001`, `quiz.maps.001`, `write.maps.001`, `review.nil-map-write.001`. 손으로 쓴다(생성기 없이). 상태는 `candidate`, 한국어만.
- `content_test.go`: 저장소의 실제 `content/go`에 대해 `prolang validate` 실행 → 종료 코드 0. (manifest가 없으면 `t.Skip`하고 이유 출력.)
- `pipeline/README.md`: 설치(`GOTOOLCHAIN`), 각 명령, 작업 흐름(함정 추가 → `generate` → `validate` → git diff 검토 → `translate` → `approve`), 비용 감 잡기(생성 1건당 Opus 호출 1~3회), `PROLANG_LIVE`.
- 가능하면 실제 API로 `prolang generate --type quiz --topic maps --count 1`을 한 번 돌려 결과를 보고서에 남긴다. 생성된 후보는 커밋하지 않는다(사용자가 검토할 몫). 인증이 없으면 "미실행"으로 기록.

- [ ] **Step 1: 실패하는 테스트 작성** — `TestRepositoryContentValidates`
- [ ] **Step 2: 실패 확인** — Run: `cd pipeline && GOTOOLCHAIN=go1.27.4 go test ./cmd/prolang/ -run Repository` / Expected: FAIL (content 없음)
- [ ] **Step 3: 씨앗 콘텐츠와 README 작성**
- [ ] **Step 4: 통과 확인** — Expected: PASS. 전체: `GOTOOLCHAIN=go1.27.4 go test ./...` PASS, `go vet ./...` 출력 없음.
- [ ] **Step 5: 커밋** — `git commit -m "feat(content): seed Go content and document the pipeline workflow"`
