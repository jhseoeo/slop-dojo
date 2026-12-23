# 세 번째 언어 Python — 설계 문서

- 작성일: 2026-12-24
- 상태: 초안. 2~4장이 첫 레슨을 쓰는 기준이고, 5~8장의 바탕은 이번에 만들었다.
- 바탕: `2026-12-15-structure-and-instruction-design.md`(이하 "기존 설계")와 `2026-12-23-typescript-track-design.md`(이하 "TypeScript 설계"). 두 문서와 같은 것은 적지 않는다.

표기: **[결정]** 오너가 정함, **[제안]** Claude가 정하고 오너가 고칠 수 있음, **[빌더]** 만드는 사람이 정해도 됨.

---

## 1. 누구에게 무엇을

대상은 Python을 다 배울 생각은 없지만 AI에게 Python 코드를 시키는 개발자다. [결정]

- 이번 라운드는 설계와 바탕까지다. 레슨은 다음 라운드에 쓰고, 그때까지 화면에서 Python은 "준비 중"이다. [결정]
- 흔한 도구가 바로 잡는 실수는 문제로 내지 않는다. [결정]

### 어디까지가 "흔한 도구"인가 [제안]

- **타입 검사**: pyright strict. mypy strict로도 견줬고, 고른 코드 열둘에는 둘 다 조용했다. 검증기에는 pyright만 넣었다. npm 패키지라 저장소에 버전을 고정할 수 있고, 돌리는 데 Python이 필요 없다.
- **lint**: ruff의 규칙을 전부(`ALL`) 켜고 열 묶음만 끈다. 끈 것은 문서화 주석, 저작권 표시, 끝 쉼표(formatter와 겹친다), `__init__.py`가 없는 폴더, `assert`, `print`, 비교에 쓴 숫자, 타입용 import의 자리, 예외 메시지를 적는 방법 둘이다. 모두 모양이나 습관을 정하는 규칙이고 코드가 하는 일과는 상관없다. 아직 preview인 `B909`(돌고 있는 list 고치기)는 따로 켰다.

규칙을 전부 켜는 팀은 드물다. 넓은 쪽을 통과하면 어느 팀의 설정에서도 대체로 조용하고, 유명한 실수 대부분은 flake8-bugbear에서 온 `B` 규칙이 이미 잡는다(3장의 표).

## 2. 구조 여섯과 관례 셋 [제안]

가르치는 순서대로 적는다.

| 순서 | id | 이름 | AI 코드가 요청과 어긋나는 모양 |
| --- | --- | --- | --- |
| 1 | `falsy-values` | 있는 값도 거짓이 된다 | 할인을 안 준다고 0을 적은 예약에 기본 할인 10%가 붙는다. 0도인 센서가 평균에서 빠진다 |
| 2 | `names-not-copies` | 대입은 이름만 하나 더 붙인다 | 스티커를 두 번 뽑으면 heavy가 두 장 붙는다. 재고 기록이 모두 마지막 값이다 |
| 3 | `one-pass-iterators` | generator는 한 번 돌면 빈다 | 총액을 구하고 나니 가장 큰 금액이 0이다. 권한을 확인하기 전에 파일이 비워진다 |
| 4 | `def-runs-once` | 기본값은 `def`를 읽을 때 한 번 정해진다 | 대여 번호가 모두 같다. 해가 바뀌었는데 작년으로 계산한다 |
| 5 | `equal-not-same` | `==`는 내용을 비교한다 | 같은 음료를 시킨 앞 손님의 자리를 알려 준다 |
| 6 | `coroutine-waits` | async 함수는 부르기만 해서는 시작하지 않는다 | 동시에 물어보라고 한 두 가격을 차례로 묻는다 |

관례는 구조 사이에 끼운다.

| id | 이름 | 언제 |
| --- | --- | --- |
| `sequence-for-two-passes` | 두 번 돌 입력은 `Sequence`로 받는다 | 3 다음. generator를 넘기면 타입 검사가 막는다 |
| `ordered-dedupe` | 순서를 지키며 겹친 값을 뺄 때는 `dict.fromkeys`를 쓴다 | 5 다음. `set`은 순서를 지키지 않는다 |
| `keyword-only-args` | 헷갈릴 인자는 `*` 뒤에 둔다 | 4 다음. 숫자 둘을 바꿔 넣은 호출이 타입 오류가 된다 |

### 순서를 이렇게 정한 이유

- 1이 먼저다. AI가 가장 자주 쓰는 `x or 기본값` 한 줄이고, 읽는 데 필요한 문법이 `if`와 `or`뿐이다. pyright와 ruff는 아무 말도 하지 않는다. TypeScript의 같은 실수(`||`)는 lint가 잡아서 TypeScript 레슨에서 뺐던 것이라 Python에서 처음 나오는 내용이다.
- 2는 뒤의 넷이 기대는 그림이다. 이름과 값이 따로라는 것을 알아야 "기본값 하나를 모두가 같이 쓴다", "내용이 같아도 다른 값이다"가 읽힌다.
- 3은 2의 반례다. list는 여러 이름이 같은 값을 보지만 generator는 먼저 돈 쪽이 다 가져간다.
- 4는 1과 2를 함께 쓴다. "언제 정해지는가"는 Python 코드를 읽을 때 새로 생기는 질문이라 앞의 둘보다 뒤에 둔다.
- 5는 2에서 이어지지만 `dataclass`를 읽을 줄 알아야 해서 4 뒤다.
- 6은 마지막이다. asyncio 문법이 가장 많이 필요하고 쓰지 않는 사람도 많다.

### Go, TypeScript 레슨과 겹치는 생각

| Python | 닮은 레슨 | 무엇이 다른가 (레슨의 중심) |
| --- | --- | --- |
| `falsy-values` | Go `zero-value`, TS `empty-values` | 두 레슨은 "비어 있는 값이 무엇으로 나타나는가"다. Python에서는 `None`과 `0`이 분명히 다른데 `if`와 `or`가 둘을 같게 다룬다. 값이 아니라 묻는 방법이 어긋난 곳이다 |
| `names-not-copies` | Go `value-copy`, `slice-window`, TS `shallow-copy` | TS 레슨은 복사하려고 쓴 spread가 한 겹에서 멈추는 이야기다. 여기서는 복사가 아예 없다. `labels = parcel.labels`가 복사로 보이고, `+=`는 list에서는 있던 것을 고치고 문자열에서는 새로 만든다. 몇 겹까지 복사되는지는 다루지 않는다 |
| `one-pass-iterators` | 없음 | Go와 TS의 두 트랙에 한 번 쓰면 비는 값을 다루는 레슨이 없다. 비어도 에러가 나지 않고 `sum`은 0, `list`는 빈 list를 준다 |
| `def-runs-once` | 없음 | JavaScript는 기본값을 부를 때마다 다시 계산하고 Go에는 기본값이 없다. 다른 언어를 아는 사람일수록 틀린다 |
| `equal-not-same` | TS `reference-equality` | 방향이 반대다. TS는 내용이 같아도 다르다고 해서 두 번 세고, Python은 `==`를 만들어 둔 값이면 내용만 보고 다른 것을 같다고 한다. `in`, `index`, `remove`가 말없이 `==`를 쓴다는 것이 중심이다 |
| `coroutine-waits` | TS `promise-started`, `await-gap` | 방향이 반대다. Promise는 만들 때 시작하고 coroutine은 `await`할 때 시작한다. TS에서는 한꺼번에 나가서 문제고 Python에서는 차례로 돌아서 문제다 |

레슨 글에는 다른 언어를 말하지 않는다. `coroutine-waits`의 첫 카드만 예외로 둘 수 있다. `promise-started`의 첫 카드와 같은 이유다.

## 3. 돌려 본 결과

후보마다 AI가 쓸 법한 코드, 요청만 보고 쓸 법한 테스트, 요청을 끝까지 보는 숨은 테스트, 고친 코드를 만들어 돌렸다. 먼저 CPython 3.14.6에서 pyright 1.1.414 strict, mypy strict, ruff `ALL`, pytest로 고르고, 고른 것을 fixture로 옮겨 검증기(Pyodide의 CPython 3.14.2)로 다시 돌렸다. 결과는 같았다. 코드는 `apps/web/test/fixtures/content/python/`에 있고 파이프라인 테스트가 계속 검증한다.

| 코드 | pyright, mypy | ruff | 보이는 테스트 | 숨은 테스트가 받은 값 (바라는 값) |
| --- | --- | --- | --- | --- |
| `falsy-values.001` | 통과 | 통과 | 통과 | 요금 45000 (50000) |
| `falsy-values.002` | 통과 | 통과 | 통과 | 평균 6.0도 (3.0도) |
| `names-not-copies.001` | 통과 | 통과 | 통과 | 두 번째 목록에 `heavy`가 둘 (하나) |
| `names-not-copies.002` | 통과 | 통과 | 통과 | 기록이 2, 2 (8, 2) |
| `one-pass-iterators.001` | 통과 | 통과 | 통과 | 가장 큰 기부 0 (5000) |
| `one-pass-iterators.002` | 통과 | 통과 | 통과 | 거절했는데 있던 파일이 비었다 (그대로) |
| `def-runs-once.001` | 통과 | 통과 | 통과 | 두 대여의 번호가 같다 (다르다) |
| `def-runs-once.002` | 통과 | 통과 | 통과 | 해가 바뀐 뒤 `False` (`True`) |
| `def-runs-once.003` | 통과 | 통과 | 통과 | 기준을 바꾼 뒤 배송비 3000 (0) |
| `equal-not-same.001` | 통과 | 통과 | 통과 | 앞에 0잔 (2잔) |
| `coroutine-waits.001` | 통과 | 통과 | 통과 | 동시에 묻는 곳 1 (2) |
| `ordered-dedupe.001` | 통과 | 통과 | 통과 | 역의 순서가 섞인다 (지나간 순서) |

고친 코드는 열둘 모두 네 가지 검사를 통과한다.

관례 둘은 fixture가 없다. 숨은 테스트로 드러나는 어긋남이 아니라 다음 실수를 타입 검사에 맡기는 방법이라서다. 타입 검사만 돌렸다. `Sequence[int]`로 받은 함수에 generator를 넘기면 pyright `reportArgumentType`, mypy `arg-type`이 난다. `*` 뒤에 둔 인자를 이름 없이 넘기면 pyright `reportCallIssue`, mypy `call-arg`가 난다.

`def-runs-once`는 도구와 가까이 붙어 있어 쓸 때마다 돌려 봐야 한다. ruff의 `B008`은 기본값 자리의 함수 호출을 잡는데, 매개변수의 타입이 `int`, `float`, `str`이면 봐준다. `at: datetime = datetime.now(UTC)`는 잡고 `at: float = time.time()`은 놓친다. dataclass 필드의 `code: str = str(uuid4())`도 놓친다. pyright와 mypy는 셋 다 조용하다.

### 버린 후보

| 후보 | 잡는 도구 또는 버린 이유 |
| --- | --- |
| 바뀌는 기본 인자 (`def f(xs=[])`) | ruff `B006` |
| 기본값에 `datetime.now()` | ruff `B008` |
| 반복문 변수를 늦게 읽는 closure | ruff `B023` |
| 클래스에 둔 list를 인스턴스가 같이 쓰기 | ruff `RUF012`. `ClassVar`를 붙이면 조용하지만, 붙인 사람은 같이 쓰는 줄 안다. 같은 까닭을 `def-runs-once`에서 다룬다 |
| `await` 빠뜨리기 | pyright `reportUnusedCoroutine`, mypy `unused-coroutine` |
| `create_task`의 결과를 버리기 | ruff `RUF006` |
| `dict.fromkeys(days, [])` | ruff `RUF024` |
| `groupby`의 묶음을 두 번 돌기 | ruff `B031` |
| 숫자나 문자열을 `is`로 비교 | ruff `F632` |
| 길이가 다른 `zip` | ruff `B905` |
| 모든 예외를 잡고 넘어가기 | ruff `BLE001` |
| 시간대 없는 시각 | ruff `DTZ005` |
| `xs = xs.sort()` | pyright, mypy |
| 메서드에 `lru_cache` | ruff `B019` |
| async 함수 안의 `time.sleep` | ruff `ASYNC251` |
| 돌고 있는 list에서 지우기 | ruff `B909` (preview) |
| `[[0] * w] * h` | 도구는 안 잡지만 칸 하나를 바꾸는 테스트에서 바로 드러난다 |
| 해시할 수 없는 dataclass를 set에 넣기 | 넣는 순간 에러가 난다 |
| `round`의 은행가 반올림 | 숫자 형식의 이야기다. 함수 하나의 버릇이다 |
| 문자열을 글자마다 도는 `Iterable[str]` | 도구는 안 잡지만 테스트 하나로 드러난다 |
| `self.next_number += 1`이 인스턴스에만 생기는 것 | 도구는 안 잡지만 AI가 거의 쓰지 않는 모양이다 |
| 변수끼리 `is`로 비교 | 도구는 안 잡지만 AI가 거의 쓰지 않는 모양이다 |

닫힌 파일을 읽는 generator도 돌려 봤다. 바로 `ValueError`가 나서 뺐다.

## 4. 레슨과 용어

- 레슨의 모양은 TypeScript 설계 4장과 같다. 구조마다 리뷰를 다섯 개쯤 두고 하나는 고칠 것이 없는 문제로 쓴다. [제안]
- 출력 퀴즈는 set을 찍지 않는다. 브라우저의 Python은 순서가 늘 같지만 진짜 Python은 실행마다 다르다(8장). [제안]
- 카드와 문제의 코드에는 타입 표시를 붙인다. pyright strict가 요구하고, AI도 요즘 그렇게 쓴다. [제안]
- 용어는 원어로 쓴다. None, list, dict, set, tuple, object, dataclass, generator, iterator, coroutine이 원어다. 클래스, 인스턴스, 모듈, 예외는 굳은 말이라 한글로 쓴다. 표는 `DESIGN.md` "용어 표기"에 있고 `test/terms.test.ts`가 본다. [결정: 2026-12-22 용어 지적을 따름]

## 5. 언어가 셋이 되면서 바꾼 곳 [빌더]

TypeScript를 넣을 때 "Go만 전제로 한 곳"을 고쳤다. 이번에는 "Go가 아니면 TypeScript"라고 적은 곳이 남아 있었다.

| 곳 | 둘만 전제로 한 것 | 어떻게 |
| --- | --- | --- |
| `code/highlight.ts` | `.ts`가 아니면 Go 문법 | 이번. 확장자마다 문법을 적은 표 |
| `learn/WriteStep.tsx` | TypeScript가 아니면 Go 편집기 | 이번. 언어마다 문법을 적은 표. Python 문법도 여는 사람만 받는다 |
| `content/build.ts` | `.go`, `.ts`만 읽는다 | 이번. `.py`를 더했다 |
| `runner/factory.ts` | 두 실행기를 처음부터 모두 싣는다 | 이번. Python 실행기는 고른 사람만 받는다 (8장) |
| `messages`의 `review.instructionPlaceholder` | TypeScript가 아니면 nil 예시 | 이번. Python 예시를 따로 둔다 |
| `messages`의 `write.compileError` | "컴파일 오류" | 이번. Python은 "문법 오류"다 |
| `grading/language.ts` | 두 언어의 말 | 이번. Python의 말을 더했다. Go와 TypeScript를 넣은 글은 해시로 지킨다 |
| `validate/lang.go`의 `testSuffix` | 테스트 파일은 끝말로 가른다 | 이번. pytest는 `test_`로 시작해서 함수로 바꿨다 |
| `tstool`, `lang_ts.go` | Node로 부르는 도구가 하나 | 이번. `nodetool`, `lang_node.go`로 이름을 바꾸고 두 언어가 같이 쓴다 |
| `cmd/prolang`의 `translate`, `generate` | TypeScript만 막는다 | 이번. Go가 아니면 막는다 |
| e2e의 "준비 중" 기대 | Python으로 확인 | 이번. Rust로 바꿨다 |
| 로그인 전 화면의 예시 문제 | Go만 | 그대로. 언어마다 둘 까닭이 아직 없다 |

DB는 바꾸지 않았다. `language` 열이 이미 있다.

## 6. 언어가 셋일 때 [제안]

셋을 연 화면을 e2e에서 띄워 보고 정했다. 화면을 새로 만들 것은 없었다.

- **트랙과 도감의 링크**: 제목 옆에 지금 보는 언어를 뺀 나머지를 나란히 둔다. `Python · 복습 2개  TypeScript`. 순서는 언어 고르기 화면과 같은 Go, Python, TypeScript로 고정한다. 복습이 많은 언어를 앞으로 옮기지 않는다. 자리가 바뀌면 잘못 누른다.
- **복습 개수**: 언어마다 따로 붙인다. 합계는 보여 주지 않는다.
- **언어 고르기**: 한 줄에 하나씩 쌓는 목록이라 셋이 되어도 모양이 같다.
- **준비 중**: Python을 열면 `Rust는 준비 중이에요.`만 남는다.
- **넷이 되면**: 링크 셋은 제목 옆에 들어간다. 다섯부터는 언어 고르기로 가는 링크 하나로 바꾸는 편이 낫다. 지금은 만들지 않는다.

## 7. 검증기 [빌더]

도구는 `packages/py-runner`에 버전을 고정해 두고 파이프라인이 Node로 부른다. 컴퓨터에 깔린 Python은 쓰지 않는다. 테스트도 브라우저와 같은 wasm 파일에서 돈다.

| 규칙 | TypeScript | Python |
| --- | --- | --- |
| 형식 | prettier 기본값 | `ruff format` 기본값 (`E_FORMAT`) |
| import | 옆 파일과 `vitest` | 옆 파일, 정해 둔 표준 모듈, 테스트에서만 `pytest` |
| 시작 파일 | `main.ts` | `main.py` |
| 컴파일 | `tsc` strict | 문법 검사 |
| 테스트 파일 | `*.test.ts` | `test_*.py` |
| 테스트 이름 | `test("이름", …)` | `def test_이름` |
| `fixed/` | `tsc`, eslint | pyright strict, ruff |
| 엄격한 테스트 | 받지 않은 reject가 있으면 실패 | `await`하지 않은 coroutine이 있으면 실패 |
| 리뷰의 `code/` | `tsc`와 eslint가 조용해야 한다 | pyright와 ruff가 조용해야 한다 (`E_TOOL_CATCHES`) |

- 표준 모듈은 35개를 허용한다. 스레드, 프로세스, 소켓, 시간대 자료가 필요한 것은 브라우저에서 돌지 않아 뺐다.
- 돌리는 코드에는 빈 `HOME`과 허용한 환경변수만 주고, Node의 `--permission`으로 자기 폴더 밖의 파일과 다른 프로세스를 막는다.

## 8. 브라우저 실행기 [빌더]

### 무엇으로 돌리나

넷을 돌려 봤다. 문제에 쓸 코드(`dataclass`, generator, `asyncio`, `pytest`)가 도는지가 먼저고 크기는 그다음이다.

| 실행기 | gzip 크기 | 결과 |
| --- | --- | --- |
| MicroPython 1.29 | 0.2MB | `dataclasses`와 `csv`가 없고 dict가 넣은 순서를 지키지 않는다. 답이 달라진다 |
| Brython 3.15.1 | 1.4MB | `asyncio`를 쓸 수 없다 |
| Monty 1.7.0 | 8.9MB | `yield`, `classmethod`, `uuid`가 없다. Pyodide보다 크다 |
| **Pyodide 314.0.8** | **6.8MB** | CPython 3.14.2를 wasm으로 만든 것이라 결과가 같다. pytest도 그대로 돈다 |

Skulpt와 RustPython은 돌려 보지 않고 뺐다. Skulpt는 Python 3의 일부만 되고, RustPython은 쓸 수 있는 wasm 배포판이 Pyodide보다 작다는 근거를 찾지 못했다.

### 돌아가는 방식

- 격리는 TypeScript 실행기와 같다. `sandbox="allow-scripts"` iframe과 `default-src 'none'` CSP, 그 안의 worker다. wasm을 컴파일하려고 CSP에 `'wasm-unsafe-eval'`이 필요하다. 네트워크를 여는 항목은 없다. 파일은 사이트가 받아 sha256을 확인한 뒤 iframe에 넘긴다.
- Python을 띄우는 데 1.5초쯤 걸린다. 실행마다 기다릴 수 없어서, 한 번 띄운 메모리를 떠 두고 실행마다 그것으로 새 worker를 만든다. 두 번째부터 0.1초쯤이고, 앞에서 돌린 코드가 남긴 것은 없다.
- 시간 제한과 취소는 worker를 없애서 한다. 모든 예외를 삼키는 `while True`도 멈춘다.
- 테스트는 진짜 pytest 9.2.0이 돌린다. `assert`가 실패하면 두 값을 풀어 보여 주는 것까지 같다.
- 타입 검사는 브라우저에서 하지 않는다. 쓰기 문제에서 타입이 틀려도 돌면 통과다. Python이 원래 그렇다.
- 실행기 코드와 파일은 Python 화면을 연 사람만 받는다. `runner/lazy.ts`가 처음 부를 때 `import()`한다.

크기와 속도의 표, 라이선스는 `packages/py-runner/README.md`와 `NOTICE.txt`에 있다. Pyodide는 MPL-2.0이고 "Incompatible With Secondary Licenses" 표시가 없다. MPL-2.0 3.3절에 따라 AGPL-3.0인 이 저장소와 함께 나눠 줄 수 있다. 파일은 사이트의 정적 파일로 둔다. 새 계정이나 유료 서비스는 쓰지 않는다.

### 진짜 Python과 다른 곳

검증기와 브라우저는 같은 파일을 쓰니 둘의 결과가 갈릴 곳은 없다. 배우는 사람이 자기 컴퓨터에서 돌릴 때는 다음이 다르다.

- **set의 순서.** 문자열의 해시를 고정했다. 브라우저에서는 늘 같은 순서로 섞이고 진짜 Python에서는 실행마다 다르게 섞인다. 고정하지 않으면 `ordered-dedupe`의 숨은 테스트가 가끔 통과한다.
- **스레드, 프로세스, 소켓이 없다.** 문제에 쓰지 않는다.
- **`asyncio`.** 작은 이벤트 루프를 따로 넣었다. task, `gather`, `sleep`, `timeout`은 같다. 기다릴 것이 없는데 끝나지 않으면 진짜 Python은 멈춰 있고 여기서는 에러가 난다.

## 9. 위험

- **채점.** Python 지시문은 모델로 한 번도 돌리지 않았다. 말 목록만 넣었다. 첫 레슨을 쓴 뒤, 열기 전에 확인한다. [결정: API 금지]
- **받는 크기.** gzip 6.8MB다. Go(21.6MB)보다는 작지만 TypeScript(1.1MB)의 여섯 배다. 쓰기 문제와 리뷰의 테스트 결과를 여는 사람만 받고, 한 번 받으면 브라우저가 1년 동안 다시 받지 않는다.
- **ruff의 새 규칙.** `B` 규칙은 계속 는다. 버전을 올리면 지금 조용한 코드가 `E_TOOL_CATCHES`가 될 수 있다. 그때는 문제를 내린다. 도구가 잡기 시작했으면 가르칠 까닭이 없다.
- **메모리 떠 두기.** Pyodide가 실험 기능으로 둔 것이다. 버전을 올릴 때 가장 먼저 깨질 곳이고, 깨지면 실행마다 1.5초를 기다리게 된다. 단위 테스트와 e2e가 본다.

## 10. 다음 순서 [제안]

1. `falsy-values` 레슨을 카드부터 평가까지 쓴다.
   - 카드 둘. 첫 카드는 `if`가 거짓으로 보는 값(`None`, `0`, `""`, 빈 list)을 하나씩 찍어 보여 준다. 둘째는 `or`가 돌려주는 것이 참거짓이 아니라 둘 가운데 한 값이라는 것과 `is None`으로 묻는 방법이다.
   - 퀴즈 하나. `0 or 10`처럼 값을 하나만 찍게 한다.
   - 리뷰 넷은 빈 값의 종류를 바꾼다. `0`, 빈 문자열, 빈 list, `False`. 모양도 `or`, `if x:`, `if not x:`, `filter(None, …)`로 가른다. 네 모양 모두 pyright, mypy, ruff가 조용한 것은 확인했다. 다섯째는 고칠 것이 없는 문제로, 빈 문자열과 `None`을 똑같이 다뤄 달라고 요청한 코드다. `or`를 보면 무조건 고치라고 하는 버릇을 막는다.
   - 조건 쓰기 하나. "0은 정한 값으로 친다"를 요청에 넣게 한다.
   - fixture의 할인율과 온도는 쓰지 않는다. 새 상황은 아직 돌려 보지 않았다.
2. 채점 사례를 모아 Python 지시문을 실제 모델로 확인한다.
3. `languages.ts`에서 Python을 연다.
4. 나머지 구조를 순서대로 쓴다.
