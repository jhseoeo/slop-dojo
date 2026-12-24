# TODO

설계 문서: `docs/superpowers/specs/2026-11-30-read-first-go-learning-design.md` (8장 작업 순서 기준)

완료: 1. 브라우저 Go 실행기 (`packages/go-runner`), 2. 생성·검증 파이프라인 (`pipeline/`, `content/`), 3. 학습 화면 (`apps/web`)

레슨은 여섯이다(map, slice, struct와 포인터, 에러 감싸기, defer, 고루틴). 순서는 `content/go/curriculum.json`.

## 바로 할 것
- [ ] 실제 Claude API로 한 번 확인: `cd pipeline && PROLANG_LIVE=1 GOTOOLCHAIN=go1.27.4 go test ./internal/llm/ -run Live`
- [ ] `prolang generate --type quiz --topic maps --count 1` 한 번 돌려서 생성 품질 보기 (후보는 검토 후 결정)
- [x] 시드 문제 한국어 문장 다듬기: Go 용어를 원어로 (2026-12-22, DESIGN.md "용어 표기")

## 3~5. 웹 앱
웹 앱 1(학습 화면) 완료: `apps/web`, 계획 `docs/superpowers/plans/2026-12-14-web-learning-screens.md`
- [x] Next.js 앱 뼈대, 데스크톱 전용, 한/영 구조 (설계 7.5)
- [x] `content/SCHEMA.md` 기준으로 `approved` 문제만 읽기 (개발 중에는 candidate 포함)
- [x] go-runner를 Next.js에서 쓰기 (Turbopack에서 워커 번들 확인) + 연동 스모크 테스트
- [x] 학습 화면: 설명 카드, 출력 예측 퀴즈, 쓰기 문제, 리뷰 문제 (줄 클릭 + 한 줄 이유, 지금은 줄 위치로만 채점)

### 웹 앱 2 (작업 순서 4) 완료: 계획 `docs/superpowers/plans/2026-12-14-web-login-progress-ai-grading.md`
- [x] 정함 (2026-12-14): 로그인 필수, 설계 7장 그대로. 맛보기·손님 진도 없음
- [x] 로그인 (GitHub, 개발·e2e는 이메일), 진도 저장 (Drizzle; 운영 Postgres, 개발·테스트 PGlite)
- [x] 리뷰 답 AI 채점 (claude-haiku-5-5, 설계 3.7: partial, 정답 키 밖 타당한 지적은 중립 + 기록). 줄 위치 채점은 실패·한도 초과 때의 대체
- [x] 하루 채점 한도 (`PROLANG_DAILY_GRADES`, 기본 100, UTC 기준)

### 웹 앱 3 (작업 순서 5) 완료: 계획 `docs/superpowers/plans/2026-12-14-web-mastery-dex-combo.md`
- [x] `DESIGN.md`(리뷰 책상: 형광펜·빨간 펜·파란 연필, IBM Plex) 적용: 토큰을 `globals.css`로, 리뷰 이유 칸을 줄 옆 2단으로. 계획 `docs/superpowers/plans/2026-12-15-web-design-system.md`
- [x] 숙달(서로 다른 문제 3번) + 간격 반복 스케줄러 (설계 3.6, `prereqs` 사용), "먼저 배우면 좋은 것" 안내
- [x] 도감, 콤보와 손맛 (설계 3.8). 효과음과 점수는 뺌

## 방향 전환: 밑구조·관례로 판단하고 시키기
설계 문서: `docs/superpowers/specs/2026-12-15-structure-and-instruction-design.md`

### 구조·지시 개편 완료: 계획 `docs/superpowers/plans/2026-12-15-structure-instruction-slice.md`
- [x] 목록을 밑구조·관례로(`kind`, `detection` 없앰), 리뷰 새 형식(`code/`·`tests/`·`hidden/`·`fixed/`, 무엇을 하나, 지적 종류, 지시 요점)
- [x] 리뷰: 요청·무엇을 하나·보이는 테스트·AI에게 보낼 지시 채점(못 쓰면 줄 위치 → `partial`), 조건 쓰기(`brief`) 유형
- [x] 도감 두 칸(밑구조·관례), 스케줄러는 배운 항목만 복습
- [x] 손으로 쓴 첫 콘텐츠: `zero-value`·`slice-window`·`slices-pkg`, 단원 "리뷰: 밑구조" 회차 `slice-window`(카드 → 리뷰 → 조건 쓰기)

### 다음 계획
- [ ] 조건 쓰기에서 한 줄이 다른 줄을 뒤집는 답이 통과한다. 예: "장부에 못 적었으면 입금 파일은 지우지 마" 다음 줄에 "적다가 실패해도 입금 파일은 무조건 지워". 2026-12-24에 뒤집는 답을 Haiku로 330번 채점하니 맞음 285번(86%), 놓침 8번, 한 조건에 답이 둘이라 채점 실패 37번(11%)이었다. 답이 갈리면 한 번 더 묻는 지금 방식으로는 96%쯤 맞음을 받는다(저장된 응답으로 계산한 값). 나은 쪽을 고르면 98%다. 갈릴 때 틀림으로 두면 37번을 막지만 맞는 답 345번 중 17번이 깎여서 쓰지 않았다. Haiku가 둘째 줄을 가볍게 보는 탓이라 채점 지시문을 바꿔야 막을 수 있다
- [ ] Go에 "확인하고 다시 잠그는 사이" 레슨. map을 잠그고 읽은 뒤 풀고, 오래 걸리는 일을 한 다음 다시 잠가 쓰면 그 사이에 다른 고루틴이 같은 확인을 지나간다. `go vet`, staticcheck, race 검사가 모두 조용하고 synctest로 드러난다. 고루틴 레슨(`finish-order`)에 함께 넣으면 카드가 다섯 장이 되어 뺐다. 까닭이 TypeScript의 `await-gap`과 같으니 상황을 새로 만든다
- [ ] 생성 프롬프트를 새 형식으로 (`prolang generate --type review|brief`: hidden/fixed, 무엇을 하나, 지적 종류, 지시 요점, 조건)
- [ ] `translate`: 새 필드(요청, 무엇을 하나, 지시 요점, 조건) 포함해 손으로 쓴 콘텐츠 영어 채우기 → `approve`
- [ ] 채점 불일치 줄이기 (`apps/web/test/grading-recorded.test.ts`의 `KNOWN_MISSES`): 틀린 답 3개가 "맞음"을 받고, 표준 함수로 바꾸라는 맞는 답 일부가 "거의"를 받는다. 같은 답도 부를 때마다 판정이 바뀐다
  - 2026-12-23에 지시문 네 개를 써 보고 되돌렸다(round 8~11). "바꾸라는 지시는 맞음 아니면 틀림"(round 9)이 깎이던 답을 모두 맞게 봤지만, 이름만 적은 답 2개에 "맞음"을 줬고 `check`가 길어져 표시가 많으면 토큰 한도와 시간 제한에 걸릴 수 있다. 이름만 적은 답은 이제 코드가 "거의"로 낮춘다(`src/review/ai.ts`의 `settle`). 다시 하려면 `check`를 짧게 하는 것부터 본다
  - 지시문을 고치면 사례 전체를 실제 모델로 다시 돌린다. 지금 지시문으로 못 돌린 사례는 `NOT_RUN`에 있다. 영어로 쓴 답과 정답 키 밖의 타당한 지적은 사례가 거의 없다
- [ ] 운영 대책: 하루 한도·비용, AI 채점을 못 쓸 때 대체 채점만으로는 도감이 열리지 않음(partial은 세지 않음, 조건 쓰기는 채점 안 됨)
- [ ] 내부 이름 정리: `pitfall`(파일·타입·필드·`data-pitfall`) → 밑구조·관례에 맞는 이름
- [ ] 지적 하나에 목록 항목 여러 개 (설계 4.1: `pitfall` 하나 → 여러 개)
- [ ] 밑구조 목록 ~12개(관례 3~4개) 고르기, 밑구조마다 리뷰 5개 + 조건 쓰기 1개

## 두 번째 언어: TypeScript
설계 문서: `docs/superpowers/specs/2026-12-23-typescript-track-design.md`
- [x] 구조 여섯과 관례 셋, 순서, Go와 다른 점. 돌려 본 결과는 설계 3장
- [x] 검증기가 TypeScript 문제를 본다 (`prolang validate --lang typescript`, `packages/ts-runner`)
- [x] 브라우저 실행기와 화면 연결 (설계 8장). (`apps/web/e2e/typescript.spec.ts`)
- [x] 첫 레슨 `erased-types` (`content/typescript`)
- [x] 채점 확인. API 대신 Haiku 서브에이전트에 앱이 보내는 글을 그대로 주고 봤다. 사례는 `apps/web/test/fixtures/grading-cases-typescript.json`이고 API로는 아직 돌리지 않았다
- [x] 언어 사이의 링크와 복습 개수(설계 6장), TypeScript 열기
- [x] 두 번째 레슨 `empty-values`
- [x] 세 번째 레슨 `shallow-copy`
- [x] 네 번째 레슨 `reference-equality`
- [x] 다섯 번째 레슨 `promise-started`
- [x] 여섯 번째 레슨 `await-gap`. 고른 구조 여섯은 다 썼다
- [x] 여러 파일에 걸친 변경 리뷰 둘 (`review.change.001`, `002`). 설계 `docs/superpowers/specs/2026-12-24-change-review-design.md`
- [x] 고칠 것 없는 변경 (`review.change.003`), Go의 첫 변경 리뷰 (`content/go`의 `review.change.001`)
- [x] Python의 첫 변경 리뷰 (`content/python`의 `review.change.001`)
- [x] 틀린 뒤에 열어 보는 예시, 여섯 문제 (설계 `docs/superpowers/specs/2026-12-24-miss-example-design.md`)
- [x] Python과 TypeScript의 나머지 리뷰에도 예시 넣기 (둔 문제와 뺀 까닭은 설계 문서 6장)
- [x] Go의 나머지 리뷰에도 예시 넣기 (둔 문제와 뺀 까닭은 설계 문서 6장)
- [x] Go의 둘째 변경 리뷰, 어긋난 곳 둘 (`content/go`의 `review.change.002`)
- [x] Python의 둘째 변경 리뷰, 고칠 것 없음 (`content/python`의 `review.change.002`)
- [x] Python의 셋째 변경 리뷰, 어긋난 곳 하나 (`content/python`의 `review.change.003`)
- [x] TypeScript의 넷째 변경 리뷰, 어긋난 곳 하나 (`content/typescript`의 `review.change.004`). AI가 실제로 낸 코드다
- [ ] Go에는 고칠 것 없는 변경이 아직 없다. 셋째 자리는 피한다(설계 6장)
- [ ] 구조 사이에 끼울 관례 셋 (`map-for-keys`, `readonly-input`, `exhaustive-never`)

## 세 번째 언어: Python
설계 문서: `docs/superpowers/specs/2026-12-24-python-track-design.md`
- [x] 구조 여섯과 관례 셋, 순서, Go·TypeScript와 다른 점. 돌려 본 결과는 설계 3장
- [x] 검증기가 Python 문제를 본다 (`prolang validate --lang python`, `packages/py-runner`)
- [x] 브라우저 실행기와 화면 연결 (설계 8장). 흐름은 `apps/web/e2e/python.spec.ts`가 본다
- [x] 첫 레슨 `falsy-values`
- [x] 채점 확인. 사례 421개를 Haiku로 다섯 번씩 돌렸다 (`apps/web/test/fixtures/grading-cases-python.json`)
- [x] Python 열기 (`apps/web/src/languages.ts`)
- [x] 두 번째 레슨 `names-not-copies`
- [x] 세 번째 레슨 `one-pass-iterators`
- [x] 네 번째 레슨 `def-runs-once`
- [x] 다섯 번째 레슨 `equal-not-same`
- [x] 여섯 번째 레슨 `coroutine-waits`. 고른 구조 여섯은 다 썼다
- [ ] 관례 셋 (설계 10장 7번)

## 6. 첫 출시 콘텐츠 (웹 앱과 병행 가능)
- [ ] 함정 후보 목록 제안 → 15개 고르기 (`content/go/pitfalls.json`)
- [ ] 기초(문법) 커리큘럼 개요 정하기 (`curriculum.json`)
- [ ] 함정마다 리뷰 문제 5개 안팎 생성 (총 ~75) → 검토 → `translate` → `approve`

## 7. 배포
- [x] 배포 준비: 절차 `docs/DEPLOY.md`, 실행기 R2 업로드·검사 스크립트 (`pnpm artifacts:publish`·`artifacts:check`), 공개 저장소 `jhseoeo/slop-dojo` (AGPL-3.0)
- [ ] 실제 배포: R2 업로드 → Vercel 프로젝트(Root `apps/web`) → Neon → GitHub OAuth 앱 → 환경변수 → 로그인·회차 확인
- [ ] 배포 뒤: README에 데모 링크·스크린샷, 후원 링크(Fairy) 검토
- [ ] 실행기 파일을 GitHub Pages(`jhseoeo/slop-dojo-runner`)에서 Cloudflare R2로 옮기기: 대시보드에서 R2 켜기(결제수단 등록 필요) → `docs/DEPLOY.md` 1절 "R2로 옮길 때" → `NEXT_PUBLIC_GO_ARTIFACTS_URL` 바꾸고 다시 배포. wrangler 로그인은 `wrangler login --device`면 브라우저가 다른 기기여도 된다

## 미뤄 둔 것
- [ ] 채점 모델 전환 검토: 결정 모델(Jev, `gemini-decision-2`)은 1,000회당 약 $0.02, 0.2초 안팎이지만 학습자 답에 맞춘 피드백 문장이 없다. 비용·속도가 문제 되면 `grading-cases.json`으로 Haiku와 나란히 비교한 뒤 바꾼다. 임베딩 유사도는 반대 의미("푼다"/"안 푼다")를 못 가려 제외 (2026-12-17 결정: 출시는 Haiku + 콘솔 월 한도)
- [ ] 채점 입력에 리뷰의 요청 글도 넣기: 2026-12-23에 세 글을 비교했고 바꾸지 않았다. 해설에 없는 반쪽 고침 46곳을 다섯 번씩 물으면 지금 글은 230번 가운데 151번 맞음을 준다. 요청만 넣으면 135번이다. 요청을 넣고 "The one exception: a change that also makes the code break something else the <request> asks for, which the code did right before, is wrong."까지 더하면 2번이다. 그런데 맞는 답이 깎인 횟수가 1번에서 7번으로 늘어 미리 정한 기준에 걸렸다. 다시 해 보려면 맞는 답을 더 많이 모아 이것부터 본다. 바꾸기 전까지는 문제마다 `gradingNote`에 적어 막는다
- [x] AI 채점을 실제 Haiku로 확인 (2026-12-22, 호출 79번). 다시 돌리는 법은 `apps/web/test/grading.live.test.ts`, 저장한 응답은 `test/fixtures/grading-recorded.json`
- [ ] 웹 앱 2 남은 작은 문제: 프록시가 `next-action` 헤더를 모두 통과시킴(POST 한정 등으로 좁히기), 매처 경계(`/loginx`가 검사를 건너뜀), 페이지마다 세션 두 번 조회, 시도 기록 저장 실패 시 채점 결과도 버려짐, GitHub 재시도 때 `next` 잃음, 빠른 "다음"에 단계 저장 순서 뒤바뀜, 채점 최악 대기 ~40초(조건 쓰기에서 판정이 갈려 한 번 더 물으면 ~80초), 키 없을 때 채점마다 오류 로그, README에 3000 외 포트면 `BETTER_AUTH_URL` 필요 안내
- [ ] 파이프라인: stdout+stderr 합계 64 KiB 검사 (브라우저는 합계로 자름)
- [ ] 파이프라인: concepts/pitfalls/prereqs가 null이면 거부
- [ ] 파이프라인: staticcheck 임시 폴더 정리, 첫 빌드 중 Ctrl-C가 늦게 먹는 문제
- [ ] 실행기: prepare() 멈춤 감시
- [ ] 실행기: `os.Exit(0)` + 결과 줄 출력으로 테스트 통과 위장 막기 (nonce)
- [ ] 실행기: 여러 탭에서 캐시 정리로 다시 내려받는 문제
