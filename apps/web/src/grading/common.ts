// AI 채점(리뷰 지시, 조건 쓰기)이 같이 쓰는 것: 비용이 난 실패, 입력 글 이스케이프, 피드백 언어와 길이.
import type { Locale } from '../i18n/locale.ts'
import type { LanguageId } from '../languages.ts'
import type { GradingWords } from './language.ts'
import { tellsAnswer } from './telling.ts'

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

// 두 채점 지시문이 같이 쓰는 피드백 규칙. pass는 통과한 판정의 이름(correct | covered).
// 실제 모델은 "정답을 말하지 마라"만으로는 "즉 …가 원인"이라고 말해 버린다. 무엇을 써도 되는지와 예를 같이 준다.
export function feedbackRules(pass: string, words: GradingWords): string {
  return `feedback: one or two short sentences addressed to the learner. They see it right under what they wrote.
- When the verdict is ${pass}: say what their text gets right and why that works. Credit only what they actually wrote. Do not ask for more.
- For any other verdict the learner rewrites the text right after reading the feedback, so the feedback must not contain the answer. Write it only from the learner's own words and from results a user of the program would see, never from the answer key:
  - Too vague or symptom only: name what they noticed, then say that why it happens and what to change are still missing. Stop there.
  - Wrong: one sentence saying what a user would still see go wrong if the AI did exactly what they wrote. Only that result. Do not add why it stays wrong and do not name the remaining problem ("…하는 문제는 그대로예요"). If the code already does the right thing there, say so. Stop there.
  Never say or hint what the cause is, what the code does with memory or values inside, which function or syntax to use, or where to look. Do not suggest what to trace or check. Phrases like "즉 …", "원인은 …에 있어요" and "…라는 원인이 빠졌어요" give the answer away.
Example, for a loop that stops one item early (key: "use i < n instead of i < n-1"):
  learner: "마지막 주문이 안 나와. 고쳐 줘"
  bad: "증상은 짚었어요. 다만 반복 조건이 하나 일찍 끝난다는 원인이 빠졌어요."
  good: "마지막 주문이 빠진다는 결과는 맞게 봤어요. 왜 빠지는지와 무엇을 바꿀지가 아직 없어요."
  learner: "주문을 먼저 정렬해 줘"
  bad: "정렬해도 반복이 한 번 덜 도는 문제는 그대로예요."
  good: "정렬해도 마지막 주문은 여전히 안 나와요."
Never mention marks, targets, issues, conditions or an answer key. Write in the language the last line of the input asks for. In Korean, use the polite 해요체 ending (e.g. "~했어요", "~예요"), plain words and no praise opener, and keep ${words.name} terms in English: ${words.terms} (never ${words.never}).`
}

// 통과 못 한 답의 피드백이 정답을 말하면 빈 글을 돌려준다. 그러면 화면이 정해 둔 안내를 대신 보여 준다. 지운 글은 답을 연 뒤에 보여 준다.
// 지시문으로 막아도 모델이 가끔 말해서 여기서 한 번 더 본다. key: 정답 키의 지시나 조건 글. request: 학습자가 본 요청. 있으면 결과를 말한 글은 남긴다 (telling.ts).
export function withoutAnswer(feedback: string, learner: string, key: string[], language: LanguageId, request?: string): string {
  return tellsAnswer(feedback, { learner, key, language, request }) ? '' : feedback
}

const CONTRAST = /^(?:하지만|다만|그러나|그렇지만|그런데|그래도|but|however)(?![a-z])/i

// 틀린 답의 피드백은 답을 말한 문장만 뺀다. "그대로 해도 무엇이 여전히 잘못 나오는지"를 말한 문장은 혼자서도 쓸모가 있다.
// 뺄 문장이 "하지만"으로 시작하면 글 전체를 버린다. 앞의 맞장구("…일 수는 있어요")만 남아 틀린 답을 맞다고 읽게 된다.
// "거의"는 문장을 빼면 "여기까지는 맞다"만 남아서 withoutAnswer로 글 전체를 본다.
export function withoutAnswerSentences(feedback: string, learner: string, key: string[], language: LanguageId, request?: string): string {
  const sentences = feedback.split(/(?<=[.!?])\s+/)
  const kept = sentences.filter((s) => withoutAnswer(s, learner, key, language, request) !== '')
  return sentences.some((s) => CONTRAST.test(s) && !kept.includes(s)) ? '' : kept.join(' ')
}

const MAX_FEEDBACK = 300

export function capFeedback(feedback: string): string {
  const f = feedback.trim()
  return f.length > MAX_FEEDBACK ? `${f.slice(0, MAX_FEEDBACK - 1)}…` : f
}
