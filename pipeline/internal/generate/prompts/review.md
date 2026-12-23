# 코드 리뷰 문제 만들기

> 이전 형식의 프롬프트다. 새 형식(tests/, hidden/, 요약, 지시)으로 다시 쓰기 전까지 `generate`는 review를 만들지 않는다.

{{template "topic" .}}
## 만들 것

AI가 쓴 것처럼 자연스러운 Go 코드에 위 함정을 심고, 학습자가 그 버그를 찾아 설명하게 하는 리뷰 문제 하나. 코드와 주석으로 버그나 정답을 드러내지 않는다.

## 응답 필드

- `prompt`: 지문 (Markdown, 한국어). 코드가 하려는 일을 설명하고 문제를 찾으라고 한다. 함정 이름은 쓰지 않는다.
- `files`: 아래 디렉터리에만 둔다. 경로는 `<디렉터리>/<이름>.go` 한 단계만 허용한다.
  - `code/`: 함정을 심은 코드 (예: `code/main.go`).
  - `fixed/`: code/를 고친 코드. code/와 같은 파일 이름을 쓴다.
  - `detect/`: 버그를 드러내는 테스트 (예: `detect/main_test.go`). 학습자에게 보이지 않는다.
- `issues`: 심은 버그 목록 (1개 이상).
  - `pitfall`: 항상 `{{.ID}}`.
  - `file`: code/ 안의 파일 이름 (예: `main.go`).
  - `startLine`, `endLine`: 그 파일에서 버그가 있는 줄 범위 (1부터 세고 양 끝 포함). 버그 전체를 덮되 너무 넓지 않게.
  - `explanation`: 왜 버그인지, 어떻게 고치는지 한국어 설명.

## 정답 줄 밖에서 받아 줄 줄

새 리뷰를 쓸 때마다 살핀다. 이 응답 형식에는 칸이 없으니 `problem.json`의 `alsoLines`에 적는다 (`content/SCHEMA.md`의 Issue).

- 정답을 아는 사람이 맞는 지시를 다른 줄에 적을 수 있는지 `code/`를 처음부터 끝까지 한 줄씩 읽는다. 값을 견주는 줄, 돌려주는 줄, 없앨 함수를 부르는 줄, 고친 코드가 들어갈 줄을 빠뜨리지 않는다.
- 그 줄에 적을 지시를 한 줄 써 보고 그대로 고친 코드가 `hidden/`을 통과하는지 돌려 본다. 통과하지 않으면 받지 않는다.
- 줄마다 받아 주는 이유를 `why`에 한 줄로 적는다. 정답 줄 옆이라는 것은 이유가 되지 않는다.
- 잘못 읽은 사람이 의심할 맞는 줄은 받지 않는다. 한 줄은 정답 하나에만 적는다.

## 자동 검증 규칙

- code/의 모든 파일: `package main`, gofmt로 정렬된 그대로, 아래 허용 패키지만 import, `_test.go`가 아님. `go build`가 성공해야 한다.
- fixed/의 모든 파일: `package main`, gofmt로 정렬된 그대로, `_test.go`가 아님. `go vet`과 staticcheck가 아무것도 출력하지 않아야 한다 (쓰지 않는 함수·변수 금지).
- detect/의 파일: `package main`, gofmt로 정렬된 그대로, 이름이 `_test.go`로 끝남. code/나 fixed/와 같은 파일 이름 금지. detect/는 호스트에서만 돌리므로 `runtime` 등 표준 라이브러리 전체를 import할 수 있다.
- 각 issue의 줄 범위는 그 파일 안에 있어야 한다.
- detect/가 있으면 fixed/ + detect/에서 `go test -race`가 통과해야 한다.
- 각 go 명령은 60초 안에 끝나야 한다.
{{template "common" .}}
