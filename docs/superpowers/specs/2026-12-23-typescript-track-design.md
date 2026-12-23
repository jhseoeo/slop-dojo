# 두 번째 언어 TypeScript — 설계 문서

- 작성일: 2026-12-23
- 상태: 초안. 이 문서의 2~4장이 첫 레슨을 쓰는 기준이고, 5~8장의 바탕은 이번에 만든다.
- 바탕: `2026-12-15-structure-and-instruction-design.md`(이하 "기존 설계"). 문제 유형, 채점, 숙련도, 도감 규칙은 그대로 쓴다. 이 문서는 TypeScript에서 달라지는 것만 적는다.

표기: **[결정]** 오너가 정함, **[제안]** Claude가 정하고 오너가 고칠 수 있음, **[빌더]** 만드는 사람이 정해도 됨.

---

## 1. 누구에게 무엇을

대상은 TypeScript를 다 배울 생각은 없지만 AI에게 TypeScript 코드를 시키는 개발자다. AI가 짠 코드에서 요청과 어긋난 곳을 읽어 내고 한 줄로 고치게 할 수 있으면 끝이다. [결정]

- 이번 라운드는 설계와 바탕까지다. 레슨은 다음 라운드에 쓰고, 그때까지 화면에서 TypeScript는 "준비 중"이다. [결정] (같은 날 다음 라운드에 첫 레슨을 쓰고 열었다. 10장)
- 문법 순서로 가르치지 않는다. 코드 읽기에 필요한 문법은 그 구조의 카드에서 만난다. [제안]
- `tsc`의 strict, 흔한 eslint 규칙, 흔한 테스트가 바로 잡는 실수는 문제로 내지 않는다. 그런 실수는 에러를 AI에게 붙여 넣으면 고쳐진다. [결정]

"흔한 규칙"은 eslint 추천 묶음과 typescript-eslint의 `strictTypeChecked`, `stylisticTypeChecked`로 정한다. 추천 묶음보다 넓게 잡았다. 넓은 쪽을 통과하면 어느 팀의 설정에서도 대체로 조용하다. 규칙 하나만 푼다. `restrict-template-expressions`는 템플릿 문자열에 숫자를 넣는 흔한 코드도 막아서 숫자를 허용한다(추천 묶음의 값과 같다). [제안]

## 2. 구조 여섯과 관례 셋 [제안]

가르치는 순서대로 적는다.

| 순서 | id | 이름 | AI 코드가 요청과 어긋나는 모양 |
| --- | --- | --- | --- |
| 1 | `erased-types` | 타입은 실행할 때 없다 | 이름과 가입일만 돌려 달라고 했는데 비밀번호까지 나간다. 가격이 문자열로 오면 더하지 않고 이어 붙인다 |
| 2 | `empty-values` | undefined, null, 없는 필드는 서로 다르다 | 지운 항목이 JSON에서 빠져 서버에서는 안 지워진다 |
| 3 | `shallow-copy` | 복사는 한 겹만 된다 | 한 사용자의 알림을 껐는데 기본 설정이 바뀐다 |
| 4 | `reference-equality` | 객체는 내용이 같아도 다른 값이다 | 같은 좌표를 두 번 센다 |
| 5 | `promise-started` | Promise는 만들 때 이미 시작된 일이다 | 한 통씩 보내 달라고 한 문자가 한꺼번에 나간다. 실패한 뒤에도 남은 변환이 도는데 임시 폴더를 지운다 |
| 6 | `await-gap` | await하는 동안 다른 코드가 돈다 | 통화마다 한 번만 물어보라고 했는데 은행에 두 번 묻는다 |

관례는 구조 사이에 끼운다.

| id | 이름 | 언제 |
| --- | --- | --- |
| `map-for-keys` | 키가 데이터면 Map을 쓴다 | 2 다음. 객체는 숫자처럼 생긴 키를 작은 수부터 앞에 세운다 |
| `readonly-input` | 바꾸지 않을 입력은 readonly로 받는다 | 3 다음. `sort`와 `push`가 타입 오류가 된다 |
| `exhaustive-never` | union은 빠진 경우를 `never`로 남긴다 | 6 다음. 항목이 늘 때 `default`는 조용히 넘어간다 |

### 순서를 이렇게 정한 이유

- 1이 먼저다. 다른 언어에서 온 사람이 TypeScript에서 가장 크게 잘못 읽는 자리다. 읽는 데 필요한 문법도 `interface`와 `as` 정도라 첫 레슨에 맞는다.
- 2는 1에서 이어진다. 밖에서 온 `null`과 안에서 쓰는 `undefined`가 만나는 곳이다.
- 3과 4는 한 묶음이다. 객체 둘이 같은 것을 가리킨다는 그림이 있어야 "내용이 같아도 다르다"가 읽힌다.
- 5가 6보다 앞이다. `await`가 일을 시작하는 말이 아니라는 것을 알아야 `await` 사이가 비어 있다는 말도 읽힌다.

### Go 레슨과 겹치는 생각

| TypeScript | 닮은 Go 레슨 | 무엇이 다른가 (레슨의 중심) |
| --- | --- | --- |
| `erased-types` | 없음 | Go는 `json.Unmarshal`이 타입에 맞지 않는 값을 에러로 돌려준다. TypeScript의 `as`는 아무 일도 하지 않는다 |
| `empty-values` | `zero-value` | Go는 값을 안 넣은 자리도 zero value로 찬다. TypeScript는 빈자리가 세 가지고, JSON으로 바꿀 때 하나만 남는다 |
| `shallow-copy` | `value-copy`, `slice-window` | Go의 대입은 struct를 복사한다. TypeScript의 대입은 아무것도 복사하지 않고, 복사하려고 쓴 spread도 한 겹에서 멈춘다 |
| `reference-equality` | 없음 | Go의 struct는 `==`와 map의 키에서 필드 값으로 비교된다. TypeScript는 반대다 |
| `promise-started` | 고루틴(아직 레슨 없음) | Go는 `go`를 붙여야 따로 돈다. TypeScript는 함수를 부르는 것만으로 시작된다 |
| `await-gap` | 고루틴(아직 레슨 없음) | Go는 두 고루틴이 어느 줄에서든 겹친다. TypeScript는 `await`에서만 끼어들 수 있어서 볼 곳이 정해져 있다 |

레슨 글에는 Go를 말하지 않는다. TypeScript만 하는 사람도 읽는다. 이 표는 쓰는 사람이 Go 레슨을 옮겨 적지 않으려고 보는 것이다. `promise-started`의 첫 카드만 예외다. 다른 언어의 비동기를 아는 사람은 함수를 부르는 것만으로 시작된다는 데서 틀리기 때문에 Python, Go, C#과 한 문장씩 견준다.

## 3. 돌려 본 결과

후보마다 AI가 쓸 법한 코드, 요청만 보고 쓸 법한 테스트, 요청을 끝까지 보는 숨은 테스트, 고친 코드를 만들어 돌렸다. 도구는 typescript 6.0.3, eslint 10.17.0, typescript-eslint 8.77.0, vitest 5.1.2다. `noUncheckedIndexedAccess`와 `exactOptionalPropertyTypes`까지 켜도 결과는 같았다. 코드는 `apps/web/test/fixtures/content/typescript/`에 있고 파이프라인 테스트가 계속 검증한다. `exhaustive-never`만 fixture가 없다. 숨은 테스트로 드러나는 어긋남이 아니라 나중에 항목이 늘 때의 이야기라서다.

| 코드 | strict tsc | eslint | 보이는 테스트 | 숨은 테스트가 받은 값 (바라는 값) |
| --- | --- | --- | --- | --- |
| `erased-types.001` | 통과 | 통과 | 통과 | `email`과 `passwordHash`가 JSON에 있다 (이름과 가입일만) |
| `erased-types.002` | 통과 | 통과 | 통과 | `"012003000"` (4200) |
| `empty-values.001` | 통과 | 통과 | 통과 | `{}` (`{"bio":null}`) |
| `shallow-copy.001` | 통과 | 통과 | 통과 | 다음 사용자의 push가 `false` (`true`) |
| `reference-equality.001` | 통과 | 통과 | 통과 | 3 (2) |
| `promise-started.001` | 통과 | 통과 | 통과 | 한 번에 3통 (1통) |
| `promise-started.002` | 통과 | 통과 | 통과 | 폴더를 지울 때 1개가 돌고 있다 (0개) |
| `await-gap.001` | 통과 | 통과 | 통과 | 은행에 2번 묻는다 (1번) |
| `map-for-keys.001` | 통과 | 통과 | 통과 | `["3", "20"]` (`["20", "3"]`) |
| `readonly-input.001` | 통과 | 통과 | 통과 | 출발 명단의 순서가 바뀐다 (그대로) |

고친 코드는 열 개 모두 네 가지 검사를 통과한다. 관례의 근거도 돌려 봤다. 매개변수를 `readonly`로 받으면 `.sort()`와 `.push()`가 TS2339가 된다. union에 항목을 하나 더하면 `default`로 받은 `switch`는 `tsc`가 조용하고, `never`로 남긴 쪽은 TS2322가 난다.

### 버린 후보

| 후보 | 잡는 도구 또는 버린 이유 |
| --- | --- |
| `forEach`에 async 함수 넘기기 | `no-misused-promises` |
| `await` 빠뜨리기 | `no-floating-promises` |
| `try` 안에서 `await` 없이 `return` | `return-await` |
| 메서드를 떼어 넘겨 `this`를 잃기 | `unbound-method` |
| `any`를 그대로 받기 | `no-unsafe-assignment` |
| `\|\|`로 기본값 넣기 (0이 사라진다) | `prefer-nullish-coalescing` |
| 원인을 버리고 새 에러 던지기 | `preserve-caught-error` |
| 빈 배열의 첫 항목 | `noUncheckedIndexedAccess` |
| 비교 함수 없는 숫자 `sort` | 도구는 안 잡지만 두 자리 수를 넣은 테스트 하나로 드러난다. 함수 하나의 버릇이다 |
| 바뀌는 `let`을 읽는 closure | 도구는 안 잡지만 AI가 거의 쓰지 않는 모양이고 언어마다 비슷하다 |
| `Date`의 시간대, 소수 계산 | 라이브러리와 숫자 형식의 이야기다. 어느 언어에나 있다 |

## 4. 레슨과 용어

- 레슨 하나는 기존 설계대로 카드 → 퀴즈나 리뷰 → 평가다. 구조마다 리뷰를 다섯 개쯤 두고, 그중 하나는 고칠 것이 없는 문제(`clean`)로 쓴다. [제안]
- 쓰기 문제(`write`)는 선택이다. 문법을 손으로 익히는 자리라 구조마다 둘 필요는 없다. [제안]
- 출력 퀴즈는 `console.log`가 찍는 모양을 묻지 않는다. 배열과 객체를 찍는 모양은 도구마다 다르다. 값을 하나씩 찍게 쓴다. [제안]
- 용어는 원어로 쓴다. undefined, null, Promise, async, await, spread, union, narrowing, generic, closure, readonly가 원어다. 배열, 참조, 복사는 한국어로 쓴다. object는 처음에 "객체"로 썼다가 원어로 바꿨다. 표는 `DESIGN.md` "용어 표기"에 있다. [결정: 2026-12-22 용어 지적을 따름]

## 5. Go만 전제로 한 곳 [빌더]

찾은 곳을 모두 적는다. "이번"은 이번 라운드에 바꾸는 것, "그대로"는 이미 언어와 상관없이 도는 것이다.

### 데이터와 규칙

| 곳 | 전제 | 어떻게 |
| --- | --- | --- |
| DB `round_progress`, `attempt`, `skill`, `round_extras` | `language` 열이 이미 있고 기본 키에 들어 있다. 옛 행은 `go`다 | 그대로. 마이그레이션 없음 |
| DB `grading_usage` | 하루 채점 한도. 언어가 없다 | 그대로. 한도는 사람마다 하나다 (6장) |
| `mastery/*`, `progress/*` | 숙련도와 복습 순서. 언어를 받는다 | 그대로 |
| `languages.ts` | TypeScript는 `soon` | 그대로. e2e만 여는 스위치를 둔다 (8장) |
| 콘텐츠 JSON 형식 | 언어 말이 없다 | 그대로. 파일 확장자와 테스트 이름의 뜻만 언어별 (`SCHEMA.md`) |

### 파이프라인

| 곳 | 전제 | 어떻게 |
| --- | --- | --- |
| `validate/*` | `.go`, `_test.go`, `package main`, gofmt, `go/parser`, `go vet`, staticcheck, `-race`, `go test -json` | 이번. 규칙은 그대로 두고 도구를 부르는 자리만 `language`로 뺀다 (7장) |
| `gotool` | 파일 읽기와 임시 폴더가 Go 모듈 | 이번. 명령 실행과 폴더 만들기를 나눠 TypeScript도 쓴다 |
| `cmd/prolang` | 기본 root가 `content/go`, manifest 필수 | 이번. `--lang`을 더한다. TypeScript는 manifest를 보지 않는다 |
| `generate`, `translate` | 프롬프트가 Go 교육자, Go 용어 | 이번에는 막는다. TypeScript root를 주면 에러로 끝난다. 쓸 때 언어별 프롬프트를 만든다 |

### 실행기

| 곳 | 전제 | 어떻게 |
| --- | --- | --- |
| `packages/go-runner`의 결과 타입, 오류 코드, 기본 한도 | 언어와 상관없는데 Go 패키지 안에 있다 | 이번. `packages/runner`로 옮기고 두 실행기가 쓴다 |
| `runner/factory.ts` | Go만 만든다 | 이번 |
| `OutcomePanel`의 "못 쓰는 패키지" | Go의 import 목록 | 그대로. TypeScript 실행기는 이 결과를 내지 않는다. 없는 모듈은 타입 오류로 나온다 |

### 화면

| 곳 | 전제 | 어떻게 |
| --- | --- | --- |
| `code/highlight.ts`, `content/views.ts` | `highlightGo` | 이번. 파일 확장자로 문법을 고른다 |
| `learn/WriteStep.tsx` | CodeMirror `go()` | 이번. 언어별 문법. TypeScript 문법은 그 언어를 여는 사람만 받는다. 들여쓰기는 편집기 기본값(공백 두 칸)이 prettier와 같아 손대지 않는다 |
| `content/build.ts` | `.go`만 읽는다 | 이번 |
| `messages`의 `round.optional.body` | "Go 문법을" | 이번. 언어 이름을 넣는다 |
| `messages`의 `review.instructionPlaceholder` | 예시가 nil | 이번. 언어마다 예시를 따로 둔다 |
| 언어 고르기 화면의 소개와 예시 코드 | Go slice | 그대로. TypeScript를 여는 라운드에 예시를 고른다 |
| `/dex`, `/`, 옛 주소 redirect | 고른 적이 없으면 Go | 그대로 |

### 채점 지시문

| 곳 | 전제 | 어떻게 |
| --- | --- | --- |
| `GRADER_SYSTEM`, `BRIEF_GRADER_SYSTEM` | "Go code review", "Go convention", "in Go", "Go structure" | 이번. 언어를 받는 함수로 바꾼다. Go를 넣은 글은 지금과 글자까지 같다 |
| `feedbackRules` | 용어 목록이 Go | 이번. 언어별 용어 |
| `INSIDE`(정답을 말한 피드백을 거르는 말) | Go 말 위주 | 이번. TypeScript는 자기 말을 더한다. Go의 식은 그대로 |

Go로 보내는 글이 그대로인지는 지시문의 sha256을 단위 테스트에 박아 지킨다. 저장해 둔 모델 응답으로 판정을 다시 돌리는 테스트(`grading-recorded.test.ts`)도 그대로 통과해야 한다.

## 6. 언어가 둘일 때 [제안]

- **진도와 오늘 복습은 언어마다 따로다.** 지금 주소가 이미 `/learn/<언어>/today`다. 섞으면 두 문법을 번갈아 읽게 되고, 하나를 쉬는 사람에게 밀린 복습이 쌓여 보인다.
- **도감도 언어마다 한 장이다.** `/dex/<언어>`. 구조 이름이 비슷해도 합치지 않는다. TypeScript의 복사를 안다고 Go의 복사를 아는 것은 아니다.
- **마지막에 고른 언어로 연다.** `/`와 `/dex`는 지금처럼 마지막으로 한 언어로 보낸다.
- **다른 언어로 가는 길은 트랙 화면 제목 옆에 하나 둔다.** 열린 언어가 둘 이상일 때만 나오는 글자 링크고, 그 언어에 오늘 할 복습이 있으면 개수를 붙인다(`TypeScript · 복습 3`). 알림이나 배지는 쓰지 않는다.
- **하루 채점 한도는 같이 쓴다.** 비용은 사람마다 나고, 언어마다 주면 언어를 늘릴 때마다 한도가 는다.

링크와 개수는 TypeScript를 열면서 만들었다. 개수는 `TypeScript · 복습 3개`로 쓴다. 도감 제목 옆에도 개수 없는 링크를 두었고, 헤더의 도감 링크는 보고 있는 언어의 도감으로 간다.

## 7. 검증기 [빌더]

Go와 같은 규칙을 같은 뜻으로 돌린다. 도구는 `packages/ts-runner`에 버전을 고정해 두고 파이프라인이 Node로 부른다. 브라우저도 같은 타입 검사와 같은 테스트 실행 코드를 쓴다.

| 규칙 | Go | TypeScript |
| --- | --- | --- |
| 형식 | gofmt (`E_GOFMT`) | prettier 기본값 (`E_FORMAT`) |
| import | 실행기에 있는 표준 라이브러리 | 옆 파일(`./name`)과, 테스트에서만 `vitest` |
| 시작 파일 | `package main` | `main.ts` |
| 컴파일 | `go build` | `tsc`의 strict |
| 테스트 | `func TestXxx` | `test("이름", ...)`. 이름은 글자로 적는다. 숨은 테스트는 이 이름으로 가리킨다 |
| `fixed/` | `go vet`, staticcheck | `tsc`, eslint |
| 엄격한 테스트 | `-race` | 아무도 받지 않은 reject가 있으면 실패. 끝나지 않는 Promise를 기다려도 실패 |
| 리뷰의 `code/` | vet을 돌리지 않는다 | `tsc`와 eslint가 조용해야 한다 (`E_TOOL_CATCHES`) |

마지막 줄만 뜻이 다르다. 오너 원칙("도구가 잡는 버그는 문제로 내지 않는다")을 검증기가 직접 지키게 했다. Go에도 넣을 수 있지만 이미 승인한 문제를 다시 봐야 해서 이번에는 두었다.

- TypeScript는 6.0.3이다. 7은 컴파일러가 네이티브라 브라우저에서 돌지 않고, typescript-eslint 8.77.0도 6.1 미만을 요구한다.
- eslint, prettier, 진짜 vitest는 검증과 테스트에만 쓴다. 사이트에는 싣지 않는다.
- 돌리는 코드에는 Go처럼 빈 `HOME`과 허용한 환경변수만 준다. Node의 `--permission`으로 자기 폴더 밖의 파일과 다른 프로세스도 막는다. 네트워크는 Go와 같이 열려 있다.

## 8. 브라우저 실행기 [빌더]

- `LanguageRunner`(prepare, run, test, cancel, dispose)를 구현한다. 화면은 Go와 같은 결과를 받는다.
- **타입 검사**는 사이트의 worker 하나가 맡고 계속 살아 있는다. `typescript.js`와 `lib.*.d.ts`를 사이트의 정적 파일로 두고 sha256을 확인한 뒤 읽는다. 외부 호스팅과 유료 서비스는 없다.
- **실행**은 매번 새로 만드는 격리된 자리에서 한다. `sandbox="allow-scripts"`만 준 iframe은 출처가 사이트와 달라서 쿠키, 저장소, 부모의 DOM에 닿지 못한다. CSP의 `default-src 'none'`이 네트워크를 막는다. 코드는 그 안의 worker에서 돌아서 끝없이 돌아도 화면이 멈추지 않는다.
- 사이트와 출처가 같은 worker에서 바로 돌리는 방법은 버렸다. 그 안의 `fetch`에는 로그인 쿠키가 실린다.
- 시간 제한과 취소는 iframe을 지워서 한다. worker도 함께 없어진다.
- 테스트 이름은 돌리기 전에 글만 보고 센다. 코드가 중간에 멈춰서 결과가 없는 테스트도 실패로 나온다.
- 비교는 vitest의 `@vitest/expect`를 그대로 쓴다. 흉내 낸 비교는 틀린 답을 통과시킬 수 있다.
- e2e에서만 TypeScript를 여는 환경변수를 두었다가 TypeScript를 열면서 지웠다.

## 9. 위험

- **채점.** TypeScript 지시문은 API로 돌려 보지 못했다. 첫 레슨의 사례는 앱이 보내는 글을 그대로 Haiku 서브에이전트에 주고 확인했다. 앱은 구조화 출력과 다른 설정으로 부르니 결과가 똑같다는 보장은 없다. [결정: API 금지]
- **console 출력.** Promise의 상태는 JavaScript로 볼 수 없어서 끝난 Promise도 `<pending>`으로 찍힌다. 문제에서 Promise를 바로 찍지 않는다.
- **버전.** TypeScript 6 계열은 마지막 JavaScript 컴파일러다. 나중에 7의 문법이 필요해지면 wasm 빌드를 찾아야 한다. 이 문서의 구조 여섯은 새 문법과 상관이 없다.

## 10. 다음 순서 [제안]

1. `erased-types` 레슨 하나를 카드부터 평가까지 쓴다. fixture의 두 코드가 출발점이다.
2. 채점 사례를 모아 TypeScript 지시문을 실제 모델로 확인한다.
3. 언어 사이의 링크를 만들고 TypeScript를 연다.
4. 나머지 구조를 순서대로 쓴다.

1~3은 2026-12-23에 끝냈다. 레슨은 fixture를 옮기지 않고 새 상황으로 썼다(`content/typescript`). 4는 `promise-started`까지 썼고 다음은 `await-gap`이다.
