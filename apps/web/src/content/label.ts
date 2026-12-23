// 끝 화면에서 어느 문제였는지 떠올리게 하는 한 줄. 따로 지은 이름이 없어서 학습자가 읽은 글의 첫 문장을 쓴다:
// 리뷰와 조건 쓰기는 AI에게 보낸 요청, 나머지는 지문. 답을 내기 전에도 보이는 글이라 힌트가 되지 않는다.
import type { Locale } from '../i18n/locale.ts'
import type { BundledProblem } from './build.ts'
import { pickText } from './text.ts'

export function problemLabel(p: BundledProblem, locale: Locale): string {
  const text = pickText(p.type === 'review' ? p.review.request : p.type === 'brief' ? p.brief.request : p.prompt, locale)
  const line = text.trim().split('\n')[0]!
  return /^.*?[.?!](?=\s|$)/.exec(line)?.[0] ?? line
}
