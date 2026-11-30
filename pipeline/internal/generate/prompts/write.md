# 코드 작성 문제 만들기

{{template "topic" .}}
## 만들 것

학습자가 코드를 직접 채워 숨겨진 테스트를 통과시키는 문제 하나.

## 응답 필드

- `prompt`: 지문 (Markdown, 한국어). 무엇을 구현해야 하는지 명확히 쓴다.
- `mode`: `"function"`(함수 하나를 완성) 또는 `"blank"`(코드의 빈칸을 채움).
- `files`: 아래 디렉터리에만 둔다. 경로는 `<디렉터리>/<이름>.go` 한 단계만 허용하고, 오답만 `wrong/<번호>/<이름>.go`다.
  - `starter/`: 학습자가 받는 미완성 코드 (예: `starter/main.go`).
  - `solution/`: 정답 코드. starter와 같은 파일 이름을 쓴다.
  - `tests/`: 숨겨진 테스트 (예: `tests/main_test.go`).
  - `wrong/1/`, `wrong/2/`, …: 흔한 오답. 1개 이상. starter와 같은 파일 이름을 쓴다.
- `explanation`: 정답 해설 (한국어).

## 자동 검증 규칙

- starter/, solution/, tests/, wrong/<번호>/의 모든 파일: `package main`, gofmt로 정렬된 그대로, 아래 허용 패키지만 import.
- tests/의 파일은 이름이 `_test.go`로 끝나야 하고, 나머지 디렉터리의 파일은 `_test.go`이면 안 된다. tests/와 같은 파일 이름을 다른 디렉터리에 쓰지 않는다.
- 브라우저 테스트 실행기 규칙 (tests/):
  - 테스트는 `func TestXxx(t *testing.T)` 형태만. 이름은 `Test` 다음에 대문자, 숫자 또는 `_`.
  - `func`는 줄 맨 앞에 들여쓰기 없이 쓰고, 매개변수는 정확히 `t *testing.T`처럼 쓴다.
  - `testing`은 별칭 없이 import한다.
  - Example, TestMain, Fuzz, Benchmark 함수 금지.
- starter/ + tests/는 컴파일되어야 하고, 테스트는 starter/에서 실패해야 한다.
- solution/ + tests/에서 `go test`가 통과해야 한다.
- 각 wrong/<번호>/ + tests/는 컴파일되어야 하고(오답은 컴파일 에러가 아니라 동작이 틀린 코드), 테스트가 실패해야 한다.
- 각 go 명령은 60초 안에 끝나야 한다.
{{template "common" .}}
