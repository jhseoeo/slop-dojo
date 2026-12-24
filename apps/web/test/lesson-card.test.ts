import { expect, test } from 'vitest'
import { buildContentBundle } from '@/content/build'
import { conceptCard, pitfallCard, type LessonCard } from '@/learn/lessonCard'
import { missedCards } from '@/learn/missedCards'

// 실제 콘텐츠: 밑구조마다 그것을 가르친 카드가 하나 있어야 틀린 사람이 돌아갈 수 있다.
test('every structure has the card that teaches it, idioms have none', async () => {
  const content = await buildContentBundle('../../content/go', { includeCandidates: true })
  const cards = await Promise.all(content.pitfalls.map(async (p) => [p.id, (await pitfallCard(content, p.id, 'ko'))?.id]))
  expect(Object.fromEntries(cards)).toEqual({
    'zero-value': 'card.maps.001',
    'slice-window': 'card.slice-window.001',
    'value-copy': 'card.structs.001',
    'error-wrap': 'card.errors.001',
    'defer-timing': 'card.defer.001',
    'finish-order': 'card.goroutines.001',
    'slices-pkg': undefined,
  })
  for (const q of Object.values(content.problems).filter((p) => p.type === 'quiz')) {
    expect((await conceptCard(content, q.concepts, 'ko'))?.title, q.id).toBeTruthy()
  }
  // 카드가 없는 개념
  expect(await conceptCard(content, ['generics'], 'ko')).toBeUndefined()
  // 나눈 카드는 다시 펼칠 때도 모두 나온다
  expect((await conceptCard(content, ['defer'], 'ko'))?.pages.map((v) => v.id)).toEqual(['card.defer.001', 'card.defer.002'])
  expect((await conceptCard(content, ['goroutines'], 'ko'))?.pages.map((v) => v.id)).toEqual(['card.goroutines.001', 'card.goroutines.002', 'card.goroutines.003'])
})

test('only what the first answer missed, once per card, never the card of the lesson at hand', () => {
  const card = (id: string) => ({ id }) as LessonCard
  const [maps, slices] = [card('maps'), card('slices')]
  const key = [{ card: slices }, { card: maps }, {}, { card: slices }]
  expect(missedCards(key, new Set())).toEqual([slices, maps])
  expect(missedCards(key, new Set([1]))).toEqual([slices])
  expect(missedCards(key, new Set([0, 1, 3]))).toEqual([]) // 카드 없는 관례만 놓쳤다
  expect(missedCards(key, new Set([0, 1, 2, 3]))).toEqual([])
  expect(missedCards(key, new Set(), 'slices')).toEqual([maps])
})
