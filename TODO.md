# TODO

설계 문서: `docs/superpowers/specs/2026-11-30-read-first-go-learning-design.md` (8장 작업 순서 기준)

완료: 1. 브라우저 Go 실행기 (`packages/go-runner`), 2. 생성·검증 파이프라인 (`pipeline/`, `content/`)

## 바로 할 것
- [ ] 실제 Claude API로 한 번 확인: `cd pipeline && PROLANG_LIVE=1 GOTOOLCHAIN=go1.27.4 go test ./internal/llm/ -run Live`
- [ ] `prolang generate --type quiz --topic maps --count 1` 한 번 돌려서 생성 품질 보기 (후보는 검토 후 결정)
- [ ] 시드 문제 4개 한국어 문장 다듬기 (예: "영값" 표현)

## 3~5. 웹 앱 (다음 계획: 설계 문서 7장 기준으로 구현 계획 작성)
- [ ] Next.js 앱 뼈대 (Vercel, Postgres), 데스크톱 전용, 한/영 구조 (설계 7.5)
- [ ] `content/SCHEMA.md` 기준으로 `approved` 문제만 읽기
- [ ] go-runner를 Next.js에서 쓰기 (`transpilePackages`, 백그라운드 준비) + 연동 스모크 테스트
- [ ] 학습 화면: 설명 카드, 출력 예측 퀴즈, 쓰기 문제, 리뷰 문제 (줄 클릭 + 한 줄 이유)
- [ ] 로그인, 진도 저장
- [ ] 리뷰 답 AI 채점 (claude-haiku-5-5, 설계 3.7 규칙)
- [ ] 숙달(서로 다른 문제 3번) + 간격 반복 스케줄러 (설계 3.6, `prereqs` 사용)
- [ ] 도감, 콤보와 손맛 (설계 3.8)

## 6. 첫 출시 콘텐츠 (웹 앱과 병행 가능)
- [ ] 함정 후보 목록 제안 → 15개 고르기 (`content/go/pitfalls.json`)
- [ ] 기초(문법) 커리큘럼 개요 정하기 (`curriculum.json`)
- [ ] 함정마다 리뷰 문제 5개 안팎 생성 (총 ~75) → 검토 → `translate` → `approve`

## 7. 배포
- [ ] Vercel 배포, 실행기 파일 호스팅 (std.tar.gz는 Content-Encoding 없이, CORS)

## 미뤄 둔 것
- [ ] 파이프라인: stdout+stderr 합계 64 KiB 검사 (브라우저는 합계로 자름)
- [ ] 파이프라인: concepts/pitfalls/prereqs가 null이면 거부
- [ ] 파이프라인: staticcheck 임시 폴더 정리, 첫 빌드 중 Ctrl-C가 늦게 먹는 문제
- [ ] 실행기: prepare() 멈춤 감시
- [ ] 실행기: `os.Exit(0)` + 결과 줄 출력으로 테스트 통과 위장 막기 (nonce)
- [ ] 실행기: 여러 탭에서 캐시 정리로 다시 내려받는 문제
