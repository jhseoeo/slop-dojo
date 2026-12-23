import type { Locale } from '../i18n/locale.ts'
import type { Text } from './schema.ts'

// 화면 언어 값이 없으면 원문(한국어). candidate에는 영어가 없을 수 있다.
export function pickText(t: Text, locale: Locale): string {
  return t[locale] ?? t.ko
}

// 채점기에 보내는 해설: 학습자가 읽는 해설 뒤에 채점기에만 주는 글을 새 문단으로 잇는다.
// gradingNote를 읽는 곳은 여기뿐이고, 채점 요청을 만드는 두 service.ts만 부른다 (test/grading-note.test.ts).
export function graderExplanation(key: { explanation: Text; gradingNote?: Text }): string {
  const shown = pickText(key.explanation, 'en')
  return key.gradingNote ? `${shown}\n\n${pickText(key.gradingNote, 'en')}` : shown
}
