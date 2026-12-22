// 복습에서는 어긋난 곳이 몇 개인지 제출 전에 알려 주지 않는다. 레슨에서는 알려 준다.
import { NextIntlClientProvider } from 'next-intl'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import { buildContentBundle } from '@/content/build'
import { toProblemView } from '@/content/views'
import { LanguageProvider } from '@/learn/LanguageProvider'
import { ReviewStep } from '@/learn/ReviewStep'
import ko from '../messages/ko.json'

vi.mock('@/review/actions', () => ({ gradeReview: vi.fn(), revealReview: vi.fn() }))
vi.mock('@/learn/VisibleTests', () => ({ useVisibleTests: () => ({ busy: false, shown: null, run: () => {} }), VisibleTestResults: () => null }))

async function render(hideCounts: boolean) {
  const { problems } = await buildContentBundle('../../content/go', { includeCandidates: true })
  const view = await toProblemView(problems['review.slice-window.005']!, 'ko')
  if (view.type !== 'review') throw new Error('not a review')
  const step = createElement(ReviewStep, { view, hideCounts })
  return renderToStaticMarkup(
    createElement(NextIntlClientProvider, { locale: 'ko', messages: ko, children: createElement(LanguageProvider, { language: 'go', children: step }) }),
  )
}

test('a lesson shows how many spots to find', async () => {
  expect(await render(false)).toContain('요청과 어긋난 곳 2개, 고칠 만한 곳 1개')
})

test('a review does not', async () => {
  const html = await render(true)
  expect(html).toContain('어긋난 곳 찾기')
  expect(html).not.toMatch(/(어긋난|고칠 만한) 곳 \d개/)
})
