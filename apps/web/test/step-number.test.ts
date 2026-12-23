import { expect, test } from 'vitest'
import { stepIndex, stepNumber } from '@/learn/stepNumber'

// 진도는 단계 번호로 저장된다. 카드를 나눈 뒤에도 전에 저장한 번호가 같은 문제를 가리켜야 한다.
test('splitting a card moves no saved step', () => {
  const rest = ['quiz', 'review', 'brief', 'done', 'optional']
  const before = ['card', ...rest]
  for (const cards of [1, 2, 3]) {
    const after = [...Array.from({ length: cards }, (_, i) => `card ${i + 1}`), ...rest]
    before.forEach((id, i) => {
      if (i > 0) expect(after[stepIndex(i + 1, cards)]).toBe(id)
      if (i > 0) expect(stepNumber(stepIndex(i + 1, cards), cards)).toBe(i + 1)
    })
    for (let i = 0; i < cards; i++) expect(stepNumber(i, cards)).toBe(1)
  }
})

test('step 1 opens the card asked for, or the first', () => {
  expect(stepIndex(1, 2)).toBe(0)
  expect(stepIndex(1, 2, 2)).toBe(1)
  for (const card of [0, 3, NaN, 1.5]) expect(stepIndex(1, 2, card)).toBe(0)
})
