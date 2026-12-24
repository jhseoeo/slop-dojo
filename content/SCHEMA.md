# 콘텐츠 형식

학습 문제는 코드가 아니라 데이터다. `content/<언어>/` 아래의 JSON과 소스 파일(`.go`, `.ts`)이 전부이고,
`pipeline/`의 `prolang` CLI가 이를 생성·검증·승인한다. 웹 앱은 `status == "approved"`인 문제만 쓴다.

JSON 형식과 검증 규칙의 뜻은 언어와 상관없이 같다. 이 문서는 Go의 도구 이름으로 규칙을 적고,
TypeScript, Python, Rust에서 그 자리에 무엇이 오는지는 맨 끝의 언어별 절에 모았다.

## 디렉터리 구조

```
content/go/
  concepts.json            개념 목록 (배열)
  pitfalls.json            Go 구조·관용구 목록 (배열). 내부 이름은 pitfall로 유지한다
  curriculum.json          단원·회차 구성 ({ "units": [...] })
  problems/<문제 ID>/
    problem.json           문제 메타데이터 (아래 Problem)
    <유형별 하위 디렉터리>/  .go 파일
```

- 문제 디렉터리 이름은 문제 ID와 같아야 한다.
- JSON은 엄격하게 읽는다. 모르는 필드가 있으면 로드가 실패한다.
- `problem.json`은 2칸 들여쓰기 + 끝 줄바꿈으로 저장한다 (`SaveProblem`, git diff를 깔끔하게 하려는 것).

## 글에 쓰는 말

배우는 사람이 읽는 글은 한국 개발자가 옆 사람에게 말할 때 쓰는 낱말로 적는다. 뜻이 맞아도 말로는 안 쓰는 낱말은 읽다가 걸린다.

| 쓰지 않는다 | 쓴다 |
| --- | --- |
| 견주다, 견줘 보다 | 비교하다, 비교해 보다 |
| (순서대로) 늘어놓다 | 정렬하다. `*list`처럼 하나씩 넘기는 것은 풀어서 넘기다 |
| 글(코드의 `string`, `str`을 말할 때) | 문자열. 내용이 JSON이면 JSON. 사람이 읽을 안내문은 글이라고 해도 된다 |
| 단추 | 버튼 |

- 새로 쓰는 글은 해설, `instruction`, `gradingNote`까지 모두 이 표를 따른다. 이미 열린 문제에서 채점하는 모델이 읽는 글(issue의 `explanation`, `instruction`, `gradingNote`와 조건 쓰기의 `conditions`)은 낱말 때문에 고치지 않는다. 고치면 채점을 다시 확인해야 한다.
- 배우는 사람이 "비교해 줘"라고 쓰든 "견줘 줘"라고 쓰든 채점은 같아야 한다. 답을 거르는 낱말표(`apps/web/src/grading/language.ts`, `telling.ts`)에서는 빼지 않는다.
- `apps/web/test/terms.test.ts`가 채점에 들어가지 않는 글에서 앞의 두 낱말을 막는다.
- 프로그래밍 용어의 표기는 `DESIGN.md` "용어 표기"를 따른다.
- 고루틴을 다루는 글은 `wg.Go`와 `go`로 시작하는 일을 "고루틴을 띄우다", `mu.Lock()`부터 `mu.Unlock()`까지를 "잠그다, 잠금"이라고 적는다. 물건을 말할 때는 mutex, 코드에 나온 타입은 `sync.Mutex`, `sync.WaitGroup`이다. 채널은 "보내다, 받다"로 쓰고, 채널이 받기 전에 담아 둘 수 있는 수는 새 말을 만들지 말고 "두 개까지 보내 둘 수 있다"처럼 풀어 쓴다.

## 유형별 파일 배치

| 유형 | 하위 디렉터리 | 내용 | 학습자에게 보이는가 |
| --- | --- | --- | --- |
| `card` | `example/` | 카드 예제. 실행 출력이 `expectedOutput`과 같아야 한다 | 보임 |
| `quiz` | `code/` | 퀴즈 코드. 실행 출력이 `choices[answer]`와 같아야 한다 | 보임 |
| `write` | `starter/` | 학습자가 받아서 고치는 코드 | 보임 |
| | `solution/` | 정답 코드 | 첫 출시에는 안 보임 (앱이 정답 공개용으로 쓸 수 있다) |
| | `tests/` | 채점용 테스트. 브라우저에서 `starter/`(학습자가 고친 것)와 함께 돈다 | 숨김, 배포됨 |
| | `wrong/<n>/` | 흔한 오답(1개 이상). 검증 전용 | 배포 안 함 |
| `review` | `code/` | AI가 짠 코드 (지적할 것이 들어 있다) | 보임 |
| | `before/` | `change`인 리뷰만. AI가 바꾸기 전의 파일 | 보임 (바뀐 줄로) |
| | `tests/` | 보이는 테스트 | 보임 |
| | `hidden/` | 요청을 담은 숨은 테스트. issue의 `hiddenTests`가 가리키는 `TestXxx`가 여기 있다 | 배포 안 함 |
| | `fixed/` | 모든 지적을 고친 코드 | 배포 안 함 |
| | `examples/` (선택) | 받은 코드가 언제 어긋나는지 보여 주는 파일. issue의 `example`이 가리킨다 | 틀린 답을 낸 뒤에만 |
| `brief` | `code/` (선택) | 읽기만 하는 주변 코드 | 보임 |
| | `wrong/<n>/` (선택) | 조건을 빼고 맡겼을 때 AI가 짤 만한 코드 | 배포 안 함 |
| | `fixed/` (선택) | 조건을 모두 지킨 코드 | 배포 안 함 |
| | `tests/`, `hidden/` (선택) | 요청만 보고 쓸 만한 흔한 테스트, 조건을 보는 테스트 | 배포 안 함 |

- 지문(`prompt`)에는 코드를 다시 쓰지 않는다. 앱이 그 유형의 코드 디렉터리(`example/`, `code/`, `starter/`)
  파일을 지문 옆에 보여 준다.
- 리뷰의 지문은 첫 문단이 요청을 여는 말이고, 코드 설명은 빈 줄 뒤에 목록으로 적는다. 화면은 첫 문단, 요청, `코드 설명` 순서로 보여 준다.
  설명을 첫 문단에 이어 쓰면 AI에게 시킨 말처럼 읽힌다.
  코드 설명에는 가리키는 것을 적는다. "`remove`는 그 값을 뺀다"가 아니라 "괄호 안의 값을 뺀다"처럼 쓰고, 테스트에만 나오는 이름은 쓰지 않는다. 답을 알려 주는 말(어떻게 찾는지 등)은 덧붙이지 않는다.
- "배포 안 함"인 디렉터리는 파이프라인 검증에만 쓰고 웹 앱에 싣지 않는다.

## ID 규칙

- 문제 ID: `<type>.<topic>.<nnn>`. 예: `review.goroutine-leak.001`, `brief.slice-window.001`.
  - `type` ∈ `card|quiz|write|review|brief`이고 `problem.json`의 `type`과 같아야 한다.
  - `topic`은 함정 id 또는 개념 id (kebab-case 소문자·숫자). 여러 파일에 걸친 변경 리뷰는 `change`다. id는 답을 열기 전에도 브라우저로 가서, 구조 이름을 넣으면 답이 보인다.
  - `nnn`은 3자리 숫자.
- 개념·함정 id는 kebab-case이고 각각 목록 안에서 유일해야 한다.

## 상태

`candidate` → (사람 검토) → `approved`. 웹 앱은 `approved`만 쓴다.
`approved` 문제는 모든 텍스트에 `en`이 있어야 한다.

## 텍스트

모든 사용자용 텍스트는 `{ "ko": "...", "en": "..." }` 꼴(`Text`)이다. 원문은 한국어이고,
생성은 `ko`만 채우며 `en`은 `translate`가 채운다.

## struct

### Concept (`concepts.json`의 원소)
- `id`: 개념 id.
- `name`: 표시 이름 (`Text`).

### Pitfall (`pitfalls.json`의 원소)
- `id`: 함정 id (예: `goroutine-leak`).
- `name`, `summary`: 이름과 한 줄 설명 (`Text`).
- `concepts`: 관련 개념 id 목록. 모두 `concepts.json`에 있어야 한다.
- `difficulty`: 1..3.
- `kind`: `structure`(언어 구조) | `idiom`(관용구). 필수. (예전 `detection`은 없앴다.)

### Curriculum (`curriculum.json`)
- `units[]`: `id`, `title`(`Text`), `rounds[]`.
- `Round`: `id`, `concepts`(개념 id), `card`(card 문제 id 하나),
  `moreCards`(그 뒤에 이어 보여 줄 card 문제 id 목록. 없으면 키를 뺀다. 카드가 몇 장이든 진도와 `?step=`에서는 한 단계라서, 나중에 나눠도 진행하던 사람의 자리가 밀리지 않는다),
  `practice`(quiz/write/review 문제 id 목록. 리뷰 단원 회차는 카드 → 리뷰 → 조건 쓰기다), `assessment`(quiz/write/review/brief 문제 id 목록),
  `optional`(write 문제 id 목록. 없으면 키를 뺀다. 레슨을 끝낸 화면에서 골라 풀고, 안 풀어도 레슨은 끝난다).
  각 자리의 문제는 존재해야 하고 유형이 자리에 맞아야 한다 (card와 moreCards 자리에는 card만).

### Problem (`problem.json`)
- `id`, `type`, `status`: 위 규칙.
- `concepts`: 문제가 다루는 개념 id. `prereqs`: 선행 개념 id (리뷰 문제가 출제 대상이 되는 조건, 설계 문서 §3.6).
  생성기는 함정 주제면 함정의 `concepts`를 `concepts`와 `prereqs` 둘 다에 넣고, 개념 주제면 `prereqs`를 비워 둔다.
- `concepts`, `pitfalls`, `prereqs`는 항상 배열이다. 비어 있으면 `[]`이고 `null`은 쓰지 않는다.
- `pitfalls`: 관련 함정 id. review 문제는 `review.issues`가, brief 문제는 `brief.conditions`가 가리키는 함정 집합과 정확히 같아야 한다.
- `prompt`: 지문 또는 카드 본문 (Markdown, `Text`).
- `generated`: 생성 출처 (`model`, `at` — RFC 3339). 사람이 쓴 문제에는 없다.
- `card` / `quiz` / `write` / `review` / `brief` 중 `type`과 같은 이름의 spec이 정확히 하나만 있어야 한다.

### CardSpec
- `expectedOutput`: `example/` 실행의 표준 출력 전체. 마지막 줄바꿈까지 바이트 단위로 같아야 한다
  (`fmt.Println`으로 끝나면 `"...\n"`).

### QuizSpec
- `choices`: 보기 2..6개. 각 보기는 프로그램 표준 출력에서 **끝의 줄바꿈을 뗀** 문자열이다
  (예: `"3 0 true 0 false"`). 여러 줄 출력이면 줄 사이의 `\n`은 그대로 둔다.
  빈 문자열이나 `\n`으로 끝나는 보기는 `E_SCHEMA`이고, 끝 줄바꿈을 뗀 형태로 서로 달라야 한다.
  검증은 `strings.TrimRight(stdout, "\n") == choices[answer]`로 비교한다.
  앱은 보기를 `white-space: pre`(또는 `pre-wrap`)로 그려 줄바꿈과 공백을 살린다.
- `answer`: 정답 인덱스(0부터).
- `explanation`: 해설 (`Text`).

### WriteSpec
- `mode`: `blank`(빈칸 채우기) | `function`(함수 작성).
- `explanation`: 해설 (`Text`).

### ReviewSpec / SummarySpec / Issue
- `change`: `true`이면 여러 파일에 걸친 변경 리뷰다. 없으면 뺀다. 설계는 `docs/superpowers/specs/2026-12-24-change-review-design.md`.
  - `before/`에 바뀌기 전의 파일, `code/`에 바뀐 뒤의 파일을 둔다. `code/`에만 있으면 새 파일이고 내용이 같으면 그대로인 파일이다. 파일을 지우는 변경은 쓸 수 없다.
  - `code/`의 파일은 3..5개다. 배우는 사람이 볼 파일을 스스로 고른다.
  - `prereqs`에는 어긋난 곳의 구조와, 의심스럽지만 멀쩡한 곳을 가려내는 데 드는 구조를 모두 적는다. 그 레슨을 다 끝낸 사람에게만 나온다.
  - 복습에만 나온다. 레슨은 이름과 개수가 힌트라서 커리큘럼에 넣을 수 없다(`E_REF`).
  - 고칠 것이 없는 변경도 낸다(`issues`를 비우고 `clean`을 적는다). 번호순으로 나오니, 언어마다 다른 번호에 둔다.
  - 어긋난 곳은 파일 하나만 읽어서는 확신할 수 없어야 한다. 처음 보는 사람에게 풀게 해서 어느 파일들을 보고 알았는지 묻는다.
- `request`: 학습자가 AI에게 요청했다고 가정한 내용 (`Text`).
- `summary`: AI 코드가 무엇을 하는지 묻는 객관식.
  `choices`는 `Text` 3..4개, `answer`는 정답 인덱스(0부터), `explanation`은 해설 (`Text`).
  보기는 버튼 안에 그려서 Markdown 중 인라인 코드와 강조만 된다.
- `issues`: 1개 이상이고 `mismatch`가 최소 1개. 고칠 것이 없는 문제만 `[]`이고 대신 `clean`이 있다. 레슨에서는 학습자에게 개수를 알려 주고, 복습에서는 제출한 뒤에 남은 개수만 알려 준다.
  - `kind`: `mismatch`(요청과 다르게 동작) | `practice`(동작은 하지만 관용적이지 않음).
  - `pitfall`: 함정 id. `file`: `code/` 안의 파일 이름.
    `lines`: `[시작, 끝]`, 1부터, 양 끝 포함. `explanation`: 해설 (`Text`).
  - `alsoLines`: `lines` 밖이지만 맞는 지시를 적을 만한 줄. `{"line": 줄 번호, "why": "받아 주는 이유 한 줄"}`의 목록이고 없으면 뺀다.
    다른 파일의 줄이면 `"file"`을 더한다. 없으면 issue의 `file`이다.
    여기에 한 표시는 `lines`에 한 표시와 똑같이 채점한다. 줄만 보고 어느 issue인지 정한 다음 지시를 채점하므로 한 줄은 한 issue에만 적는다.
    `why`는 문제를 쓰는 사람이 보는 메모라 학습자에게 보이지 않고 번역하지 않는다.
    - 적는 줄: 고친 코드가 들어갈 줄, 어긋난 값이 쓰여 결과가 갈리는 줄, 같은 원인이 일어나는 줄, 없앨 코드를 부르는 줄.
    - 적지 않는 줄: 결과만 보이고 거기서는 고칠 수 없는 줄, 잘못 읽은 사람이 의심할 맞는 줄, 문제와 상관없이 가까이 있는 줄.
    - 넣기 전에 그 줄에 적을 지시를 써 보고, 지시에 적힌 것만 고친 `code/`가 그 issue의 `hiddenTests`를 통과하는지 돌려 본다.
      지시에 없는 변경을 덧붙여야 통과하면 적지 않는다.
    - 두 issue의 지시를 다 적을 만한 줄이면 그 줄에 더 자연스러운 쪽 하나에만 적고, 고르기 어려우면 적지 않는다.
  - `gradingNote`: 채점하는 모델에만 주는 글 (`Text`). 없으면 뺀다. 앱은 채점할 때 `explanation` 뒤에 빈 줄을 두고 이어 보낸다.
    학습자에게는 답을 연 뒤에도 보이지 않는다(`apps/web/test/grading-note.test.ts`). 저장소가 공개라 파일로는 볼 수 있다.
    - 적는 것: 고친 것으로 치지 않을 반쪽 고침과 그 까닭, 무엇까지 되어야 고친 것인지. 맞지만 해설에 넣으면 길어지는 다른 고침도 여기에 적는다. 모두 그대로 고친 코드로 숨은 테스트를 돌려 보고 적는다.
    - 채점하는 모델이 맞다고 한 반쪽 고침은 여기에 적는다. `explanation`을 늘리지 않는다.
  - `instruction`: 좋은 지시가 담아야 할 요점 (`Text`, 채점 기준). 채점하는 모델과 학습자가 정답으로 읽는다.
    - 적힌 것만 그대로 고친 `code/`가 `tests/`와 그 issue의 `hiddenTests`를 통과해야 한다. 돌려 보고 적는다.
    - `fixed/`는 이 지시대로 고친 코드다. 다른 방법으로 고쳤으면 둘 중 하나를 바꾼다.
    - `explanation`에서 "이렇게 해도 된다"고 말하는 다른 방법도 돌려 본 것만 적는다.
    - `explanation`은 학습자가 읽는 글이다. 무엇이 왜 어긋나는지와 어떻게 고치는지를 적고, 고쳐지지 않는 방법은 읽고 배울 것이 있는 하나 정도만 적는다. 나머지는 `gradingNote`에 적는다.
  - `example`: 이 issue 때문에 `code/`가 잘못 도는 때 하나. 없으면 뺀다. 틀리거나 거의인 답을 낸 사람이 버튼을 눌러 자기 브라우저에서 돌려 본다. `mismatch`에만 쓴다.
    - `file`: `examples/`의 테스트 파일. 한 파일은 한 issue의 것이다. 아무것도 검사하지 않고 단계마다 `> 나온 것`을 한 줄 찍는다.
    - `steps`: 단계마다 `does`(무엇을 했는지, `Text`)와 `out`(`code/`에서 나온 한 줄). `out`은 검증기만 본다.
    - `does`는 상황의 말로 적는다. 코드, 줄 번호, 고치는 방법, 나와야 하는 값은 적지 않는다.
    - 나온 것만 보고 원인을 말할 수 있으면 답에 가깝다. 단계를 줄이거나 입력을 바꾼다. 어긋난 곳이 둘이면 한 곳만 고친 코드에서 다른 예시가 그대로 나오는지 돌려 본다.
    - 고르는 기준은 `docs/superpowers/specs/2026-12-24-miss-example-design.md` 5장.
  - `trace`: 따라가 볼 상황 (`Text`). 없으면 뺀다. 틀린 지시의 채점 글이 정답을 말해서 모두 가려졌을 때 그 자리에 보여 준다. 언제 시작하는지나 어느 순서인지가 곧 정답이라 채점 글이 자주 가려지는 문제(finish-order, coroutine-waits)에 쓴다.
    - 구체적인 값이나 시각을 넣고 무엇이 어떻게 되는지 묻는다. 어떻게 된다고 말하지 않는다. 틀린 지시마다 결과가 달라서 적어 둔 결과는 맞지 않는 답이 나온다.
    - 자주 나오는 틀린 지시마다 그대로 고친 코드에 넣어 보고 헛돌지 않는 물음을 고른다. "다 끝난 뒤에 받아 줘"에 1분 뒤를 물으면 아직 비어 있을 뿐이라 지시가 통한 것처럼 읽힌다.
    - 일마다 걸리는 시간을 순서가 뒤집히게 짝지어 주면(1층 5주, 지붕 2주) 글만 보고 답을 안다. 줄 번호, 까닭, 고치는 방법도 적지 않는다. 이름과 수는 `code/`와 요청에 있는 것을 쓴다.
    - 상황을 그대로 뒤집어 쓴 답("5주가 지났을 때 집이 제대로 된 모습이게 해 줘")을 채점해 맞음이 나오면 바꾼다.
  - `hiddenTests`: 이 issue를 드러내는 숨은 테스트 이름. `mismatch`는 1개 이상, `practice`는 없어야 한다.
- `clean`: 고칠 것이 없는 문제에만 있다(1개 이상, `issues`와 함께 쓰지 않는다). 고칠 곳처럼 보이지만 이 요청에서는 맞는 줄마다
  `file`, `lines`, `explanation`(왜 그대로 둬도 되는지, `Text`)을 적는다. `pitfalls`는 `[]`이고 `fixed/`는 두지 않는다.
  복습에만 나오고 도감 횟수와 복습 날짜를 바꾸지 않는다. 레슨은 개수를 보여 주므로 커리큘럼에 넣을 수 없다(`E_REF`).

### BriefSpec / Condition
- `request`: 학습자가 AI에게 보낼 요청의 상황 (`Text`).
- `conditions`: 1..5개. 좋은 요청이 밝혀야 하는 조건.
  각 조건은 `pitfall`(함정 id), `text`(조건, `Text`), `explanation`(해설, `Text`).
  `gradingNote`(채점하는 모델에만 주는 글, `Text`)는 Issue와 같고 없으면 뺀다. 조건으로 치지 않을 말과 그 까닭을 적는다.

## 교차 참조 검사 (`CheckRefs`)

오류 코드는 `E_REF`(없는 것을 가리킴) 또는 `E_SCHEMA`(형식 위반)이고, `Where`는
문제 오류면 문제 ID, 커리큘럼 오류면 `curriculum.<단원>.<회차>`(단원 id 중복은 `curriculum.<단원>`), 목록 항목 오류면
`pitfall.<id>` / `concept.<id>`다.

- `E_SCHEMA`: id 중복(개념·함정·문제·단원, 그리고 커리큘럼 전체에서 회차 id), ID 형식·유형 접두사 불일치, 디렉터리 이름 ≠ ID, 알 수 없는 `status`,
  `type`과 채워진 spec이 정확히 하나로 일치하지 않음, review의 `pitfalls` ≠ issues 함정 집합,
  review에 issue와 `clean`이 둘 다 없음·둘 다 있음, `mismatch` 없음, issue `kind` 허용값 아님, `mismatch`에 `hiddenTests` 없음·`practice`에 있음,
  `summary` 보기가 3..4개 아님·`answer` 범위 밖, brief의 조건이 1..5개 아님·`pitfalls` ≠ 조건 함정 집합,
  `difficulty` 범위 밖, 함정 `kind`가 `structure|idiom` 아님,
  id의 주제가 `change`인데 `change` 리뷰가 아님·그 반대, `change` 리뷰의 `prereqs`에 `concepts`나 함정의 개념이 빠짐.
- `E_REF`: 문제의 `concepts`/`prereqs`/`pitfalls`가 목록에 없음, 함정의 `concepts`가 없음, 커리큘럼에 `clean`이나 `change` 리뷰가 있음,
  review issue·brief 조건의 함정이 목록에 없음, 커리큘럼의 문제 id가 없거나 자리에 맞지 않는 유형.

## 유형별 검증 규칙 (`prolang validate`)

모든 코드 디렉터리에 공통으로 `.go` 파일이 있어야 하고, gofmt 결과가 같아야 하고(`E_GOFMT`),
`package main`이어야 한다(`E_SCHEMA`). 이 공통 검사에 걸린 코드는 빌드하거나 실행하지 않는다.
학습자에게 보이거나 배포되는 디렉터리(`example/`, `code/`, `starter/`, `solution/`, `tests/`, `fixed/`, `examples/`)의
주석과 문자열·문자 리터럴에는 한글을 쓰지 않는다(`E_I18N`, 파일:줄 표시). 코드는 화면 언어와 상관없이
하나이므로 영어로 쓴다 (설계 문서 §7.5). 식별자와 배포하지 않는 `wrong/`, `hidden/`은 보지 않는다.

### card
- `example/`: import 허용 목록(아래 브라우저 실행기 계약) 안. `go run .`이 정상 종료하고 표준 출력이
  `expectedOutput`과 정확히 같아야 한다.

### quiz
- `code/`: import 허용 목록 안. 보기 규칙(QuizSpec)을 먼저 보고, 맞으면 `go run .`의 출력에서 끝 줄바꿈을
  뗀 것이 `choices[answer]`와 같아야 한다. 다르면 출력이 다른 보기와 맞는지도 알려 준다.

### write
- `tests/`의 파일은 모두 `*_test.go`, `starter/`·`solution/`·`wrong/<n>/`의 파일은 `_test.go`가 아니어야 한다.
- `tests/`와 학습자 디렉터리에 같은 파일 이름이 있으면 안 된다. 브라우저 실행기가 둘을 한 패키지로
  컴파일하기 때문이다.
- `tests/`는 아래 테스트 계약을 지킨다(`E_TEST_CONTRACT`).
- `starter/` + `tests/`는 컴파일돼야 하고(`E_STARTER_BROKEN`) 테스트가 실패해야 한다(`E_STARTER_PASSES`).
- `solution/` + `tests/`는 테스트를 통과해야 한다(`E_SOLUTION_FAILS`).
- `wrong/<n>/`(`n`은 숫자, 1개 이상) 각각 `tests/`와 컴파일돼야 하고(`E_WRONG_BROKEN`) 테스트에 실패해야
  한다(`E_WRONG_PASSES`). 시간 초과도 실패로 친다 (브라우저에서도 실패하므로).
- `mode`는 `blank` 또는 `function`.

### review
아래 규칙을 차례로 적용하고, 앞 규칙에서 걸리면 거기서 멈춘다. 결과는 늘 `HUMAN`이다(요약 문제를 사람이 읽는다).

1. 파일 규칙: `code/`·`fixed/`에는 `_test.go`가 없고, `tests/`·`hidden/`에는 `_test.go`만 있다.
   `tests/`와 `hidden/`에 같은 파일 이름이 있으면 안 된다 (`E_SCHEMA`).
2. issue마다 `file`이 `code/`에 있고 `lines`와 `alsoLines`가 파일 안이어야 한다(`E_LINES_RANGE`). `alsoLines`의 줄이
   어느 issue의 `lines`나 다른 `alsoLines`와 겹치거나 `why`가 비면 `E_SCHEMA`다. `hiddenTests`의 이름마다
   `hidden/`에 `func <이름>(t *testing.T)`가 있어야 한다(`E_SCHEMA`).
   `instruction`의 백틱 안 코드는 `code/`나 `fixed/`에, `explanation`의 코드 블록은 줄마다 `fixed/`에 있어야 한다(`E_SCHEMA`).
   빈칸은 보지 않고, `...`은 줄인 자리로 보고, 블록의 주석 줄과 `true`·`false`·`nil`·`null`은 넘어간다.
   말로만 적은 지시가 통하는지는 알 수 없으니 사람이 돌려 본다.
3. `code/`는 import 허용 목록 안이고 컴파일돼야 한다(`E_SCHEMA`). `tests/`는 write의 `tests/`와 같은 브라우저 테스트 계약을
   지켜야 하고(`E_TEST_CONTRACT`), `code/` + `tests/`(보이는 테스트)는 `go test`를 통과해야 한다(`E_VISIBLE_FAILS`).
4. `code/` + `hidden/`을 `go test -json`으로 돌려 실패한 테스트 집합 F를 얻는다 (패닉으로 이름 없이 끝나면
   그때 돌던 테스트).
   - `mismatch` issue마다 `hiddenTests` 중 하나는 F에 있어야 한다(`E_NOT_DETECTED`).
   - F에 있는데 어느 issue의 `hiddenTests`에도 없는 테스트가 있으면 `E_UNMAPPED_FAILURE`.
   - `practice` issue는 숨은 테스트가 없다.
5. `fixed/`는 `go vet`과 staticcheck가 아무것도 출력하지 않아야 하고, `fixed/` + `tests/` + `hidden/`이
   `go test -race`를 통과해야 한다(`E_FIXED_NOT_CLEAN`).
6. `example`이 있으면 그 파일을 `code/`와 함께 돌려 `> ` 줄이 `steps`의 `out`과 차례로 같아야 하고, `fixed/`에서는 줄 수가 같고 하나는 달라야 한다(`E_EXAMPLE`).
   `examples/`의 파일은 `tests/`와 같은 브라우저 규칙을 따르고, 모두 어느 issue의 것이어야 한다(`E_SCHEMA`).

고칠 것이 없는 문제(`clean`)는 `code/`가 `fixed/`를 대신한다. `hidden/`까지 모두 통과해야 하고(실패하면 `E_UNMAPPED_FAILURE`),
5번 검사도 `code/`로 한다. `clean`의 `file`과 `lines`는 2번처럼 본다.

변경 리뷰(`change`)는 2번에서 더 본다. `code/`의 파일이 3..5개이고, `before/`의 파일이 모두 `code/`에 있고, 한 줄이라도 바뀌어야 한다.
`before/`도 형식이 맞고 컴파일돼야 한다(모두 `E_SCHEMA`, 형식은 다른 디렉터리와 같은 코드). `change`가 아닌 리뷰에 `before/`가 있으면 `E_SCHEMA`다.

`tests/`는 학습자의 브라우저에서 돌므로 브라우저 실행기 계약(import 허용 목록, 테스트 계약, 영어 규칙)을 따른다.
`hidden/`과 `fixed/`는 호스트에서만 돌므로 manifest 허용 목록을 적용하지 않는다. 대신 **표준 라이브러리만**
import할 수 있다. 첫 경로 요소에 점이 있는 import(`example.com/x` 같은 모듈 경로)는 `E_IMPORT`다.
검증 작업 공간은 `-mod=mod`에 네트워크가 열려 있어서, 그런 import는 내려받아 실행되기 때문이다.
배포되는 것은 `code/`, `tests/`, `before/`, `examples/`다. `examples/`는 페이지에 싣지 않고 틀린 답의 채점 응답으로만 보낸다. `hidden/`, `fixed/`, `issues`(`explanation`, `instruction`)는 답을 열기 전에는 학습자에게 보내지 않는다. `gradingNote`는 답을 연 뒤에도 보내지 않는다.

### brief
`code/`가 있으면 위 공통 검사(gofmt, import 허용 목록, `package main`, 영어 규칙)를 하고 컴파일을 확인한다(`E_SCHEMA`). 나머지 형식은 교차 참조 검사가 이미 봤다. 결과는 늘 `HUMAN`이다.

`wrong/`, `fixed/`, `tests/`, `hidden/`은 조건을 빼먹으면 정말 잘못되는지 확인하는 코드다. 넷 중 하나라도 있으면 모두 있어야 한다.
표준 라이브러리만 import할 수 있고, `wrong/<n>/`은 조건 수만큼은 있어야 한다.

1. `wrong/<n>/`마다 `go vet`이 통과하고(`E_WRONG_BROKEN`) `tests/`도 통과해야 한다(`E_VISIBLE_FAILS`). 도구나 흔한 테스트가 잡아 주는 실수는 조건으로 묻지 않는다.
2. `wrong/<n>/` + `hidden/`은 실패해야 한다(`E_WRONG_PASSES`).
3. `fixed/`는 `go vet`과 staticcheck가 아무것도 출력하지 않아야 하고, `tests/` + `hidden/`이 `go test -race`를 통과해야 한다(`E_FIXED_NOT_CLEAN`).

### 검증 오류 코드

| 코드 | 뜻 |
| --- | --- |
| `E_SCHEMA` | 형식 위반: 디렉터리·파일 이름 규칙, 패키지 이름, 보기 규칙, 컴파일 안 되는 `code/` 등 |
| `E_REF` | 없는 개념·함정·문제를 가리킴, 또는 커리큘럼 자리에 맞지 않는 유형 |
| `E_GOFMT` / `E_FORMAT` | gofmt / prettier(TypeScript)나 ruff format(Python) 결과와 다름 |
| `E_IMPORT` | 허용 목록에 없는 import (호스트 전용 디렉터리는 표준 라이브러리 밖 import) |
| `E_I18N` | 텍스트 한국어 누락, `approved`인데 영어 누락, 번역문의 코드 조각이 원문과 다름, 코드 주석·리터럴에 한글 |
| `E_OUTPUT_MISMATCH` | 실행 출력이 기대와 다름, 실행 실패(0이 아닌 종료), 출력이 64 KiB를 넘음 |
| `E_EXAMPLE` | review의 예시가 적힌 출력과 다르게 나옴, `fixed/`에서도 똑같이 나옴, 돌다가 실패함 |
| `E_TIMEOUT` | 명령이 시간 제한을 넘음 |
| `E_TEST_CONTRACT` | `tests/`가 브라우저 테스트 계약을 어김 |
| `E_STARTER_BROKEN` / `E_STARTER_PASSES` | `starter/`가 테스트와 컴파일 안 됨 / 손대지 않았는데 통과함 |
| `E_SOLUTION_FAILS` | `solution/`이 테스트에 실패함 |
| `E_WRONG_BROKEN` / `E_WRONG_PASSES` | 오답이 컴파일 안 됨(brief는 `go vet`에 걸림) / 테스트를 통과함(brief는 `hidden/`) |
| `E_LINES_RANGE` | issue의 파일이나 줄 범위, `alsoLines`의 줄이 `code/` 밖 |
| `E_VISIBLE_FAILS` | `code/`가 `tests/`(보이는 테스트)에서 실패함. brief는 `wrong/<n>/`이 `tests/`에서 실패함 |
| `E_NOT_DETECTED` | `mismatch` issue의 숨은 테스트가 `code/`에서 하나도 실패하지 않음 |
| `E_UNMAPPED_FAILURE` | 어느 issue에도 적히지 않은 숨은 테스트가 `code/`에서 실패함 |
| `E_FIXED_NOT_CLEAN` | `fixed/`가 vet·staticcheck·race 테스트(`tests/` + `hidden/`)에서 깨끗하지 않음 |
| `E_TOOL_CATCHES` | TypeScript나 Python 리뷰의 `code/`를 도구(`tsc`, eslint / pyright, ruff)가 이미 지적함 |
| `E_TOOL` | 검증 도구가 돌지 않음. 코드에 대한 판정이 아니다 |
| `E_NO_MANIFEST` | 브라우저 툴체인 manifest가 없음 (`pnpm toolchain:build`) |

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
- 브라우저 실행기 제한: 실행 5초, 출력 64 KiB(표준 출력과 표준 오류를 합친 양, 넘으면 실행을 멈춤).
  브라우저의 wasm 실행은 호스트보다 느리므로 콘텐츠는 이 제한 안에서 넉넉히 끝나야 한다. 검증은 표준 출력이나
  표준 오류가 64 KiB를 넘으면 `E_OUTPUT_MISMATCH`로 막지만, 실행 시간은 호스트 기준(아래 10초)이라
  5초 제한을 보장하지 않는다. 출력이 짧고 금방 끝나는 코드로 쓴다.
- 검증 중 `go` 명령은 각각 60초 제한(프로그램 실행은 10초), 매번 새 임시 디렉터리
  (`go.mod`: `module play` / `go 1.27`), 환경 `GOWORK=off`, `GOFLAGS=-mod=mod`, `CGO_ENABLED=1`.

## TypeScript

`prolang validate --lang typescript`(또는 이름이 `typescript`인 `--root`)로 검증한다. 도구는 `packages/ts-runner/package.json`에
버전을 고정해 두었고 Node 24로 돈다. 위 규칙의 Go 도구 자리에 다음이 온다.

| 위 규칙의 | TypeScript에서는 |
| --- | --- |
| `.go`, `_test.go` | `.ts`, `.test.ts` |
| gofmt (`E_GOFMT`) | prettier 기본값 (`E_FORMAT`) |
| `package main` | 테스트가 아닌 디렉터리마다 `main.ts`. 카드, 퀴즈, 쓰기의 실행은 이 파일에서 시작한다 |
| import 허용 목록, 표준 라이브러리만 | 옆 파일(`./name`, 확장자 없이)만. 테스트 파일은 `vitest`도. 호스트 전용 디렉터리도 같다 |
| 주석과 문자열의 한글 금지 | 파일 어디에도 한글 금지 |
| `go build` | `tsc` strict (`packages/ts-runner/src/compile.ts`의 `STRICT`). 전역은 표준 라이브러리(ES2024)와 `src/env/globals.d.ts`에 적은 것뿐이고 DOM, `fetch`, `process`는 없다 |
| `func TestXxx(t *testing.T)`, `hiddenTests`의 이름 | `test("이름", () => { ... })`. `hiddenTests`에는 이 이름을 그대로 적는다. `describe` 안이면 `"묶음 > 이름"`이다 |
| 테스트 계약 (`E_TEST_CONTRACT`) | 이름은 문자열로 바로 적고 겹치지 않는다. 반복문이나 템플릿으로 만든 이름은 셀 수 없어 막는다. `vitest`에서 쓸 수 있는 것은 `src/env/vitest.d.ts`에 적은 `test`, `it`, `describe`, `expect`뿐이다 |
| `go vet`, staticcheck | `tsc`와 eslint (추천, typescript-eslint의 `strictTypeChecked`와 `stylisticTypeChecked`) |
| `go test -race` | 테스트 실행 그대로. 아무도 받지 않은 reject가 남거나 끝나지 않는 Promise를 기다리면 그 테스트가 실패한다 |

- 리뷰의 `code/`도 `tsc`와 eslint가 조용해야 한다(`E_TOOL_CATCHES`). Go에는 없는 규칙이다. 도구가 짚어 주는 실수는 문제로 내지 않는다.
- `expectedOutput`은 Node의 `console.log`와 같은 모양이다. 다만 Promise는 끝났어도 `Promise { <pending> }`으로 찍히니 바로 찍지 않는다.
- 카드와 퀴즈는 값을 하나씩 찍는다. object와 배열을 찍는 모양을 외우게 하지 않는다.
- 브라우저 제한은 Go와 같다: 실행 5초, 출력 64 KiB.

## Python

`prolang validate --lang python`(또는 이름이 `python`인 `--root`)로 검증한다. 도구는 `packages/py-runner/package.json`에
버전을 고정해 두었고 Node 24로 돈다. 컴퓨터에 깔린 Python은 쓰지 않는다. 코드는 브라우저와 같은 Pyodide(CPython 3.14.2)에서 돈다.

| 위 규칙의 | Python에서는 |
| --- | --- |
| `.go`, `_test.go` | `.py`, `test_*.py` |
| gofmt (`E_GOFMT`) | `ruff format` 기본값 (`E_FORMAT`) |
| `package main` | 테스트가 아닌 디렉터리마다 `main.py`. 카드, 퀴즈, 쓰기의 실행은 이 파일에서 시작한다 |
| import 허용 목록, 표준 라이브러리만 | 옆 파일과 `pipeline/internal/validate/lang_node.go`의 `pyModules`에 적은 표준 모듈. 테스트 파일은 `pytest`도. 호스트 전용 디렉터리도 같다 |
| 주석과 문자열의 한글 금지 | 파일 어디에도 한글 금지 |
| `go build` | 문법 검사. 타입 오류는 `fixed/`와 리뷰의 `code/`에서만 본다 |
| `func TestXxx(t *testing.T)`, `hiddenTests`의 이름 | `def test_이름() -> None:`. `hiddenTests`에는 함수 이름을 그대로 적는다 |
| 테스트 계약 (`E_TEST_CONTRACT`) | 이름은 돌리기 전에 글에서 센다. pytest가 찾은 이름과 같아야 한다 |
| `go vet`, staticcheck | pyright strict와 ruff. ruff에서 끈 규칙은 `packages/py-runner/host/ruff.ts`에 까닭과 함께 있다 |
| `go test -race` | 테스트 실행 그대로. `await`하지 않은 coroutine이 남거나 끝나지 않는 것을 기다리면 그 테스트가 실패한다 |

- 리뷰의 `code/`도 pyright와 ruff가 조용해야 한다(`E_TOOL_CATCHES`).
- set을 그대로 찍지 않는다. 여기서는 해시를 고정해 순서가 늘 같지만 진짜 Python에서는 실행마다 다르다.
- 모듈의 값을 바꾸는 테스트는 `monkeypatch`를 써서 되돌린다. 뒤 테스트가 같은 모듈을 본다.
- 스레드, 프로세스, 소켓은 없다. `asyncio`는 된다.
- 브라우저 제한은 Go와 같다: 실행 5초, 출력 64 KiB.

## Rust

아직 열지 않았다. `apps/web/src/languages.ts`에서 준비 중이라 웹 앱은 `content/rust`를 싣지 않는다. 브라우저 실행기도, `prolang validate`의 규칙도 없다.
코드는 이 컴퓨터의 Rust로 확인한다.

```sh
node pipeline/rust-check.ts <툴체인 폴더>   # rustc와 clippy-driver가 bin/에 있는 폴더. nightly-2026-10-19로 확인했다
```

| 위 규칙의 | Rust에서는 |
| --- | --- |
| `.go`, `_test.go` | `.rs`. 테스트는 `tests/visible.rs`와 `hidden/hidden.rs` |
| `package main` | 카드의 `example/`과 퀴즈의 `code/`는 `main.rs`. 리뷰와 조건 쓰기는 `lib.rs` 하나이고 crate 이름은 `play`다 |
| 테스트가 코드를 부르는 길 | `use play::{…};`. 테스트가 쓰는 것은 `pub`이어야 한다 |
| gofmt | rustfmt 기본값, edition 2024 |
| 주석과 문자열의 한글 금지 | 파일 어디에도 한글 금지 |
| `go vet`, staticcheck | `clippy-driver -D warnings`. rustc의 경고도 함께 막는다. 리뷰의 `code/`와 조건 쓰기의 `wrong/`도 조용해야 한다 |
| `func TestXxx(t *testing.T)`, `hiddenTests`의 이름 | `#[test] fn 이름()`. `hiddenTests`에는 함수 이름을 그대로 적는다 |

- `#[should_panic]`과 `catch_unwind`는 쓰지 않는다. 브라우저에서 돌릴 때 panic이 프로그램을 끝낼 수 있다.
- `examples/example.rs`는 테스트 하나로 적고 `> `로 시작하는 줄을 단계마다 하나씩 찍는다.
- 컴파일러가 막는 것(넘긴 값을 또 쓰기, `&mut`로 빌린 동안 읽기)은 카드에서 말하고 문제로 내지 않는다.
- 카드와 퀴즈의 `Vec`은 차례로 돌거나 넘기는 곳이 있어야 한다. 자리로 꺼내기만 하면 clippy가 `vec!` 대신 배열을 쓰라고 한다.

글에 쓰는 말:

| 코드 | 글 |
| --- | --- |
| ownership, owner | 소유권, 주인. "값마다 주인이 하나다" |
| move | 넘기다. "이동"이라고 쓰지 않는다. 변수 사이에서도 "넘어간다"고 쓴다 |
| `&`, `&mut` | 빌리다, 빌려주다. "`&mut`로 빌려서 고친다". 차용, 참조자, 가변 참조라고 쓰지 않는다 |
| `clone` | clone하다. 결과는 "clone한 값"이나 "새로 만든 값". 깊은 복사라고 쓰지 않는다. `Rc`와 `Arc`의 clone은 안에 든 값을 함께 쓰니, "clone은 늘 새 값"이라고 쓰지 않고 무엇을 clone했는지 적는다 |
| `Copy` | 변수에 넣기만 해도 복사된다. `Copy`는 코드 글꼴로 적는다 |
| `Vec`, slice(`&[T]`) | 목록. 처음 나오는 곳에서만 `Vec<String>`처럼 적고 무엇인지 말한다 |
| `Option`, `Some`, `None` | 원어. 처음 나오는 문제의 코드 설명에 뜻을 적는다 |
