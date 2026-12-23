// AI 채점(리뷰 지시, 조건 쓰기)이 같이 쓰는 것: 비용이 난 실패, 입력 글 이스케이프, 피드백 언어와 길이.
import type { Locale } from '../i18n/locale.ts'
import type { LanguageId } from '../languages.ts'
import { gradingWords, type GradingWords } from './language.ts'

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

// 코드 안에서 일어나는 일을 가리키는 말. 학습자가 쓰지 않았는데 통과 못 한 답의 피드백에 나오면 원인이나 고칠 방법을 알려 준 것으로 본다.
const INSIDE =
  /즉[,\s]|배열|복사|공유|같이 쓰|나눠 쓰|가리키|가리켜|포인터|주소|감싸|감싼|덮어|덮이|남지 않|필드|키가|키를|정렬|새로 만들|표준|관용구|관례|원본|어디에 담|빈 (?:목록|배열|값|결과)|맵|슬라이스|구조체|영값|제로값|용량|초기화|\b(?:map|slice|struct|nil|null|zero|capacity|append|array|cop(?:y|ies|ied)|shar(?:e|es|ed|ing)|alias\w*|point(?:er|s)|wrap\w*|unwrap\w*|overwr\w+|fields?|keys?|sort\w*|standard library|initiali[sz]\w*)(?![a-z])/gi

const insideOf = new Map<LanguageId, RegExp>()
function inside(language: LanguageId): RegExp {
  const more = gradingWords(language).inside
  if (!more) return INSIDE
  const known = insideOf.get(language) ?? new RegExp(`${INSIDE.source}|${more}`, INSIDE.flags)
  insideOf.set(language, known)
  return known
}

// 통과 못 한 답의 피드백이 정답을 말하면 빈 글을 돌려준다. 그러면 화면이 정해 둔 안내를 대신 보여 준다.
// 지시문으로 막아도 모델이 가끔 말해서 여기서 한 번 더 본다. key: 정답 키의 지시나 조건 글. 백틱 안의 코드도 답으로 본다.
export function withoutAnswer(feedback: string, learner: string, key: string[], language: LanguageId): string {
  const said = learner.toLowerCase()
  const code = key.flatMap((k) => [...k.matchAll(/`([^`]+)`/g)].map((m) => m[1]!))
  const tells = [...(feedback.match(inside(language)) ?? []), ...code.filter((c) => c.length > 1 && feedback.includes(c))]
  return tells.some((w) => !said.includes(w.trim().toLowerCase())) ? '' : feedback
}

const CONTRAST = /^(?:하지만|다만|그러나|그렇지만|그런데|but|however)(?![a-z])/i

// 틀린 답의 피드백은 답을 말한 문장만 뺀다. "그대로 해도 무엇이 여전히 잘못 나오는지"를 말한 문장은 혼자서도 쓸모가 있다.
// 뺄 문장이 "하지만"으로 시작하면 글 전체를 버린다. 앞의 맞장구("…일 수는 있어요")만 남아 틀린 답을 맞다고 읽게 된다.
// "거의"는 문장을 빼면 "여기까지는 맞다"만 남아서 withoutAnswer로 글 전체를 본다.
export function withoutAnswerSentences(feedback: string, learner: string, key: string[], language: LanguageId): string {
  const sentences = feedback.split(/(?<=[.!?])\s+/)
  const kept = sentences.filter((s) => withoutAnswer(s, learner, key, language) !== '')
  return sentences.some((s) => CONTRAST.test(s) && !kept.includes(s)) ? '' : kept.join(' ')
}

const MAX_FEEDBACK = 300

export function capFeedback(feedback: string): string {
  const f = feedback.trim()
  return f.length > MAX_FEEDBACK ? `${f.slice(0, MAX_FEEDBACK - 1)}…` : f
}
