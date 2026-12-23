import { expect, type Page } from './fixtures'

export const step = (page: Page) => page.locator('[data-step="review.nil-map-write.001"]')
export const line = (page: Page, n: number) => step(page).locator(`[data-code-column] [data-line="${n}"]`)
export const summary = (page: Page) => step(page).locator('[data-summary]')

export async function openReview(page: Page) {
  await page.goto('/learn/go/basics/maps')
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByText('4 / 5')).toBeVisible()
}

// 줄 표시는 "이 코드는 무엇을 하나?"를 고른 뒤에 열린다. 아직 안 골랐으면 정답을 고른다(콤보 +1).
export async function unlock(page: Page) {
  const right = summary(page).getByRole('button', { name: /중첩 map으로 돌려준다/ })
  if ((await right.getAttribute('data-result')) === 'none') await right.click()
  await expect(right).not.toHaveAttribute('data-result', 'none')
}

export async function mark(page: Page, n: number, reason: string) {
  await unlock(page)
  await line(page, n).click()
  await step(page).getByLabel(`${n}번 줄 지시`).fill(reason)
}

export const submit = (page: Page) => step(page).getByRole('button', { name: '제출', exact: true }).click()

export const resubmit = (page: Page) => step(page).getByRole('button', { name: '다시 제출' }).click()
export const reveal = (page: Page) => step(page).getByRole('button', { name: '답 보기' }).click()
