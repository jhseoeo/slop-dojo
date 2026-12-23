---
version: alpha
name: Slop Dojo — Night Desk
description: AI가 짠 코드를 읽고 문제를 짚는 훈련장의 디자인 시스템. 불 꺼진 도장에서 화면 하나만 켜 두고, 형광펜으로 수상한 줄을 긋는다.
---

# DESIGN.md — Slop Dojo

> 상태: **적용됨 (2026-12-19), 슬롭 점검 반영 (2026-12-21)**. 이전 판("Review Desk", 밝은 기본)은 Tailwind 기본값처럼 보여 버렸다.
> 필기구 은유(형광펜·빨간 펜·파란 연필·초록 도장)는 그대로 두고, 톤을 **어두운 터미널 하나**로, 화면 구성을 **코드 중심 2단**으로 바꾼다.
> 토큰은 `apps/web/src/app/globals.css`에 있다(색은 `--c-*` 변수와 `bg-page`·`text-ink` 같은 유틸리티).
> 이 문서를 고치면 `globals.css`도 같이 고친다. Tailwind 기본 색과 `dark:` 변형은 `test/design-tokens.test.ts`가 막는다.
> 형식: [DESIGN.md spec](https://github.com/google-labs-code/design.md) (alpha). YAML 블록이 기준값이고 산문은 그 이유다.

## Overview

**누구를 위한 무엇인가.** 이미 다른 언어로 일하는 개발자가 *새 언어*로 AI가 짠 코드를 읽고 "여기 문제 있다"를 짚는 훈련을 한다.
Slop Dojo는 언어 중립 브랜드이고, 언어는 그 안의 **트랙**이다(Go와 TypeScript가 열려 있고 Python과 Rust는 준비 중).
브랜드 어디에도 특정 언어의 색·마스코트·이름을 쓰지 않는다.

**모티프: 밤의 도장.** 불을 끈 방에 화면 하나. 화면의 주인공은 언제나 **코드**다.
학습자가 하는 일은 하나, 수상한 줄에 **형광펜**을 긋는 것이다. 그래서 형광펜 노랑이 이 서비스의 유일한 브랜드 색이다.

- **형광펜** — 학습자가 칠한 줄, 그리고 "지금 누를 것"(주 버튼). 화면에서 노랑은 이 둘뿐이다.
- **빨간 펜** — 틀린 표시. 짧고 분명하게.
- **파란 연필** — 놓친 정답 공개. 편집자의 메모처럼 차분하게.
- **초록 도장** — 잡았다·통과. 맞힌 순간 한 번만 찍힌다.

**대담함은 한 곳에만.** 기억에 남는 것은 *검은 화면 위의 노란 형광펜 줄* 하나다.
워드마크도 같은 몸짓이다: `Slop Dojo` 위로 형광펜을 한 번 그은 자국(모서리가 고르지 않고 살짝 기운 노란 띠, 글자는 어두운색). 나머지(헤더, 카드, 표)는 조용히 둔다.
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
  highlighter: "#F4D35E"     # 브랜드 색. 주 버튼 바탕, 워드마크 바탕, 진행 막대
  on-highlighter: "#15171B"  # 형광펜 위 글자 (12.2:1)
  highlighter-tint: "#383113" # 코드에서 칠한 줄 바탕. 줄 번호 4.7:1, 빨간 구문 색 4.9:1
  jade: "#4FC48D"            # 잡았다, 테스트 통과
  jade-tint: "#163628"
  red-pen: "#F2786D"         # 틀림, 오류
  red-pen-tint: "#3D1F1D"
  blue-pencil: "#8CABF5"     # 놓친 정답 공개, 포커스 링
  blue-pencil-tint: "#1F2B48"
```

- 코드 구문 색은 shiki `github-dark` 하나. 줄 상태는 **배경색**으로만 표시하고 글자색은 건드리지 않는다.
- 노랑은 두 곳에만: 칠한 줄(`highlighter-tint`)과 지금 누를 주 버튼·진행 표시(`highlighter`). 제목 강조, 장식, 링크에 쓰지 않는다.
- 언어 트랙에 언어별 색을 주지 않는다. 언어는 이름으로만 구분한다.

## Typography

IBM Plex 한 가족. 제목·라벨·버튼·지문은 모두 **Plex Sans KR**(라틴 글자는 Plex Sans 설계)이다.
**Plex Mono는 코드, 파일 이름, 식별자(언어 id 같은), 숫자 진도에만** 쓴다. 모노를 "개발자 느낌"을 내는 옷으로 입히지 않는다.
한때 제목과 라벨을 모노로 썼는데, 한글이 섞이면 띄어쓰기가 타자기처럼 벌어지고 화면 전체가 흔한 "다크 터미널" 템플릿으로 보였다(2026-12-21 슬롭 점검).

```yaml
typography:
  display:
    fontFamily: IBM Plex Sans KR
    fontSize: 40px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: -0.02em   # 홈 첫 화면 한 줄에만
  headline-lg:
    fontFamily: IBM Plex Sans KR
    fontSize: 26px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.01em
  headline-md:
    fontFamily: IBM Plex Sans KR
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
    fontFamily: IBM Plex Sans KR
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
    fontFamily: IBM Plex Sans KR
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1
```

- 지문 한 줄은 68자(`68ch`)를 넘기지 않는다. 코드 패널은 더 넓어도 된다.
- 제목은 `text-wrap: balance`. 진행 `3 / 5`, 콤보, 받은 비율은 `tabular-nums`.
- 라벨은 문장형이다. 대문자 라벨, 자간 벌린 eyebrow, 제목 위 꼬리표 라벨, 제목 속 한 단어만 색칠하기는 쓰지 않는다.
- `→`를 버튼·링크 글자 끝에 붙이지 않는다. 동작은 글자로 말한다(`이어서 하기`, `제출`).

## Layout

데스크톱 전용(1024px 이상, 설계 4.3). 왼쪽 정렬. 내용 최대 너비 1280px.

### 로그인 전 첫 화면 `/login` — 말하고, 바로 풀어 보게 한다

한 열, 왼쪽 정렬. 맨 위에 피치(제목 + 소개 한 문단), 바로 아래 주 버튼 하나.
주 버튼은 `GitHub로 계속하기` 하나다. 버튼 아래에 언어마다 지금 풀 수 있는 레슨 수를 한 줄로 적는다. 수는 콘텐츠에서 센다.

그 아래가 **실제 리뷰 문제 하나**다. 왼쪽에 AI가 짠 코드, 오른쪽에 AI에게 보낸 요청과 "테스트는 통과해요. 어긋나는 줄을 눌러 보세요".
예제 테스트 출력 한 줄(`ok  example/orders  0.004s`)이 테스트가 통과한다는 걸 보여 준다. 방문자가 맞는 줄을 누르면 형광펜이 그어지고 `맞음` 도장이 찍히며 밑구조와 AI에게 보낼 지시가 열린다. 다른 줄은 그 자리에 `이 줄은 아니에요`만 남는다.
예시는 도구가 잡는 버그(버린 에러, nil map panic)가 아니라 테스트를 통과하는데 요청과 다르게 동작하는 코드여야 한다.

### 트랙 `/learn/[lang]` — 로그인한 사용자의 첫 화면

로그인한 사용자가 `/`로 오면 마지막으로 공부한 언어의 이 화면으로 간다. 피치와 예시 문제는 로그인 전 화면에만 있다.
맨 위에 언어 이름(`Go`)과 한 줄(`레슨 12개 중 3개 끝냄`, `Python, Rust는 준비 중이에요.`), 그 아래 할 일 버튼.
제목 옆에는 열려 있는 다른 언어로 가는 글자 링크를 둔다. 그 언어에 할 복습이 있으면 `TypeScript · 복습 3개`처럼 개수를 붙인다. 배지와 색은 쓰지 않는다. 도감 제목 옆에도 같은 링크가 있고 개수는 없다.
레슨이 하나뿐인 언어는 목록 아래 한 줄로 `TypeScript 레슨은 지금 이 하나가 전부예요.`라고 말한다. 아직 없는 레슨의 자리나 이름은 보여 주지 않는다.
레슨이 남았으면 `map 이어서 하기`가 주 버튼이고 할 복습이 있으면 옆에 테두리 버튼 `오늘 복습 2개 풀기`를 둔다. 레슨을 다 끝냈으면 복습이 주 버튼이다. 할 복습이 없으면 버튼 아래 한 줄로 다음 복습이 열리는 날짜와 시각을 보는 사람의 시간대로 알린다("내일"이라고 쓰지 않는다. 화면을 열어 둔 채 자정이 지나면 틀린 말이 된다).
단원은 제목 + 레슨 행의 목록. 레슨 행: 순번(실제 순서라 번호를 쓴다) · 이름 · 상태(`완료`).
이어서 할 레슨은 주 버튼 하나로만 알린다. 행에 꼬리표나 색 막대를 붙이지 않는다.

### 회차 `/learn/[lang]/[unit]/[round]` — 코드 왼쪽, 할 일 오른쪽

```
┌ ▌slop-dojo   go › 기초 › map ────────────────── ■■■□□ 3/5 ── ko|en ┐
│ ┌ main.go ─────────────────────────────┐ ┌──────────────────────┐ │
│ │ 15  func countActions(...) {         │ │ 요청                 │ │
│ │ 16      counts := make(...)          │ │ 사용자별 동작 수를…  │ │
│ │ 17      for _, e := range events {   │ │                      │ │
│ │ 18▐     counts[e.User][e.Action]++   │─│ 18  안쪽 map이 nil…  │ │
│ │ 19      }                            │ │                      │ │
│ │ ...      (screen, 화면 높이에 고정)   │ │ [테스트 실행] [■제출]│ │
│ └──────────────────────────────────────┘ │ 이전            다음 │ │
│                                          └──────────────────────┘ │
└────────────────────────────────────────────────────────────────────┘
```

- 모든 단계가 같은 비율이다. 왼쪽 코드 열 60%, 오른쪽 할 일 열 40%(최소 400px). 단계를 넘겨도 경계선이 움직이지 않는다. 두 열은 따로 스크롤한다.
- 설명 카드의 실행 결과는 코드 바로 밑, 코드 패널과 같은 모양의 창이다.
- 새로 배울 것이 많으면 설명 카드를 두세 장으로 나눈다. 진행 막대와 `n / N`은 장마다 한 칸으로 세고, 저장하는 자리와 `?step=`은 카드 전체를 한 단계로 센다. 카드를 나중에 나눠도 풀던 사람의 자리가 밀리지 않는다.
- 리뷰에서 줄을 누르면 GitHub 리뷰 코멘트처럼 **그 줄 바로 밑에** 지시 입력칸이 열린다. 코드 옆에 따로 열(레일)을 두지 않는다. 표시한 줄이 없으면 코드 위 한 줄로 할 일을 알린다.
- 리뷰의 어긋난 곳이 몇 개인지는 레슨에서만 미리 알려 준다. 복습에서는 `어긋난 곳 찾기`로 열고, 제출하면 못 찾은 개수를 알려 준다. 실제로 AI 코드를 받을 때는 몇 군데인지 모르기 때문이다.
- 리뷰와 조건 쓰기에서 틀림·거의가 나오면 **그 자리에서 고쳐 다시 낸다.** 채점 뒤에는 판정과 피드백, 남은 개수만 보여 주고 모범 지시와 해설은 다 맞혔거나 `답 보기`를 눌렀을 때 연다. 답을 연 뒤에는 다시 낼 수 없다(베껴 내지 못하게). 답을 열기 전에는 서버도 정답을 보내지 않는다.
  - 줄이 틀린 표시는 잠그고 지울 수 있게 두며 다른 줄을 찾으라고 알린다. 줄은 맞고 지시만 틀린 표시는 입력칸을 그대로 열어 둔다. 맞은 것은 잠근다.
  - 도감 횟수, 복습 날짜, 콤보는 첫 답만 센다. 고쳐 쓰는 동안 그 점을 회색 한 줄로 알리고, 끝 화면에는 `틀림, 다시 써서 맞음`처럼 둘 다 적는다.
  - 고쳐 쓰는 동안 주 버튼은 `다시 제출`이고 `답 보기`와 `다음`은 테두리 버튼이다. 한도에 걸리거나 채점이 실패해도 쓴 글은 입력칸에 남는다.
- 리뷰 채점 뒤 판정 낱말은 줄 끝 한 곳에만 붙는다. 지시 칸 밑에는 해설만 둔다. 채점이 끝나면 할 일 안내와 테스트 실행 버튼은 사라지고, 해설은 상자 없이 위 선으로만 나눈다. 도감에 들어간 카드는 회색 한 줄과 `도감 보기` 링크로 알린다(알림 띠 없음).
- 리뷰 해설은 지적마다 이름, AI에게 보낼 지시의 예, 이유 순서다. 다 맞혔을 때와 `답 보기`를 눌렀을 때 보여 줘서 학습자가 자기 지시와 견준다. 지시의 예는 첫 화면 예시 문제와 같은 말(`AI에게는 이렇게 말하면 돼요.`)과 같은 어두운 칸을 쓴다. 채점이 끝나거나 답을 열면 오른쪽 열은 결과가 처음 보이는 자리로 옮겨진다.
- 틀림·거의를 받은 문제는 답이 열리면 맨 아래에 놓친 밑구조의 설명 카드를 접어 둔다(`map 설명 다시 보기`). 처음에 맞힌 것과 카드가 없는 관례에는 두지 않는다. 답이 열리기 전에는 어느 밑구조인지가 힌트라서 보이지 않는다. 레슨에서는 그 레슨의 카드가 첫 단계에 있어 넣지 않는다.
  - 카드가 여러 장인 레슨은 장마다 글, 코드, 실행 결과를 이어서 모두 펼친다.
  - 펼치면 글, 코드, 실행 결과 순서다. 글이 말하는 줄 번호가 왼쪽 문제 코드의 번호로 읽히지 않게 글 위에 회색 한 줄로 알린다. 조건 쓰기의 조건 상자 안에 넣지 않고 위 선으로만 나눈다. 여닫는 것은 진도, 도감, 복습 날짜에 남지 않는다.
- 조건 쓰기는 칸 하나로 시작해 마지막 칸을 채우면 다음 칸이 생긴다. 빈 칸 다섯 개를 미리 깔지 않는다.
- 레슨 끝 화면에는 아래 `이전`/`다음` 바가 없다.
- 레슨의 필수 단계는 Go 문법을 몰라도 풀 수 있는 읽기 문제다. 함수를 직접 쓰는 문제는 **선택**이라 단계 수에 넣지 않고, 끝 화면 버튼 아래에서 테두리 버튼 `써 보기`로 연다. 선택 문제 화면의 아래 바에는 `선택 문제예요. 안 풀어도 레슨은 끝났어요.`와 `끝 화면으로`만 둔다.
- 정답을 고르는 데 필요한 문법은 앞 카드나 그 문제의 지문에서 설명한다. 정답 줄에만 나오는 문법을 지문에서 설명하면 답을 알려 주게 되니, 그때는 코드를 쉬운 모양으로 바꾼다.
- 요청은 상자가 아니라 따옴표 인용으로 보인다. 요청 원문은 사용자가 AI에게 보낸 반말 그대로다.
- 단계 진행은 헤더 오른쪽의 칸 막대(`■■■□□ 3/5`)로 보인다. 칸은 실제 단계 순서다.
- 빈 열을 남기지 않는다. 오른쪽 열에 아무것도 없으면 그 단계는 한 열이다.

### 오늘 복습 `/learn/[lang]/today`

회차와 같은 화면에 복습 문제만 있다. 회차 진도는 바뀌지 않고, 끝 화면의 주 버튼은 `단원 목록으로`다. 할 복습이 없으면 트랙 화면으로 돌아간다.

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

- 한국어는 말하는 쪽에 따라 둘로 나눈다. **서비스가 사용자에게 하는 말**(안내, 오류, 빈 상태, 확인)은 해요체(`골라 주세요`, `저장돼요`).
  **설명과 해설 본문**(레슨 카드, 정답 해설, 첫 화면 피치)은 평서체(`~다`). 하라체 명령(`판단하라`)과 `~하자` 권유는 쓰지 않는다.
  판정 도장은 짧은 낱말 하나이고 모든 단계에서 같은 낱말을 쓴다: `맞음`, `거의`, `틀림`, `놓침`(리뷰의 이미 잡은 줄만 `이미 잡은 곳`). 버튼은 짧은 동사·명사(`제출`, `채점`, `다음`).
- 연결어미 뒤 쉼표(`~하고,`), `X: Y` 콜론 공식, 블록마다 위에 붙는 라벨은 쓰지 않는다. 문장으로 풀거나 지운다.
- 영어 버튼과 제목은 Sentence case. 본문도 문장형.
- 언어 이름은 화면에서 고유명사로 쓴다(`Go`, `Python`, `TypeScript`, `Rust`). 소문자 id(`go`)는 주소와 코드에만 남는다.
- AI에게 보낼 지시의 정답 예시는 학습자가 그대로 붙여 넣을 수 있는 반말 한두 문장이다. "~점을 짚는다" 같은 채점 기준 문체로 쓰지 않는다.
- 오류는 무엇이 잘못됐고 어떻게 하면 되는지를 함께 말한다.
- 같은 동작은 끝까지 같은 이름. 칭찬을 부풀리지 않는다.
- 코드, 식별자, 출력은 `translate="no"`.

### 용어 표기

Go, TypeScript, Python과 프로그래밍 용어는 한국 개발자가 실제로 말하고 쓰는 대로 적는다. 기본은 원어다.
한글 음차는 업계에서 굳은 말만 쓰고, 뜻을 풀어 옮긴 직역(조각, 지도, 영값)은 쓰지 않는다. 어느 쪽인지 애매하면 원어를 쓴다.
2026-12-22 오너 지적("map, slice를 왜 한글로 옮기냐")으로 정했다. 이 표는 `pipeline/internal/generate/prompts/common.md`와 맞춘다.

| 원어로 | 음차로 | 쓰지 않는다 |
| --- | --- | --- |
| map, slice, nil, zero value, struct, receiver, capacity, generic, closure | 포인터, 메서드, 인터페이스, 고루틴, 채널, 패키지, 타입, 에러 | 맵·지도, 슬라이스·조각, 영값·제로값, 구조체, 수신자, 용량, 메소드 |
| None, list, dict, set, tuple, object, dataclass, generator, iterator, coroutine, await, decorator, keyword 인자 (Python) | 클래스, 인스턴스, 모듈, 예외 | 리스트, 딕셔너리, 튜플, 객체, 데이터클래스, 제너레이터, 이터레이터, 코루틴, 데코레이터, 파이썬 |
| undefined, null, object, Promise, async, await, spread, union, narrowing, readonly (TypeScript) | 콜백, 모듈 | 언디파인드, 널, 객체, 프로미스, 어웨이트, 스프레드, 전개 연산자, 유니온, 타입 좁히기, 제네릭, 클로저 |

- slice를 "배열 위의 창"이라고 하지 않는다(window 직역이다). 비유를 새로 만들지 말고 사실대로 쓴다: `slice는 배열의 일부를 가리키는 값`, `복사하거나 잘라도 같은 배열을 본다`. 영어도 `points to part of an array`로 쓴다.
- 원래 한국어로 굳은 말은 그대로 쓴다: 배열, 함수, 변수, 키, 값, 길이, 정렬, 반복, 참조, 복사.
- 조사는 원어 발음에 맞춘다: `map은`, `slice는`, `zero value가`, `capacity를`.
- 개념을 말할 때는 보통 글꼴(`nil map`, `slice의 capacity`), 코드에 나오는 식별자·키워드·내장 함수는 코드 글꼴(`` `nil` ``, `` `append` ``, `` `cap` ``, `` `map[string]int` ``).
- 개념 이름(레슨 이름)도 같다: `map`, `slice`, `고루틴`. 영어 화면은 `Maps`, `Slices`처럼 영어 제목으로 쓴다.
- `apps/web/test/terms.test.ts`가 화면 문구, 콘텐츠, 저장소의 나머지 글(주석, 문서, testdata)에서 `쓰지 않는다` 칸의 말을 막는다. 날짜가 박힌 `docs/superpowers/` 기록은 그때 쓴 말을 그대로 두므로 검사하지 않는다.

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
- **줄 상태**: 표시(형광펜) → 제출 뒤 맞음(초록) / 틀림(빨간 펜) / 이미 잡은 곳(회색) / 놓침(파란 연필). 색 + 줄 끝 짧은 글자로 함께 알린다.
- **선택지**: 상자가 아니라 위아래 선으로 나눈 행. 채점 뒤 정답 행은 초록 바탕, 고른 오답은 빨강 바탕이고 행 끝에 `정답`·`내 답`을 글자로 적는다. 판정은 상자 없이 낱말 한 줄 + 해설.
- **도감 카드**: 그림·마스코트·진행 막대 없음. 잠긴 카드는 점선 테두리에 보통 굵기 회색 이름만, 잡은 카드는 요약 + `3번 중 1번 잡음` 한 줄, 익힌 카드는 `익힘` 도장. 카드 높이는 내용만큼(옆 카드에 맞춰 늘이지 않는다).
- **지시·조건 입력칸**: 짧은 글이면 한 줄 높이(34px)이고 길면 글을 접어 그만큼 늘어난다. 잠긴 칸도 같다. 한 칸에 하나라서 Enter는 아무 일도 하지 않고 붙여 넣은 줄바꿈은 빈칸이 된다.
- **끝 화면의 문제 목록**: 선으로 나눈 행이고 행 전체가 버튼이다. 첫 줄은 요청이나 지문의 첫 문장, 둘째 줄은 회색으로 유형과 밑구조 이름, 오른쪽은 첫 답의 결과와 밑줄 친 `다시 보기`·`풀러 가기`. 답을 열지 않은 문제는 밑구조 이름이 힌트라서 적지 않는다. 다시 보기는 고쳐 쓴 답이 아니라 첫 답을 보여 주고 아무것도 기록하지 않는다. 돌아오는 버튼은 아래 바의 `끝 화면으로` 하나다.
- **새로고침**: 답이 열린 문제는 새로고침해도 첫 답과 해설이 열린 채로 남는다. 아직 안 연 문제는 처음 상태로 돌아간다.
- **연속 정답**: 진행 옆 회색 글자 `연속 3`. 2부터 보이고 숫자가 바뀔 때만 한 번 밀려 올라간다. 커지거나 색이 바뀌지 않는다.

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
