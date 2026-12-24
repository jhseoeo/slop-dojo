// 채점 모델이 쓴 글: 짝이 맞는 백틱만 코드 글꼴이 되고, 배우는 사람이 적은 태그나 링크는 글자로만 나온다.
// 채점한 바로 뒤, 답을 연 뒤, 새로고침해서 저장된 답을 볼 때가 모두 같다.
import type { Locator } from '@playwright/test'
import { expect, test, type Page } from './fixtures'
import { mark, openReview, reveal, step, submit } from './review-helpers'

test.use({ locale: 'ko-KR' })

const ECHO = '[echo] `<b>x</b>`로 [바꿔](https://example.test) <img src=x onerror="window.hit=1"> `혼자'
const SHOWN = ' <b>x</b>로 [바꿔](https://example.test) <img src=x onerror="window.hit=1"> `혼자'

async function plain(page: Page, feedback: Locator, verdict: string) {
  await expect(feedback).toHaveText(`fake ${verdict}${SHOWN}`)
  await expect(feedback.locator('code')).toHaveText(['<b>x</b>'])
  await expect(feedback.locator(':not(code)')).toHaveCount(0)
  expect(await page.evaluate(() => 'hit' in window)).toBe(false)
}

test('review feedback', async ({ page }) => {
  const feedback = step(page).locator('[data-feedback]')
  await openReview(page)
  await mark(page, 18, `[wrong]${ECHO}`)
  await submit(page)
  await plain(page, feedback, 'wrong')
  await reveal(page)
  await expect(step(page).locator('[data-model-instruction]')).toBeVisible()
  await plain(page, feedback, 'wrong')
  await page.reload()
  await expect(step(page).locator('[data-model-instruction]')).toBeVisible()
  await plain(page, feedback, 'wrong')
})

test('brief feedback', async ({ page }) => {
  const brief = page.locator('[data-step="brief.nil-map-write.001"]')
  const opened = brief.locator('[data-condition="0"] [data-feedback]')
  await page.goto('/learn/go/basics/maps?step=5')
  await brief.getByLabel('조건 1', { exact: true }).fill(`[partial]${ECHO}`)
  await brief.getByRole('button', { name: '제출', exact: true }).click()
  await plain(page, brief.locator('[data-box="1"] [data-feedback]'), 'partial')
  await brief.getByRole('button', { name: '답 보기' }).click()
  await plain(page, opened, 'partial')
  await page.reload()
  await plain(page, opened, 'partial')
})
