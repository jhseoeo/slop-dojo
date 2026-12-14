import { expect, type Page } from './fixtures'

export const step = (page: Page) => page.locator('[data-step="review.nil-map-write.001"]')
export const line = (page: Page, n: number) => step(page).locator(`[data-line="${n}"]`)

export async function openReview(page: Page) {
  await page.goto('/learn/basics/maps')
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByText('4 / 4')).toBeVisible()
}

export async function mark(page: Page, n: number, reason: string) {
  await line(page, n).click()
  await step(page).getByLabel(`main.go:${n}`).fill(reason)
}

export const submit = (page: Page) => step(page).getByRole('button', { name: '제출' }).click()
