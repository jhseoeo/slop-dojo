# 카드 문제 만들기

{{template "topic" .}}
## 만들 것

이 주제의 핵심 하나를 짧게 설명하는 학습 카드 하나와, 그 내용을 보여 주는 실행 예제 하나.

## 응답 필드

- `prompt`: 카드 본문 (Markdown, 한국어). 개념을 설명하고 예제가 무엇을 보여 주는지 말한다. 코드는 `인라인 코드`나 코드 블록으로 쓴다.
- `files`: 예제 파일. 경로는 `example/<이름>.go`만 (보통 `example/main.go` 하나).
- `expectedOutput`: `example/`을 `go run .`으로 실행했을 때 표준 출력 전체. 마지막 줄바꿈(`\n`)까지 정확히 같아야 한다.

## 자동 검증 규칙

- `example/`의 모든 파일: `package main`, gofmt로 정렬된 그대로, 아래 허용 패키지만 import.
- `go run .`이 10초 안에 정상 종료(종료 코드 0)하고, 표준 출력이 `expectedOutput`과 바이트 단위로 같아야 한다.
- 출력은 실행할 때마다 같아야 한다: map 순회 순서, 시간, 난수, 고루틴 스케줄링에 따라 달라지는 출력 금지.
{{template "common" .}}
