# prolang — 콘텐츠 생성·검증 파이프라인

`content/go/` 아래의 학습 문제(설명 카드, 퀴즈, 쓰기, 리뷰)를 Claude로 만들고, 실제 Go 툴체인으로
검증하고, 사람이 검토한 뒤 승인하는 CLI다. 콘텐츠 형식은 [`content/SCHEMA.md`](../content/SCHEMA.md)에 있다.

## 준비

- **Go 툴체인**: 모든 `go` 명령은 `GOTOOLCHAIN=go1.27.4`로 실행한다. 설치된 `go`가 더 낮은 버전이어도
  이 값이 있으면 1.27.4를 내려받아 쓴다. 파이프라인이 검증 중에 부르는 `go` 명령도 같은 버전으로 고정된다.
- **브라우저 툴체인 manifest**: import 허용 목록이 `toolchain/go/dist/go1.27.4/manifest.json`에 있다.
  없으면 `validate`·`approve`·`generate`가 `E_NO_MANIFEST`로 멈춘다. 저장소 루트에서 `pnpm toolchain:build`로 만든다.
- **staticcheck**: `go.mod`의 `tool` 지시어로 고정돼 있어 따로 설치하지 않는다. 처음 쓸 때 한 번 빌드한다.
- **Claude API 인증** (`generate`, `translate`만): SDK 기본 순서대로 `ANTHROPIC_API_KEY`, 없으면
  `ant auth login` 프로필을 쓴다. 모델은 Claude Opus 5.6(`claude-opus-5-6`)이다. 이 모델은 30일 데이터 보관이
  필요해서, ZDR(데이터 무보관) 조직은 따로 허용받지 않았으면 요청이 400 에러로 끝난다.

실행은 `pipeline/`에서 한다.

```sh
cd pipeline
GOTOOLCHAIN=go1.27.4 go run ./cmd/prolang validate
# 자주 쓰면 빌드해 둔다
GOTOOLCHAIN=go1.27.4 go build -o bin/prolang ./cmd/prolang
```

`--root`의 기본값은 `<repo>/content/go`, `--manifest`의 기본값은
`<repo>/toolchain/go/dist/go1.27.4/manifest.json`이다. `<repo>`는 현재 디렉터리에서 위로 올라가며
처음 만나는 `.git`이 있는 디렉터리다. 플래그는 문제 id보다 앞에 써야 한다.

TypeScript 문제는 `--lang typescript`로 검증한다(`--root`의 이름이 `typescript`면 안 적어도 된다). 기본 root는
`<repo>/content/typescript`이고 manifest는 보지 않는다. 도구는 `packages/ts-runner`에 있으니 저장소 루트에서 `pnpm install`을
먼저 하고, Node 24가 PATH에 있어야 한다. Go 명령처럼 빈 `HOME`과 허용한 환경변수만 받고, 문제의 코드를 돌릴 때는
Node의 `--permission`으로 임시 디렉터리 밖의 파일과 다른 프로세스를 막는다. `generate`와 `translate`는 프롬프트가 Go용이라
다른 언어를 받지 않는다. 규칙은 [`content/SCHEMA.md`](../content/SCHEMA.md)의 "TypeScript"에 있다.

Python 문제는 `--lang python`이다. 도구는 `packages/py-runner`에 있고 방식은 TypeScript와 같다. 컴퓨터에 Python이 없어도 된다.
레슨이 아직 없어 `content/python`도 없다. 확인용 문제로 돌려 볼 수 있다. 규칙은 같은 문서의 "Python"에 있다.

```sh
GOTOOLCHAIN=go1.27.4 go run ./cmd/prolang validate --root ../apps/web/test/fixtures/content/typescript   # 확인용 문제
GOTOOLCHAIN=go1.27.4 go run ./cmd/prolang validate --root ../apps/web/test/fixtures/content/python
```

## 명령

### `validate [--lang LANG] [--root DIR] [--manifest FILE] [--json] [id...]`

교차 참조(`E_REF`/`E_SCHEMA`)와 문제별 검증을 돌린다. id를 주면 그 문제만 본다.
`candidate`는 한국어만 있으면 되고, `approved`는 모든 텍스트에 영어가 있어야 한다.

- 출력: 문제마다 `PASS <id>`, `FAIL <id>`(아래에 `E_...` 코드와 자세한 내용), `HUMAN <id>`
  (검출 방식이 `static`인 함정이라 자동 검출 없이 사람이 봐야 함).
- `--json`: 같은 결과를 JSON 하나로 낸다 (`refErrors`, `results`).
- 종료 코드: 모두 통과 0, 하나라도 실패 1, 잘못된 플래그 2.
- Ctrl-C로 멈추면 실행 중인 `go` 명령을 죽이고 결과 없이 종료 코드 1로 끝난다.

### `approve [--lang LANG] [--root DIR] [--manifest FILE] id...`

`validate` 전체 검사를 영어 필수로 다시 돌리고, 통과한 문제만 `status`를 `approved`로 바꿔 저장한다.
거부된 문제는 아무것도 쓰지 않는다. `HUMAN` 문제도 승인할 수 있다 — `approve`를 실행하는 것이 사람 검토다.

- 출력: `APPROVED <id>` 또는 `REFUSED <id>`와 이유. 하나라도 거부되면 종료 코드 1.
- Ctrl-C로 멈추면 검사 중이던 문제와 그 뒤의 문제는 승인하지 않는다.

### `generate --type card|quiz|write|review --topic ID [--count N] [--attempts N] [--root DIR] [--manifest FILE]`

주제 하나에 대해 후보 문제를 `--count`개(기본 1) 만든다. `--topic`은 함정 id(`review`는 함정 id만)
또는 개념 id다. 새 id는 `<type>.<topic>.<nnn>`의 다음 번호다.

- 후보 하나마다 모델 응답을 `content/go/.gen-*` 임시 디렉터리에 쓰고 `validate`와 같은 검사를 돌린다.
  통과하면 `problems/<id>/`로 옮기고, 실패하면 검증 오류를 모델에게 돌려주고 다시 시도한다
  (`--attempts`, 기본 3). 다 실패한 후보는 버리고 다음 후보로 넘어간다. 반쯤 쓰인 문제는 남지 않는다.
- 생성된 문제는 `status: candidate`, 한국어만 있고 `generated`(모델, 시각)가 붙는다.
- 출력: `WROTE <id>`, `FAILED candidate <n>: <이유>`, 마지막에 `N written, M failed`.
  하나도 못 쓰면 종료 코드 1. Ctrl-C로 멈추면 그때까지 쓴 것만 남는다.
- 커리큘럼(`curriculum.json`)은 건드리지 않는다. 바퀴에 넣을 문제는 사람이 직접 적는다.

### `translate [--root DIR] [--catalog] [id...]`

한국어 원문으로 비어 있는 `en`을 채운다. id를 안 주면 영어가 빠진 문제 전부다. 이미 있는 `en`은 그대로 둔다.
번역문의 코드 조각(코드 블록, 인라인 코드)은 원문과 같아야 하고, 다르면 그 문제는 실패로 남는다.
이 자동 검사(`E_I18N`)는 코드 조각만 비교한다. 번역문의 내용이 원문과 같은 뜻인지는 보지 않는다.

- `--catalog`: 문제 대신 개념 이름, 함정 이름·요약, 단원 제목을 번역한다.
- 출력: `TRANSLATED <id>`, `SKIPPED <id>`, `FAILED <id>: <이유>`. 실패가 있으면 종료 코드 1.

## 작업 흐름

1. **함정 추가**: `content/go/pitfalls.json`에 함정을 적는다 (id, 이름·요약 한국어, 관련 개념, 난이도,
   검출 방식). 새 개념이 필요하면 `concepts.json`에도 넣는다.
2. **생성**: `prolang generate --type review --topic <함정 id> --count 5` 처럼 후보를 만든다.
3. **검증**: `prolang validate`로 저장소 전체가 통과하는지 확인한다 (손으로 고친 뒤에도 다시 돌린다).
4. **git diff 검토**: 새 문제 디렉터리를 직접 읽는다. 자동 검증은 "정답이 실제로 맞다, 버그가 실제로
   드러난다, 고친 코드는 깨끗하다"까지만 보장한다. 문제가 배울 만한지, 지문과 해설이 정확하고 간결한지,
   코드가 실무에 있을 법한지, 주석이 정답을 흘리지 않는지는 사람이 본다. 마음에 안 들면 고치거나 디렉터리를 지운다.
5. **번역**: `prolang translate` (필요하면 `prolang translate --catalog`). 영어는 표본만 훑어본다.
6. **승인**: `prolang approve <id>...`. 웹 앱은 `approved` 문제만 쓴다. 바퀴에 넣을 문제는
   `curriculum.json`에 적는다.
7. 커밋한다.

`content/go/`의 첫 바퀴(map: 카드 → 퀴즈·쓰기 → nil map 리뷰)는 생성기 없이 손으로 쓴 기준 예시다.
문제의 결과 분량과 어조를 맞출 때 참고한다.

## 비용 감 잡기

- `generate`: 후보 1건당 Opus(`claude-opus-5-6`, effort high) 호출 1~3회(`--attempts`만큼, 검증을 통과하면
  거기서 멈춤). 호출마다 응답은 스트리밍이고 출력 한도는 64k 토큰(생각 포함)이다. 큰 `--count`는 처음엔
  작게 돌려 통과율을 보고 늘린다.
- `translate`: 문제 1건당 1회, `--catalog`는 전체 1회.
- 모델 출력이 끝내 응답 스키마에 맞지 않으면 API가 `stop_reason: "schema_enforcement_failed"`로 멈춘다. 그 응답은
  버리지만 요금은 나온다. `generate`는 `--attempts` 안에서 같은 요청을 다시 보내고, `translate`는 그 문제를
  `FAILED`로 남기니 다시 실행하면 된다.
- `validate`·`approve`는 API를 부르지 않는다. 대신 문제마다 `go` 명령을 여러 번 실행한다
  (쓰기 문제는 오답 수에 비례). 첫 실행은 staticcheck 빌드와 빌드 캐시 때문에 더 오래 걸린다.

## 테스트

```sh
cd pipeline
GOTOOLCHAIN=go1.27.4 go test ./... && GOTOOLCHAIN=go1.27.4 go vet ./...
```

자동 테스트는 실제 API를 부르지 않는다 (모델은 가짜 구현). 실제 Claude API 호출 테스트는
`PROLANG_LIVE=1`일 때만 돈다.

```sh
PROLANG_LIVE=1 GOTOOLCHAIN=go1.27.4 go test ./internal/llm/ -run Live
```

`cmd/prolang`의 `TestRepositoryContentValidates`는 저장소의 실제 `content/go`를 검증하므로 manifest가
필요하다 (없으면 건너뛴다). `content/typescript`는 `TestRepositoryTypeScriptContentValidates`가 본다. `TestRepositoryContentRoundTrips`는 손으로 쓴 JSON이 저장 형식(2칸 들여쓰기,
끝 줄바꿈, 필드 순서)과 바이트 단위로 같은지 확인한다. 이 테스트가 실패하면 `approve`·`translate`가
파일을 다시 쓸 때 diff가 생긴다는 뜻이다.

## 보안

- 모델이 쓴 코드는 이 컴퓨터에서 그대로 빌드·실행된다 (`go run`, `go test`, staticcheck).
- 실행 환경은 허용 목록 방식이라 API 키 같은 비밀 환경 변수는 넘어가지 않고, `HOME`은 매번 새 임시
  디렉터리다. 명령마다 시간 제한(60초, 프로그램 실행 10초)이 있고 넘으면 프로세스 그룹째 죽인다.
- **네트워크와 파일 시스템은 격리되지 않는다.** 생성 코드는 사용자 권한으로 파일을 읽고 쓰고 네트워크에
  접근할 수 있다. 모델에 넘기는 주제와 함정 설명(프롬프트에 그대로 들어간다)을 직접 확인하고,
  출처를 모르는 텍스트를 넣지 않는다.
- 강제 종료로 남은 `content/go/.gen-*` 디렉터리는 지워도 된다 (`.gitignore`에 들어 있다).
- 프로세스마다 staticcheck를 한 번 빌드해 시스템 임시 디렉터리의 `prolang-staticcheck-*`에 둔다.
  실행이 끝난 뒤 남아 있는 것은 지워도 된다.
