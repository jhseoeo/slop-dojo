import { expect, test } from './fixtures'

test.use({ locale: 'ko-KR' })

test.beforeEach(async ({ page }) => {
  await page.goto('/learn/go/basics/maps')
  await page.getByRole('button', { name: '다음' }).click() // 2 / 5: quiz.maps.001
  await expect(page.getByText('2 / 5')).toBeVisible()
})

const step = (page: import('@playwright/test').Page) => page.locator('[data-step="quiz.maps.001"]')

test('wrong choice is marked and explanation shown', async ({ page }) => {
  await step(page).getByRole('button', { name: '2 0 false 0 false' }).click()
  await expect(step(page).getByText('틀림', { exact: true })).toBeVisible()
  await expect(step(page).getByRole('button', { name: '3 0 true 0 false' })).toHaveAttribute('data-result', 'answer')
  await expect(step(page).getByRole('button', { name: '2 0 false 0 false' })).toHaveAttribute('data-result', 'wrong')
  await expect(step(page).getByText('키는 남는다')).toBeVisible()
  // 한 번 고르면 잠긴다
  await expect(step(page).getByRole('button', { name: '3 0 true 0 false' })).toBeDisabled()
})

test('right choice is marked correct', async ({ page }) => {
  await step(page).getByRole('button', { name: '3 0 true 0 false' }).click()
  await expect(step(page).getByText('맞음', { exact: true })).toBeVisible()
  await expect(step(page).getByRole('button', { name: '3 0 true 0 false' })).toHaveAttribute('data-result', 'correct')
})

test('choices keep whitespace', async ({ page }) => {
  const ws = await step(page).getByRole('button', { name: '3 0 true 0 false' }).locator('[data-choice]').evaluate((e) => getComputedStyle(e).whiteSpace)
  expect(ws).toBe('pre')
})
