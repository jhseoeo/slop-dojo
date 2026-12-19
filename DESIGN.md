---
version: alpha
name: Slop Dojo — Night Desk
description: AI가 짠 코드를 읽고 문제를 짚는 훈련장의 디자인 시스템. 불 꺼진 도장에서 화면 하나만 켜 두고, 형광펜으로 수상한 줄을 긋는다.
---

# DESIGN.md — Slop Dojo

> 상태: **적용됨 (2026-12-19)**. 이전 판("Review Desk", 밝은 기본)은 Tailwind 기본값처럼 보여 버렸다.
> 필기구 은유(형광펜·빨간 펜·파란 연필·초록 도장)는 그대로 두고, 톤을 **어두운 터미널 하나**로, 화면 구성을 **코드 중심 2단**으로 바꾼다.
> 토큰은 `apps/web/src/app/globals.css`에 있다(색은 `--c-*` 변수와 `bg-page`·`text-ink` 같은 유틸리티).
> 이 문서를 고치면 `globals.css`도 같이 고친다. Tailwind 기본 색과 `dark:` 변형은 `test/design-tokens.test.ts`가 막는다.
> 형식: [DESIGN.md spec](https://github.com/google-labs-code/design.md) (alpha). YAML 블록이 기준값이고 산문은 그 이유다.

## Overview

**누구를 위한 무엇인가.** 이미 다른 언어로 일하는 개발자가 *새 언어*로 AI가 짠 코드를 읽고 "여기 문제 있다"를 짚는 훈련을 한다.
Slop Dojo는 언어 중립 브랜드이고, 언어는 그 안의 **트랙**이다(첫 트랙 Go, 나머지는 준비 중).
브랜드 어디에도 특정 언어의 색·마스코트·이름을 쓰지 않는다.

**모티프: 밤의 도장.** 불을 끈 방에 화면 하나. 화면의 주인공은 언제나 **코드**다.
학습자가 하는 일은 하나, 수상한 줄에 **형광펜**을 긋는 것이다. 그래서 형광펜 노랑이 이 서비스의 유일한 브랜드 색이다.

- **형광펜** — 학습자가 칠한 줄, 그리고 "지금 누를 것"(주 버튼). 화면에서 노랑은 이 둘뿐이다.
- **빨간 펜** — 틀린 표시. 짧고 분명하게.
- **파란 연필** — 놓친 정답 공개. 편집자의 메모처럼 차분하게.
- **초록 도장** — 잡았다·통과. 맞힌 순간 한 번만 찍힌다.

**대담함은 한 곳에만.** 기억에 남는 것은 *검은 화면 위의 노란 형광펜 줄* 하나다.
워드마크도 같은 몸짓이다: `slop-dojo` 글자 뒤로 형광펜 한 줄. 나머지(헤더, 카드, 표)는 조용히 둔다.
게임처럼 보이지 않게 한다. 레벨·랭킹·연속 출석·마스코트는 설계의 안티목표다.

## Colors

어두운 테마 하나만 둔다(밝은 테마 없음). 바닥(page)보다 한 단 밝은 종이(surface), 한 단 어두운 화면(screen)의 세 층이다.
코드는 가장 어두운 `screen` 위에 놓여 터미널 창처럼 가라앉고, 지문·질문은 `surface` 위에 뜬다.
대비는 모두 WCAG AA 이상 (본문 4.5:1, 큰 글자 3:1).

```yaml
colors:
  page: "#15171B"            # 바닥. 앱 배경
  surface: "#1D2025"         # 종이. 질문 칸, 카드, 표
  screen: "#0F1114"          # 코드 화면. 코드 패널과 실행 출력
  ink: "#ECEAE4"             # 본문 글자 (surface 위 13.6:1)
  graphite: "#9D9B94"        # 보조 글자 (surface 위 5.9:1)
  rule: "#30343B"            # 테두리, 구분선
  highlighter: "#F4D35E"     # 브랜드 색. 주 버튼 바탕, 워드마크 밑줄, 진행 막대
  on-highlighter: "#15171B"  # 형광펜 위 글자 (12.2:1)
  highlighter-tint: "#4A4120" # 코드에서 칠한 줄 바탕. 위 글자 ink 8.4:1
  jade: "#4FC48D"            # 잡았다, 테스트 통과
  jade-tint: "#163628"
  red-pen: "#F2786D"         # 오답, 오류
  red-pen-tint: "#3D1F1D"
  blue-pencil: "#8CABF5"     # 놓친 정답 공개, 포커스 링
  blue-pencil-tint: "#1F2B48"
```

- 코드 구문 색은 shiki `github-dark` 하나. 줄 상태는 **배경색**으로만 표시하고 글자색은 건드리지 않는다.
- 노랑은 두 곳에만: 칠한 줄(`highlighter-tint`)과 지금 누를 주 버튼·진행 표시(`highlighter`). 제목 강조, 장식, 링크에 쓰지 않는다.
- 언어 트랙에 언어별 색을 주지 않는다. 언어는 이름(모노 글자)으로만 구분한다.

## Typography

IBM Plex 한 가족: **Plex Mono**가 목소리(워드마크, 제목, 라벨, 코드), **Plex Sans KR**이 지문.
제목을 모노로 쓰는 것이 터미널 톤의 핵심이다. 한글이 섞인 제목은 Mono에 없는 글자가 Plex Sans KR로 떨어지는데, 같은 설계자의 형제라 높이와 굵기가 맞는다.

```yaml
typography:
  display:
    fontFamily: IBM Plex Mono
    fontSize: 40px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: -0.02em   # 홈 첫 화면 한 줄에만
  headline-lg:
    fontFamily: IBM Plex Mono
    fontSize: 26px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.01em
  headline-md:
    fontFamily: IBM Plex Mono
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.4
  body-md:
    fontFamily: IBM Plex Sans KR
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.75        # 한글 지문은 행간을 넉넉히
  body-sm:
    fontFamily: IBM Plex Sans KR
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.6
  label-md:
    fontFamily: IBM Plex Mono
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.4         # 버튼, 탭, 상태 글자, 진행 숫자
  code-md:
    fontFamily: IBM Plex Mono
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.75        # 24.5px: 줄을 칠하고 누르기 좋은 높이
  code-sm:
    fontFamily: IBM Plex Mono
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.6
  stamp:
    fontFamily: IBM Plex Mono
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1
```

- 지문 한 줄은 68자(`68ch`)를 넘기지 않는다. 코드 패널은 더 넓어도 된다.
- 제목은 `text-wrap: balance`. 진행 `3 / 5`, 콤보, 받은 비율은 `tabular-nums`.
- 라벨은 모노지만 **소문자·문장형**이다. 대문자 라벨, 자간 벌린 eyebrow, 제목 속 한 단어만 색칠하기는 쓰지 않는다.
- `→`를 버튼·링크 글자 끝에 붙이지 않는다. 동작은 글자로 말한다(`이어서 하기`, `제출`).

## Layout

데스크톱 전용(1024px 이상, 설계 4.3). 왼쪽 정렬. 내용 최대 너비 1280px.

### 홈 `/` — 무엇을 하는 곳인지 코드로 보여 준다

첫 화면의 주인공은 **실제 슬롭 한 조각**이다. 짧은 AI 코드에 수상한 줄 하나가 형광펜으로 그어져 있고, 줄 끝에 `잡았다` 도장.
그 옆(오른쪽 열)이 트랙 목록이다. 열린 언어는 진도와 함께, 준비 중 언어는 흐리게.
진도가 있으면 맨 위에 `이어서 하기` 한 줄(언어 · 단원 · 회차).

```
┌ ▌slop-dojo ──────────────────────────────── 도감   ko | en   나 ┐
│                                                                  │
│  AI가 짠 코드에서                       ┌ 이어서 하기 ─────────┐ │
│  이상한 줄을 짚는 연습 (display)        │ go · 기초 · 맵  3/5  │ │
│                                         └──────────────────────┘ │
│  ┌ handler.go ────────────────────┐     트랙                     │
│  │ 12  rows, _ := db.Query(q)     │▐ 잡았다   go        4 / 12   │
│  │ 13  for rows.Next() {          │     python    준비 중        │
│  │ ...                            │     typescript 준비 중       │
│  └────────────────────────────────┘     rust      준비 중        │
└──────────────────────────────────────────────────────────────────┘
```

트랙 목록은 카드 그리드가 아니라 **표**다: 언어 이름(모노) · 상태 · 진도. 한 줄이 링크 하나.

### 트랙 `/learn/[lang]` — 단원과 회차 목록

단원은 제목 + 회차 행의 목록. 회차 행: 순번(실제 순서라 번호를 쓴다) · 이름 · 상태(`완료` / `진행 중 3/5` / 비움).
다음에 할 회차 행 하나만 줄 끝에 노란 글자 `다음`을 붙인다. 행 왼쪽에 색 막대를 긋지 않는다.

### 회차 `/learn/[lang]/[unit]/[round]` — 코드 왼쪽, 할 일 오른쪽

```
┌ ▌slop-dojo   go › 기초 › 맵 ─────────────────── ■■■□□ 3/5 ── ko|en ┐
│ ┌ main.go ─────────────────────────────┐ ┌──────────────────────┐ │
│ │ 15  func countActions(...) {         │ │ 요청                 │ │
│ │ 16      counts := make(...)          │ │ 사용자별 동작 수를…  │ │
│ │ 17      for _, e := range events {   │ │                      │ │
│ │ 18▐     counts[e.User][e.Action]++   │─│ 18  안쪽 맵이 nil…   │ │
│ │ 19      }                            │ │                      │ │
│ │ ...      (screen, 화면 높이에 고정)   │ │ [테스트 실행] [■제출]│ │
│ └──────────────────────────────────────┘ │ 이전            다음 │ │
│                                          └──────────────────────┘ │
└────────────────────────────────────────────────────────────────────┘
```

- 왼쪽 코드 열(약 60%)은 화면 높이에 고정(sticky)되고 안에서 스크롤한다. 코드가 없는 단계(설명 카드)는 한 열로 지문을 가운데가 아닌 왼쪽에 둔다.
- 오른쪽 열(약 40%, 최소 360px): 요청·질문·선택지·표시한 줄의 이유 칸·실행 결과·버튼·단계 이동이 위에서 아래로.
  리뷰에서 줄을 칠하면 그 줄의 이유 칸이 오른쪽 열에 생기고, 코드 줄과 이유 칸이 같은 줄 번호로 짝지어진다(호버 시 양쪽 강조).
- 단계 진행은 헤더 오른쪽의 칸 막대(`■■■□□ 3/5`)로 보인다. 칸은 실제 단계 순서다.
- 빈 레일, 빈 열을 남기지 않는다. 오른쪽 열에 아무것도 없으면 그 단계는 한 열이다.

### 도감 `/dex/[lang]`

함정 하나가 표본 카드 하나. 못 잡은 함정은 점선 테두리만 있는 빈 칸, 잡으면 이름과 한 줄 설명, 마스터하면 초록 도장.
카드 그리드를 쓰는 유일한 화면이다(실제로 같은 종류의 표본을 늘어놓는 것이라서).

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
  2xl: 64px
  prose-max: 68ch
  content-max: 1280px
  task-column-min: 360px
  header-height: 52px
```

## Elevation & Depth

평평하다. 그림자 대신 1px `rule` 테두리와 page/surface/screen 명도 차이로 층을 나눈다.
그림자는 포커스 링과 떠오르는 잡았다 도장에만 쓴다.

## Shapes

```yaml
rounded:
  none: 0px                 # 형광펜 칠, 코드 줄 상태, 진행 막대 칸
  sm: 4px                   # 버튼, 입력칸, 상태 글자
  md: 6px                   # 코드 패널, 질문 칸, 도감 카드
```

둥글기는 작게. 터미널 창은 거의 각져 있다. 손에 쥐는 것 4px, 창 6px, 형광펜 0.

## Motion & Micro-interaction

움직임은 학습자의 동작에 응답할 때만. 저절로 반복되는 장식, 섹션마다 미끄러져 올라오는 등장은 없다.
`prefers-reduced-motion: reduce`면 모두 즉시 바뀐다. `transform`과 `opacity`만 움직인다.
홈 첫 화면에서만 한 번: 예시 코드의 수상한 줄에 형광펜이 그어지고 도장이 찍힌다(페이지 로드 1회).

| 순간 | 움직임 |
| --- | --- |
| 줄을 칠함 | 형광펜이 왼쪽에서 오른쪽으로 그어진다 (`scaleX` 0→1, 원점 왼쪽) |
| 잡았다 | 초록 도장이 줄 끝에 살짝 커진 상태에서 자리로 줄어든다 (scale 1.15→1, 튕기지 않는다) |
| 틀림 | 빨간 줄이 짧게 한 번 그어진다. 흔들기는 쓰지 않는다 |
| 테스트 결과 | 테스트 줄이 위에서부터 차례로 초록으로 켜진다 |
| 콤보 | 숫자가 바뀔 때 위로 밀려 올라간다 |
| 단계 이동 | 움직이지 않는다. 바로 바뀌고 맨 위로 간다 |

```yaml
motion:
  state-change:
    duration: 100ms
    timingFunction: ease-out
  highlighter-stroke:
    duration: 180ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  catch-stamp:
    duration: 240ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)   # 튕기는(overshoot) 곡선은 쓰지 않는다
  test-light:
    duration: 120ms
    delay: 150ms             # 테스트 줄마다 150ms씩 늦게
    timingFunction: ease-out
  combo-bump:
    duration: 200ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- 한국어는 콘텐츠와 같은 **평서체**(`~다`). 권유는 `~하자`. 버튼은 짧은 동사·명사(`제출`, `채점`, `다음`, `이어서 하기`).
- 영어 버튼과 제목은 Sentence case(터미널 톤과 맞게). 본문도 문장형.
- 언어 이름은 소문자 식별자로 쓴다(`go`, `python`, `typescript`, `rust`). 화면 문구에서 특정 언어를 전제하지 않는다("Go 실행 환경" 대신 "실행 환경").
- 오류는 무엇이 잘못됐고 어떻게 하면 되는지를 함께 말한다.
- 같은 동작은 끝까지 같은 이름. 칭찬을 부풀리지 않는다: 잡았다는 `잡았다` 한 단어.
- 코드, 식별자, 출력은 `translate="no"`.

## Components

```yaml
components:
  header:
    background: "{colors.page}"
    border-bottom: "{colors.rule}"
    height: "{spacing.header-height}"
  wordmark:
    typography: "{typography.headline-md}"
    underline: "{colors.highlighter}"   # 글자 아래 절반을 덮는 형광펜 띠
  code-panel:
    background: "{colors.screen}"
    border: "{colors.rule}"
    rounded: "{rounded.md}"
    typography: "{typography.code-md}"
  code-line-marked:
    background: "{colors.highlighter-tint}"
    rounded: "{rounded.none}"
  code-line-caught:
    background: "{colors.jade-tint}"
  code-line-wrong:
    background: "{colors.red-pen-tint}"
  code-line-answer:
    background: "{colors.blue-pencil-tint}"
  task-panel:
    background: "{colors.surface}"
    border: "{colors.rule}"
    rounded: "{rounded.md}"
  button-primary:
    background: "{colors.highlighter}"
    color: "{colors.on-highlighter}"
    rounded: "{rounded.sm}"
    typography: "{typography.label-md}"
  button-secondary:
    background: transparent
    border: "{colors.rule}"
    color: "{colors.ink}"
    rounded: "{rounded.sm}"
    typography: "{typography.label-md}"
  step-meter:
    filled: "{colors.highlighter}"
    empty: "{colors.rule}"
    rounded: "{rounded.none}"
  track-row:
    typography: "{typography.label-md}"
    border-bottom: "{colors.rule}"
  stamp-caught:
    color: "{colors.jade}"
    typography: "{typography.stamp}"
  pitfall-card:
    background: "{colors.surface}"
    border: "{colors.rule}"
    rounded: "{rounded.md}"
```

- **주 버튼은 화면에 하나.** 노란 바탕은 "지금 이걸 누르면 된다"는 뜻이라 한 화면에 둘 이상 두지 않는다. 나머지는 테두리 버튼.
- **코드 패널**: 파일 이름 탭 + 줄 번호. 리뷰에서는 줄 하나하나가 버튼이다(키보드 Enter로 칠한다).
- **줄 상태**: 표시(형광펜) → 제출 뒤 잡았다(초록) / 틀림(빨간 펜) / 이미 잡음(회색) / 놓친 정답(파란 연필). 색 + 줄 끝 짧은 글자로 함께 알린다.
- **선택지**: 테두리 행. 고르면 왼쪽에 형광펜 막대 + 테두리 ink. 채점 뒤 초록/빨강 바탕과 글자.
- **도감 카드**: 그림·마스코트 없음.

## Do's and Don'ts

- **Do** 화면마다 코드를 가장 크고 가장 먼저 보이게 둔다.
- **Do** 노랑은 칠한 줄과 주 버튼·진행 표시에만.
- **Do** 결과는 색과 글자로 함께 알린다.
- **Do** 언어를 바꿔도 같은 화면이 되게 만든다. 브랜드는 언어 중립.
- **Don't** 레벨, 랭킹, 연속 출석, 마스코트, 폭죽 같은 보상 연출.
- **Don't** 같은 둥글기·같은 그림자의 카드로 화면을 잘게 쪼개기. 목록은 표로.
- **Don't** 대문자 eyebrow 라벨, 가운뎃점으로 이은 메타 줄, 글자 끝 `→`·`▸`.
- **Don't** 카드·행·인용 왼쪽에 색 막대(side-tab) 긋기, 튕기는 이징. `slop-check`(impeccable)가 잡는다.
- **Don't** 흔들기나 깜빡임으로 다그치기, 저절로 반복되는 움직임.
