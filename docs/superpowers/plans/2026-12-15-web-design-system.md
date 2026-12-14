# 디자인 시스템 적용 (리뷰 책상) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `DESIGN.md`의 토큰(색·글꼴·둥글기·움직임)을 `apps/web`에 옮기고, 리뷰 문제의 이유 칸을 표시한 줄 바로 옆 2단으로 바꾼다.

**Architecture:** 색은 `:root`의 CSS 변수(밝은/어두운 두 벌, `prefers-color-scheme`)로 두고 Tailwind v4 `@theme inline`으로 `bg-page`·`text-ink` 같은 유틸리티를 만든다. 그래서 컴포넌트에 `dark:` 변형이 필요 없다. 줄 상태 색은 클래스가 아니라 `[data-state]` CSS 규칙으로 준다. 리뷰 표시 칸(rail)은 줄의 `offsetTop`을 재서 그 높이에 두고, 겹치면 아래로 민다(문서 편집기 댓글 방식).

**Tech Stack:** Next.js 16, Tailwind CSS 4.3, `@fontsource/ibm-plex-sans-kr` 5.3, `@fontsource/ibm-plex-mono` 5.3 (빌드 때 네트워크가 필요 없는 자체 호스팅), Playwright.

**Spec:** `DESIGN.md` (저장소 루트). 설계 문서 3.8(손맛)은 `docs/superpowers/specs/2026-11-30-read-first-go-learning-design.md`.

## Global Constraints

- 의미 색은 필기구 넷뿐: 형광펜(표시), 빨간 펜(오답), 파란 연필(정답 공개), 초록 jade(잡았다·통과). 값은 `DESIGN.md` Colors YAML 그대로.
- 형광펜 노랑은 학습자가 칠한 줄에만 쓴다. 안내·강조·도감에 쓰지 않는다.
- Go 브랜드 하늘색, 폭죽·글로우 같은 보상 연출, 흔들기, 저절로 반복되는 움직임은 쓰지 않는다.
- 줄 상태는 배경색으로만 표시하고 shiki 글자색은 건드리지 않는다. 색만으로 구분하지 않는다(글자를 함께 둔다).
- 글꼴: IBM Plex Sans KR(화면), IBM Plex Mono(코드·출력·줄 번호).
- 둥글기: 패널·카드 8px(`rounded-lg`), 버튼·입력칸·태그 4px(`rounded-sm`), 형광펜·줄 상태 0, 콤보 배지 full.
- 그림자는 포커스 링과 잡았다 도장에만.
- `prefers-reduced-motion: reduce`면 모든 animation/transition 없음. 움직이는 속성은 `transform`·`opacity`만(배경색 전환 100ms는 예외).
- 지문 최대 68ch, 콘텐츠 최대 1152px, 리뷰 rail 320px.
- 기존 `data-*` 훅(`data-line`, `data-state`, `data-step`, `data-combo`, `data-pitfall`, `data-learned`, `data-verdict`, `data-feedback`)과 접근성 이름(`main.go:18` 라벨, `aria-pressed`)은 그대로 둔다. 기존 e2e는 고치지 않고 통과해야 한다(`combo.spec`의 애니메이션 이름 단언만 예외).

## Review Focus

1. 파일 끝 근처 줄을 여러 개 표시하면 rail 항목이 코드보다 아래로 내려간다 → 2단 영역의 높이가 늘어나 제출 버튼과 겹치지 않아야 한다. (Task 3 `rail grows past the code`)
2. 이유 칸 높이가 바뀐다(빈 이유 안내, 채점 뒤 판정·피드백) → 아래 항목이 다시 밀려 겹치지 않아야 한다. (Task 3 `rail items never overlap after grading`)
3. 바로 붙은 두 줄(17, 18)을 표시 → 두 번째 항목이 첫 항목 아래로 밀려야 한다. (Task 3 `adjacent marks stack`)
4. 어두운 테마 → 배경·글자·형광펜이 어두운 값으로 바뀌고 shiki 어두운 색이 그대로 쓰여야 한다. (Task 1 `dark tokens`)
5. 글꼴을 내려받기 전후로 줄 높이가 바뀐다 → rail 위치를 다시 잰다(ResizeObserver를 코드 패널에도 건다). (Task 3 `rail item sits beside its line`이 `document.fonts.ready` 뒤에 잰다)

---

### Task 1: 토큰, 글꼴, 기본 화면

**Files:**
- Modify: `apps/web/package.json` (의존성 두 개)
- Modify: `apps/web/src/app/globals.css`
- Modify: `apps/web/src/app/layout.tsx`
- Create: `apps/web/e2e/design.spec.ts`

**Interfaces:**
- Produces (CSS 유틸리티, 이후 모든 Task가 씀): 색 `page surface ink graphite rule highlighter jade jade-tint red-pen red-pen-tint blue-pencil blue-pencil-tint` → `bg-*`/`text-*`/`border-*`. 글자 `text-headline-lg`(28/1.3/600/-0.01em), `text-headline-md`(20/1.4/600), `text-label-md`(14/1.4/500), `text-code-sm`(13/1.6). CSS 변수 `--ease-out-expo: cubic-bezier(0.2,0,0,1)`, `--ease-overshoot: cubic-bezier(0.34,1.56,0.64,1)`.

- [ ] **Step 1: 실패하는 테스트** `e2e/design.spec.ts` (locale ko-KR)
  - `light tokens`: `/`에서 `getComputedStyle(body).backgroundColor === 'rgb(243, 245, 247)'`, `color === 'rgb(28, 39, 51)'`.
  - `dark tokens`: `page.emulateMedia({ colorScheme: 'dark' })` 뒤 배경 `rgb(18, 23, 29)`, 글자 `rgb(230, 234, 238)`.
  - `fonts`: `body` font-family가 `"IBM Plex Sans KR"`로 시작, `/learn/basics/maps`의 `[data-testid=code-view]` 안 `code`가 `"IBM Plex Mono"`로 시작, `await document.fonts.ready` 뒤 `document.fonts.check('16px "IBM Plex Sans KR"', '가')`가 true.
- [ ] **Step 2:** `pnpm --filter @prolang/web e2e design.spec.ts` → FAIL
- [ ] **Step 3: 구현**
  - `pnpm --filter @prolang/web add @fontsource/ibm-plex-sans-kr@5.3.1 @fontsource/ibm-plex-mono@5.3.2`. `layout.tsx`에서 Sans KR 400/500/600/700, Mono 400/600의 CSS를 import.
  - `globals.css`: `:root`에 밝은 값, `@media (prefers-color-scheme: dark) { :root {…} }`에 어두운 값(이름은 `--c-page` 식), `@theme inline { --color-page: var(--c-page); … }`. `@theme`에 `--font-sans`, `--font-mono`(Plex 뒤에 시스템 폴백), 위 글자 토큰, `--container-prose: 68ch`.
  - `body`: `bg-page text-ink`. `.markdown`에 `max-width: 68ch`. `.markdown code/pre`·`.output`·`.btn`·`.btn-primary`를 토큰으로(버튼 `rounded-sm`, primary는 ink 바탕 surface 글자). 포커스 링 `:focus-visible { outline: 2px solid var(--c-blue-pencil); outline-offset: 2px }`.
  - `layout.tsx` `viewport.themeColor`를 page 색(`#F3F5F7` / `#12171D`)으로, body·skip link 클래스에서 zinc 제거.
- [ ] **Step 4:** 같은 명령 → PASS. 전체 e2e도 통과.
- [ ] **Step 5:** commit `feat(web): design tokens and IBM Plex fonts`

### Task 2: 모든 화면을 토큰으로

**Files:**
- Modify: `src/components/{Header,LocaleSwitcher,UserMenu}.tsx`, `src/app/{page,login/page,dex/page}.tsx`, `src/app/learn/[unitId]/[roundId]/page.tsx`, `src/learn/{RoundSession,CardStep,QuizStep,WriteStep}.tsx`, `src/code/CodeView.tsx`, `src/app/globals.css`
- Create: `apps/web/test/design-tokens.test.ts`
- Modify: `apps/web/e2e/design.spec.ts`, `apps/web/e2e/combo.spec.ts`

**Interfaces:**
- Consumes: Task 1의 유틸리티.
- Produces: `CodeView` 줄 요소에 `code-line` 클래스. 줄 상태 색은 `.code-line[data-state=…]` CSS가 준다(`LINE_BG` 삭제). 상태→배경: selected·partial → highlighter, correct → jade-tint, wrong → red-pen-tint, neutral → rule, answer → blue-pencil-tint.

- [ ] **Step 1: 실패하는 테스트**
  - `test/design-tokens.test.ts`: `src/**/*.tsx`를 읽어 `/\b(zinc|amber|emerald|rose|sky|orange|red|green|blue|yellow)-\d{2,3}\b/`와 `/\bdark:/`가 하나도 없음을 단언(어긴 파일 이름을 메시지에). `globals.css`도 `--color-(zinc|amber|emerald|rose|sky|orange)-`가 없음.
  - `design.spec.ts` `line states`: 리뷰 18줄을 누르면 배경 `rgb(255, 224, 102)`, 제출해 잡으면 `rgb(221, 243, 234)`.
- [ ] **Step 2:** vitest·e2e → FAIL
- [ ] **Step 3: 구현** (색 바꾸기 규칙)
  - 회색 글자 zinc-400/500/600 → `text-graphite`, 테두리 zinc-200/300/700/800 → `border-rule`, 옅은 바탕 zinc-50/100/900 → `bg-page`(종이 위) 또는 `bg-surface`(책상 위), 진한 버튼 → `.btn-primary` 또는 `bg-ink text-surface`.
  - 성공 emerald → jade, 오류 rose/red → red-pen, 안내 sky·선행 개념 안내 amber → blue-pencil(편집자 메모), 도감 마스터 amber → jade(초록 도장 문구, `border-jade`).
  - 제목: h1 `text-headline-lg text-balance`, h2 `text-headline-md`.
  - 콤보: `.combo` jade-tint/jade, `.combo-hot` 1rem, `.combo-blaze` 1.125rem jade 바탕 surface 글자, 글로우 삭제. 숫자가 바뀔 때 `combo-bump`(translateY 40%→0 + opacity, 200ms `--ease-out-expo`).
  - 움직임 값: 잡은 줄 `catch`는 jade-tint에서 사라지는 배경 대신 `opacity`·`transform` 규칙에 맞게 줄 끝 도장(Task 3)으로 옮기고, 줄 자체 애니메이션은 `catch`(jade 테두리 inset 0→투명, 320ms)로 남긴다. 퀴즈 `pop`은 320ms `--ease-overshoot` scale 1.15→1. 테스트 줄 `light-up` 120ms, `--i`마다 150ms.
  - `combo.spec.ts`의 애니메이션 단언은 이름을 그대로 `catch`로 두므로 고치지 않아도 된다. 바꿨다면 새 이름으로 맞춘다.
- [ ] **Step 4:** `pnpm --filter @prolang/web test` · `e2e` → PASS
- [ ] **Step 5:** commit `feat(web): use design tokens on every screen`

### Task 3: 리뷰 이유 칸을 줄 옆 2단으로

**Files:**
- Create: `apps/web/src/learn/MarkRail.tsx`
- Modify: `apps/web/src/learn/ReviewStep.tsx`, `apps/web/src/code/CodeView.tsx`, `apps/web/src/app/globals.css`, `apps/web/messages/{ko,en}.json`
- Test: `apps/web/e2e/review-rail.spec.ts`

**Interfaces:**
- Consumes: Task 2의 `.code-line`.
- Produces:
  - `CodeView`에 `lineNote?: (line: number) => ReactNode` (줄 끝에 붙는 짧은 글자, `data-note`).
  - `CodeView`에 `ref` 전달(React 19 prop `ref?: Ref<HTMLElement>`, figure에 붙음).
  - `MarkRail({ code, items }: { code: RefObject<HTMLElement | null>; items: { line: number; key: string; node: ReactNode }[] })`: 항목마다 `[data-line=n]`의 `offsetTop`을 원하는 top으로, `top = max(원하는 top, 앞 항목 bottom + 8px)`로 둔다. 컨테이너 높이 = max(코드 높이, 마지막 bottom). 코드 패널과 각 항목에 ResizeObserver, `useLayoutEffect`로 잰다. 항목은 `data-rail-item={line}`.
  - 메시지: `review.note.caught`("잡았다" / "Caught"), `review.note.missed`("놓친 곳" / "Missed").

- [ ] **Step 1: 실패하는 테스트** `e2e/review-rail.spec.ts` (helpers는 `review-helpers.ts`)
  - `rail item sits beside its line`: 18줄 표시, `document.fonts.ready` 뒤 rail 항목 x ≥ 코드 패널 오른쪽, `|item.y − line(18).y| ≤ 2`, 항목 너비 320±1.
  - `adjacent marks stack`: 17, 18 표시 → 항목2 top ≥ 항목1 bottom.
  - `rail grows past the code`: 마지막 세 줄 표시 → 제출 버튼 top ≥ 마지막 rail 항목 bottom.
  - `rail items never overlap after grading`: 17(`[partial] 여기서`), 18(정답 이유) 표시·제출 → 피드백이 보인 뒤에도 항목2 top ≥ 항목1 bottom.
  - `caught line gets a stamp, missed line a note`: 18을 맞히면 `line(18).locator('[data-note]')` 글자 `잡았다`. 엉뚱한 줄 하나만 표시해 제출하면 정답 줄에 `놓친 곳`.
  - `highlighter strokes in`: 표시한 줄의 `::before` animationName `stroke`, reduced motion이면 `none`.
- [ ] **Step 2:** `pnpm --filter @prolang/web e2e review-rail.spec.ts` → FAIL
- [ ] **Step 3: 구현**
  - `ReviewStep`: 파일마다 `grid grid-cols-[minmax(0,1fr)_320px] gap-6`로 `CodeView` + `MarkRail`(그 파일의 표시만, 줄 순서). 항목 안: 라벨(`{file}:{line}`, 기존 `htmlFor` 유지) + 지우기 / 입력칸 / 빈 이유 안내 / 판정(`data-verdict`) / 피드백(`data-feedback`). 아래쪽 표시 목록은 없앤다. 설명·제출·결과 패널은 2단 아래에 그대로.
  - `lineNote`: correct → `<span className="stamp">잡았다</span>`(jade, 700, `catch-stamp` scale 1.15→1 320ms `--ease-overshoot`, 그림자 하나), answer → blue-pencil 글자 `놓친 곳`.
  - 형광펜: `.code-line { position: relative; isolation: isolate }`, `[data-state=selected]::before`가 highlighter 바탕을 깔고 `stroke`(scaleX 0→1, origin left, 180ms `--ease-out-expo`), `z-index: -1`. selected 상태의 배경색은 `::before`가 맡는다.
  - reduced motion 블록에 `.stamp`, `.code-line::before`, `combo-bump` 추가.
- [ ] **Step 4:** 같은 명령 → PASS, 전체 e2e·vitest 통과(`review.spec`, `guidelines.spec`, `dex.spec`, `combo.spec` 포함).
- [ ] **Step 5:** `DESIGN.md` 상단 상태를 "적용됨 (2026-12-15)"으로, 첫 줄 설명에서 "아직 적용하지 않았다"를 지운다. `TODO.md`의 DESIGN.md 항목에 체크. commit `feat(web): review reasons beside the marked line`
