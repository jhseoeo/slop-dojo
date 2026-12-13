import { pickText } from '@/content/text'
import type { Concept, Round } from '@/content/schema'
import type { Locale } from '@/i18n/locale'

// 회차에는 제목이 없다. 회차가 다루는 개념 이름을 이어 붙여 이름으로 쓴다.
export function roundLabel(round: Round, concepts: Concept[], locale: Locale): string {
  return round.concepts
    .map((id) => concepts.find((c) => c.id === id))
    .map((c, i) => (c ? pickText(c.name, locale) : round.concepts[i]))
    .join(', ')
}
