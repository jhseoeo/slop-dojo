// AI 채점(리뷰 지시, 조건 쓰기)이 같이 쓰는 것: 비용이 난 실패, 입력 글 이스케이프, 피드백 언어와 길이.
import type { Locale } from '../i18n/locale.ts'

// 실패하면 throw한다. 부르는 쪽이 대체 채점으로 돌아간다.
// 모델이 응답했지만 쓸 수 없는 경우(형식 불일치, 거절, 잘림, 시간 초과)는 BilledGraderError: 비용이 났으므로 한도를 돌려주지 않는다.
// 그러지 않으면 학습자 글로 일부러 형식을 깨서 한도 없이 모델을 부를 수 있다.
export class BilledGraderError extends Error {}

export function badOutput(): Error {
  return new BilledGraderError('E_AI_OUTPUT')
}

// 학습자 글은 태그 안의 데이터다: 태그를 닫거나 새로 열 수 없게 이스케이프한다.
export function escText(s: string): string {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}
export function escAttr(s: string): string {
  return escText(s).replaceAll('"', '&quot;')
}

const LANGUAGE: Record<Locale, string> = { ko: 'Korean', en: 'English' }

// user 메시지 마지막 줄. 시스템 프롬프트는 요청마다 같게 두고 언어는 여기서 정한다.
export function feedbackLanguage(locale: Locale): string {
  return `Write feedback in ${LANGUAGE[locale]}.`
}

const MAX_FEEDBACK = 300

export function capFeedback(feedback: string): string {
  const f = feedback.trim()
  return f.length > MAX_FEEDBACK ? `${f.slice(0, MAX_FEEDBACK - 1)}…` : f
}
