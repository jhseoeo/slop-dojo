import { expect, test, type Page } from '@playwright/test'

test.use({ locale: 'ko-KR' })

const step = (page: Page) => page.locator('[data-step="review.nil-map-write.001"]')
const line = (page: Page, n: number) => step(page).locator(`[data-line="${n}"]`)

async function openReview(page: Page) {
  await page.goto('/learn/basics/maps')
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByText('4 / 4')).toBeVisible()
}

test('answer key is not in the page before submit', async ({ page }) => {
  await openReview(page)
  expect(await page.content()).not.toContain('actions, ok := counts[e.User]')
})

test('shows issue count and grades a correct mark', async ({ page }) => {
  await openReview(page)
  await expect(step(page).getByText('이 코드에는 문제가 1개 있다')).toBeVisible()
  await line(page, 18).click()
  await step(page).getByLabel('main.go:18').fill('안쪽 맵을 만들지 않아 nil 맵에 쓴다')
  await step(page).getByRole('button', { name: '제출' }).click()
  await expect(line(page, 18)).toHaveAttribute('data-state', 'correct')
  await expect(step(page).getByText('nil 맵에 쓰기')).toBeVisible()
  await expect(step(page).getByText('안쪽 맵은 아무도 만들지 않는다')).toBeVisible()
  await expect(step(page).getByRole('button', { name: '제출' })).toBeHidden()
})

test('wrong mark is marked and answer lines are revealed', async ({ page }) => {
  await openReview(page)
  await line(page, 5).click()
  await step(page).getByLabel('main.go:5').fill('import가 이상하다')
  await step(page).getByRole('button', { name: '제출' }).click()
  await expect(line(page, 5)).toHaveAttribute('data-state', 'wrong')
  await expect(line(page, 18)).toHaveAttribute('data-state', 'answer')
})

test('submit asks for every missing reason', async ({ page }) => {
  await openReview(page)
  await line(page, 18).click()
  await line(page, 16).click()
  await step(page).getByLabel('main.go:18').fill('nil 맵')
  await step(page).getByRole('button', { name: '제출' }).click()
  await expect(step(page).getByLabel('main.go:16')).toBeFocused()
  await expect(step(page).getByText('이유를 한 줄 써 주자')).toHaveCount(1)
  await step(page).getByLabel('main.go:16').fill('여기도')
  await step(page).getByRole('button', { name: '제출' }).click()
  await expect(line(page, 18)).toHaveAttribute('data-state', 'correct')
})

test('clicking a marked line removes the mark', async ({ page }) => {
  await openReview(page)
  await line(page, 18).click()
  await expect(step(page).getByLabel('main.go:18')).toBeVisible()
  await line(page, 18).click()
  await expect(step(page).getByLabel('main.go:18')).toHaveCount(0)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'none')
})
