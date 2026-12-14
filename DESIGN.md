---
version: alpha
name: Read First Go — Review Desk
description: 코드를 읽고 문제를 짚는 훈련장의 디자인 시스템. 형광펜·빨간 펜·파란 연필로 코드 출력물을 검토하는 책상을 모티프로 한다.
---

# DESIGN.md — 읽기 먼저 Go

> 상태: **적용됨 (2026-12-15)**. 토큰은 `apps/web/src/app/globals.css`에 있다(색은 `--c-*` 변수와 `bg-page`·`text-ink` 같은 유틸리티).
> 이 문서를 고치면 `globals.css`도 같이 고친다. Tailwind 기본 색과 `dark:` 변형은 `test/design-tokens.test.ts`가 막는다.
> 형식: [DESIGN.md spec](https://github.com/google-labs-code/design.md) (alpha). YAML 블록이 기준값이고 산문은 그 이유다.

## Overview

**누구를 위한 무엇인가.** 이미 다른 언어로 일하는 개발자가 Go 코드를 읽고 "여기 문제 있다"를 짚는 훈련을 한다.
화면의 주인공은 언제나 **코드**다. 설명 카드, 퀴즈, 쓰기, 리뷰 모두 코드 한 덩어리를 가운데에 두고 그 주위에서 읽고 판단한다.

**모티프: 리뷰 책상.** 코드 리뷰의 오래된 손동작에서 시각 언어를 가져온다.

- **형광펜** — 학습자가 "여기 이상하다"고 줄을 칠한다. 이 서비스에서 가장 자주 하는 동작이라 시각적으로도 가장 강하다.
- **빨간 펜** — 틀린 표시. 선생님의 채점처럼 짧고 분명하다.
- **파란 연필** — 정답 공개. 편집자가 원고에 다는 메모처럼 놓친 줄을 차분하게 짚어 준다.
- **초록 도장** — 잡았다. 맞힌 순간 한 번만 찍히는 보상 (손맛, 설계 3.8).

**대담함은 한 곳에만.** 기억에 남는 요소는 *형광펜 표시와 잡았다 도장* 하나다. 나머지(배경, 헤더, 버튼, 카드)는 조용하고 단정하게 둔다.
게임처럼 보이지 않게 한다. 레벨·랭킹·연속 출석·마스코트는 설계의 안티목표다.

## Colors

밝은 테마는 차가운 흰 책상(page) 위에 흰 종이(surface)를 올린 구성이다. 글자는 푸른 기가 도는 잉크색이다.
의미 색은 필기구 넷뿐이고 서로 겹치지 않는다: 형광펜(표시), 빨간 펜(오답), 파란 연필(정답 공개), 초록(잡았다·통과).
대비는 모두 WCAG AA 이상으로 확인했다 (본문 4.5:1, 형광펜 위 잉크 11.6:1).

```yaml
colors:
  light:
    page: "#F3F5F7"          # 책상. 앱 배경
    surface: "#FFFFFF"       # 종이. 코드 패널, 카드
    ink: "#1C2733"           # 본문 글자 (흰 종이 위 15.1:1)
    graphite: "#5B6673"      # 보조 글자 (5.8:1)
    rule: "#D9DEE3"          # 테두리, 구분선
    highlighter: "#FFE066"   # 학습자가 칠한 줄
    jade: "#0E7A55"          # 잡았다, 테스트 통과 (5.3:1)
    jade-tint: "#DDF3EA"
    red-pen: "#B1342C"       # 오답, 오류 (연한 배경 위에서도 4.5:1 이상)
    red-pen-tint: "#FBE3E0"
    blue-pencil: "#2F5BD3"   # 놓친 정답 공개 (5.9:1)
    blue-pencil-tint: "#E1E8FB"
  dark:
    page: "#12171D"
    surface: "#1A2028"
    ink: "#E6EAEE"
    graphite: "#9AA5B1"
    rule: "#2C343E"
    highlighter: "#4A4016"   # 어두운 종이 위의 형광펜. 잉크 글자 8.5:1
    jade: "#3FC08E"
    jade-tint: "#16352A"
    red-pen: "#F0776C"
    red-pen-tint: "#3A1E1C"
    blue-pencil: "#8EA8F5"
    blue-pencil-tint: "#1E2A47"
```

- 코드 구문 색은 shiki `github-light` / `github-dark`를 그대로 쓴다. 의미 색과 다투지 않게 줄 상태는 **배경색**으로만 표시하고 글자색은 건드리지 않는다.
- Go 공식 브랜드 색(gopher 하늘색)은 쓰지 않는다. 공식 서비스처럼 보이면 안 된다.

## Typography

한 가족으로 간다: **IBM Plex Sans KR**(화면 글자, 지문)과 **IBM Plex Mono**(코드, 출력, 줄 번호).
같은 설계자가 만든 형제라 한국어 지문 사이에 코드 조각이 끼어도 글자 높이와 리듬이 맞는다. 둘 다 SIL OFL이고 Google Fonts에 있다.
Plex의 공학적인 분위기가 "코드 리뷰 도구"라는 주제와 맞는다.

```yaml
typography:
  headline-lg:
    fontFamily: IBM Plex Sans KR
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.01em
  headline-md:
    fontFamily: IBM Plex Sans KR
    fontSize: 20px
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
    fontFamily: IBM Plex Sans KR
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.4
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
    fontFamily: IBM Plex Sans KR
    fontSize: 15px
    fontWeight: 700
    lineHeight: 1
```

- 지문 한 줄은 68자(약 `68ch`)를 넘기지 않는다. 코드 패널은 지문보다 넓어도 된다.
- 제목은 `text-wrap: balance`. 숫자 비교(진행 `3 / 4`, 받은 비율, 콤보)는 `tabular-nums`.
- 대문자 라벨, 제목 속 한 단어만 강조하기, 제목 위의 작은 라벨(eyebrow)은 쓰지 않는다.

## Layout

데스크톱 전용(1024px 이상, 설계 4.3). 왼쪽 정렬. 지문은 좁게, 코드는 넓게.

리뷰 문제는 **표시한 줄 바로 옆**에 이유 칸을 두는 2단이다. 이유 칸이 겹치면 아래로 밀린다.
리뷰 코멘트가 diff 줄 옆에 붙는 것과 같은 자리라 눈이 코드와 이유 사이를 오가지 않는다.

```
┌ 헤더: 앱 이름 ─────────────────────────────── 한국어 | English ┐
│                                                                 │
│  기초                                                           │
│  맵 (h1)                                         3 / 4          │
│  지문 (≤ 68ch) ............................                     │
│                                                                 │
│  ┌ main.go ─────────────────────────┐  ┌ 표시 ─────────────┐   │
│  │ 16  counts := make(...)          │  │                    │   │
│  │ 17  for _, e := range events {   │  │                    │   │
│  │ 18▌ counts[e.User][e.Action]++   │──│ 18 안쪽 맵이 nil… │   │
│  │ 19  }                            │  │                    │   │
│  └──────────────────────────────────┘  └────────────────────┘   │
│                                                                 │
│  [제출]                                       [이전]  [다음]   │
└─────────────────────────────────────────────────────────────────┘
```

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
  prose-max: 68ch
  content-max: 1152px
  rail: 320px               # 리뷰 표시 칸 너비
```

## Elevation & Depth

평평하다. 그림자 대신 1px `rule` 테두리와 page/surface 명도 차이로 층을 나눈다.
그림자는 포커스 링과, 위로 떠오르는 잡았다 도장에만 쓴다.

## Shapes

```yaml
rounded:
  none: 0px                 # 형광펜 칠, 코드 줄 상태: 모서리 없이 줄 전체
  sm: 4px                   # 버튼, 입력칸, 태그
  md: 8px                   # 코드 패널, 결과 패널, 도감 카드
  full: 9999px              # 콤보 배지
```

모든 요소에 같은 둥글기를 주지 않는다. 종이(패널)는 8px, 손에 쥐는 것(버튼·입력칸)은 4px, 형광펜은 0이다.

## Motion & Micro-interaction

움직임은 학습자의 동작에 응답할 때만 쓴다. 저절로 반복되는 장식 움직임은 없다.
`prefers-reduced-motion: reduce`면 모두 즉시 바뀐다(색만 바뀌고 움직이지 않는다). `transform`과 `opacity`만 움직인다.

| 순간 | 움직임 |
| --- | --- |
| 줄을 칠함 | 형광펜이 왼쪽에서 오른쪽으로 그어진다 (`scaleX` 0→1, 원점 왼쪽) |
| 잡았다 | 초록 도장이 줄 끝에 살짝 커졌다가 자리 잡는다 (scale 1.15→1). 회차에서 처음 잡을 때만 크게 |
| 틀림 | 빨간 줄이 짧게 한 번 그어진다. 흔들기(shake)는 쓰지 않는다 |
| 테스트 결과 | 테스트 줄이 위에서부터 차례로 초록으로 켜진다 (설계 3.8) |
| 콤보 | 숫자가 바뀔 때 위로 밀려 올라간다. 콤보가 클수록 배지만 조금 커진다 |
| 단계 이동 | 움직이지 않는다. 바로 바뀌고 맨 위로 간다 |

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  highlighter-stroke:
    duration: 180ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  catch-stamp:
    duration: 320ms
    delay: 0ms
    timingFunction: cubic-bezier(0.34, 1.56, 0.64, 1)   # 살짝 넘쳤다가 돌아온다
  test-light:
    duration: 120ms
    delay: 150ms             # 테스트 줄마다 150ms씩 늦게
    timingFunction: ease-out
  combo-bump:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

구현은 Motion(옛 Framer Motion)을 1순위로 검토한다. 위 표의 대부분은 CSS 전환으로도 된다.

## Voice & Content Strategy

- 한국어는 콘텐츠와 같은 **평서체**(`~다`). 권유는 `~하자`. 버튼은 짧은 명사·동사(`제출`, `채점`, `다음`).
- 영어 버튼과 제목은 Title Case, 본문과 안내는 문장형(Sentence case).
- 오류는 무엇이 잘못됐고 어떻게 하면 되는지를 함께 말한다 ("실행 환경을 받지 못했다. 네트워크를 확인하고 다시 시도하자.").
- 같은 동작은 끝까지 같은 이름을 쓴다. 버튼이 `채점`이면 진행 중 표시도 `채점 중…`.
- 칭찬을 부풀리지 않는다. 잡았다는 `잡았다` 한 단어면 된다.
- 코드, 식별자, 출력은 `translate="no"`로 자동 번역에서 뺀다.

## Components

```yaml
components:
  code-panel:
    background: "{colors.light.surface}"
    border: "{colors.light.rule}"
    rounded: "{rounded.md}"
    typography: "{typography.code-md}"
  code-line-marked:
    background: "{colors.light.highlighter}"
    rounded: "{rounded.none}"
  code-line-caught:
    background: "{colors.light.jade-tint}"
  code-line-wrong:
    background: "{colors.light.red-pen-tint}"
  code-line-answer:
    background: "{colors.light.blue-pencil-tint}"
  button-primary:
    background: "{colors.light.ink}"
    color: "{colors.light.surface}"
    rounded: "{rounded.sm}"
    typography: "{typography.label-md}"
  button-secondary:
    background: transparent
    border: "{colors.light.rule}"
    color: "{colors.light.ink}"
    rounded: "{rounded.sm}"
  stamp-caught:
    color: "{colors.light.jade}"
    typography: "{typography.stamp}"
  pitfall-card:
    background: "{colors.light.surface}"
    border: "{colors.light.rule}"
    rounded: "{rounded.md}"
```

- **코드 패널**: 파일 이름 탭 + 줄 번호. 리뷰에서는 줄 하나하나가 버튼이다(키보드 Enter로 칠한다).
- **줄 상태**: 표시(형광펜) → 제출 뒤 잡았다(초록) / 틀림(빨간 펜) / 이미 잡음(회색) / 놓친 정답(파란 연필). 상태는 배경색 + 줄 끝의 짧은 글자(`잡았다` 등)로 함께 알린다. 색만으로 구분하지 않는다.
- **도감 카드** (웹 앱 3): 함정 하나가 표본 카드 하나. 아직 못 잡은 함정은 테두리만 있는 빈 카드, 처음 잡으면 이름과 한 줄 설명이 채워지고, 마스터하면 초록 도장이 찍힌다. 그림이나 마스코트는 쓰지 않는다.

## Do's and Don'ts

- **Do** 화면마다 코드를 가장 크고 가장 먼저 보이게 둔다.
- **Do** 형광펜 노랑은 학습자가 칠한 줄에만 쓴다. 강조나 장식에 쓰면 의미가 흐려진다.
- **Do** 결과는 색과 글자로 함께 알린다 (색각 이상, 화면 낭독기).
- **Don't** 레벨, 랭킹, 연속 출석, 마스코트, 폭죽 같은 보상 연출은 넣지 않는다 (설계의 안티목표).
- **Don't** 같은 둥글기·같은 그림자의 카드로 화면을 잘게 쪼개지 않는다.
- **Don't** 흔들기(shake)나 깜빡임으로 틀렸다고 다그치지 않는다.
- **Don't** 저절로 반복되는 움직임이나 들어올 때마다 섹션이 미끄러져 올라오는 효과는 쓰지 않는다.
