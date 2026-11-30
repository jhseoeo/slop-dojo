# 콘텐츠 형식

학습 문제는 코드가 아니라 데이터다. `content/<언어>/` 아래의 JSON과 `.go` 파일이 전부이고,
`pipeline/`의 `prolang` CLI가 이를 생성·검증·승인한다. 웹 앱은 `status == "approved"`인 문제만 쓴다.

## 디렉터리 구조

```
content/go/
  concepts.json            개념 목록 (배열)
  pitfalls.json            함정 목록 (배열)
  curriculum.json          단원·회차 구성 ({ "units": [...] })
  problems/<문제 ID>/
    problem.json           문제 메타데이터 (아래 Problem)
    <유형별 하위 디렉터리>/  .go 파일
```

- 문제 디렉터리 이름은 문제 ID와 같아야 한다.
- JSON은 엄격하게 읽는다. 모르는 필드가 있으면 로드가 실패한다.
- `problem.json`은 2칸 들여쓰기 + 끝 줄바꿈으로 저장한다 (`SaveProblem`, git diff를 깔끔하게 하려는 것).

## 유형별 파일 배치

| 유형 | 하위 디렉터리 | 내용 |
| --- | --- | --- |
| `card` | `example/main.go` | 실행 출력이 `expectedOutput`과 같아야 한다 |
| `quiz` | `code/main.go` | 실행 출력이 `choices[answer]`와 같아야 한다 |
| `write` | `starter/`, `solution/`, `tests/`, `wrong/<n>/` | 학습자가 받는 코드, 정답, 숨긴 테스트, 흔한 오답(1개 이상) |
| `review` | `code/`, `fixed/`, `detect/` | 함정을 심은 코드, 고친 코드, 버그를 드러내는 호스트 전용 테스트(detection이 `test`/`race`일 때) |

## ID 규칙

- 문제 ID: `<type>.<topic>.<nnn>`. 예: `review.goroutine-leak.001`.
  - `type` ∈ `card|quiz|write|review`이고 `problem.json`의 `type`과 같아야 한다.
  - `topic`은 함정 id 또는 개념 id (kebab-case 소문자·숫자).
  - `nnn`은 3자리 숫자.
- 개념·함정 id는 kebab-case이고 각각 목록 안에서 유일해야 한다.

## 상태

`candidate` → (사람 검토) → `approved`. 웹 앱은 `approved`만 쓴다.
`approved` 문제는 모든 텍스트에 `en`이 있어야 한다.

## 텍스트

모든 사용자용 텍스트는 `{ "ko": "...", "en": "..." }` 꼴(`Text`)이다. 원문은 한국어이고,
생성은 `ko`만 채우며 `en`은 `translate`가 채운다.

## 구조체

### Concept (`concepts.json`의 원소)
- `id`: 개념 id.
- `name`: 표시 이름 (`Text`).

### Pitfall (`pitfalls.json`의 원소)
- `id`: 함정 id (예: `goroutine-leak`).
- `name`, `summary`: 이름과 한 줄 설명 (`Text`).
- `concepts`: 관련 개념 id 목록. 모두 `concepts.json`에 있어야 한다.
- `difficulty`: 1..3.
- `detection`: 이 함정을 도구가 어떻게 드러내는가. `vet` | `race` | `test` | `static`.
  `static`이면 자동 검증이 어렵다는 뜻이라 사람 검토가 필요하다.

### Curriculum (`curriculum.json`)
- `units[]`: `id`, `title`(`Text`), `rounds[]`.
- `Round`: `id`, `concepts`(개념 id), `card`(card 문제 id 하나),
  `practice`(quiz/write 문제 id 목록), `assessment`(quiz/write/review 문제 id 목록).
  각 자리의 문제는 존재해야 하고 유형이 자리에 맞아야 한다 (card 자리에는 card만).

### Problem (`problem.json`)
- `id`, `type`, `status`: 위 규칙.
- `concepts`: 문제가 다루는 개념 id. `prereqs`: 선행 개념 id.
- `pitfalls`: 관련 함정 id. review 문제는 `review.issues`가 가리키는 함정 집합과 정확히 같아야 한다.
- `prompt`: 지문 또는 카드 본문 (Markdown, `Text`).
- `generated`: 생성 출처 (`model`, `at` — RFC 3339). 사람이 쓴 문제에는 없다.
- `card` / `quiz` / `write` / `review` 중 `type`과 같은 이름의 spec이 정확히 하나만 있어야 한다.

### CardSpec
- `expectedOutput`: `example/main.go` 실행의 표준 출력.

### QuizSpec
- `choices`: 보기 2..6개, 서로 달라야 한다. `answer`: 정답 인덱스(0부터).
- `explanation`: 해설 (`Text`).

### WriteSpec
- `mode`: `blank`(빈칸 채우기) | `function`(함수 작성).
- `explanation`: 해설 (`Text`).

### ReviewSpec / Issue
- `issues`: 1개 이상. 학습자에게는 개수를 알려 준다.
- `Issue.pitfall`: 함정 id. `file`: `code/` 안의 파일 이름.
  `lines`: `[시작, 끝]`, 1부터, 양 끝 포함. `explanation`: 해설 (`Text`).

## 교차 참조 검사 (`CheckRefs`)

오류 코드는 `E_REF`(없는 것을 가리킴) 또는 `E_SCHEMA`(형식 위반)이고, `Where`는
문제 오류면 문제 ID, 커리큘럼 오류면 `curriculum.<단원>.<회차>`, 목록 항목 오류면
`pitfall.<id>` / `concept.<id>`다.

- `E_SCHEMA`: id 중복, ID 형식·유형 접두사 불일치, 디렉터리 이름 ≠ ID, 알 수 없는 `status`,
  `type`과 채워진 spec이 정확히 하나로 일치하지 않음, review의 `pitfalls` ≠ issues 함정 집합,
  review에 issue 없음, `difficulty` 범위 밖, `detection` 허용값 아님.
- `E_REF`: 문제의 `concepts`/`prereqs`/`pitfalls`가 목록에 없음, 함정의 `concepts`가 없음,
  review issue의 함정이 목록에 없음, 커리큘럼의 문제 id가 없거나 자리에 맞지 않는 유형.

## 브라우저 실행기 계약

학습자가 보거나 브라우저에서 돌아가는 파일 전부(`example/`, `code/`, `starter/`, `solution/`,
`tests/`, `wrong/*/`)는 다음을 지켜야 한다.

- 모든 `.go` 파일은 `gofmt -l` 결과가 비어 있어야 한다.
- import는 `toolchain/go/dist/go1.27.4/manifest.json`의 `packages` + `unsafe`만 허용한다.
  manifest가 없으면 검증은 `E_NO_MANIFEST`로 실패하고 `pnpm toolchain:build`를 안내한다.
- 패키지 이름은 `package main`.
- 테스트 파일(`tests/`)은 `func TestXxx(t *testing.T)` 형태만 쓴다. `testing`은 별칭 없이 import,
  Example/TestMain/Fuzz/Benchmark 금지. `func` 선언은 줄 맨 앞(들여쓰기 없음)에 둔다.
  `go test -list .` 결과와 정규식 `^func (Test[A-Z0-9_]\w*)\(\w+ \*testing\.T\)`로 찾은 이름 집합이 같아야 한다.
- 검증 중 `go` 명령은 각각 60초 제한(프로그램 실행은 10초), 매번 새 임시 디렉터리
  (`go.mod`: `module play` / `go 1.27`), 환경 `GOWORK=off`, `GOFLAGS=-mod=mod`, `CGO_ENABLED=1`.
