# 웹 앱 3: 숙달·간격 반복, 도감, 콤보 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 문제를 풀 때마다 개념·함정별 숙련도가 쌓이고(서로 다른 문제에서 간격을 두고 3번 맞히면 마스터), 회차의 평가 단계에 복습할 때가 된 문제가 섞여 들어온다. 함정 도감에서 잡은 함정과 마스터한 함정을 본다. 학습 중에는 연속 정답 콤보와 정답 순간의 효과가 보인다.

**Architecture:**
- **숙련도:** `skill` 테이블(사용자 × 종류 × 태그)에 맞힌 횟수, 센 문제 목록, 다음 복습 시각을 둔다. 시도 하나를 태그별 결과(`TagOutcome`)로 나누고, 순수 함수 `applyOutcome`이 상태를 바꾼다. 시도 기록과 숙련도 갱신은 한 트랜잭션(`recordAndLearn`)이다.
- **스케줄러:** 순수 함수 `pickExtras`가 복습할 태그와 새 함정을 골라 회차에 덧붙일 문제 id를 낸다. 회차를 새로 열 때(`?step` 없음) 고르고 `round_extras`에 저장해, 새로고침과 "이어서 하기"에서는 같은 문제가 나온다.
- **콤보:** 클라이언트 전용이다. 학습 화면 레이아웃의 `ComboProvider`가 `sessionStorage`에 숫자를 두고, 각 단계가 결과를 알린다.

**Tech Stack:** 웹 앱 2 그대로. 새 의존성 없음.

**Spec:** `docs/superpowers/specs/2026-11-30-read-first-go-learning-design.md`의 작업 순서 5번이다. 다루는 절은 3.3(평가에 간격 반복), 3.5(숙련도와 마스터), 3.6(진행 순서: 복습은 스케줄러가 끼워 넣음, 리뷰 문제의 선행 개념, "먼저 배우면 좋은 것"), 3.7(partial은 콤보를 끊지 않고 마스터에 세지 않음), 3.8(손맛, 콤보, 도감), 7(함정별 숙련도 저장)이다. 이전 계획은 `docs/superpowers/plans/2026-12-14-web-login-progress-ai-grading.md`.

**이 계획에 없는 것:** `DESIGN.md` 적용(사용자 검토 대기), 효과음(설계 3.8: 기본 꺼짐이라 첫 출시에서 뺌), 점수(콤보 숫자가 "오르는 것"을 대신한다), 첫 출시 콘텐츠.

## Global Constraints

- **숙련도 숫자(설계 10장: 만드는 사람에게 맡김)는 `src/mastery/rules.ts`의 `MASTERY` 한 곳에 둔다:** `needed: 3`, `minGapHours: 20`, `intervalsDays: [1, 3, 7, 14, 30]`, `wrongRetryDays: 1`, `maxExtras: 2`, `maxNewPitfalls: 1`.
- **센다(count +1)는 조건:** 결과가 correct이고, 그 태그에서 아직 센 적 없는 문제이고, 마지막으로 센 시각에서 `minGapHours` 이상 지났다. 처음 맞힌 것은 항상 센다.
- **partial:** 숙련도에 세지 않고 복습 시각도 바꾸지 않는다. 콤보는 끊지 않고 올리지도 않는다(설계 3.7).
- **wrong:** 횟수와 마스터는 그대로 두고, 다음 복습을 `wrongRetryDays` 뒤로 당긴다(이미 더 이르면 그대로).
- **다음 복습:** 셀 때마다 `now + intervalsDays[min(count, len) - 1]`일. 마스터 뒤에도 복습은 계속된다(간격이 길어질 뿐).
- **도감에 보이는 건 함정뿐**(설계 3.5). 개념 숙련도는 스케줄러만 쓴다.
- **복습 문제 유형:** quiz와 review만 덧붙인다(write는 시간이 오래 걸려 평가 사이에 끼우지 않는다).
- **리뷰 문제 출제 조건:** 문제의 `prereqs`가 모두 "배운 개념"이어야 한다. 배운 개념 = 끝낸 회차의 `concepts` ∪ 지금 회차의 `concepts` ∪ count ≥ 1인 개념.
- **콤보:** quiz 정답, write 첫 통과, review 결과 correct에서 +1. quiz 오답, review 결과 wrong에서 0. write 실패한 실행은 콤보에 영향 없음(코드를 고쳐 가는 과정이라). partial은 그대로.
- **움직임:** 모든 애니메이션은 `prefers-reduced-motion: reduce`에서 끈다.
- **문구:** `messages/ko.json`·`en.json`의 키를 같게, 한국어는 평서체.
- **커밋:** 메시지 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **같은 문제를 반복해서 맞힘.** 같은 퀴즈를 세 번 맞혀 마스터되면 안 된다. → Task 1 `same problem counts once`
2. **하루에 몰아서 맞힘.** 서로 다른 문제라도 20시간 안이면 한 번만 센다. → Task 1 `correct within min gap does not count`
3. **새로고침이나 "이어서 하기"로 돌아옴.** 덧붙인 복습 문제가 바뀌면 `?step`이 다른 문제를 가리킨다. 같은 문제가 같은 순서로 나와야 하고, 단계 저장이 덧붙인 단계까지 받아야 한다. → Task 2 `reuses stored extras when step is given`, `saveStepAction accepts extra steps`
4. **AI 채점이 줄 위치로 돌아간 리뷰.** fallback이어도 판정은 판정이므로 숙련도에 반영한다. 한도 초과로 매번 fallback이면 줄만 맞혀도 마스터될 수 있다는 점은 받아들인다(줄 위치 correct는 웹 앱 1 기준 정답). → Task 1 `review outcomes per issue`
5. **선행 개념을 안 배운 리뷰 문제.** 복습·새 함정 후보에서 빠져야 한다. → Task 2 `skips problems whose prereqs are not learned`

---

## File Structure

```
apps/web/
  drizzle/0003_*.sql                     skill, round_extras
  src/db/schema.ts                       + skill, roundExtras
  src/mastery/rules.ts                   MASTERY, TagOutcome, SkillState, outcomesFor, applyOutcome (순수)
  src/mastery/repo.ts                    recordAndLearn, getSkills, getLearnedConcepts, getRoundExtras, setRoundExtras
  src/mastery/schedule.ts                pickExtras, missingPrereqs (순수)
  src/progress/actions.ts                recordAttemptAction → recordAndLearn, saveStepAction 단계 수에 extras 포함
  src/review/service.ts                  recordAttempt → recordAndLearn, 결과에 learned
  src/review/types.ts                    + summarizeMarks (service에서 옮김), ReviewGradeResult.learned
  src/app/learn/[unitId]/[roundId]/page.tsx  extras 고르기/재사용, 복습 표시, 선행 개념 안내
  src/learn/RoundSession.tsx             RoundStep.extra, 콤보 표시
  src/learn/combo.tsx                    ComboProvider, useCombo
  src/app/learn/layout.tsx               + ComboProvider
  src/learn/QuizStep.tsx, WriteStep.tsx, ReviewStep.tsx   콤보 알림, 손맛 클래스, 도감 알림(리뷰)
  src/app/dex/page.tsx                   함정 도감
  src/components/Header.tsx              + 도감 링크
  src/app/globals.css                    catch/pop/light-up 키프레임 + reduced-motion
  messages/ko.json, en.json
  test/mastery-rules.test.ts, test/mastery-repo.test.ts, test/schedule.test.ts
  e2e/dex.spec.ts, e2e/combo.spec.ts
```

---

### Task 1: 숙련도 규칙과 저장

**Files:**
- Create: `src/mastery/rules.ts`, `src/mastery/repo.ts`, `drizzle/0003_*.sql` (`pnpm db:generate`), `test/mastery-rules.test.ts`, `test/mastery-repo.test.ts`
- Modify: `src/db/schema.ts`, `src/progress/actions.ts`, `src/review/service.ts`, `src/review/types.ts`, `test/review-service.test.ts`

**Interfaces:**
- Produces:
  - `type SkillKind = 'concept' | 'pitfall'`
  - `type TagOutcome = { kind: SkillKind; tagId: string; result: AttemptResult }`
  - `type SkillState = { kind: SkillKind; tagId: string; count: number; problems: string[]; lastCountedAt: Date | null; dueAt: Date | null; firstCaughtAt: Date | null; masteredAt: Date | null }`
  - `type SkillEvent = { kind: SkillKind; tagId: string; event: 'first' | 'counted' | 'mastered'; count: number }`
  - `outcomesFor(problem: BundledProblem, result: AttemptResult, issueResults?: AttemptResult[]): TagOutcome[]` — quiz/write: 모든 concepts·pitfalls에 result. review: `pitfalls`는 issue별 결과(같은 함정 issue가 여럿이면 가장 좋은 것), `concepts`는 전체 result.
  - `applyOutcome(prev: SkillState | undefined, o: TagOutcome, problemId: string, now: Date): { next: SkillState; event?: SkillEvent }` — 'mastered'는 count가 `needed`에 닿은 그 순간, 'first'는 count 0→1, 그 밖에 센 것은 'counted'.
  - `recordAndLearn(db, userId, problem: BundledProblem, a: { result: AttemptResult; detail?: unknown; issueResults?: AttemptResult[] }, now?: Date): Promise<SkillEvent[]>` — attempt insert + skill upsert, 한 트랜잭션, skill 행은 `for update`.
  - `getSkills(db, userId): Promise<SkillState[]>`
  - `summarizeMarks(marks: ReviewGradeResult['marks'], issueCount: number): AttemptResult` (types.ts, service의 summarize를 옮김)
  - `issueResults(marks, issueCount): AttemptResult[]` (types.ts) — issue k: correct 표시가 있으면 correct, partial이면 partial, 없으면 wrong
  - `ReviewGradeResult.learned: { pitfallId: string; name: string; event: 'first' | 'mastered' }[]`
- `skill` 테이블: PK(userId, kind, tagId), `count int not null default 0`, `problems jsonb not null default '[]'`, `last_counted_at`, `due_at`, `first_caught_at`, `mastered_at` (timestamptz), `updated_at`. FK user cascade.

- [ ] **Step 1: 실패하는 규칙 테스트** (`test/mastery-rules.test.ts`)
  - `first correct counts and schedules +1 day`: count 1, dueAt = now+1d, firstCaughtAt = now, event 'first'
  - `same problem counts once`: 같은 problemId로 2일 뒤 correct → count 1 그대로, event 없음
  - `correct within min gap does not count`: 다른 문제, 19시간 뒤 → count 1
  - `third spaced correct masters`: 서로 다른 문제 3개, 1일·4일 간격 → count 3, masteredAt 설정, 마지막 event 'mastered', dueAt = +7d
  - `partial changes nothing`: prev와 next가 같다
  - `wrong pulls due date to +1 day and keeps count`: count 2, dueAt +3d였던 상태에서 wrong → dueAt = now+1d, count 2, masteredAt 그대로
  - `wrong on new tag creates due state`: prev 없음 → count 0, dueAt now+1d, firstCaughtAt null
  - `review outcomes per issue`: issue 2개(서로 다른 함정)에 [correct, wrong] → 함정별 correct/wrong, concepts는 전체 result
- [ ] **Step 2: 실행해서 실패 확인** — `pnpm exec vitest run test/mastery-rules.test.ts`
- [ ] **Step 3: `rules.ts` 구현**
- [ ] **Step 4: 통과 확인**
- [ ] **Step 5: 스키마·마이그레이션, 실패하는 저장 테스트** (`test/mastery-repo.test.ts`, 픽스처 번들 `test/fixtures/content/go` 사용)
  - `recordAndLearn writes attempt and skills`: quiz correct → attempt 1행, concept skill count 1
  - `returns pitfall events`: review issue correct → `[{kind:'pitfall', tagId:'nil-map-write', event:'first', count:1}]`이 포함
  - `review service reports learned`: `gradeReviewForUser`(fakeGrader, 정답 줄) 결과 `learned`에 `{pitfallId:'nil-map-write', event:'first'}`; 두 번째 같은 문제 제출은 `learned: []`
- [ ] **Step 6: `repo.ts` 구현, `recordAttemptAction`과 `gradeReviewForUser`가 `recordAndLearn`을 쓰게 바꾸고 `summarize`를 `summarizeMarks`로 옮김.** `recordAttemptAction`은 `SkillEvent[]`를 그대로 돌려준다.
- [ ] **Step 7: 단위 테스트 전체 통과** — `pnpm --filter @prolang/web test`
- [ ] **Step 8: 커밋** `feat(web): mastery tracking per concept and pitfall`

### Task 2: 간격 반복 스케줄러와 선행 개념 안내

**Files:**
- Create: `src/mastery/schedule.ts`, `test/schedule.test.ts`
- Modify: `src/db/schema.ts` (+ `roundExtras`), `drizzle/0004_*.sql`, `src/mastery/repo.ts`, `src/app/learn/[unitId]/[roundId]/page.tsx`, `src/learn/RoundSession.tsx`, `src/progress/actions.ts`, messages

**Interfaces:**
- Consumes: Task 1의 `SkillState`, `getSkills`, `MASTERY`
- Produces:
  - `pickExtras(input: { content: ContentBundle; round: Round; skills: SkillState[]; lastAttempt: Map<string, Date>; learned: Set<string>; now: Date }): string[]`
    1. dueAt ≤ now인 태그를 dueAt 오름차순(같으면 kind, tagId)으로 본다. 태그마다 그 태그를 단 quiz·review 문제 중 회차에 없고, 이미 고르지 않았고, prereqs ⊆ learned인 것을 하나 고른다. 안 푼 문제 먼저, 그다음 마지막 시도가 오래된 순, 같으면 id 순.
    2. 남은 자리가 있으면 skill 행이 없는 함정을 `pitfalls.json` 순서(difficulty 오름차순, 같으면 원래 순서)로 보고, 조건에 맞는 review 문제가 있으면 최대 `maxNewPitfalls`개 고른다.
    3. 전체 최대 `maxExtras`개.
  - `missingPrereqs(content: ContentBundle, round: Round, learned: Set<string>): { conceptId: string; href: string | null }[]` — 회차 문제들의 prereqs 합집합 − 회차 concepts − learned. href는 그 개념을 concepts에 가진 첫 회차.
  - repo: `getLearnedConcepts(db, userId, content, current: Round): Promise<Set<string>>`, `getLastAttempts(db, userId): Promise<Map<string, Date>>`, `getRoundExtras(db, userId, unitId, roundId): Promise<string[] | null>`, `setRoundExtras(db, userId, unitId, roundId, ids: string[]): Promise<void>`
  - `round_extras` 테이블: PK(userId, unitId, roundId), `problems jsonb not null`, `created_at`. `round_progress`의 updatedAt은 건드리지 않는다("이어서 하기" 위치가 바뀌지 않게).
  - `RoundStep.extra?: boolean`

- [ ] **Step 1: 실패하는 테스트** (`test/schedule.test.ts`, 번들을 테스트 안에서 만든다)
  - `picks a due pitfall problem not in the round`
  - `prefers unattempted, then oldest attempt`
  - `skips problems whose prereqs are not learned`
  - `introduces at most one new pitfall`
  - `never returns cards, writes or round problems; caps at 2`
  - `nothing due and no new pitfall → []`
  - `missingPrereqs links to the round that teaches the concept`
  - repo(`test/mastery-repo.test.ts`): `round extras round-trip`, `learned concepts include completed rounds and counted concepts`
- [ ] **Step 2: 실패 확인 → 구현 → 통과**
- [ ] **Step 3: 회차 화면 연결.** `step`이 있고 저장된 extras가 있으면 그것(번들에 없는 id는 버림), 아니면 `pickExtras`로 고르고 저장한다. 덧붙인 단계는 평가 뒤에 오고 `extra: true`. RoundSession은 그 단계 위에 "복습" 표시(`data-extra`)를 단다. 빠진 선행 개념이 있으면 헤더 아래에 "먼저 배우면 좋은 것: {개념}" 링크 목록(`data-prereq-hint`).
- [ ] **Step 4: `saveStepAction`이 저장된 extras 수만큼 단계를 더 받게.** 테스트: `saveStepAction accepts extra steps`는 repo 수준 함수 `stepCountFor(db, userId, unitId, roundId)`로 확인한다.
- [ ] **Step 5: 타입체크·단위·e2e 통과** — `pnpm --filter @prolang/web exec tsc --noEmit`, `pnpm --filter @prolang/web test`, `pnpm --filter @prolang/web exec playwright test`
- [ ] **Step 6: 커밋** `feat(web): spaced review scheduler and prerequisite hints`

### Task 3: 함정 도감

**Files:**
- Create: `src/app/dex/page.tsx`, `e2e/dex.spec.ts`
- Modify: `src/components/Header.tsx`, `src/learn/ReviewStep.tsx`, messages

**Interfaces:**
- Consumes: `getSkills`, `ReviewGradeResult.learned`
- 카드 상태(`data-state`): `locked`(잡은 적 없음: 이름만 흐리게, "아직 못 잡았다"), `caught`(이름, 요약, 진행 점 `count/needed`), `mastered`(진하게 + "마스터" 배지). 위에 "잡은 함정 {caught}/{total} · 마스터 {mastered}".
- 헤더에 "도감" 링크(로그인했을 때).
- 리뷰 결과에 `learned`가 있으면 "도감에 새 카드: {name}" / "마스터했다: {name}"(`data-learned`), 도감 링크.

- [ ] **Step 1: 실패하는 e2e** (`e2e/dex.spec.ts`)
  - `new user sees every pitfall locked`: `/dex`에 함정 카드 2개, 모두 `data-state=locked`
  - `catching a pitfall unlocks its card`: 리뷰 문제에서 18번 줄 + 이유 → 결과에 `data-learned` "도감에 새 카드" → `/dex`에서 `nil-map-write` 카드 `caught`, "1/3"
- [ ] **Step 2: 실패 확인 → 구현 → 통과**
- [ ] **Step 3: 커밋** `feat(web): pitfall dex`

### Task 4: 콤보와 손맛

**Files:**
- Create: `src/learn/combo.tsx`, `e2e/combo.spec.ts`
- Modify: `src/app/learn/layout.tsx`, `src/learn/RoundSession.tsx`, `src/learn/QuizStep.tsx`, `src/learn/WriteStep.tsx`, `src/learn/ReviewStep.tsx`, `src/code/CodeView.tsx`, `src/app/globals.css`, messages

**Interfaces:**
- `ComboProvider({ children })`, `useCombo(): { combo: number; report(r: 'correct' | 'partial' | 'wrong'): void }` — `sessionStorage['prolang.combo']`에 숫자. Provider 밖에서 쓰면 아무것도 안 하는 기본값(단계 컴포넌트를 단독 렌더할 때).
- 표시: RoundSession 아래 줄 가운데(단계 번호 옆)에 콤보가 2 이상일 때 `콤보 ×{n}`(`data-combo`, `aria-live="polite"`). 숫자가 바뀔 때 `pop` 애니메이션, 5 이상 `combo-hot`, 10 이상 `combo-blaze` 클래스로 크기·색이 커진다.
- 손맛: CodeView의 `correct` 줄에 `catch` 애니메이션(한 번 반짝), 퀴즈 정답 보기에 `pop`, 쓰기 테스트 결과 항목은 `light-up`으로 `--i` 순서대로 80ms씩 늦게 켜진다.

- [ ] **Step 1: 실패하는 e2e** (`e2e/combo.spec.ts`)
  - `combo grows on consecutive correct answers and resets on wrong`: 퀴즈(2단계) 정답 → 표시 없음(콤보 1) → 리뷰(4단계) 정답 → `콤보 ×2` → `?step=2`로 다시 열어도 `×2` → 퀴즈 오답 → 표시 사라짐
  - `partial keeps the combo`: 퀴즈 정답 → `?step=2` 다시 열어 퀴즈 정답(`×2`) → 리뷰 `[partial]` 이유 → `×2` 유지
- [ ] **Step 2: 실패 확인 → 구현 → 통과**
- [ ] **Step 3: reduced-motion e2e** `animations are off with reduced motion`: `page.emulateMedia({ reducedMotion: 'reduce' })` 뒤 정답 줄의 `getComputedStyle(...).animationName`이 `none`
- [ ] **Step 4: 커밋** `feat(web): combo and answer effects`

### Task 5: 마무리

- [ ] TODO.md 웹 앱 3 항목 체크(DESIGN.md 항목은 남김), README에 숙련도 숫자 위치 한 줄
- [ ] 전체 검증: `pnpm test`, `pnpm --filter @prolang/web exec tsc --noEmit`, `pnpm --filter @prolang/web lint`, e2e
- [ ] 커밋 `docs: web app 3 done`
