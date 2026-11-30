{{define "topic"}}## 주제

{{if .Pitfall -}}
함정 `{{.ID}}`: {{.Name}}
- 설명: {{.Summary}}
- 관련 개념: {{.Concepts}}
- 검출 방식: {{.Detection}}
{{- else -}}
개념 `{{.ID}}`: {{.Name}}
{{- end}}
{{end}}

{{define "common"}}
## 모든 코드에 공통

- 모든 Go 파일은 gofmt로 정렬된 그대로 낸다 (탭 들여쓰기, 정렬된 import, 파일 끝 줄바꿈).
- 학습자에게 보이는 코드가 import할 수 있는 패키지는 다음뿐이다: {{.Allowed}}
- 대상: Go 문법은 알지만 AI가 쓴 코드를 읽고 검토하는 법을 배우는 개발자. 표준 수준의 짧고 실무에 있을 법한 코드로 쓴다.
- 텍스트 필드는 모두 한국어로 쓴다.

## 이미 있는 같은 주제 문제

다음과 겹치지 않는 다른 상황을 고른다.
{{range .Existing}}
- {{.}}
{{- else}}
- 없음
{{- end}}
{{end}}
