// 도감 (설계 3.8). 처음 잡으면 카드가 열리고, 마스터하면 카드가 바뀐다.
import { expect, test, type Page } from './fixtures'
import { mark, openReview, step, submit } from './review-helpers'

test.use({ locale: 'ko-KR' })

const card = (page: Page, id: string) => page.locator(`[data-pitfall="${id}"]`)

test('new user sees every card locked', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: '도감' }).click()
  await expect(page).toHaveURL(/\/dex\/go$/)
  await expect(page.getByRole('heading', { name: 'Go 도감', exact: true })).toBeVisible()
  await expect(page.locator('[data-pitfall]')).toHaveCount(3)
  await expect(page.locator('[data-pitfall][data-state="locked"]')).toHaveCount(3)
  await expect(page.locator('[data-kind="structure"] [data-pitfall]')).toHaveCount(2)
  await expect(page.locator('[data-kind="idiom"] [data-pitfall]')).toHaveCount(1)
  await expect(page.locator('[data-kind="structure"]').getByRole('heading', { name: '밑구조' })).toBeVisible()
  await expect(page.locator('[data-kind="idiom"]').getByRole('heading', { name: 'Go 관례' })).toBeVisible()
  await expect(page.getByText('3개 중 0개 잡음, 0개 익힘')).toBeVisible()
})

test('catching a pitfall unlocks its card', async ({ page }) => {
  await openReview(page)
  await mark(page, 18, '안쪽 map이 nil이라 쓰면 panic')
  await submit(page)
  const learned = step(page).locator('[data-learned]')
  await expect(learned).toContainText('"nil map에 쓰기" 카드가 도감에 들어갔어요')
  await learned.getByRole('link', { name: '도감 보기' }).click()
  await expect(card(page, 'zero-value')).toHaveAttribute('data-state', 'caught')
  await expect(card(page, 'zero-value')).toContainText('3번 중 1번 잡음')
  await expect(card(page, 'slice-window')).toHaveAttribute('data-state', 'locked')
  await expect(page.getByText('3개 중 1개 잡음, 0개 익힘')).toBeVisible()
})
