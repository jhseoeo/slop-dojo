// 화면(ReviewStep, BriefStep)이 쓰는 순수 함수. lessonCard.ts는 코드 하이라이트를 끌고 와서 클라이언트에서 부르지 않는다.
import type { LessonCard } from './lessonCard.ts'

// 보여 줄 카드: 처음에 못 맞힌 것만, 같은 카드는 한 번만. 레슨에서는 그 레슨의 카드(here)를 뺀다. 첫 단계에 그대로 있다.
export function missedCards(key: { card?: LessonCard }[], caught: ReadonlySet<number>, here?: string): LessonCard[] {
  const cards = key.flatMap((k, i) => (k.card && !caught.has(i) && k.card.id !== here ? [k.card] : []))
  return cards.filter((c, i) => cards.findIndex((x) => x.id === c.id) === i)
}
