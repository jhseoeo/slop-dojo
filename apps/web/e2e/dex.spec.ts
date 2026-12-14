// 함정 도감 (설계 3.8). 처음 잡으면 카드가 열리고, 마스터하면 카드가 바뀐다.
import { expect, test, type Page } from './fixtures'
import { mark, openReview, step, submit } from './review-helpers'

test.use({ locale: 'ko-KR' })

const card = (page: Page, id: string) => page.locator(`[data-pitfall="${id}"]`)

test('new user sees every pitfall locked', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: '도감' }).click()
  await expect(page).toHaveURL(/\/dex$/)
  await expect(page.getByRole('heading', { name: '함정 도감' })).toBeVisible()
  await expect(page.locator('[data-pitfall]')).toHaveCount(2)
  await expect(page.locator('[data-pitfall][data-state="locked"]')).toHaveCount(2)
  await expect(page.getByText('잡은 함정 0/2 · 마스터 0')).toBeVisible()
})

test('catching a pitfall unlocks its card', async ({ page }) => {
  await openReview(page)
  await mark(page, 18, '안쪽 맵이 nil이라 쓰면 panic')
  await submit(page)
  const learned = step(page).locator('[data-learned]')
  await expect(learned).toContainText('도감에 새 카드: nil 맵에 쓰기')
  await learned.getByRole('link', { name: '도감 보기' }).click()
  await expect(card(page, 'nil-map-write')).toHaveAttribute('data-state', 'caught')
  await expect(card(page, 'nil-map-write')).toContainText('1/3')
  await expect(card(page, 'goroutine-leak')).toHaveAttribute('data-state', 'locked')
  await expect(page.getByText('잡은 함정 1/2 · 마스터 0')).toBeVisible()
})
